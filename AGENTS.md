# AGENTS.md

## Project Overview

StudyFlow is a client-side study planner, Pomodoro tracker, and analytics PWA built with Vite, TypeScript, custom reactive state (`src/reactive/`), and `uplot`. All user data is persisted locally in the browser.

## Build, Test & Lint Commands

- `npm run dev`: Start local dev server (`http://localhost:5173/studyFlow/`)
- `npm run check`: Run typecheck, lint, and unit tests (`tsc --noEmit && eslint src && vitest --run`)
- `npm run typecheck`: TypeScript type check (`tsc --noEmit`)
- `npm run lint`: ESLint checks (`eslint src`)
- `npm test`: Run Vitest unit tests (`npm run test -- --run` for single run)
- `npm run build`: Production build (`tsc --noEmit && vite build`, also run by GitHub Pages deploy on `main`)
- `npm run test:e2e`: Playwright E2E tests (run `npm run build` first)
