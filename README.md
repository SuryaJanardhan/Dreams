# Dreams

A Google Sheet row walks into GitHub Actions and walks out as a 1080x1920, 60 fps technical reel, complete with Indian English narration, word-synced captions, deterministic SVG motion, and a human-in-the-loop approval gate before a single frame touches YouTube, Instagram, or Facebook.

Live studio & command centre UI: [suryajanardhan.github.io/Dreams](https://suryajanardhan.github.io/Dreams/)

## How a Row Becomes a Reel

```mermaid
flowchart LR
    A["Google Sheet (Not Posted)"] --> B["Research & Script (Groq / Cloudflare)"]
    B --> C["VisualStory + Typed SVG Scenes"]
    C --> D["Voice (edge-tts en-IN-NeerjaExpressiveNeural -> Gemini Flash fallback)"]
    D --> E["Playwright 1080x1920@60fps + FFmpeg"]
    E --> F["Quality Gate (LUFS, occupancy, visual judge)"]
    F --> G["Supabase Staging + Email Review"]
    G -->|"Confirm approval"| H["YouTube + Instagram + Facebook"]
```

No browser screen-recording, no generated executable scene code, and no blind auto-posting. Everything is typed, rendered frame-by-frame, loudness-normalized (`-16 LUFS`), and held behind a single-use approval token.

## Workflows & Schedule

| Workflow | Trigger | What it does |
| :--- | :--- | :--- |
| [reel-automation.yml](.github/workflows/reel-automation.yml) | `0 2,14 * * *` (7:30 AM / 7:30 PM IST), `workflow_dispatch`, `repository_dispatch` | Processes pending approvals, generates one reel, and emails review links around 8:00 AM / 8:00 PM IST. |
| [verify.yml](.github/workflows/verify.yml) | Push & PR | Runs `check:migration`, `typecheck`, `test`, `build`, `syntax`, and Playwright `smoke`. |
| [pages.yml](.github/workflows/pages.yml) | Push to `main`, `workflow_dispatch` | Builds `reel-composer` and deploys it to GitHub Pages. |
| [credential-diagnostics.yml](.github/workflows/credential-diagnostics.yml) | `workflow_dispatch` | Validates provider tokens and SMTP/Supabase connectivity without publishing. |

Manual `workflow_dispatch` operations on `reel-automation.yml`: `production`, `resume_retry`, `reset_sheet_drafts`, `social_inventory`, `facebook_rebrand_hide`, `youtube_rebrand_unlist`.

## Architecture Choices

* **Voice first, frames follow:** Narration duration drives caption timing, beat transitions, and total frame count. Primary synthesis uses `edge-tts` (`en-IN-NeerjaExpressiveNeural` at `-3%` rate) with automatic fallback to `gemini-2.5-flash-preview-tts` (`src/automation/voice/`). The older CPU Voicebox (`Qwen3-TTS-12Hz-1.7B-Base`) flow remains preserved in comments.
* **Deterministic visual engine:** AI writes a typed `VisualStory` plan; trusted TypeScript in `src/automation/rendering/` interpolates persistent SVG/HTML objects, curved data transfers, layout reflow, and camera framing at exact 60 fps timestamps.
* **Two-step human gate:** Review emails deliver a signed `/storage/v1/object/sign/...` video preview and single-use SHA-256 token links (`72h` TTL). Email link scanners cannot accidentally publish because the Supabase `review-approval` Edge Function requires an explicit confirmation click before dispatching `approval-decision`.
* **Circuit breaker over silent retries:** Any failure preserves partial links, sets `PAUSED` in `AutomationControl`, cleans temporary workspaces, and emails a diagnostic summary. Clear `PAUSED` (or run `resume_retry`) after fixing the root cause.

## Local Setup & Verification

Requires **Node 22+**, **FFmpeg**, and **Playwright Chromium**.

```bash
PUPPETEER_SKIP_DOWNLOAD=true npm ci
npm ci --prefix reel-composer
npx playwright install chromium

npm run check:migration   # Zero explicit `any` across 237 TS inputs
npm run typecheck         # Automation, legacy, and reel-composer
npm test                  # 82 unit & rendering integration tests
npm run build             # Emits automation, legacy, and Vite bundle
npm run syntax            # Syntax-checks emitted JS
npm run smoke             # End-to-end server + Playwright studio smoke
```

## Documentation Map

| Guide | Focus |
| :--- | :--- |
| [MAIN_VISUAL_PIPELINE_PLAN.md](docs/MAIN_VISUAL_PIPELINE_PLAN.md) | Visual story schema, layout rules, and scene transitions |
| [IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | Module boundaries and runtime contracts |
| [APPROVAL_GATE.md](docs/APPROVAL_GATE.md) | Supabase staging, token hashing, and dispatch flow |
| [MANUAL_RECOVERY.md](docs/MANUAL_RECOVERY.md) | Handling `PAUSED` states and failed rows safely |
| [DECISIONS.md](docs/DECISIONS.md) | Architectural trade-offs and constraints |
| [PROJECT_MAP.md](docs/PROJECT_MAP.md) | Full file inventory across `src/` and `reel-composer/` |
