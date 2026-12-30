import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/ui/widgets/charts/bar-uplot', () => ({
  mountTasksPerDayBar: () => () => {},
}));
vi.mock('@/ui/widgets/charts/line-uplot', () => ({
  mountWeeklyFocusLine: () => () => {},
}));
import { DEFAULT_SUBJECT_COLOR, isSafeColor, sanitizeColor } from '@/domain/color';
import { escapeHtml } from './sanitize';
import { createStore } from '@/domain/store';
import { CURRENT_SCHEMA_VERSION, DEFAULT_SETTINGS, type PersistedState } from '@/domain/types';
import { renderSubjects } from '@/ui/screens/subjects';
import { renderToday } from '@/ui/screens/today';
import { renderCalendar } from '@/ui/screens/calendar';
import { renderStats } from '@/ui/screens/stats';
import { openTaskModal } from '@/ui/screens/today.modal';
import { renderDonut } from '@/ui/widgets/charts/donut';
import { renderTaskRow } from '@/ui/widgets/task-row';
import { startOfDay } from '@/domain/dates';
import type { Router } from '@/ui/router';
import { signal } from '@/reactive/signal';

function makeRouter(): Router {
  const current = signal({ name: 'today' as const });
  return { current, navigate: () => {} };
}

function makeHostileState(): PersistedState {
  const today = startOfDay(Date.now());
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [
      {
        id: 's1" onclick="window.__xss=1',
        name: '<img src=x onerror="window.__xss=2">Bio',
        color: '#E34432; background:url(javascript:alert(1))',
        createdAt: today,
      },
    ],
    tasks: [
      {
        id: 't1" onmouseover="window.__xss=3',
        subjectId: 's1" onclick="window.__xss=1',
        title: '<script>window.__xss=4</script>Read ch. 1',
        dueAt: today,
        completedAt: null,
        estimatedMinutes: 30,
        createdAt: today,
      },
    ],
    sessions: [
      {
        id: 'sess1',
        taskId: 't1" onmouseover="window.__xss=3',
        subjectId: 's1" onclick="window.__xss=1',
        startedAt: today + 1000,
        endedAt: today + 25 * 60_000 + 1000,
        durationMs: 25 * 60_000,
        kind: 'work',
        completed: true,
      },
    ],
    settings: DEFAULT_SETTINGS,
  };
}

describe('color and HTML sanitization', () => {
  it('accepts valid hex colors and rejects injection payloads', () => {
    expect(isSafeColor('#abc')).toBe(true);
    expect(isSafeColor('#abcd')).toBe(true);
    expect(isSafeColor('#E34432')).toBe(true);
    expect(isSafeColor('#E34432ff')).toBe(true);

    expect(isSafeColor('red')).toBe(false);
    expect(isSafeColor('#E34432; position:fixed')).toBe(false);
    expect(isSafeColor('" onclick="alert(1)')).toBe(false);
    expect(isSafeColor('url(https://evil.test)')).toBe(false);
    expect(sanitizeColor('#E34432; color:red')).toBe(DEFAULT_SUBJECT_COLOR);
    expect(sanitizeColor(' #0F66AE ')).toBe('#0F66AE');
  });

  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<div class="x" data-a='y'>&</div>`)).toBe(
      '&lt;div class=&quot;x&quot; data-a=&#39;y&#39;&gt;&amp;&lt;/div&gt;',
    );
  });
});

describe('UI innerHTML sinks prevent XSS and CSS injection', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="host"></div><div id="modal-root"></div>';
  });

  it('sanitizes subject color and escapes strings in subjects screen', () => {
    const host = document.getElementById('host')!;
    const store = createStore(makeHostileState());
    const dispose = renderSubjects(host, store, makeRouter());

    const card = host.querySelector<HTMLElement>('.subj-card')!;
    expect(card.getAttribute('style')).toBe(`--subject-color:${DEFAULT_SUBJECT_COLOR}`);
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('script')).toBeNull();
    expect(card.querySelector('h3')?.textContent).toBe('<img src=x onerror="window.__xss=2">Bio');
    dispose();
  });

  it('escapes ids and sanitizes colors in today screen', () => {
    const host = document.getElementById('host')!;
    const store = createStore(makeHostileState());
    const dispose = renderToday(host, store, makeRouter());

    const subjBtn = host.querySelector<HTMLButtonElement>('button[data-subject-id]')!;
    expect(subjBtn.getAttribute('onclick')).toBeNull();
    expect(subjBtn.dataset['subjectId']).toBe('s1" onclick="window.__xss=1');
    expect(subjBtn.querySelector<HTMLElement>('.subj-dot')?.getAttribute('style')).toBe(
      `background:${DEFAULT_SUBJECT_COLOR}`,
    );

    const taskRow = host.querySelector<HTMLElement>('.task')!;
    expect(taskRow.getAttribute('onmouseover')).toBeNull();
    expect(taskRow.dataset['taskId']).toBe('t1" onmouseover="window.__xss=3');
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('script')).toBeNull();

    const tag = taskRow.querySelector<HTMLElement>('.task-subj-tag')!;
    expect(tag.getAttribute('style')).not.toContain('javascript:');
    expect(tag.getAttribute('style')).toContain(DEFAULT_SUBJECT_COLOR);
    dispose();
  });

  it('escapes subject id and name in task modal options', () => {
    const store = createStore(makeHostileState());
    openTaskModal({ store });

    const modalRoot = document.getElementById('modal-root')!;
    expect(modalRoot.querySelector('img')).toBeNull();
    const opt = modalRoot.querySelectorAll('option')[1]!;
    expect(opt.value).toBe('s1" onclick="window.__xss=1');
    expect(opt.textContent).toBe('<img src=x onerror="window.__xss=2">Bio');
  });

  it('sanitizes colors and escapes ids in calendar screen', () => {
    const host = document.getElementById('host')!;
    const store = createStore(makeHostileState());
    const dispose = renderCalendar(host, store, makeRouter());

    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('script')).toBeNull();
    const dayTask = host.querySelector<HTMLElement>('.day-task')!;
    expect(dayTask.getAttribute('onmouseover')).toBeNull();
    expect(dayTask.getAttribute('style')).toBe(`--task-color:${DEFAULT_SUBJECT_COLOR}`);
    dispose();
  });

  it('sanitizes colors in donut chart and task-row widget', () => {
    const state = makeHostileState();
    const today = startOfDay(Date.now());
    const donutHtml = renderDonut(state.subjects, state.sessions, today, today + 86_400_000);
    expect(donutHtml).not.toContain('javascript:');
    expect(donutHtml).toContain(`fill="${DEFAULT_SUBJECT_COLOR}"`);
    expect(donutHtml).not.toContain('<img');

    const row = renderTaskRow(state.tasks[0]!, {
      getSubject: () => state.subjects[0],
      onToggle: () => {},
      onDelete: () => {},
    });
    expect(row.querySelector<HTMLElement>('.task-row__pin')?.getAttribute('style')).toBe(
      `background:${DEFAULT_SUBJECT_COLOR}`,
    );
    expect(row.querySelector('script')).toBeNull();
  });

  it('sanitizes colors in stats leaderboard', () => {
    const host = document.getElementById('host')!;
    const store = createStore(makeHostileState());
    const dispose = renderStats(host, store, makeRouter());

    const dot = host.querySelector<HTMLElement>('.leaderboard .dot')!;
    expect(dot.getAttribute('style')).toBe(`background:${DEFAULT_SUBJECT_COLOR}`);
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('.lb__name')?.textContent).toBe('<img src=x onerror="window.__xss=2">Bio');
    dispose();
  });
});
