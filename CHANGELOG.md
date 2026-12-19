# Changelog

All notable project changes are recorded here.

## 0.4.0 - 2026-12-19

### Added

- Vietnamese (`vi`) UI locale end-to-end: full `vi` dictionary in `lib/ui-translations.ts`, three-language `copy(vi, id, en)` across the Reply Agent page, three-branch strings on the Settings page (daily-capacity hint, pillar/composition forms, kill switch), and a `VI` option for pillar/composition language. `vi` is the default `ui_locale`.
- Reply Agent positioning terms per language (`id`/`en`/`vi`) selected by `detectReplyLanguage`, so Vietnamese posts are scored correctly by the reply quality gate; `npm run check:reply-agent` covers both `id` and `vi` cases.
- CI: `npm run check:reply-agent` added to the CI and release workflows, and secret-pattern guards extended with `github_pat_`/`ghp_`/`gho_`/`ghu_`/`ghs_`/`github_token`.
- CI: new `backup-restore-drill` job — builds a sample SQLite DB with `node:sqlite`, runs `scripts/backup.sh`, restores with `RESTORE_CONFIRM=YES scripts/restore.sh` into a temp dir, asserts `PRAGMA integrity_check = ok` plus content match, and a negative test that restore without `RESTORE_CONFIRM` is refused. No real env needed.
- Accessibility: accessible names (`aria-label`, 3 locales) for all icon-only buttons (source check/delete, show/hide token), `aria-hidden` on decorative icons, `htmlFor`+`id` linking every visible label to its input/select in credentials/settings/sidebar language picker, `aria-label`/`aria-labelledby` for placeholder-only and span-labelled controls in sources/settings. Offline axe-core audit (jsdom) run over the real HTML of all 9 pages.
- Release docs: `docs/RELEASE_READINESS.md` updated with the real backup/restore drill results, the accessibility audit results, and the clean-clone acceptance procedure.

### Changed

- De-brand to the `johnlucky102/threads-auto-poster` fork: clone URL, placeholder FUNDING, removal of the orphaned `/api/update` route. The dashboard only displays the installed version; updates stay manual.
- Next.js 16.5.3 with a `tar` override; Hermes Agent >= 0.19 CLI compatibility.

### Security

- SSRF hardening: source URLs whose DNS resolves to private, loopback, link-local, or CGNAT addresses are rejected before fetch (DNS-rebinding guard), in both source-context fetching and the health-check route; health-check fallback now also covers HTTP 406/501.
- Scrubbed a leaked GitHub PAT pattern from tracked example env files; CI secret scanning blocks token patterns in all tracked files.

### Fixed

- `check:reply-agent` regression that skipped relevant Vietnamese posts (`relevance_below_threshold`) and lint warnings for unused imports in the settings page.

## 0.3.5 - 2026-11-05

### Fixed

- Restore publishing after the humanizer gate shipped: the rewrite prompt made the agent explore the humanizer-lint workflow with tools instead of answering, so every post was blocked and nothing published.
- Accept the analyzer's own PASS verdict: it lists advisory findings in `violations` even when it returns PASS, and requiring an empty list blocked every post.
- Cap the humanizer rewrite CLI call to a single turn and keep its stdout when the CLI exits non-zero after printing valid JSON.
- Raise the Hermes readiness-probe timeout from 45s to 180s so a cold model start no longer marks the agent as crashed.

## 0.3.4 - 2026-11-04

### Changed

- Route every unpublished Threads draft through the local humanizer-lint 1.5.1 analyzer before publication.
- Persist the humanized draft at the publish boundary, while leaving posts with an existing Threads ID untouched.

### Fixed

- Block publication when the humanizer analyzer, rewrite, post-quality recheck, or persistence step fails.

- Add the minimum root-post gap control and computed daily-capacity hint to the settings UI.
- Enforce Reply Agent activation safeguards: explicit auto-mode confirmation, active-target requirement, and reply schedule validation.
- Enforce account-positioning and unverified-outcome guards in the shared root-content quality gate.

## 0.3.2 - 2026-10-23

### Fixed

- Align public profile capability probing with the active VPS release.
- Tighten reply drafts and quality gates for concise, topic-grounded, natural replies.

### Security

- Update Next.js and its ESLint config to 16.4.2 to address the published production dependency advisory.

## 0.2.0 - 2026-10-19

### Added

- Dashboard version label and authenticated GitHub release update notification.
- Manual upgrade instructions; the application does not self-replace running files.

## 0.1.0 - 2026-10-18

### Added

- Open-source self-hosting baseline with Apache-2.0 licensing.
- Configurable scheduler capacity, dynamic pillars/compositions, bilingual content, source registry import/export/health, password-only admin auth, Docker persistence, and SQLite backup/restore.
- CI and tagged release workflows with secret guards and production dependency audit.

### Security

- Added security headers, SSRF-safe public source URL validation, same-origin checks, login rate limiting, and secret/runtime exclusion rules.

## Release policy

Use semantic version tags (`vMAJOR.MINOR.PATCH`). Keep release notes focused on user-visible changes, migrations, security fixes, and verification results.
