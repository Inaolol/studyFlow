import { describe, it, expect } from 'vitest';
import { exportJSON, parseImport } from './io';
import { CURRENT_SCHEMA_VERSION, DEFAULT_SETTINGS, type PersistedState } from './types';

function validState(overrides: Partial<PersistedState> = {}): PersistedState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [{ id: 's1', name: 'Calculus', color: '#E34432', createdAt: 1000 }],
    tasks: [
      {
        id: 't1',
        subjectId: 's1',
        title: 'Problem set 1',
        notes: 'Odd problems only',
        dueAt: 1_700_000_000_000,
        completedAt: null,
        estimatedMinutes: 45,
        createdAt: 1000,
      },
    ],
    sessions: [
      {
        id: 'sess1',
        taskId: 't1',
        subjectId: 's1',
        startedAt: 1000,
        endedAt: 25 * 60_000 + 1000,
        durationMs: 25 * 60_000,
        kind: 'work',
        completed: true,
      },
    ],
    settings: {
      ...DEFAULT_SETTINGS,
      pomodoro: { ...DEFAULT_SETTINGS.pomodoro },
    },
    ...overrides,
  };
}

describe('exportJSON / parseImport', () => {
  it('round-trips a full valid state through JSON', () => {
    const state = validState({
      active: {
        taskId: 't1',
        subjectId: 's1',
        kind: 'work',
        startedAt: 1000,
        plannedDurationMs: 25 * 60_000,
        cycleIndex: 0,
        paused: false,
        pausedAt: null,
        accumulatedPauseMs: 0,
      },
    });
    const json = exportJSON(state);
    const result = parseImport(json);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state).toEqual(state);
  });

  it('accepts 3-digit, 4-digit, 6-digit, and 8-digit hex colors', () => {
    const state = validState({
      subjects: [
        { id: 's1', name: 'A', color: '#000', createdAt: 1 },
        { id: 's2', name: 'B', color: '#0f0a', createdAt: 2 },
        { id: 's3', name: 'C', color: '#E34432', createdAt: 3 },
        { id: 's4', name: 'D', color: '#E34432cc', createdAt: 4 },
      ],
    });
    const result = parseImport(exportJSON(state));
    expect(result.ok).toBe(true);
  });

  it('rejects malformed JSON and non-object roots', () => {
    expect(parseImport('{not json').ok).toBe(false);
    expect(parseImport('[]').ok).toBe(false);
    expect(parseImport('null').ok).toBe(false);
    expect(parseImport('"hello"').ok).toBe(false);
  });

  it('rejects unsupported schema versions', () => {
    const bad = { ...validState(), schemaVersion: 999 };
    expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
  });

  describe('settings validation', () => {
    it('rejects missing settings.pomodoro', () => {
      const bad = {
        ...validState(),
        settings: { theme: 'light', reducedMotion: 'system', weekStartsOn: 1 },
      };
      expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
    });

    it('rejects malformed or out-of-range pomodoro durations', () => {
      const base = validState();
      const cases = [
        { ...base.settings.pomodoro, workMin: 0 },
        { ...base.settings.pomodoro, workMin: 121 },
        { ...base.settings.pomodoro, workMin: 25.5 },
        { ...base.settings.pomodoro, shortBreakMin: -1 },
        { ...base.settings.pomodoro, shortBreakMin: 61 },
        { ...base.settings.pomodoro, longBreakMin: '15' },
        { ...base.settings.pomodoro, longEvery: 1 },
        { ...base.settings.pomodoro, longEvery: 13 },
      ];
      for (const pomodoro of cases) {
        const bad = { ...base, settings: { ...base.settings, pomodoro } };
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });

    it('rejects invalid theme, reducedMotion, or weekStartsOn', () => {
      const base = validState();
      expect(parseImport(JSON.stringify({ ...base, settings: { ...base.settings, theme: 'neon' } })).ok).toBe(false);
      expect(parseImport(JSON.stringify({ ...base, settings: { ...base.settings, reducedMotion: 'maybe' } })).ok).toBe(false);
      expect(parseImport(JSON.stringify({ ...base, settings: { ...base.settings, weekStartsOn: 2 } })).ok).toBe(false);
    });
  });

  describe('subjects validation', () => {
    it('rejects unsafe CSS/HTML colors in subjects', () => {
      const unsafeColors = [
        'red; background: url(https://evil.test)',
        '" onclick="alert(1)',
        'javascript:alert(1)',
        '#12345',
        '#gggggg',
        '',
      ];
      for (const color of unsafeColors) {
        const bad = validState({
          subjects: [{ id: 's1', name: 'A', color, createdAt: 1 }],
        });
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });

    it('rejects subjects with missing or wrong-typed fields', () => {
      const cases = [
        null,
        { id: '', name: 'A', color: '#000', createdAt: 1 },
        { id: 's1', name: 123, color: '#000', createdAt: 1 },
        { id: 's1', name: 'A', color: '#000', createdAt: '1' },
      ];
      for (const subject of cases) {
        const bad = { ...validState(), subjects: [subject] };
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });
  });

  describe('tasks validation', () => {
    it('rejects malformed task entries', () => {
      const validTask = validState().tasks[0]!;
      const cases = [
        null,
        { ...validTask, id: '' },
        { ...validTask, subjectId: '' },
        { ...validTask, title: 42 },
        { ...validTask, notes: 42 },
        { ...validTask, dueAt: 'tomorrow' },
        { ...validTask, completedAt: false },
        { ...validTask, estimatedMinutes: -5 },
        { ...validTask, createdAt: undefined },
      ];
      for (const task of cases) {
        const bad = { ...validState(), tasks: [task] };
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });
  });

  describe('sessions validation', () => {
    it('rejects malformed session entries', () => {
      const validSession = validState().sessions[0]!;
      const cases = [
        null,
        { ...validSession, id: '' },
        { ...validSession, kind: 'nap' },
        { ...validSession, durationMs: -10 },
        { ...validSession, completed: 'yes' },
        { ...validSession, startedAt: 'now' },
      ];
      for (const session of cases) {
        const bad = { ...validState(), sessions: [session] };
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });
  });

  describe('active pomodoro validation', () => {
    it('rejects malformed active pomodoro objects', () => {
      const base = validState();
      const validActive = {
        taskId: 't1',
        subjectId: 's1',
        kind: 'work',
        startedAt: 1000,
        plannedDurationMs: 60_000,
        cycleIndex: 0,
        paused: false,
        pausedAt: null,
        accumulatedPauseMs: 0,
      };
      const cases = [
        'running',
        { ...validActive, kind: 'invalid' },
        { ...validActive, plannedDurationMs: 0 },
        { ...validActive, cycleIndex: -1 },
        { ...validActive, paused: 'no' },
        { ...validActive, accumulatedPauseMs: -1 },
      ];
      for (const active of cases) {
        const bad = { ...base, active };
        expect(parseImport(JSON.stringify(bad)).ok).toBe(false);
      }
    });
  });
});
