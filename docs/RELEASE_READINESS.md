# Release Readiness — Threads Control

Tài liệu này gom các mục "phát hành công khai" còn lại trong `docs/OPEN_SOURCE_PLAN.md` (mục *Additional Public-Release Requirements*) và các ghi chú vận hành nội bộ. Mục tiêu: một người lạ clone repo về có thể tự host an toàn, hiểu rõ ranh giới trách nhiệm và dữ liệu của app.

## Checklist tổng

- [ ] Threat model được mô tả và duyệt (mục 1)
- [ ] Privacy notice chính xác với các outbound call thật (mục 2)
- [ ] Support boundaries rõ ràng: tự supply Threads app / OAuth callback / AI provider (mục 3)
- [ ] Accessibility: đã có gì, còn thiếu gì — trung thực (mục 4)
- [ ] Backup/restore drill chạy được và nên đưa vào CI (mục 5)
- [ ] Ghi chú humanizer-lint với bài tiếng Việt (mục 6)
- [ ] `SECURITY.md` liên kết tới threat model ở đây
- [ ] Full gate PASS trong clean-clone: `npx tsc --noEmit`, `npx eslint .`, `npx tsx check-content-and-schedule.ts`, `npm run check:reply-agent`, `npm run build`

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

- `:focus-visible` với outline rõ nét (`app/globals.css`).
- `<label htmlFor>` cho input đăng nhập; nhãn text cho các trường form trong dashboard.
- Thông báo lỗi/trạng thái dùng `role="alert"` / `role="status"` / `aria-live="assertive"` (login, replies, schedule, settings) — screen reader đọc được.
- Trạng thái **không chỉ bằng màu**: badge trạng thái có chữ (draft/failed/passed...), kill switch hiển thị ON/OFF bằng văn bản.
- Các hành động chính là `<button>` thật (focus được, Enter/Space kích hoạt được).
- Responsive mobile (`@media (max-width: 767px)`), `prefers-reduced-motion`, `prefers-color-scheme: dark`.

**Còn thiếu (ghi trung thực):**

- Chưa có audit a11y tự động (axe/Lighthouse) trong CI.
- Một số nút nhỏ chỉ có icon có thể thiếu *accessible name* — cần rà soát bằng screen reader.
- Chưa test keyboard end-to-end toàn bộ luồng (login → cấu hình → duyệt bài → đăng).
- Chưa có test tương phản màu (contrast) tự động; mobile chưa kiểm chứng thủ công trên thiết bị thật.

## 5. Backup/restore drill

- `scripts/backup.sh` — backup online an toàn khi DB đang chạy: `VACUUM INTO` qua `node:sqlite` (mở read-only) ra `backups/app-<UTC-stamp>.db` (đường dẫn qua `THREADS_DATA_DIR`/`BACKUP_DIR`).
- `scripts/restore.sh` — khôi phục có chủ đích: bắt buộc `RESTORE_CONFIRM=YES`, chạy `PRAGMA integrity_check` trên bản backup trước, rồi chép vào `data/app.db` và xóa `-wal`/`-shm` cũ.
- `scripts/backup-daily.bat` — Windows: Task Scheduler chạy 03:00 & 15:00, lưu vào OneDrive, retention 30 ngày bằng `forfiles`.
- **Đề xuất thêm vào CI/release acceptance:** một job "backup-restore drill" chạy `backup.sh` trên một DB fixture, `restore.sh` vào thư mục tạm, assert `integrity_check = ok` và số bảng/row khớp trước khi phát hành.

## 6. Ghi chú humanizer-lint với bài tiếng Việt

`lib/humanizer-lint.ts` đang map `vi → en` khi gọi analyzer vì gói humanizer-lint (bản skill hiện tại, ví dụ 1.5.1) **chỉ hỗ trợ `id` và `en`** — analyzer không hiểu tiếng Việt.

**Hệ quả:** bài tiếng Việt được chấm điểm bằng heuristic tiếng Anh, có thể **false-positive** (báo pattern "viết như AI" trên cấu trúc câu tiếng Việt hoàn toàn bình thường) hoặc bỏ sót violation thật. Điểm số vì thế chỉ mang tính tham khảo; app không chặn publish chỉ vì analyzer không hiểu `vi` (verdict `PASS` của analyzer vẫn được tin — xem `humanizerLintPassed`).

**Kế hoạch:** chờ upstream humanizer-lint hỗ trợ `vi` rồi đổi map thành `vi → vi`; nếu upstream không hỗ trợ, cân nhắc fallback có chủ đích (SKIP kèm ghi chú) thay vì map sang `en`. Quyết định cuối cùng phải có chủ đích + test (issue I6 / task T3), chi tiết xem comment tại chỗ map trong `lib/humanizer-lint.ts`.
