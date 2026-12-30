import type { RouteName } from './router';

export interface HeaderHandlers {
  startPlanning(): void;
  newTask(): void;
  focusSearch(): void;
}

export function installHeaderActions(
  header: ParentNode,
  handlers: HeaderHandlers,
): () => void {
  const landingStart = header.querySelector<HTMLButtonElement>('#landing-start');
  const quickAdd = header.querySelector<HTMLButtonElement>('#quick-add-task');
  const searchBtn = header.querySelector<HTMLButtonElement>('button[aria-label="Search"]');

  const onStart = (): void => handlers.startPlanning();
  const onQuickAdd = (): void => handlers.newTask();
  const onSearch = (): void => handlers.focusSearch();

  landingStart?.addEventListener('click', onStart);
  quickAdd?.addEventListener('click', onQuickAdd);
  searchBtn?.addEventListener('click', onSearch);

  return () => {
    landingStart?.removeEventListener('click', onStart);
    quickAdd?.removeEventListener('click', onQuickAdd);
    searchBtn?.removeEventListener('click', onSearch);
  };
}

export function syncHeaderActiveLink(header: ParentNode, activeRoute: RouteName): void {
  header.querySelectorAll<HTMLAnchorElement>('.nav-links a[data-route]').forEach(link => {
    const isActive = link.dataset['route'] === activeRoute;
    link.classList.toggle('active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
