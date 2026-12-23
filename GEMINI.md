# Dreams - Gemini Context

Read [CONTEXT.md](./CONTEXT.md) for the domain glossary (`Task`, `Job`, `Completed`, `Partial publication`, `Pipeline pause`, `Publication approval`, `Narration`, `Presenter`, `Incident recovery`) and [README.md](./README.md) for setup.

## Overview
Automated short-form video pipeline driven by Google Sheets tasks (`Not Posted`), generating narration/voice (`src/automation/voice/`), visual planning & rendering (`src/automation/visual-planning/`, `src/automation/rendering/`), quality checks (`src/automation/quality/`), human approval gates (`src/automation/approval/`, `supabase/functions/review-approval/`), and multi-platform publishing (YouTube, Instagram, Facebook).

## Key Directories
- `src/automation/`: Core pipeline (`main.ts`, `approval/`, `operations/`, `quality/`, `rendering/`, `sheets/`, `trending/`, `visual-planning/`, `voice/`)
- `moduleMDs/`: Per-module design & specification docs
- `reel-composer/`: Remotion / web composition app
- `tests/`: Unit & integration tests (`approval.test.ts`, `trending.test.ts`, `visual-planning.test.ts`)
- `.github/workflows/`: Scheduled `reel-automation.yml` and `daily-local-support.yml`

## Secrets
- Stored locally in `.env` (gitignored) and GitHub Actions Secrets — never commit API keys.
