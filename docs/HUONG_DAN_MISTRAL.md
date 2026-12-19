# Hướng dẫn kết nối AI Mistral Pro (gói Pro) cho Threads Control

App không gọi trực tiếp API LLM — nó gọi CLI `hermes` (Hermes Agent) với
`--provider` và `-m` (model) bạn cấu hình. Mistral API là chuẩn OpenAI-compatible
nên chỉ cần khai báo một custom provider trong Hermes.

## 1. Cài Hermes Agent (đã cài sẵn v0.19.0 bằng `pip install hermes-agent`)

```bash
hermes --version
```

## 2. Cấu hình provider Mistral (đã soạn sẵn)

Trên **Windows**, Hermes đọc config ở **`%LOCALAPPDATA%\hermes`**
(tức `C:\Users\<ten-user>\AppData\Local\hermes`), KHÔNG phải `~/.hermes`:

- `C:\Users\Nhung\AppData\Local\hermes\config.yaml` — provider `custom:mistral-pro` → `https://api.mistral.ai/v1`
- `C:\Users\Nhung\AppData\Local\hermes\.env` — **bạn tự điền `MISTRAL_API_KEY=...`** (lấy ở https://console.mistral.ai → API Keys)

Nội dung config.yaml:

```yaml
model:
  default: mistral-medium-latest
  provider: custom:mistral-pro

providers:
  mistral-pro:
    api: https://api.mistral.ai/v1
    key_env: MISTRAL_API_KEY
    api_mode: chat_completions
```

## 3. Kiểm tra probe đúng như app sẽ kiểm tra (Hermes >= 0.19 dùng `-q`, không còn `--oneshot`)

```bash
hermes chat -q "Return exactly: HERMES_OK" -Q --cli --provider custom:mistral-pro -m mistral-medium-latest
```

Phải in ra đúng `HERMES_OK` (nếu báo `HTTP 401 Invalid API Key` thì điền lại key thật ở bước 2).

## 4. Cấu hình trong app (đã set sẵn trong database local)

- `hermes_provider = custom:mistral-pro`
- `hermes_model = mistral-medium-latest` (khuyến nghị `mistral-medium-latest` (mặc định), hoặc `mistral-small-latest`, `magistral-medium-latest`, `codestral-latest`. Lưu ý: `mistral-large-latest` hiện bị Mistral từ chối (HTTP 400) với request của Hermes)

Hoặc đổi trong dashboard: **Cài đặt → Model Hermes / Hermes provider**.

Lưu ý: app gọi hermes bằng cú pháp mới: `hermes chat -q <prompt> -Q --cli -m <model> --provider <provider>`
(đã vá tương thích trong `lib/hermes.ts` cho Hermes >= 0.19).

## 5. Bật an toàn

- Giữ `posting_mode = approval` (bài phải duyệt tay) và `kill_switch = true` (đang bật sẵn)
- Chỉ bật **Content Agent** (`content_agent_enabled = true`) sau khi probe ở bước 3 chạy OK
- `content_locale = vi` → AI sẽ soạn bài bằng tiếng Việt

## Lưu ý

- API key của Mistral chỉ nằm trong `%LOCALAPPDATA%\hermes\.env`, không nằm trong `.env.local` của app
- App timeout mỗi lần gọi AI là 300s, có retry 1 lần nếu output không phải JSON hợp lệ
- humanizer-lint (gói ngoài) nếu chưa cài sẽ chặn publish — cài theo docs gốc nếu cần
