# Issues & Plan — Threads Control (working tree 2026-12-19)

Nguồn collect: GitHub issues/PRs của `yanstd888/threads-auto-poster` (hiện **0 issue open**, PR đã merge: #2, #5, #7, #15 — các fix đã nằm trong v0.3.5/HEAD), cộng với chạy toàn bộ check của project và review diff working tree (bản Việt hóa + de-brand + vá bảo mật chưa commit).

## 0. Trạng thái check hiện tại

| Check | Kết quả |
|---|---|
| `npx tsc --noEmit` | ✅ PASS |
| `npm run build` | ✅ PASS (BUILD_EXIT:0) |
| `npx tsx check-content-and-schedule.ts` | ✅ PASS (2 gate PASS) |
| `npm run lint` | ⚠️ 0 error, **3 warnings** (unused imports) |
| `npm run check:reply-agent` | ❌ **FAIL** — `evaluateReplyPost(...).skipped === true` ở `scripts/check-reply-agent.ts:85` (score 58 < threshold 80) |

So với HEAD (git stash kiểm chứng): `check:reply-agent` **PASS** ở HEAD → đây là regression do working tree gây ra.

## 1. Danh sách issue

| ID | Severity | Issue | Root cause | File liên quan |
|---|---|---|---|---|
| I1 | **P0 security** | Token GitHub PAT thật (`github_pat_...`) bị hard-code vào `.env.example` (file **được track**). `.env.local` là gitignored nhưng `.env.example` đã có diff sẵn để commit → nguy cơ leak public nếu push. | Copy nhầm token thật vào file example khi thêm feature `GITHUB_TOKEN`. | `.env.example` (đã scrub về placeholder), `.env.local` |
| I2 | **P1 regression** | `check:reply-agent` FAIL: post Indonesia hợp lệ (`website`, `UMKM`…) bị `skipped` với `relevance_below_threshold:80` (score 58). | `ACCOUNT_POSITIONING` đổi sang tiếng Việt ("Công cụ tự động lên lịch…") nhưng `POSITIONING_TERMS` ở `lib/reply-candidates.ts` chỉ có keyword id/en (`umkm website ai automation…`) → `positioningTerms = []` → `contextScore = 0` cho **mọi** post (mất tới 35 điểm). Ở HEAD chuỗi Indonesia có `website/umkm` → context 24 → score 82 ≥ 80. | `lib/brand-links.ts`, `lib/reply-candidates.ts`, `scripts/check-reply-agent.ts` |
| I3 | P2 lint | 3 warnings `no-unused-vars`: `ExternalLink`, `Globe2`, `Image` ở settings page (thừa sau khi gỡ khối "official links"). | Gỡ UI nhưng chưa gỡ import. | `app/dashboard/settings/page.tsx` |
| I4 | P2 security (còn sót) | `isSafeSourceUrl` nay chặn IP literal tốt, nhưng **DNS-rebinding** vẫn mở: domain public resolve về IP private lúc fetch (đã ghi chú trong comment của hàm). | Chỉ kiểm tra hostname ở tầng sync; chưa kiểm tra địa chỉ IP lúc resolve. | `lib/source-url.ts`, `lib/source-context.ts`, `app/api/sources/route.ts` (`checkSource`) |
| I5 | P3 health-check | `checkSource` fallback GET-range khi HEAD trả 400/403/405/406/501 — đúng hướng nhưng thiếu test cho 406/501; cần đảm bảo không misclassify. | Mở rộng điều kiện fallback. | `app/api/sources/route.ts`, `check-content-and-schedule.ts` |
| I6 | P3 product | `humanizer-lint` map `vi → en` (analyzer chưa hỗ trợ vi) — heuristic, có thể chấm điểm sai với bài Việt. | Hạn chế của gói humanizer-lint 1.5.1. | `lib/humanizer-lint.ts` |
| I7 | P3 de-brand còn sót | `.github/FUNDING.yml` vẫn `yanstd888`; README còn link project site `yanstd888.github.io` + clone URL gốc; route `/api/update` vẫn tồn tại nhưng không còn được UI gọi (update-check đã tắt). | De-brand mới một phần. | `.github/FUNDING.yml`, `README.md`, `app/api/update/route.ts`, `app/dashboard/layout.tsx` |
| I8 | P3 hygiene | Working tree: ~30 file modified + xoá `site/`, `deploy-pages.yml`, 2 script build site; thêm `.tmp-drafts/`, `scripts/*.tmp.mjs` untracked; toàn bộ chỉ có 1 commit. | Làm việc dồn từ nhiều session. | toàn bộ working tree |

## 2. Plan fix triệt để

### Đợt 1 — Security & regression (làm ngay)
1. **I1**: ✅ Đã scrub `.env.example` về `GITHUB_TOKEN=ghp_replace_with_your_own_token`. **Việc của bạn**: revoke token `github_pat_11BJ7...` tại https://github.com/settings/tokens (token này từng nằm trong file tracked — coi như đã leak), rồi tạo token mới chỉ để trong `.env.local`. Thêm rule secret-scan (gitleaks/trufflehog) vào CI để chặn pattern `github_pat_` trong mọi file tracked kể cả `.env.example`.
2. **I2** (fix triệt để, không vá chắp vá): biến `POSITIONING_TERMS` thành map theo ngôn ngữ: giữ `POSITIONING_TERMS_ID/EN` hiện tại, thêm `POSITIONING_TERMS_VI` (ví dụ: `công cụ, tự động, lên lịch, đăng bài, nội dung, threads, tài khoản, nội dung`…) và chọn bộ theo `detectReplyLanguage(post.text)`; đồng thời cân bằng lại `contextScore` để một post liên quan không bị rớt chỉ vì positioning ngôn ngữ khác. Mở rộng `scripts/check-reply-agent.ts` thêm case post tiếng Việt liên quan (phải `skipped=false`, score ≥ 80) và case unrelated tiếng Việt (phải `skipped=true`). Acceptance: `npm run check:reply-agent` PASS cả case id lẫn vi.
3. **I3**: xoá 3 import thừa ở `app/dashboard/settings/page.tsx`. Acceptance: `npx eslint .` không còn warning.

### Đợt 2 — Security triệt để & hygiene
4. **I4**: thêm lớp kiểm tra async trước fetch: `assertResolvesToPublicIp(url)` dùng `dns.lookup(host, { all: true })`, reject nếu có IP nào thuộc private/loopback/link-local/CGNAT (dùng `isIP` + dải như ở `isSafeSourceUrl`). Áp dụng ở cả `fetchCurrentSourceContext` (`lib/source-context.ts`) và `checkSource` (`app/api/sources/route.ts`). Thêm test unit cho domain resolve về 127.0.0.1 (mock dns.lookup).
5. **I5**: bổ sung assertion cho 406/501 vào `check-content-and-schedule.ts`.
6. **I7**: dọn de-brand: `FUNDING.yml` về placeholder, README bỏ link project site + đổi clone URL theo repo của bạn (hoặc để generic), xoá hoặc giữ có chủ đích `/api/update` (khuyến nghị xoá route + xoá `lib/update-check.ts` nếu không còn chỗ nào gọi), dọn `.tmp-drafts/` và `scripts/*.tmp.mjs` (gitignore hoặc xoá).
7. **I8**: tách working tree thành các commit logic: (a) deps bump Next 16.5.3 + override tar, (b) SSRF hardening + source health fallback, (c) Hermes >=0.19 CLI compat, (d) Việt hóa UI/content (vi locale, prompt vi, i18n), (e) de-brand, (f) fix I2/I3. Không commit `.env.local`, `data/`, `.tmp-drafts/`.

### Đợt 3 — Verify
8. Chạy full gate: `npx tsc --noEmit`, `npm run lint`, `npx tsx check-content-and-schedule.ts`, `npm run check:reply-agent`, `npm run build` — tất cả PASS trước khi commit.

## 3. Design plan cho các task sắp tới

Hướng hiện tại của working tree là biến app thành **standalone tiếng Việt ("Threads Control")**: vi locale cho UI/content, prompt Hermes vi, gỡ branding gốc, tắt update-check, vá SSRF/Hermes 0.19. Các task sắp tới bám theo `docs/OPEN_SOURCE_PLAN.md` (các phase 0–5.2 đã "implemented", còn mục kiểm chứng & phát hành công khai) + phần việc đang dở:

| Task | Mô tả & design | Acceptance |
|---|---|---|
| T1. Hoàn tất Việt hóa | Hoàn thiện từ điển `vi` trong `lib/ui-translations.ts` (một số chuỗi ở `replies/page.tsx` vẫn default Indonesia trong `copy()`), dịch README/SETUP sang Việt, chuẩn hóa `content_locale=vi` + pillar/composition vi (seed `VI_STRATEGIES` đã có ở `lib/content-strategy.ts`). | UI không còn chuỗi Indonesia khi locale=vi; checker PASS với bài mẫu vi. |
| T2. Reply Agent tiếng Việt | `detectReplyLanguage` + quality gate vi đã thêm; còn thiếu ở positioning (I2) và cần `buildReplyPrompt` passato `vi` rõ ràng (đang dùng ngôn ngữ theo `language` param — kiểm tra lại nhánh vi). | `check:reply-agent` có case vi PASS; reply vi qua được `runReplyQualityGate`. |
| T3. Humanizer cho bài Việt | I6: chờ humanizer-lint hỗ trợ `vi`, hoặc fallback có chủ đích + ghi chú trong docs; không chặn publish chỉ vì analyzer không hiểu vi (đang map sang en — đánh giá rủi ro false-positive). | Quyết định có chủ đích, có test. |
| T4. CI & phát hành (Phase 5.2 còn pending) | CI GitHub Actions: typecheck, 2 checker, build, `npm audit`, secret scan (bổ sung pattern `github_pat_`, `MISTRAL_API_KEY`), Docker build — chạy thật trên GitHub (hiện mới có file workflow). | Workflow chạy xanh trên PR. |
| T5. Release-readiness công khai (mục "Additional Public-Release Requirements" của OPEN_SOURCE_PLAN) | Viết docs: threat model, privacy notice, support boundaries, accessibility (keyboard/focus/mobile), backup/restore drill trong CI, hướng dẫn tự supply Threads app + provider. | Checklist release PASS trong clean-clone. |
| T6. Dọn dẹp & commit | Theo I8 — tách commit logic, dọn file tạm, cập nhật CHANGELOG (bản 0.4.0 "Việt hóa + de-brand + vá bảo mật"). | `git status` sạch sau commit, mọi check PASS. |

Thứ tự đề xuất: **Đợt 1 (I1–I3) → Đợt 2 (I4–I8) → T1–T3 → T4 → T5 → T6**. Verify bằng đúng bộ lệnh ở cuối mục 2 sau mỗi đợt.

## 3.1 Phân chia task cho sub-agent (thực thi song song, mỗi agent một branch + worktree riêng)

Base: commit snapshot của working tree lên `main` của fork `johnlucky102/threads-auto-poster` trước, rồi mỗi agent branch từ `main`.

| Branch | Agent | Task (issue) | File chính | Lệnh verify bắt buộc |
|---|---|---|---|---|
| `fix/i2-vi-positioning` | task-i2 | I2: `POSITIONING_TERMS` theo ngôn ngữ (thêm bộ `vi`, chọn theo `detectReplyLanguage`), thêm test case bài Việt trong checker | `lib/reply-candidates.ts`, `scripts/check-reply-agent.ts` | `npm run check:reply-agent`, `npx tsc --noEmit`, `npx eslint` trên file đã đụng |
| `fix/i3-lint-unused-imports` | task-i3 | I3: xoá 3 unused imports (`ExternalLink`, `Globe2`, `Image`) | `app/dashboard/settings/page.tsx` | `npx eslint app/dashboard/settings/page.tsx`, `npx tsc --noEmit` |
| `fix/i4-ssrf-dns-rebinding` | task-i4 | I4+I5: guard DNS-rebinding async (`dns.lookup` + kiểm tra IP private trước fetch) ở `lib/source-url.ts` + áp dụng ở `lib/source-context.ts` và `app/api/sources/route.ts`; tách hàm pure để test; thêm test 406/501 cho fallback health-check | `lib/source-url.ts`, `lib/source-context.ts`, `app/api/sources/route.ts`, `check-content-and-schedule.ts` | `npx tsx check-content-and-schedule.ts`, `npx tsc --noEmit`, `npx eslint` |
| `fix/i7-debrand-cleanup` | task-i7 | I7: dọn de-brand (`FUNDING.yml`, link trong `README.md`), xoá route `/api/update` + `lib/update-check.ts` nếu không còn reference, dọn file tạm | `.github/FUNDING.yml`, `README.md`, `app/api/update/route.ts`, `lib/update-check.ts`, `.gitignore` | `npm run build`, `npx tsc --noEmit`, `npx eslint .` |

Quy tắc chung cho mọi agent: làm việc trong worktree riêng (`/c/AI/demo/threads/.worktrees/<task>`), KHÔNG đụng vào file của task khác (bảng trên), đọc `AGENTS.md` + docs của Next.js trong `node_modules/next/dist/docs/` trước khi sửa code Next, tự review diff + chạy verify đến khi PASS rồi commit theo format chuẩn và `git push -u origin <branch>`.

## 3.2 Phân chia task đợt 2 cho sub-agent (song song, branch + worktree riêng, base = main sau d9b38b1)

| Branch | Agent | Task | File sở hữu | Verify bắt buộc |
|---|---|---|---|---|
| `fix/a-ui-vi` | task-a | A1–A4: Việt hóa UI — mở rộng `copy()` 3 ngôn ngữ ở `replies/page.tsx`, sửa chuỗi capacity ở `settings/page.tsx`, thêm chuỗi vi vào `lib/ui-translations.ts`, cập nhật README/SETUP/GETTING_STARTED, CHANGELOG 0.4.0 | `app/dashboard/replies/page.tsx`, `app/dashboard/settings/page.tsx`, `lib/ui-translations.ts`, `lib/i18n.tsx`, `README.md`, `SETUP.md`, `docs/GETTING_STARTED.md`, `CHANGELOG.md` | tsc, `eslint .`, `npm run build`, 2 checker |
| `fix/b-reply-target-vi` | task-b | B: cho phép `language: 'vi'` trong `normalizeTargetConfig` + dùng validation trong test thay vì insert tay | `lib/reply-targets.ts`, `scripts/check-reply-agent.ts`, `app/api/reply-agent/*` (nếu có validate language) | `npm run check:reply-agent`, tsc, eslint |
| `fix/c-update-check-cleanup` | task-c | C6: xoá hẳn `lib/update-check.ts`, chuyển `parseVersion`/`compareVersions` vào `check-content-and-schedule.ts` (route /api/update đã xoá) | `check-content-and-schedule.ts`, `lib/update-check.ts` | checker PASS, tsc, eslint, build |
| `fix/d-ci-reply-agent-secrets` | task-d | D8–D9: thêm `npm run check:reply-agent` vào CI/release; mở rộng secret pattern guard với `github_pat_\|ghp_\|gho_\|ghu_\|ghs_\|github_token` | `.github/workflows/ci.yml`, `.github/workflows/release.yml` | chạy lại các step CI ở local, kiểm tra YAML hợp lệ |
| `fix/f-release-docs` | task-f | F+E: viết docs release-readiness (threat model, privacy, support boundaries, accessibility, backup drill) + ghi chú humanizer vi heuristic | tạo mới `docs/RELEASE_READINESS.md` (KHÔNG sửa README/SETUP — task A giữ), `SECURITY.md`, comment `lib/humanizer-lint.ts` | tsc, eslint (chỉ comment đổi) |

## 4. Trạng thái sau khi merge 4 branch (main = 380ecc6) và DANH SÁCH CÒN LÀM

Đã xong: I1 (scrub token), I2 (check:reply-agent PASS), I3 (eslint clean), I4+I5 (SSRF guard + test), I7 (de-brand), merge 4 branch vào main, full gate PASS.

Còn lại, theo thứ tự ưu tiên (cập nhật 2026-12-19, branch `chore/release-0.4.0-readiness`):

- ✅ **D8/D9**: `npm run check:reply-agent` đã có trong `ci.yml`/`release.yml`; secret pattern guard đã có `github_pat_|ghp_|gho_|ghu_|ghs_|github_token`.
- ✅ **D10 xác nhận qua GitHub API**: CI chạy thật trên `johnlucky102/threads-auto-poster` — run `50488859643` (push `main`, 2026-12-19T12:43:47Z) job `verify` **success** đủ các step: `npm ci`, `tsc --noEmit`, `check-content-and-schedule.ts`, `check:reply-agent`, `build`, `npm audit`, cả 2 secret guard. (https://github.com/johnlucky102/threads-auto-poster/actions/runs/50488859643)
- ✅ **Mục 12 (backup/restore drill trong CI)**: thêm job `backup-restore-drill` vào `.github/workflows/ci.yml` (tạo DB mẫu → backup → restore → `integrity_check` + nội dung + negative test), đã chạy thử toàn bộ step ở local PASS; drill thật trên bản copy DB thật cũng PASS (xem `docs/RELEASE_READINESS.md` mục 5).
- ✅ **Accessibility (mục 4 của RELEASE_READINESS)**: đã thêm `aria-label` cho toàn bộ nút icon-only, `htmlFor`/`aria-label` cho toàn bộ form control, chạy axe-core offline trên HTML thật của 9 trang — các vi phạm phát hiện (select-name, button-name, label) đều đã fix; chi tiết ở `docs/RELEASE_READINESS.md` mục 4.
- ✅ **Hermes probe**: `hermes --version` = Hermes Agent v0.19.0; probe đúng cú pháp docs PASS (in đúng `HERMES_OK`, exit 0) với `custom:mistral-pro`/`mistral-medium-latest`; `MISTRAL_API_KEY` đã có trong `%LOCALAPPDATA%\hermes\.env`. `kill_switch=true` và `posting_mode=approval` được xác nhận đọc-only trên DB thật — không publish thật.

Các mục còn lại sau đợt này (lưu ý: các mục **1–10** và **12–13** bên dưới đã hoàn thành qua các đợt merge đợt 2 + branch release 0.4.0; mục **11** humanizer `vi` đã có quyết định có chủ đích + ghi chú ở `docs/RELEASE_READINESS.md` mục 6):

### A. Hoàn tất Việt hóa UI (T1) — sót thật
1. `app/dashboard/replies/page.tsx` (và các trang khác nếu có) dùng `copy('Indonesia','English')` — với locale `vi` hiện đang hiển thị **tiếng Indonesia** (copy chỉ phân biệt id/en). Mở rộng copy 3 ngôn ngữ hoặc thêm chuỗi vi vào `lib/ui-translations.ts`.
2. `app/dashboard/settings/page.tsx:282` — chuỗi capacity rơi về tiếng Indonesia khi locale=vi (`locale === 'en' ? ... : 'Maksimum...'`).
3. `README.md` / `SETUP.md` / `docs/GETTING_STARTED.md` vẫn tiếng Anh — cập nhật theo fork mới (clone URL, mô tả) hoặc dịch Việt.
4. `CHANGELOG.md` chưa có entry 0.4.0 (T6).

### B. Reply Agent vi (T2 còn thiếu)
5. `normalizeTargetConfig` trong `lib/reply-targets.ts` chỉ cho phép `language: match_target|id|en` — **thiếu 'vi'** (task-i2 phải insert trực tiếp trong test). Thêm `'vi'` + assertion trong `check-reply-agent.ts`.

### C. Dọn dẹp nhỏ
6. `check-content-and-schedule.ts` vẫn import `compareVersions/parseVersion` từ `./lib/update-check` — nay route `/api/update` đã xoá, có thể xoá hẳn `lib/update-check.ts` và chuyển 2 helper vào checker.
7. Dọn worktree `.worktrees/*` và branch `fix/*` trên remote sau khi đã review.

### D. CI hoàn chỉnh (T4)
8. `ci.yml` / `release.yml` **chưa chạy `npm run check:reply-agent`** — thêm vào (đây từng là regression thật).
9. Secret pattern guard trong `ci.yml` chưa bắt được `github_pat_`/`ghp_` (pattern hiện chỉ có api_key/access_token/client_secret/password) — thêm `github_pat_|ghp_|gho_|ghu_|github_token`.
10. Phase 5.2: xác nhận CI chạy thật trên GitHub sau push (chưa xác nhận được từ local do token read-only — xem tab Actions trên web).

### E. Humanizer cho bài Việt (I6/T3)
11. `lib/humanizer-lint.ts` đang map `vi → en` (heuristic). Quyết định có chủ đích + ghi chú vào docs (hoặc chờ humanizer-lint hỗ trợ vi; TOCTOU nhỏ giữa dns.lookup và fetch đã note trong code).

### F. Release-readiness công khai (T5) — theo OPEN_SOURCE_PLAN "Additional Public-Release Requirements"
12. Viết docs còn thiếu: threat model riêng (SSRF đã vá, còn TOCTOU note), privacy notice (dữ liệu local + outbound calls), support boundaries, accessibility (keyboard/focus/mobile), backup/restore drill trong CI.
13. Kiểm tra các mục khác của plan: rate/cost controls, audit-log export, data portability (config-transfer đã có), approval mode default.

## 5. Lệnh verify chuẩn

```bash
set -a; . ./.env.local; set +a
npx tsc --noEmit --pretty false
npx eslint .
npx tsx check-content-and-schedule.ts
npm run check:reply-agent
npm run build
```
