import { Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { env, isGeminiConfigured } from '../config/env.js';
import { Session } from '../models/Session.js';
import { buildSessionFilter, formatUtcDate } from '../utils/sessionQuery.js';
import {
  aiAnalyzeSchema,
  aiChatSchema,
  aiGenerateSchema,
  aiMonthlyReportSchema,
} from '../validators/aiValidator.js';

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new AppError(
      'Gemini API key is not configured on the backend. Add GEMINI_API_KEY in server/.env.',
      503
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

let cachedWorkingModel: string | null = null;

async function discoverFallbackModels(ai: GoogleGenAI): Promise<string[]> {
  try {
    const pager = await ai.models.list();
    const candidates: string[] = [];
    const excludedSubstrings = [
      'embedding',
      'imagen',
      '-tts',
      '-image',
      '-live',
      '-transcribe',
      'native-audio',
      'computer-use',
      'robotics',
      'banana',
      'decision',
    ];
    for await (const m of pager) {
      const name = m.name?.replace(/^models\//, '') || '';
      const actions = m.supportedActions || [];
      if (
        name.includes('gemini') &&
        !excludedSubstrings.some((ex) => name.includes(ex)) &&
        (actions.length === 0 || actions.includes('generateContent'))
      ) {
        candidates.push(name);
      }
    }
    // Prefer flash text models first
    candidates.sort((a, b) => {
      const aFlash = a.includes('flash') ? 0 : 1;
      const bFlash = b.includes('flash') ? 0 : 1;
      return aFlash - bFlash;
    });
    return candidates.slice(0, 5);
  } catch {
    return [];
  }
}

async function callGemini(prompt: string, systemInstruction: string): Promise<string> {
  const ai = getGeminiClient();
  const initialModels = Array.from(
    new Set(
      [
        cachedWorkingModel,
        env.geminiModel,
        'gemini-3.8-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-flash-latest',
      ].filter((m): m is string => Boolean(m))
    )
  );

  const tryModel = async (model: string): Promise<string | null> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.4,
          abortSignal: controller.signal,
        },
      });
      return response.text?.trim() || null;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let lastError: unknown = null;
  for (const model of initialModels) {
    try {
      const text = await tryModel(model);
      if (text) {
        cachedWorkingModel = model;
        return text;
      }
    } catch (err) {
      lastError = err;
    }
  }

  // Dynamically discover active models for this API key if static names are unavailable
  const discovered = await discoverFallbackModels(ai);
  for (const model of discovered) {
    if (initialModels.includes(model)) continue;
    try {
      const text = await tryModel(model);
      if (text) {
        cachedWorkingModel = model;
        return text;
      }
    } catch (err) {
      lastError = err;
    }
  }

  const errMsg =
    (lastError as { message?: string })?.message || 'Gemini service request failed';
  throw new AppError(
    `AI service unavailable right now (${errMsg.slice(0, 140)}). Please verify your GEMINI_API_KEY or try again shortly.`,
    502
  );
}

async function buildGroundedDatabaseContext(filter: Record<string, any> = {}) {
  const sessions = await Session.find(filter)
    .sort({ date: -1, serialNumber: -1 })
    .limit(80)
    .select(
      'serialNumber date period startTime endTime className section sessionType attendance todaysTopic topicDescription studentsProgress'
    )
    .lean();

  const totalSessions = await Session.countDocuments(filter);

  const [agg] = await Session.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalStrength: { $sum: '$attendance.totalStrength' },
        totalPresent: { $sum: '$attendance.todayPresent' },
        totalLeave: { $sum: '$attendance.leave' },
        totalNotRespond: { $sum: '$attendance.notRespond' },
        totalOnDuty: { $sum: '$attendance.onDuty' },
        totalStaffWard: { $sum: '$attendance.staffWard' },
      },
    },
  ]);

  const classAgg = await Session.aggregate([
    { $match: filter },
    {
      $group: {
        _id: '$className',
        sessions: { $sum: 1 },
        totalStrength: { $sum: '$attendance.totalStrength' },
        totalPresent: { $sum: '$attendance.todayPresent' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const monthAgg = await Session.aggregate([
    { $match: filter },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
        sessions: { $sum: 1 },
        totalStrength: { $sum: '$attendance.totalStrength' },
        totalPresent: { $sum: '$attendance.todayPresent' },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  const totalStrength = agg?.totalStrength || 0;
  const totalPresent = agg?.totalPresent || 0;
  const overallRate =
    totalStrength > 0 ? Number(((totalPresent / totalStrength) * 100).toFixed(2)) : 0;

  return {
    totals: {
      totalSessions,
      totalStrength,
      totalPresent,
      totalLeave: agg?.totalLeave || 0,
      totalNotRespond: agg?.totalNotRespond || 0,
      totalOnDuty: agg?.totalOnDuty || 0,
      totalStaffWard: agg?.totalStaffWard || 0,
      overallAttendancePercentage: overallRate,
    },
    classBreakdown: classAgg.map((c) => ({
      className: c._id,
      sessions: c.sessions,
      totalStrength: c.totalStrength,
      totalPresent: c.totalPresent,
      attendancePercentage:
        c.totalStrength > 0
          ? Number(((c.totalPresent / c.totalStrength) * 100).toFixed(2))
          : 0,
    })),
    monthlyBreakdown: monthAgg.map((m) => ({
      month: m._id,
      sessions: m.sessions,
      totalStrength: m.totalStrength,
      totalPresent: m.totalPresent,
      attendancePercentage:
        m.totalStrength > 0
          ? Number(((m.totalPresent / m.totalStrength) * 100).toFixed(2))
          : 0,
    })),
    recentSessions: sessions.map((s) => ({
      serialNumber: s.serialNumber,
      date: formatUtcDate(s.date),
      period: s.period,
      startTime: s.startTime || '',
      endTime: s.endTime || '',
      className: s.className,
      section: s.section,
      sessionType: s.sessionType,
      present: s.attendance.todayPresent,
      totalStrength: s.attendance.totalStrength,
      leave: s.attendance.leave,
      notRespond: s.attendance.notRespond,
      onDuty: s.attendance.onDuty,
      staffWard: s.attendance.staffWard,
      todaysTopic: s.todaysTopic,
      topicDescription: s.topicDescription,
      studentsProgress: s.studentsProgress,
    })),
  };
}

const ATL_SYSTEM_PROMPT = `You are the ATL AI Assistant inside "ATL TRACKER – Instructor Workspace" for an Atal Tinkering Lab (ATL) instructor (Arindam Dutta) teaching Classes VI to XII in India (STEM, Arduino, robotics, sensors, 3D printing, electronics, IoT, design thinking).
STRICT RULES:
1. When answering questions about attendance, session counts, class statistics, dates, or past teaching records, ONLY use the factual JSON database context provided to you.
2. NEVER invent, estimate, or fabricate statistics, dates, or session records. If no records match or the database has 0 sessions, clearly state that there are no recorded sessions yet.
3. Keep output clean, structured, accurate, and directly editable for school documentation.`;

export async function generateFieldText(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { type, prompt, className, section, todaysTopic } = aiGenerateSchema.parse(req.body);

    const instructions: Record<string, string> = {
      topic_description:
        'Write a clear, concise, professional ATL classroom Topic Description (3-5 sentences) suitable for an official school teaching diary. Focus on learning objectives, components used, and hands-on concepts.',
      students_progress:
        'Write a concise, professional Students\' Progress observation paragraph covering understanding, participation, practical assembly/coding work, activity completion, and learning outcomes. Do not invent individual student names or fake marks.',
      activity_summary:
        'Write a structured ATL classroom activity summary highlighting objective, hands-on activity steps, and key takeaways.',
      lesson_plan:
        'Create a practical 1-period ATL lesson plan with Learning Objective, Materials/Components Needed, Step-by-Step Activity, and Assessment Check.',
      project_ideas:
        'Suggest 3-4 age-appropriate ATL / Arduino / Robotics / STEM tinkering project ideas tailored to the requested class level, listing components and learning goals.',
      improve_language:
        'Rewrite and polish the instructor\'s draft into crisp, professional educational documentation while preserving every factual detail.',
    };

    const userPrompt = `Task: ${instructions[type]}
Context:
- Class: ${className || 'ATL Class (VI–XII)'}
- Section: ${section || 'N/A'}
- Topic Title: ${todaysTopic || 'N/A'}
Instructor Input:
"${prompt}"

Return only the polished text ready to paste or edit in the form.`;

    const output = await callGemini(userPrompt, ATL_SYSTEM_PROMPT);
    res.json({ success: true, text: output });
  } catch (err) {
    next(err);
  }
}

export async function chatWithAssistant(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { message, history } = aiChatSchema.parse(req.body);
    const dbContext = await buildGroundedDatabaseContext();

    const conversationHistory = history
      .slice(-8)
      .map((h) => `${h.role === 'user' ? 'Instructor' : 'Assistant'}: ${h.content}`)
      .join('\n');

    const prompt = `DATABASE CONTEXT (REAL MONGODB RECORDS - DO NOT INVENT ANY NUMBERS OUTSIDE THIS):
${JSON.stringify(dbContext)}

RECENT CONVERSATION:
${conversationHistory || 'None'}

INSTRUCTOR MESSAGE:
${message}`;

    const reply = await callGemini(prompt, ATL_SYSTEM_PROMPT);
    res.json({ success: true, reply });
  } catch (err) {
    next(err);
  }
}

export async function analyzeAttendance(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { question, month, startDate, endDate, className } = aiAnalyzeSchema.parse(req.body);
    const filter = buildSessionFilter({ month, startDate, endDate, className });
    const dbContext = await buildGroundedDatabaseContext(filter);

    const prompt = `Analyze the instructor's real ATL attendance records below and answer the question accurately.
If the requested data is empty, state clearly that no matching sessions exist in the database.

REAL DATABASE RECORDS:
${JSON.stringify(dbContext)}

QUESTION:
${question}`;

    const analysis = await callGemini(prompt, ATL_SYSTEM_PROMPT);
    res.json({
      success: true,
      analysis,
      totals: dbContext.totals,
    });
  } catch (err) {
    next(err);
  }
}

export async function generateMonthlyReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { month } = aiMonthlyReportSchema.parse(req.body);
    const nowIstMonth = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).format(new Date());
    const targetMonth = month || nowIstMonth;

    const filter = buildSessionFilter({ month: targetMonth });
    const dbContext = await buildGroundedDatabaseContext(filter);

    if (dbContext.totals.totalSessions === 0) {
      res.json({
        success: true,
        month: targetMonth,
        report: `No ATL sessions were recorded for ${targetMonth}. Once class sessions are saved for this month, the AI assistant can generate a full monthly ATL teaching report based on your actual records.`,
        totals: dbContext.totals,
      });
      return;
    }

    const prompt = `Generate a formal, well-structured Monthly ATL Teaching & Attendance Report for ${targetMonth} for Instructor Arindam Dutta using ONLY the verified database records below.
Include:
1. Executive Summary (Total Sessions, Total Strength, Present, Attendance %)
2. Class-Wise Participation Breakdown
3. Key Topics & Hands-On Activities Covered
4. Student Progress Highlights & Observations
5. Recommendations for Next Month's ATL Topics

VERIFIED DATABASE RECORDS FOR ${targetMonth}:
${JSON.stringify(dbContext)}`;

    const report = await callGemini(prompt, ATL_SYSTEM_PROMPT);
    res.json({
      success: true,
      month: targetMonth,
      report,
      totals: dbContext.totals,
    });
  } catch (err) {
    next(err);
  }
}
