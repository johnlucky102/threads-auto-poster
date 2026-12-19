# Release Readiness — Threads Control

Tài liệu này gom các mục "phát hành công khai" còn lại trong `docs/OPEN_SOURCE_PLAN.md` (mục *Additional Public-Release Requirements*) và các ghi chú vận hành nội bộ. Mục tiêu: một người lạ clone repo về có thể tự host an toàn, hiểu rõ ranh giới trách nhiệm và dữ liệu của app.

## Checklist tổng

- [x] Threat model được mô tả và duyệt (mục 1)
- [x] Privacy notice chính xác với các outbound call thật (mục 2)
- [x] Support boundaries rõ ràng: tự supply Threads app / OAuth callback / AI provider (mục 3)
- [x] Accessibility: đã có gì, còn thiếu gì — trung thực (mục 4; đã fix icon-only buttons + label trong đợt 0.4.0, chạy axe offline, phần còn thiếu ghi rõ)
- [x] Backup/restore drill chạy được và đã đưa vào CI (mục 5; job `backup-restore-drill` + drill thật PASS 2026-12-19)
- [x] Ghi chú humanizer-lint với bài tiếng Việt (mục 6)
- [x] `SECURITY.md` liên kết tới threat model ở đây
- [x] Full gate PASS trong worktree: `npx tsc --noEmit`, `npx eslint .`, `npx tsx check-content-and-schedule.ts`, `npm run check:reply-agent`, `npm run build` (2026-12-19, build báo `threads-auto-poster@0.4.0`); clean-clone acceptance xem mục bên dưới

---

## 1. Threat model

### Tài sản cần bảo vệ

| Tài sản | Vị trí | Ghi chú |
|---|---|---|
| Admin credential | `ADMIN_PASSWORD` trong env; chỉ lưu **bcrypt hash** (cost 12) trong bảng `admin_credentials` của SQLite | Không bao giờ lưu plaintext |
| Threads access token | Bảng `tokens`, mã hóa bằng `TOKEN_ENCRYPTION_KEY` trước khi ghi | Đổi key = phải kết nối lại Threads |
| Secret môi trường | `JWT_SECRET`, `ADMIN_PASSWORD`, `TOKEN_ENCRYPTION_KEY`, `THREADS_APP_SECRET`, `GITHUB_TOKEN` (tùy chọn) | File `.env.local` không được commit |
| Dữ liệu SQLite | `data/app.db`: posts, sources, schedule, audit_log, metrics, cấu hình nội dung... | Nhạy cảm vì chứa toàn bộ nội dung đã đăng và nguồn |

### Bề mặt tấn công và biện pháp hiện có

- **Brute-force login:** rate-limit 5 lần / 15 phút theo IP (process-local, sự kiện `login_rate_limited` ghi vào `audit_log`); kiểm tra same-origin (`requireSameOrigin`); cookie `auth-token` đặt `httpOnly`, `SameSite=lax`, `Secure` khi production; JWT hết hạn sau 8h.
- **CSRF:** mọi route thay đổi dữ liệu đều kiểm tra `requireSameOrigin` (header `Origin` phải trùng origin của request hoặc `NEXTAUTH_URL`/`APP_PUBLIC_URL`); cookie `SameSite=lax` là lớp thứ hai.
- **SSRF qua source URL:** hai lớp trong `lib/source-url.ts`:
  - Lớp sync `isSafeSourceUrl`: chỉ chấp nhận `https`, chặn toàn bộ IP literal (kể cả dạng rút gọn như `127.1`, `0x7f000001`, số thập phân — WHATWG URL đã chuẩn hóa về dotted-quad nên `isIP()` bắt được hết), chặn `localhost`, `.local`, hostname toàn số/hex.
  - Lớp async `assertResolvesToPublicIp`: `dns.lookup(host, { all: true })`, **mọi** address trả về đều phải public mới được fetch — chặn DNS-rebinding (domain public đổi answer về IP private). Được gọi ngay trước mỗi fetch ở `app/api/sources/route.ts` và `lib/source-context.ts`.
  - **Còn sót đã biết:** TOCTOU nhỏ giữa lúc `dns.lookup` và lúc fetch thực sự (đã note trong comment của hàm). Muốn chặn triệt để cần pin IP đã resolve vào kết nối (custom dispatcher), hiện chưa triển khai — chấp nhận rủi ro vì vector rebinding thông thường đã bị chặn.
- **Prompt injection qua nội dung source:** nội dung nguồn do người vận hành tự cấu hình được fetch và đưa vào prompt sinh nội dung. Giảm thiểu bằng: quality gate chạy server-side, humanizer-lint chấm điểm draft, và chế độ **approval mặc định** để người duyệt trước khi đăng.
- **Secret leak vào repo:** CI guard trong `.github/workflows/ci.yml` — `Secret filename guard` (cấm track `.env*`, `.db`, `.pem/.key/.p12`...) và `Secret pattern guard` (`git grep` tìm pattern secret trong file tracked, loại trừ `*.md`/`*.example`).

### Ranh giới deployment

- Self-host **một instance duy nhất** (rate-limit login là process-local nên không nhân bản nhiều instance sau một proxy).
- Chạy sau **HTTPS**, listener nội bộ chỉ bind loopback hoặc mạng riêng (`APP_PORT`, Docker/Compose).
- Một admin duy nhất; không có quản lý user.

## 2. Privacy notice

**Dữ liệu lưu local** — toàn bộ nằm trong một file SQLite `data/app.db`: settings, tokens (đã mã hóa), sources và snapshot nội dung đã fetch, pillar/composition, lịch đăng, bài đã đăng và thuộc tính, lịch sử nội dung, metrics, `audit_log`, `admin_credentials` (chỉ hash), và dữ liệu reply-agent. Không có dữ liệu nào rời khỏi máy chủ ngoài các outbound call dưới đây.

**Các outbound call:**

1. Threads Graph API (`https://graph.threads.net/v1.0`) — khi đăng bài, đọc bài, hoặc kiểm tra token.
2. Các **source URL do chính người vận hành cấu hình** — fetch server-side để lấy nội dung làm grounding (đi qua guard SSRF ở mục 1).
3. **Endpoint AI provider do người dùng tự cấu hình** qua Hermes (provider/model đặt trong dashboard hoặc `HERMES_PROVIDER`/`HERMES_MODEL`). App không đọc trực tiếp `HERMES_BASE_URL`/`HERMES_API_KEY` và không có endpoint mặc định ẩn.
4. `https://api.github.com` — **chỉ khi** người dùng tự đặt `GITHUB_TOKEN` và source là GitHub repository (để tăng quota API).

App **không** gửi telemetry/analytics về bên thứ ba, không tự "phone-home", và route update-check đã được gỡ bỏ — không tự kiểm tra cập nhật từ server nhà phát triển.

## 3. Support boundaries

- Mỗi người tự host phải **tự supply**: Threads app của riêng mình (`THREADS_APP_ID`/`THREADS_APP_SECRET`), OAuth callback URL, tài khoản AI provider + Hermes CLI, và (tùy chọn) `GITHUB_TOKEN`.
- Người vận hành chịu trách nhiệm **tuân thủ platform policy** của Meta/Threads (rate limit, nội dung, quyền riêng tư); app không cam kết được volume đăng bao nhiêu.
- App **không tự update** — nâng cấp là quyết định của người vận hành và phải tự kiểm tra lại sau nâng cấp (backup trước, xem mục 5).

## 4. Accessibility

**Đã có:**

- `:focus-visible` với outline rõ nét (`app/globals.css`); không có `outline: none` nào trong app làm mất focus.
- `<label htmlFor>` cho input đăng nhập; nhãn text cho các trường form trong dashboard.
- Thông báo lỗi/trạng thái dùng `role="alert"` / `role="status"` / `aria-live="assertive"` (login, replies, schedule, settings) — screen reader đọc được.
- Trạng thái **không chỉ bằng màu**: badge trạng thái có chữ (draft/failed/passed...), kill switch hiển thị ON/OFF bằng văn bản.
- Các hành động chính là `<button>` thật (focus được, Enter/Space kích hoạt được); không có `tabIndex` âm/tùy biến — tab order theo thứ tự DOM.
- Responsive mobile (`@media (max-width: 767px)`), `prefers-reduced-motion`, `prefers-color-scheme: dark`.

**Đã fix trong đợt release 0.4.0 (2026-12-19):**

- Rà soát toàn bộ `app/` + `lib/` bằng script: chỉ có **3 nút icon-only** thiếu accessible name — nút *Check URL* và *Delete* ở `app/dashboard/sources/page.tsx` (có `title` nhưng không có `aria-label`) và nút *show/hide token* ở `app/dashboard/credentials/page.tsx` (không có gì). Đã thêm `aria-label` (3 ngôn ngữ qua `lib/ui-translations.ts`, thêm key `Check URL`/`Show token`/`Hide token`) + `aria-hidden="true"` cho icon + `aria-pressed` cho nút token; giữ `title` để tooltip.
- **Label cho form control:** các cặp `<label>` + input/select ở `credentials/page.tsx` (3 trường), `settings/page.tsx` (posts per day, active hours start/end, min post gap, timezone, promo ratio) và `layout.tsx` (chọn ngôn ngữ) trước đây chỉ có text label bên cạnh mà không có `htmlFor`/`id` — đã thêm `htmlFor`+`id`. Các trường chỉ có placeholder ở `sources/page.tsx` (search, lọc health, form thêm source: Name/URL/Pillar/Type) đã thêm `aria-label`. Hai chỗ dùng `<span>` text ở `settings/page.tsx` (Posting mode, Hermes model, Hermes profile) đã thêm `id` cho span + `aria-labelledby` cho control. Sau fix, script rà soát lại: **0 form control nào thiếu accessible name**.
- **Axe audit offline đã chạy được** (không cần `npx axe`): lấy HTML thật của 9 trang (`/login` + 8 trang dashboard, đã login bằng session cookie chỉ đọc trên server local) rồi chạy `axe-core` 4.14.0 trong `jsdom` (cài tạm bên ngoài repo). Kết quả trên bản cũ (main, port 4000): `login` **0 violation**; mỗi trang dashboard có `select-name` (select ngôn ngữ ở sidebar — đã fix bằng `htmlFor`), trang credentials thêm `button-name` (nút show/hide token — đã fix) và `label` (input token/username — đã fix). Các vi phạm này đều nằm trong các mục đã fix ở trên; sẽ xác nhận lại bằng audit trên bản build mới của worktree (port 4100) trước khi phát hành.

**Còn thiếu (ghi trung thực):**

- `color-contrast` của axe **không chạy được trong jsdom** (thiếu canvas package) — chưa có test tương phản màu tự động; cần chạy bằng trình duyệt thật (Lighthouse/Playwright) trước khi public.
- Chưa test keyboard end-to-end toàn bộ luồng (login → cấu hình → duyệt bài → đăng) bằng tay; tab order hợp lý theo DOM nhưng chưa xác minh với screen reader thật.
- Mobile chưa kiểm chứng thủ công trên thiết bị thật.
- Chưa có audit a11y tự động trong CI (axe cần trình duyệt/jsdom — có thể thêm job riêng dùng jsdom nếu muốn).

## 5. Backup/restore drill

- `scripts/backup.sh` — backup online an toàn khi DB đang chạy: `VACUUM INTO` qua `node:sqlite` (mở read-only) ra `backups/app-<UTC-stamp>.db` (đường dẫn qua `THREADS_DATA_DIR`/`BACKUP_DIR`).
- `scripts/restore.sh` — khôi phục có chủ đích: bắt buộc `RESTORE_CONFIRM=YES`, chạy `PRAGMA integrity_check` trên bản backup trước, rồi chép vào `data/app.db` và xóa `-wal`/`-shm` cũ.
- `scripts/backup-daily.bat` — Windows: Task Scheduler chạy 03:00 & 15:00, lưu vào OneDrive, retention 30 ngày bằng `forfiles`.
- **Đã thêm vào CI:** job `backup-restore-drill` trong `.github/workflows/ci.yml` — tạo một file SQLite mẫu bằng `node:sqlite`, chạy `scripts/backup.sh`, restore bằng `RESTORE_CONFIRM=YES scripts/restore.sh` vào thư mục tạm, assert `PRAGMA integrity_check = ok` + nội dung (số row, `kill_switch=true`) khớp, và negative test: restore thiếu `RESTORE_CONFIRM=YES` phải bị từ chối (exit 2, không ghi file). Không cần env thật.

**Kết quả drill thật (2026-12-19, trên một bản COPY của `data/app.db` — DB thật không bị đụng):**

- `backup.sh` tạo `backups/app-20261219T125224Z.db` (258.048 bytes); `PRAGMA integrity_check` trên bản backup = `ok`; 23 bảng; settings 38 row, posts 3, sources 11, schedule 20, audit_log 151; `kill_switch=true` vẫn giữ nguyên trong backup.
- `RESTORE_CONFIRM=YES restore.sh <backup>` restore vào thư mục mới: `integrity_check = ok`, 23 bảng, posts 3 row; dump toàn bộ nội dung bản gốc và bản restore **giống hệt nhau** (`content identical: YES`).
- Negative test: chạy `restore.sh` mà không có `RESTORE_CONFIRM=YES` → exit 2, từ chối đúng như thiết kế.
- Mô phỏng đúng các step của CI job ở local (tạo DB mẫu → backup → restore → integrity/content check → negative test): **ALL PASS**.

## 6. Ghi chú humanizer-lint với bài tiếng Việt

`lib/humanizer-lint.ts` đang map `vi → en` khi gọi analyzer vì gói humanizer-lint (bản skill hiện tại, ví dụ 1.5.1) **chỉ hỗ trợ `id` và `en`** — analyzer không hiểu tiếng Việt.

**Hệ quả:** bài tiếng Việt được chấm điểm bằng heuristic tiếng Anh, có thể **false-positive** (báo pattern "viết như AI" trên cấu trúc câu tiếng Việt hoàn toàn bình thường) hoặc bỏ sót violation thật. Điểm số vì thế chỉ mang tính tham khảo; app không chặn publish chỉ vì analyzer không hiểu `vi` (verdict `PASS` của analyzer vẫn được tin — xem `humanizerLintPassed`).

**Kế hoạch:** chờ upstream humanizer-lint hỗ trợ `vi` rồi đổi map thành `vi → vi`; nếu upstream không hỗ trợ, cân nhắc fallback có chủ đích (SKIP kèm ghi chú) thay vì map sang `en`. Quyết định cuối cùng phải có chủ đích + test (issue I6 / task T3), chi tiết xem comment tại chỗ map trong `lib/humanizer-lint.ts`.

## 7. Clean-clone acceptance (release 0.4.0)

- Môi trường kiểm tra: **không có Docker** (`docker: command not found`) → fallback clean-clone từ branch `chore/release-0.4.0-readiness` trên fork `johnlucky102/threads-auto-poster`.

**Kết quả clean-clone (2026-12-19) — PASS:**

1. `git clone --depth 1 --branch chore/release-0.4.0-readiness` vào thư mục tạm → HEAD = `db35e11`, `package.json` = `0.4.0`; clone **không có** `.env.local` và `data/app.db` (đúng chuẩn public), có `.env.example`.
2. `npm ci` → OK, `found 0 vulnerabilities`.
3. Full gate trong clean-clone: `npx tsc --noEmit` = 0 lỗi; `npx eslint .` = 0; `npx tsx check-content-and-schedule.ts` = 3 PASS; `npm run check:reply-agent` = PASS; `npm run build` = OK (`threads-auto-poster@0.4.0`).
4. Tạo `.env.local` giá trị giả chỉ trong bản clone tạm, start port **4100** → `GET /login` = **200**, có `<title>Threads Control</title>` và form đăng nhập; login thử bằng mật khẩu giả = 200; cả 9 trang (`/login` + 8 trang dashboard) đều trả 200.
5. Re-run **axe-core offline trên HTML thật lấy từ port 4100** (9 trang, đã login): **0 violations** ở cả 9 trang (wcag2a/2aa/21a/21aa) — các vi phạm `select-name`/`button-name`/`label` phát hiện trên bản cũ (port 4000) **đã được fix hết** trong 0.4.0. (Lưu ý: rule `color-contrast` không chạy được trong jsdom do thiếu canvas — cần kiểm bằng trình duyệt thật, đã ghi ở mục 4.)
6. Dừng server port 4100 (kill PID), server production ở port 4000 của main repo **không bị đụng** (vẫn 200 sau khi dừng).
