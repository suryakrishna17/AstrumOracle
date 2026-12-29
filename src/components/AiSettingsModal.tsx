import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, X } from 'lucide-react';
import type { AiConfig } from '../../shared/types';

interface HealthStatus {
  ok: boolean;
  configuredProviders: {
    gemini: boolean;
    openaiCompatible: boolean;
    workersAi?: boolean;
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
    >
      <div className="celestial-glass-gold max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl p-5 sm:p-6">
        <div className="flex items-start justify-between border-b border-white/15 pb-4">
          <div>
            <h2 id="ai-settings-title" className="font-display text-lg font-semibold tracking-wider text-white uppercase">
              AI Oracle Engine Settings
            </h2>
            <p className="mt-1 text-xs text-[#A3ACBE]">
              Connect Groq, Gemini, OpenAI, OpenRouter, Ollama, or use Cloudflare Workers AI.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#A3ACBE] transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Close AI settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Server Env Status */}
        <div className="mt-4 rounded-lg border border-white/15 bg-black/80 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-[#67E8F9]">
            <Cpu className="h-4 w-4" />
            <span>Server Environment Status</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-[#C7CDD8]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  health?.configuredProviders.gemini ? 'text-cyan-400' : 'text-slate-500'
                }`}
              />
              Gemini `.env`: {health?.configuredProviders.gemini ? 'Configured' : 'Not set'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  health?.configuredProviders.openaiCompatible ? 'text-cyan-400' : 'text-slate-500'
                }`}
              />
              OpenAI-Compatible `.env`:{' '}
              {health?.configuredProviders.openaiCompatible ? 'Configured' : 'Not set'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  health?.configuredProviders.workersAi ? 'text-cyan-400' : 'text-slate-500'
                }`}
              />
              Cloudflare Workers AI: {health?.configuredProviders.workersAi ? 'Active (Edge)' : 'Local only'}
            </span>
          </div>
        </div>

        {/* Provider Form */}
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#C7CDD8]" htmlFor="ai-provider">
              Provider Mode
            </label>
            <select
              id="ai-provider"
              value={draft.provider}
              onChange={(e) =>
                setDraft({ ...draft, provider: e.target.value as AiConfig['provider'] })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white focus:border-[#22D3EE] focus:outline-none"
            >
              <option value="auto">Auto (Env Key → Cloudflare Workers AI → Local Fallback)</option>
              <option value="workers-ai">Cloudflare Workers AI (Gemma 4 Edge Model)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai-compatible">OpenAI-Compatible (Groq / OpenAI / OpenRouter / Ollama)</option>
              <option value="local">Local Celestial Engine Only (Offline)</option>
            </select>
          </div>

          {(draft.provider === 'gemini' || draft.provider === 'openai-compatible') && (
            <>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#C7CDD8]" htmlFor="ai-key">
                  <KeyRound className="h-3.5 w-3.5 text-[#67E8F9]" />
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
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              {draft.provider === 'openai-compatible' && (
                <>
                  <div>
                    <span className="block text-[11px] font-medium text-[#A3ACBE]">
                      Quick Endpoint Presets
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[
                        {
                          label: 'Groq',
                          baseUrl: 'https://api.groq.com/openai/v1',
                          model: 'openai/gpt-oss-120b',
                        },
                        {
                          label: 'OpenAI',
                          baseUrl: 'https://api.openai.com/v1',
                          model: 'gpt-4o-mini',
                        },
                        {
                          label: 'OpenRouter',
                          baseUrl: 'https://openrouter.ai/api/v1',
                          model: 'google/gemini-2.5-flash',
                        },
                        {
                          label: 'Ollama (Local)',
                          baseUrl: 'http://localhost:11434/v1',
                          model: 'llama3.2',
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              baseUrl: preset.baseUrl,
                              model: preset.model,
                            })
                          }
                          className={`min-h-[32px] cursor-pointer rounded-md border px-2.5 font-data text-[11px] transition-colors ${
                            draft.baseUrl === preset.baseUrl
                              ? 'border-cyan-400/60 bg-cyan-500/20 text-[#67E8F9]'
                              : 'border-white/15 bg-black/75 text-[#CBD2E0] hover:border-white/40 hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#C7CDD8]" htmlFor="ai-baseurl">
                      Base URL
                    </label>
                    <input
                      id="ai-baseurl"
                      type="url"
                      value={draft.baseUrl ?? 'https://api.openai.com/v1'}
                      onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                      placeholder="https://api.groq.com/openai/v1 or https://api.openai.com/v1"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 font-data text-xs text-white focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C7CDD8]" htmlFor="ai-model">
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
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/20 bg-black px-3 font-data text-xs text-white placeholder:text-slate-500 focus:border-[#22D3EE] focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-white/15 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] cursor-pointer rounded-lg border border-white/20 px-4 text-sm text-[#C7CDD8] transition-colors hover:bg-white/10 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="min-h-[44px] cursor-pointer rounded-lg bg-white px-5 font-display text-xs font-bold tracking-wider text-black uppercase transition-colors hover:bg-cyan-300"
          >
            Save Engine Settings
          </button>
        </div>
      </div>
    </div>
  );
}
