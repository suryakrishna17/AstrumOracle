import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Sparkles, Trash2 } from 'lucide-react';
import type {
  AstrologyTradition,
  NatalChart,
  OracleReadingRequest,
  OracleReadingResponse,
} from '../../shared/types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Props {
  chart: NatalChart;
  tradition: AstrologyTradition;
  onCallOracle: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
  ) => Promise<OracleReadingResponse>;
  onStreamOracle?: (
    payload: Omit<OracleReadingRequest, 'aiConfig'>,
    onProgress: (partial: OracleReadingResponse) => void,
  ) => Promise<OracleReadingResponse>;
  onSaveToJournal: (
    mode: 'chat',
    response: OracleReadingResponse,
    customTitle?: string,
  ) => void;
}

const QUICK_QUESTIONS = [
  {
    label: 'Career & Job Switch',
    prompt: 'When will my career improve and should I switch jobs or stay steady this year?',
  },
  {
    label: 'Love & Marriage',
    prompt: 'What does my chart + D9 + Dasha say about love, relationships, and marriage timing?',
  },
  {
    label: 'Money & Finances',
    prompt: 'What are my strongest financial houses, earning windows, and risks to avoid ahead?',
  },
  {
    label: 'Education & Exams',
    prompt: 'How do my chart and upcoming timing windows support exams, learning, or skill growth?',
  },
];

export function AskOraclePanel({
  chart,
  tradition,
  onCallOracle,
  onStreamOracle,
  onSaveToJournal,
}: Props) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [streamingReply, setStreamingReply] = useState<string>('');
  const [lastRes, setLastRes] = useState<OracleReadingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);
  const chartKey = `${chart.input.name}|${chart.input.date}|${chart.input.time}|${chart.input.city}`;

  useEffect(() => {
    setHistory([]);
    setStreamingReply('');
    setLastRes(null);
    setError(null);
  }, [chartKey]);

  useEffect(() => {
    if (history.length > 0 || streamingReply) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [history.length, streamingReply]);

  async function askQuestion(promptText: string) {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const priorHistory = history.slice(-8);
    const withUser = [...history, { role: 'user' as const, content: clean }];
    setHistory(withUser);
    setQuestion('');
    setStreamingReply('');
    setLoading(true);
    setError(null);

    try {
      const payload: Omit<OracleReadingRequest, 'aiConfig'> = {
        mode: 'chat',
        tradition,
        chart,
        question: clean,
        history: priorHistory,
      };
      const res = onStreamOracle
        ? await onStreamOracle(payload, (partial) => {
            setStreamingReply(partial.content);
            setLastRes(partial);
          })
        : await onCallOracle(payload);

      setLastRes(res);
      setStreamingReply('');
      setHistory([...withUser, { role: 'assistant', content: res.content }]);
    } catch (err) {
      setHistory(history);
      setQuestion(clean);
      setStreamingReply('');
      setError(err instanceof Error ? err.message : 'Unable to reach AI Oracle.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="celestial-glass-gold rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#67E8F9]" />
          <div>
            <h3 className="font-display text-sm font-semibold tracking-wider text-white uppercase">
              Ask Astrum Oracle Anything
            </h3>
            <p className="text-[11px] text-[#9BA3B8]">
              Conversational Q&amp;A backed by your birth chart, Dashas, D9/D10, and Numerology
            </p>
          </div>
        </div>
        {history.length > 0 && (
          <div className="flex items-center gap-2">
            {lastRes && !loading && (
              <button
                type="button"
                onClick={() =>
                  onSaveToJournal(
                    'chat',
                    lastRes,
                    `Ask Oracle (${chart.input.name}): ${history[0]?.content.slice(0, 42) ?? 'Q&A'}`,
                  )
                }
                className="cursor-pointer rounded-lg border border-white/20 px-2.5 py-1 text-[11px] text-white hover:border-cyan-400 hover:text-cyan-300"
              >
                Save Answer
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setHistory([]);
                setStreamingReply('');
                setLastRes(null);
                setError(null);
              }}
              aria-label="Clear Q&A history"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#9BA3B8] hover:border-rose-400/50 hover:text-rose-300 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* One-Click Question Chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => askQuestion(q.prompt)}
            className="flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 font-data text-[11px] text-[#67E8F9] transition-colors hover:border-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3" />
            <span>{q.label}</span>
          </button>
        ))}
      </div>

      {/* Thread */}
      {(history.length > 0 || loading) && (
        <div className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-1">
          {history.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-lg border p-3 text-xs ${
                msg.role === 'user'
                  ? 'ml-6 border-white/20 bg-white/10 text-white'
                  : 'mr-2 border-cyan-400/30 bg-black/85 text-[#CBD2E0] sm:mr-4'
              }`}
            >
              <p className="font-data mb-1 text-[10px] font-semibold uppercase text-[#67E8F9]">
                {msg.role === 'user'
                  ? chart.input.name
                  : `Astrum Oracle${lastRes && idx === history.length - 1 ? ` · ${lastRes.modelUsed}` : ''}`}
              </p>
              {msg.role === 'user' ? (
                <p>{msg.content}</p>
              ) : (
                <MarkdownRenderer content={msg.content} />
              )}
            </div>
          ))}

          {loading && (
            <div className="mr-2 rounded-lg border border-cyan-400/30 bg-black/85 p-3 text-xs text-[#CBD2E0] sm:mr-4">
              <p className="font-data mb-1 text-[10px] font-semibold uppercase text-[#67E8F9]">
                Astrum Oracle · {lastRes?.modelUsed || 'Synthesizing...'}
              </p>
              {streamingReply ? (
                <MarkdownRenderer content={streamingReply} />
              ) : (
                <p className="animate-pulse text-[#9BA3B8]">
                  Consulting ephemeris, Dasha timeline &amp; Numerology...
                </p>
              )}
            </div>
          )}
          <div ref={threadEndRef} />
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(question);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything: Should I switch jobs? Marriage timing? Best business path?..."
          aria-label="Ask Astrum Oracle a personal question"
          className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-3.5 text-xs text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-4 font-display text-xs font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{loading ? 'Thinking' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
}
