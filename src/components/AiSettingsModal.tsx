import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, X } from 'lucide-react';
import type { AiConfig } from '../../shared/types';

interface HealthStatus {
  ok: boolean;
  configuredProviders: {
    gemini: boolean;
    openaiCompatible: boolean;
  };
}

interface Props {
  open: boolean;
  config: AiConfig;
  onSave: (next: AiConfig) => void;
  onClose: () => void;
}

export function AiSettingsModal({ open, config, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<AiConfig>(config);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config, open]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: HealthStatus) => setHealth(d))
      .catch(() => setHealth(null));
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
    >
      <div className="celestial-glass-gold w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-start justify-between border-b border-white/10 pb-4">
          <div>
            <h2 id="ai-settings-title" className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
              AI Oracle Engine Settings
            </h2>
            <p className="mt-1 text-xs text-[#A8B0C2]">
              Connect Gemini, OpenAI, OpenRouter, Ollama, or use the built-in Local Celestial Engine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#A8B0C2] transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close AI settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Server Env Status */}
        <div className="mt-4 rounded-xl border border-white/10 bg-[#070A12]/60 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-[#E5C158]">
            <Cpu className="h-4 w-4" />
            <span>Server Environment Status</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[#C7BFA8]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  health?.configuredProviders.gemini ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              Gemini `.env`: {health?.configuredProviders.gemini ? 'Configured' : 'Not set'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  health?.configuredProviders.openaiCompatible ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              OpenAI-Compatible `.env`:{' '}
              {health?.configuredProviders.openaiCompatible ? 'Configured' : 'Not set'}
            </span>
          </div>
        </div>

        {/* Provider Form */}
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#C7BFA8]" htmlFor="ai-provider">
              Provider Mode
            </label>
            <select
              id="ai-provider"
              value={draft.provider}
              onChange={(e) =>
                setDraft({ ...draft, provider: e.target.value as AiConfig['provider'] })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="auto">Auto (Server .env → Local Celestial Fallback)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai-compatible">OpenAI-Compatible (OpenAI / OpenRouter / Ollama)</option>
              <option value="local">Local Celestial Engine Only (Offline)</option>
            </select>
          </div>

          {(draft.provider === 'gemini' || draft.provider === 'openai-compatible') && (
            <>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#C7BFA8]" htmlFor="ai-key">
                  <KeyRound className="h-3.5 w-3.5 text-[#D4AF37]" />
                  API Key (stored locally in your browser)
                </label>
                <input
                  id="ai-key"
                  type="password"
                  value={draft.apiKey ?? ''}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder={
                    draft.provider === 'gemini' ? 'AIza...' : 'sk-... (optional for local Ollama)'
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              {draft.provider === 'openai-compatible' && (
                <div>
                  <label className="block text-xs font-medium text-[#C7BFA8]" htmlFor="ai-baseurl">
                    Base URL
                  </label>
                  <input
                    id="ai-baseurl"
                    type="url"
                    value={draft.baseUrl ?? 'https://api.openai.com/v1'}
                    onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                    placeholder="https://api.openai.com/v1 or http://localhost:11434/v1"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 font-data text-xs text-[#F4F1EA] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C7BFA8]" htmlFor="ai-model">
                  Model Name (optional)
                </label>
                <input
                  id="ai-model"
                  type="text"
                  value={draft.model ?? ''}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder={
                    draft.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090E1B] px-3 font-data text-xs text-[#F4F1EA] placeholder:text-slate-500 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 px-4 text-sm text-[#C7BFA8] transition-colors hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="min-h-[44px] cursor-pointer rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#070A12] transition-colors hover:bg-[#E5C158]"
          >
            Save Engine Settings
          </button>
        </div>
      </div>
    </div>
  );
}
