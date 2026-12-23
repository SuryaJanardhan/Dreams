---
trigger: always_on
---

# Git Commit Without Push

- For every meaningful medium-level change (for example, completing a feature slice, bug fix, refactor step, workflow update, or cohesive documentation update), create a local `git commit` before moving on to the next unrelated change.
- **Do not run `git push`.** Leave all commits local for the user to review and push manually, unless the user explicitly asks to push in that turn.
- Work on feature branches when making refactors or non-trivial changes (see `MODULE_REFACTOR_PLAN.md`); never push directly to `main`.
- Before committing:
  - Inspect `git status` and `git diff` so unrelated files, secrets, or generated artifacts (`output/`, temp files, etc.) are not staged.
  - Run the relevant checks for the scope of the change:
    - Documentation-only changes: `git diff --check`
    - Code changes (matching `.github/workflows/verify.yml` and `package.json`): `npm run check:migration`, `npm run typecheck`, `npm test`, `npm run build`, `npm run syntax`, and `npm run smoke` (or the smallest focused subset when appropriate for an intermediate commit, noting what was skipped).
- Use concise conventional commit messages scoped to the area changed, matching repository history:
  - `feat(trending): ...`
  - `fix(sheets): ...`
  - `docs(readme): ...`
  - `ci: ...`
  - `refactor(<module>): ...`
- Do not bundle unrelated changes into one commit, and do not commit trivial typo-only intermediate edits on their own—group them with the meaningful change they belong to.
- Respect the repository's existing working rules: keep changes within the active module and direct callers, avoid explicit `any` (`npm run check:migration`), and preserve the approval gate and pipeline invariants described in `CONTEXT.md`, `README.md`, and `docs/IMPLEMENTATION.md`.
