import { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Copy,
  FileText,
  Loader2,
  Send,
  Sparkles,
  User,
  Wand2,
} from 'lucide-react';
import { aiService } from '../services/atlService';
import { getErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { CLASS_OPTIONS } from '../types';
import { getIstTimeInfo } from '../utils/formatters';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'How many sessions did I take this month?',
  'Which class had the highest attendance?',
  'Summarize my recent robotics and electronics activities.',
  'Suggest 3 age-appropriate Arduino activities for Class VIII.',
  'Suggest future ATL topics based on my previously taught topics.',
];

export function AIAssistant() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'chat' | 'generator' | 'report'>('chat');

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Hello Arindam! I am your ATL AI Assistant powered by Google Gemini. Ask me about your saved ATL attendance records, monthly summaries, lesson plans, or Arduino/robotics activity ideas.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Generator state
  const [genType, setGenType] = useState<
    'lesson_plan' | 'project_ideas' | 'topic_description' | 'students_progress' | 'improve_language'
  >('lesson_plan');
  const [genClass, setGenClass] = useState('Class VIII');
  const [genTopic, setGenTopic] = useState('');
  const [genPrompt, setGenPrompt] = useState('');
  const [genResult, setGenResult] = useState('');
  const [generating, setGenerating] = useState(false);

  // Monthly report state
  const [reportMonth, setReportMonth] = useState(() => getIstTimeInfo().isoMonthIst);
  const [reportText, setReportText] = useState('');
  const [generatingReport, setGeneratingReport] = useState(false);

  useEffect(() => {
    const container = chatContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, sending]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    const updatedHistory: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(updatedHistory);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const reply = await aiService.chat(content, messages);
      setMessages([...updatedHistory, { role: 'assistant', content: reply }]);
    } catch (err) {
      const msg = getErrorMessage(err, 'AI request failed');
      showToast(msg, 'error');
      setMessages([
        ...updatedHistory,
        {
          role: 'assistant',
          content: `Unable to reach Gemini right now: ${msg}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genPrompt.trim()) {
      showToast('Please enter a topic or draft notes', 'info');
      return;
    }
    setGenerating(true);
    try {
      const text = await aiService.generate({
        type: genType,
        prompt: genPrompt.trim(),
        className: genClass,
        todaysTopic: genTopic.trim() || undefined,
      });
      setGenResult(text);
    } catch (err) {
      showToast(getErrorMessage(err, 'Generation failed'), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleMonthlyReport = async () => {
    setGeneratingReport(true);
    try {
      const res = await aiService.monthlyReport(reportMonth);
      setReportText(res.report);
      showToast(`Generated report for ${res.month}`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to generate monthly report'), 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast('Copied to clipboard', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-violet-400" />
            <span>ATL AI Assistant</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Grounded on your real MongoDB teaching records via secure backend Google Gemini integration.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-[#233452] bg-white dark:bg-[#10192B] p-1">
          {[
            { id: 'chat' as const, label: 'AI Chat & Data Q&A' },
            { id: 'generator' as const, label: 'Lesson & Project Builder' },
            { id: 'report' as const, label: 'Monthly Report' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === t.id ? 'bg-[#176BC0] text-white' : 'text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Tab */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SpotlightCard className="flex h-[620px] flex-col p-0 lg:col-span-8">
            {/* Messages */}
            <div
              ref={chatContainerRef}
              className="flex-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain p-5"
            >
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-3 ${
                    m.role === 'user' ? 'flex-row-reverse' : ''
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      m.role === 'user'
                        ? 'bg-[#176BC0] text-white'
                        : 'bg-violet-500/20 text-violet-300 border border-violet-500/40'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#176BC0] text-white'
                        : 'border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
                  <span>Analyzing your ATL database &amp; generating response...</span>
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="shrink-0 border-t border-slate-200 dark:border-[#233452] p-4 flex gap-2.5"
            >
              <input
                type="text"
                placeholder="Ask about your attendance stats, recent topics, or ATL activities..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="uiverse-input"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="uiverse-glow-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </SpotlightCard>

          {/* Suggested Prompts */}
          <SpotlightCard className="p-5 lg:col-span-4 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-sky-400">
              Suggested Prompts
            </h3>
            <p className="text-xs text-slate-400">
              Click any question to query your actual ATL teaching history or brainstorm projects.
            </p>
            <div className="space-y-2.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  disabled={sending}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#233452] bg-slate-50 dark:bg-[#10192B]/80 p-3 text-left text-xs font-medium transition hover:border-[#176BC0] hover:bg-[#176BC0]/15 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </SpotlightCard>
        </div>
      )}

      {/* Generator Tab */}
      {activeTab === 'generator' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SpotlightCard className="p-5 sm:p-6 lg:col-span-5">
            <form onSubmit={handleGenerateTool} className="space-y-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-violet-400" />
                <span>ATL Content Generator</span>
              </h3>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Generation Type
                </label>
                <select
                  value={genType}
                  onChange={(e) => setGenType(e.target.value as typeof genType)}
                  className="uiverse-input"
                >
                  <option value="lesson_plan">ATL Lesson Plan</option>
                  <option value="project_ideas">Arduino / Robotics Project Ideas</option>
                  <option value="topic_description">Topic Description</option>
                  <option value="students_progress">Students&apos; Progress Draft</option>
                  <option value="improve_language">Polish Teaching Notes</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Target Class
                </label>
                <select
                  value={genClass}
                  onChange={(e) => setGenClass(e.target.value)}
                  className="uiverse-input"
                >
                  {CLASS_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Topic Title (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Ultrasonic Distance Sensor"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  className="uiverse-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-400">
                  Notes / Prompt *
                </label>
                <textarea
                  rows={5}
                  placeholder="Describe what you want to teach or paste rough notes..."
                  value={genPrompt}
                  onChange={(e) => setGenPrompt(e.target.value)}
                  className="uiverse-input"
                />
              </div>

              <button
                type="submit"
                disabled={generating}
                className="uiverse-glow-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{generating ? 'Generating...' : 'Generate with Gemini'}</span>
              </button>
            </form>
          </SpotlightCard>

          <SpotlightCard className="p-5 sm:p-6 lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#233452] pb-3">
              <h3 className="text-base font-semibold">Editable AI Output</h3>
              {genResult && (
                <button
                  onClick={() => copyText(genResult)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#233452] px-3 py-1.5 text-xs font-semibold hover:bg-[#176BC0]/20"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
              )}
            </div>
            <textarea
              rows={15}
              value={genResult}
              onChange={(e) => setGenResult(e.target.value)}
              placeholder="Generated lesson plan, project ideas, or polished text will appear here for editing..."
              className="uiverse-input mt-4 flex-1 resize-y"
            />
          </SpotlightCard>
        </div>
      )}

      {/* Monthly Report Tab */}
      {activeTab === 'report' && (
        <SpotlightCard className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-[#233452] pb-4">
            <div>
              <h3 className="text-base font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4 text-sky-400" />
                <span>AI Monthly ATL Teaching Report</span>
              </h3>
              <p className="text-xs text-slate-400">
                Synthesizes all saved sessions from MongoDB for the selected month.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="uiverse-input w-44"
              />
              <button
                onClick={handleMonthlyReport}
                disabled={generatingReport}
                className="uiverse-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {generatingReport ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{generatingReport ? 'Compiling...' : 'Generate Report'}</span>
              </button>
            </div>
          </div>

          <div className="relative">
            {reportText && (
              <button
                onClick={() => copyText(reportText)}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-[#17243A] px-2.5 py-1 text-xs font-semibold text-sky-300 border border-[#233452]"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            )}
            <textarea
              rows={16}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Select a month and click Generate Report to create your monthly ATL documentation..."
              className="uiverse-input resize-y pr-24 font-normal leading-relaxed"
            />
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
