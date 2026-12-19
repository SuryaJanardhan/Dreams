# Dreams

> **3 reels a day. Zero manual editing. Zero blind auto-posting.**
> Live studio & review UI: [suryajanardhan.github.io/Dreams](https://suryajanardhan.github.io/Dreams/)

Dreams turns either a curated Google Sheet row or a live trending GitHub/Hacker News engineering breakthrough into a **1080x1920, 60 fps** vertical explainer reel with an expressive Indian English male voice, word-synced captions, deterministic SVG motion, and a two-step human approval gate before anything touches YouTube, Instagram, or Facebook.

---

## The Daily Rhythm (IST)

| Run | UTC Cron | IST Window | Topic Source |
| :--- | :--- | :--- | :--- |
| **Morning** | `0 2 * * *` | **7:30 AM** (finishes ~8:00 AM) | Next `Not Posted` row in Google Sheets |
| **Afternoon** | `0 9 * * *` | **2:30 PM** (finishes ~3:00 PM) | **Live Trend Radar** (GitHub high-velocity repos + HN front page, filtered & AI-validated) |
| **Evening** | `0 15 * * *` | **8:30 PM** (finishes ~9:00 PM) | Next `Not Posted` row in Google Sheets |

---

## Inside a Single Run

```
  [07:30 / 20:30 IST] Sheet Queue (Not Posted) ──┐
                                                 ├──▶ [Gate] Not paused & no active job
  [14:30 IST] Trend Radar (GitHub + HN + AI) ────┘
                                                        │
                                                        ▼
  Research & Script ──▶ VisualStory (Anchor Continuity + @thesuryaexe + Top Concept Title)
                                                        │
                                                        ▼
  Gemini 2.5 Flash TTS ("Orus" Indian Male, 0.99x, Multi-Key Rotation; Halts on Failure)
                                                        │
                                                        ▼
  AssemblyAI Word Timestamps ──▶ Playwright 1080p60 + FFmpeg (-16 LUFS)
                                                        │
                                                        ▼
  Quality Gate (Deterministic Checks + 360x640 8-Frame Vision Judge + Repair)
                                                        │
                                                        ▼
  Supabase Staging + Email ──▶ Hosted Review Page (GitHub Pages + Edge Function)
                                                        │
                                        ┌───────────────┴───────────────┐
                                   [Approve]                        [Reject]
                                        │                               │
                          "Confirmed, will be posting"       Cleanup + Sheet Update
                                        │                    (Zero Social Uploads)
                                        ▼
                        YouTube + Instagram + Facebook
```

---

## Design Guarantees

* **No robotic voice fallback:** Narration runs exclusively on **Gemini 2.5 Flash TTS** (`Orus`) rotating across all configured Gemini API keys. If every key fails, the run halts cleanly and emails a diagnostic instead of shipping synthetic speech.
* **Spatial continuity over slide-cuts:** Storyboard compilation keeps structural anchor nodes across scene switches, renders a persistent top concept banner, and stamps the `@thesuryaexe` watermark on every frame.
* **Trend radar with teeth:** The afternoon slot pulls live high-velocity GitHub repos and Hacker News stories, strips trivial/beginner/duplicate topics deterministically, and requires grounded URLs plus AI architectural-depth validation before seeding.
* **Two-step human gate:** Review emails open a static page on GitHub Pages that verifies a single-use SHA-256 token against the `review-approval` Supabase Edge Function, preventing email link scanners from triggering uploads. Approving sends an immediate `"Confirmed, will be posting"` email before publishing starts.
* **Circuit breaker:** Any terminal stage failure preserves partial links, sets `PAUSED` in `AutomationControl`, cleans temporary workspaces, and emails the exact failing stage.

---

## Workflows & Operations

| Workflow | Trigger | Purpose |
| :--- | :--- | :--- |
| [reel-automation.yml](.github/workflows/reel-automation.yml) | `0 2,9,15 * * *`, `workflow_dispatch`, `repository_dispatch` | Processes approvals/rejections, seeds afternoon trends, generates reels, and publishes after confirmation. |
| [verify.yml](.github/workflows/verify.yml) | Push & PR | Runs `check:migration`, `typecheck`, `test`, `build`, `syntax`, and Playwright `smoke`. |
| [pages.yml](.github/workflows/pages.yml) | Push to `main`, `workflow_dispatch` | Deploys `reel-composer` and the hosted `review.html` gate to GitHub Pages. |
| [credential-diagnostics.yml](.github/workflows/credential-diagnostics.yml) | `workflow_dispatch` | Validates provider tokens, Supabase, and SMTP without publishing. |

Manual `workflow_dispatch` options on `reel-automation.yml`:
* **Operations:** `production`, `resume_retry`, `reset_sheet_drafts`, `social_inventory`, `facebook_rebrand_hide`, `youtube_rebrand_unlist`
* **Topic mode (`production`):** `sheet` or `trending`

---

## Local Setup & Checks

Requires **Node 22+**, **FFmpeg**, and **Playwright Chromium**.

```bash
PUPPETEER_SKIP_DOWNLOAD=true npm ci
npm ci --prefix reel-composer
npx playwright install chromium

npm run check:migration   # Zero explicit `any` across all TS inputs
npm run typecheck         # Automation, legacy, and reel-composer
npm test                  # Full unit & rendering integration suite
npm run build             # Emits automation, legacy, and Vite bundle
npm run syntax            # Syntax-checks emitted JS
npm run smoke             # End-to-end studio smoke test
```

---

## Docs Map

| Guide | Focus |
| :--- | :--- |
| [CONTEXT.md](CONTEXT.md) | Domain glossary & state definitions |
| [MAIN_VISUAL_PIPELINE_PLAN.md](docs/MAIN_VISUAL_PIPELINE_PLAN.md) | Visual story schema, layout rules, and scene transitions |
| [IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | Module boundaries and runtime contracts |
| [APPROVAL_GATE.md](docs/APPROVAL_GATE.md) | Supabase staging, token hashing, and dispatch flow |
| [MANUAL_RECOVERY.md](docs/MANUAL_RECOVERY.md) | Clearing `PAUSED` states and recovering failed rows |
| [DECISIONS.md](docs/DECISIONS.md) | Architectural trade-offs and constraints |
| [PROJECT_MAP.md](docs/PROJECT_MAP.md) | File inventory across `src/` and `reel-composer/` |
