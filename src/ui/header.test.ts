import { describe, it, expect, beforeEach, vi } from 'vitest';
import { installHeaderActions, syncHeaderActiveLink } from './header';

const HEADER_HTML = `
  <header class="site-header" id="site-header">
    <a href="#home" class="logo" aria-label="StudyFlow home">StudyFlow</a>
    <nav class="nav-links" aria-label="Main navigation">
      <a href="#today" data-route="today">Today</a>
      <a href="#calendar" data-route="calendar">Calendar</a>
      <a href="#subjects" data-route="subjects">Subjects</a>
      <a href="#stats" data-route="stats">Stats</a>
      <a href="#settings" data-route="settings">Settings</a>
    </nav>
    <div class="landing-actions" aria-label="Landing actions">
      <a href="#today" class="btn btn-ghost btn-sm" id="landing-signin">Sign in</a>
      <button class="btn btn-primary btn-sm" id="landing-start" type="button">Start planning</button>
    </div>
    <div class="header-actions" aria-label="Application actions">
      <button class="btn btn-ghost btn-icon" type="button" aria-label="Search"></button>
      <button class="btn btn-primary btn-sm" id="quick-add-task" type="button">Add task</button>
      <span class="avatar" aria-label="Student initials">MS</span>
    </div>
  </header>
`;

describe('installHeaderActions', () => {
  beforeEach(() => {
    document.body.innerHTML = HEADER_HTML;
  });

  it('wires #landing-start, #quick-add-task, and header Search button', () => {
    const header = document.getElementById('site-header')!;
    const startPlanning = vi.fn();
    const newTask = vi.fn();
    const focusSearch = vi.fn();

    const dispose = installHeaderActions(header, { startPlanning, newTask, focusSearch });

    header.querySelector<HTMLButtonElement>('#landing-start')!.click();
    header.querySelector<HTMLButtonElement>('#quick-add-task')!.click();
    header.querySelector<HTMLButtonElement>('button[aria-label="Search"]')!.click();

    expect(startPlanning).toHaveBeenCalledTimes(1);
    expect(newTask).toHaveBeenCalledTimes(1);
    expect(focusSearch).toHaveBeenCalledTimes(1);

    dispose();

    header.querySelector<HTMLButtonElement>('#landing-start')!.click();
    header.querySelector<HTMLButtonElement>('#quick-add-task')!.click();
    header.querySelector<HTMLButtonElement>('button[aria-label="Search"]')!.click();

    expect(startPlanning).toHaveBeenCalledTimes(1);
    expect(newTask).toHaveBeenCalledTimes(1);
    expect(focusSearch).toHaveBeenCalledTimes(1);
  });

  it('syncs active nav link class and aria-current', () => {
    const header = document.getElementById('site-header')!;

    syncHeaderActiveLink(header, 'calendar');
    expect(header.querySelector('a[data-route="calendar"]')?.classList.contains('active')).toBe(true);
    expect(header.querySelector('a[data-route="calendar"]')?.getAttribute('aria-current')).toBe('page');
    expect(header.querySelector('a[data-route="today"]')?.classList.contains('active')).toBe(false);
    expect(header.querySelector('a[data-route="today"]')?.getAttribute('aria-current')).toBeNull();

    syncHeaderActiveLink(header, 'home');
    expect(header.querySelectorAll('.nav-links a.active')).toHaveLength(0);
  });
});
