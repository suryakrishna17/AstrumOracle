import type { AiConfig, BirthInput, JournalEntry } from '../../shared/types';

const PROFILES_KEY = 'astrum_oracle_profiles_v1';
const JOURNAL_KEY = 'astrum_oracle_journal_v1';
const AI_CONFIG_KEY = 'astrum_oracle_ai_config_v1';

export const DEFAULT_PROFILE: BirthInput = {
  id: 'default-demo',
  name: 'Celestial Seeker (Demo)',
  date: '2005-12-17',
  time: '10:16',
  city: 'New Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezoneOffsetHours: 5.5,
  nodeType: 'mean',
};

export function loadProfiles(): BirthInput[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [DEFAULT_PROFILE];
    const parsed = JSON.parse(raw) as BirthInput[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_PROFILE];
  } catch {
    return [DEFAULT_PROFILE];
  }
}

export function saveProfiles(profiles: BirthInput[]): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

export function loadJournal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as JournalEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveJournal(entries: JournalEntry[]): void {
  localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries));
}

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { provider: 'auto' };
    return JSON.parse(raw) as AiConfig;
  } catch {
    return { provider: 'auto' };
  }
}

export function saveAiConfig(config: AiConfig): void {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
}
