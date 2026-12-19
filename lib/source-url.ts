import { isIP } from 'node:net';

/**
 * Kiểm tra URL nguồn có an toàn không (chống SSRF).
 *
 * Quy tắc:
 * - Chỉ chấp nhận giao thức https.
 * - Không chấp nhận hostname IP literal (IPv4 hoặc IPv6) — kể cả các dạng rút gọn
 *   (127.1, 2130706433, 0x7f000001...) vì WHATWG URL đã chuẩn hóa chúng về dotted-quad
 *   trước khi tới đây, nên isIP() bắt được toàn bộ:
 *     IPv4: loopback 127/8, private 10/8, 172.16/12, 192.168/16, link-local 169.254/16,
 *           CGNAT 100.64/10, 0.0.0.0, benchmark 198.18/15, multicast/reserved...
 *     IPv6: ::1, ::, unique-local fc00::/7, link-local fe80::/10, IPv4-mapped ::ffff:x.x.x.x...
 *   Nguồn nội dung chỉ chấp nhận hostname dạng domain.
 * - Chặn .local / localhost và hostname chỉ gồm số/dấu chấm hoặc hex (phòng trường hợp
 *   URL parser không chuẩn hóa).
 *
 * Lưu ý còn lại (chưa vá ở hàm đồng bộ này): DNS-rebinding — domain public trỏ về IP
 * private khi resolve. Cần kiểm tra ở tầng fetch (async dns.lookup) nếu muốn chặn triệt để.
 */
export function isSafeSourceUrl(value: unknown): value is string {
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:') return false;
    const rawHost = url.hostname.toLowerCase();
    // URL giữ ngoặc vuông cho IPv6 literal: [::1] -> ::1
    const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
    if (host.endsWith('.local') || host === 'localhost') return false;
    if (isIP(host) !== 0) return false;
    if (/^[\d.]+$/.test(host) || /^0x[\da-f.]+$/i.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}
