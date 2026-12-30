import type {
  ActivePomodoro,
  PersistedState,
  Session,
  Settings,
  Subject,
  Task,
} from './types';
import { CURRENT_SCHEMA_VERSION } from './types';
import { isSafeColor } from './color';

export type ImportResult =
  | { ok: true; state: PersistedState }
  | { ok: false; reason: string };

const SESSION_KINDS = new Set<string>(['work', 'short-break', 'long-break']);
const THEMES = new Set<string>(['system', 'light', 'dark']);
const REDUCED_MOTION_PREFS = new Set<string>(['system', 'on', 'off']);

export function exportJSON(state: PersistedState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImport(json: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, reason: 'Invalid JSON' };
  }
  const error = validatePersistedState(parsed);
  if (error !== null) return { ok: false, reason: error };
  return { ok: true, state: parsed as PersistedState };
}

export function isValidPersistedState(x: unknown): x is PersistedState {
  return validatePersistedState(x) === null;
}

function validatePersistedState(x: unknown): string | null {
  if (!isPlainObject(x)) return 'Unrecognized data shape';
  if (x['schemaVersion'] !== CURRENT_SCHEMA_VERSION) return 'Unsupported schema version';
  if (!Array.isArray(x['subjects']) || !x['subjects'].every(isValidSubject)) {
    return 'Invalid subjects data';
  }
  if (!Array.isArray(x['tasks']) || !x['tasks'].every(isValidTask)) {
    return 'Invalid tasks data';
  }
  if (!Array.isArray(x['sessions']) || !x['sessions'].every(isValidSession)) {
    return 'Invalid sessions data';
  }
  if (!isValidSettings(x['settings'])) {
    return 'Invalid settings data';
  }
  const active = x['active'];
  if (active !== undefined && active !== null && !isValidActivePomodoro(active)) {
    return 'Invalid active timer data';
  }
  return null;
}

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function isNonEmptyString(x: unknown): x is string {
  return typeof x === 'string' && x.length > 0;
}

function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

function isIntInRange(x: unknown, min: number, max: number): x is number {
  return isFiniteNumber(x) && Number.isInteger(x) && x >= min && x <= max;
}

function isValidSessionKind(x: unknown): x is Session['kind'] {
  return typeof x === 'string' && SESSION_KINDS.has(x);
}

function isValidSubject(x: unknown): x is Subject {
  if (!isPlainObject(x)) return false;
  return isNonEmptyString(x['id'])
    && typeof x['name'] === 'string'
    && typeof x['color'] === 'string' && isSafeColor(x['color'])
    && isFiniteNumber(x['createdAt']);
}

function isValidTask(x: unknown): x is Task {
  if (!isPlainObject(x)) return false;
  return isNonEmptyString(x['id'])
    && (x['subjectId'] === null || isNonEmptyString(x['subjectId']))
    && typeof x['title'] === 'string'
    && (x['notes'] === undefined || typeof x['notes'] === 'string')
    && (x['dueAt'] === null || isFiniteNumber(x['dueAt']))
    && (x['completedAt'] === null || isFiniteNumber(x['completedAt']))
    && (x['estimatedMinutes'] === undefined || (isFiniteNumber(x['estimatedMinutes']) && x['estimatedMinutes'] >= 0))
    && isFiniteNumber(x['createdAt']);
}

function isValidSession(x: unknown): x is Session {
  if (!isPlainObject(x)) return false;
  return isNonEmptyString(x['id'])
    && (x['taskId'] === null || isNonEmptyString(x['taskId']))
    && (x['subjectId'] === null || isNonEmptyString(x['subjectId']))
    && isFiniteNumber(x['startedAt'])
    && isFiniteNumber(x['endedAt'])
    && isFiniteNumber(x['durationMs']) && x['durationMs'] >= 0
    && isValidSessionKind(x['kind'])
    && typeof x['completed'] === 'boolean';
}

function isValidSettings(x: unknown): x is Settings {
  if (!isPlainObject(x)) return false;
  if (typeof x['theme'] !== 'string' || !THEMES.has(x['theme'])) return false;
  if (typeof x['reducedMotion'] !== 'string' || !REDUCED_MOTION_PREFS.has(x['reducedMotion'])) return false;
  if (x['weekStartsOn'] !== 0 && x['weekStartsOn'] !== 1) return false;

  const p = x['pomodoro'];
  if (!isPlainObject(p)) return false;
  return isIntInRange(p['workMin'], 1, 120)
    && isIntInRange(p['shortBreakMin'], 1, 60)
    && isIntInRange(p['longBreakMin'], 1, 120)
    && isIntInRange(p['longEvery'], 2, 12);
}

function isValidActivePomodoro(x: unknown): x is ActivePomodoro {
  if (!isPlainObject(x)) return false;
  return (x['taskId'] === null || isNonEmptyString(x['taskId']))
    && (x['subjectId'] === null || isNonEmptyString(x['subjectId']))
    && isValidSessionKind(x['kind'])
    && isFiniteNumber(x['startedAt'])
    && isFiniteNumber(x['plannedDurationMs']) && x['plannedDurationMs'] > 0
    && isFiniteNumber(x['cycleIndex']) && Number.isInteger(x['cycleIndex']) && x['cycleIndex'] >= 0
    && typeof x['paused'] === 'boolean'
    && (x['pausedAt'] === null || isFiniteNumber(x['pausedAt']))
    && isFiniteNumber(x['accumulatedPauseMs']) && x['accumulatedPauseMs'] >= 0;
}
