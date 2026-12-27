import type { PassportJourney, SavedItems, ThemeMode } from './types';

const KEYS = {
  saved: 'railpulse:saved:v1',
  passport: 'railpulse:passport:v1',
  theme: 'railpulse:theme:v1',
  mystery: 'railpulse:mystery:v1',
  recent: 'railpulse:recent:v1',
};

export function loadSaved(): SavedItems {
  if (typeof window === 'undefined') return { trains: [], stations: [] };
  try {
    const raw = window.localStorage.getItem(KEYS.saved);
    if (!raw) return { trains: ['22436', '22229'], stations: ['NDLS', 'CSMT'] };
    const parsed = JSON.parse(raw) as Partial<SavedItems>;
    return {
      trains: Array.isArray(parsed.trains) ? parsed.trains : [],
      stations: Array.isArray(parsed.stations) ? parsed.stations : [],
    };
  } catch {
    return { trains: [], stations: [] };
  }
}

export function saveSaved(items: SavedItems): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.saved, JSON.stringify(items));
}

export function loadPassport(): PassportJourney[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEYS.passport);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePassport(list: PassportJourney[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.passport, JSON.stringify(list));
}

export function loadTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const raw = window.localStorage.getItem(KEYS.theme);
  if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  return 'light';
}

export function saveTheme(mode: ThemeMode): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.theme, mode);
}

export function loadRecentQueries(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(KEYS.recent);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentQueries(list: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEYS.recent, JSON.stringify(list.slice(0, 6)));
}
