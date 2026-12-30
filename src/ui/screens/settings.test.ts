import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderSettings } from './settings';
import { createStore } from '@/domain/store';
import { CURRENT_SCHEMA_VERSION, DEFAULT_SETTINGS, type PersistedState } from '@/domain/types';
import { NEW_KEY } from '@/domain/migrations';
import { signal } from '@/reactive/signal';
import type { Router } from '@/ui/router';

function makeRouter(): Router {
  return { current: signal({ name: 'settings' as const }), navigate: () => {} };
}

function makeState(subjectName: string): PersistedState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [{ id: 's1', name: subjectName, color: '#E34432', createdAt: 1000 }],
    tasks: [],
    sessions: [],
    settings: {
      ...DEFAULT_SETTINGS,
      pomodoro: { ...DEFAULT_SETTINGS.pomodoro },
    },
  };
}

async function importFile(host: HTMLElement, content: string): Promise<void> {
  const input = host.querySelector<HTMLInputElement>('#import-file')!;
  const file = new File([content], 'backup.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await new Promise(resolve => setTimeout(resolve, 20));
}

describe('settings screen import & localStorage quota handling', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<div id="host"></div>';
    vi.restoreAllMocks();
  });

  it('backs up existing data and replaces store on valid import', async () => {
    const host = document.getElementById('host')!;
    const initial = makeState('Initial');
    const incoming = makeState('Imported');
    localStorage.setItem(NEW_KEY, JSON.stringify(initial));

    const store = createStore(initial);
    const dispose = renderSettings(host, store, makeRouter());

    await importFile(host, JSON.stringify(incoming));

    expect(store.subjects()[0]?.name).toBe('Imported');
    const backupKey = Object.keys(localStorage).find(k => k.startsWith('studyflow:backup-'));
    expect(backupKey).toBeDefined();
    expect(document.querySelector('.toast')?.textContent).toBe('Data imported successfully');
    dispose();
  });

  it('completes import gracefully when localStorage backup throws QuotaExceededError', async () => {
    const host = document.getElementById('host')!;
    const initial = makeState('Initial');
    const incoming = makeState('Recovered');
    localStorage.setItem(NEW_KEY, JSON.stringify(initial));

    const store = createStore(initial);
    const dispose = renderSettings(host, store, makeRouter());

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItemSpy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    await importFile(host, JSON.stringify(incoming));

    expect(setItemSpy).toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
    expect(store.subjects()[0]?.name).toBe('Recovered');
    expect(document.querySelector('.toast')?.textContent).toContain('backup skipped');
    dispose();
  });

  it('rejects malformed import JSON without mutating store', async () => {
    const host = document.getElementById('host')!;
    const initial = makeState('KeepMe');
    const store = createStore(initial);
    const dispose = renderSettings(host, store, makeRouter());

    const broken = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      subjects: [],
      tasks: [],
      sessions: [],
      settings: { theme: 'light', reducedMotion: 'system', weekStartsOn: 1 },
    };

    await importFile(host, JSON.stringify(broken));

    expect(store.subjects()[0]?.name).toBe('KeepMe');
    expect(document.querySelector('.toast--error')?.textContent).toContain('Import failed:');
    dispose();
  });
});
