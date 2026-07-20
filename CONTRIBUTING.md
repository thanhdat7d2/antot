# Contributing to Antot

Thank you for your interest in contributing to **Antot (Ăn Tốt)**!

## Getting Started

1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

## Code Standards

- Use TypeScript with strict typing (`npm run typecheck`).
- Follow existing Next.js App Router conventions (`app/`, `components/`, `lib/`).
- Keep nutrition calculation logic pure and isolated inside `lib/nutrition.ts`.
- Run `npm run build` before opening a pull request to ensure there are no build or type errors.

## Submitting Changes

Open a Pull Request with a clear title, summary of changes, and screenshots for UI updates.
