import { z } from 'zod';

export const aiGenerateSchema = z.object({
  type: z.enum([
    'topic_description',
    'students_progress',
    'activity_summary',
    'lesson_plan',
    'project_ideas',
    'improve_language',
  ]),
  prompt: z.string().trim().min(2, 'Please provide a brief input').max(3000),
  className: z.string().trim().max(40).optional(),
  section: z.string().trim().max(40).optional(),
  todaysTopic: z.string().trim().max(300).optional(),
});

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(3000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

export const aiAnalyzeSchema = z.object({
  question: z.string().trim().min(2).max(2000),
  month: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  className: z.string().optional(),
});

export const aiMonthlyReportSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be YYYY-MM').optional(),
});
