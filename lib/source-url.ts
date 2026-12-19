import { isIP } from 'node:net';
import dns from 'node:dns';

/**
 * Kiểm tra URL nguồn có an toàn không (chống SSRF) — lớp đầu, chạy đồng bộ.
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
 * Lớp này chỉ kiểm tra ở tầng sync (protocol + hostname/IP literal). Chống DNS-rebinding
 * (domain public resolve về IP private lúc fetch) được xử lý ở lớp async
 * {@link assertResolvesToPublicIp} — phải gọi ngay trước mỗi fetch.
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

/**
 * Error ném ra khi URL/host bị chặn ở các lớp kiểm tra SSRF (kể cả DNS-rebinding).
 * Đặt tên riêng để caller phân biệt được với lỗi fetch mạng thông thường.
 */
export class SourceUrlBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SourceUrlBlockedError';
  }
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    octets.push(value);
  }
  return [octets[0], octets[1], octets[2], octets[3]];
}

function isPublicIpv4(ip: string): boolean {
  const octets = parseIpv4Octets(ip);
  if (!octets) return false;
  const [a, b, c] = octets;
  if (a === 0) return false; // 0.0.0.0/8 "this network"
  if (a === 10) return false; // private 10/8
  if (a === 127) return false; // loopback 127/8
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT shared 100.64/10
  if (a === 169 && b === 254) return false; // link-local 169.254/16
  if (a === 172 && b >= 16 && b <= 31) return false; // private 172.16/12
  if (a === 192 && b === 168) return false; // private 192.168/16
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false; // 192.0.0.0/24 + TEST-NET-1 192.0.2.0/24
  if (a === 192 && b === 88 && c === 99) return false; // 6to4 relay 192.88.99.0/24
  if (a === 198 && (b === 18 || b === 19)) return false; // benchmarking 198.18/15
  if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2 198.51.100.0/24
  if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3 203.0.113.0/24
  if (a >= 224) return false; // multicast 224.0.0.0/4 + reserved 240.0.0.0/4 (gồm 255.255.255.255)
  return true;
}

function expandIpv6Groups(ip: string): number[] | null {
  const halves = ip.split('::');
  if (halves.length > 2) return null;
  const compressed = halves.length === 2;
  const parseSide = (side: string): number[] | null => {
    if (side === '') return [];
    const groups: number[] = [];
    const parts = side.split(':');
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (part.includes('.')) {
        // IPv4 nhúng ở đuôi (::ffff:1.2.3.4) — chỉ hợp lệ ở group cuối.
        if (index !== parts.length - 1) return null;
        const v4 = parseIpv4Octets(part);
        if (!v4) return null;
        groups.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(part)) return null;
        groups.push(parseInt(part, 16));
      }
    }
    return groups;
  };
  const head = parseSide(halves[0]);
  if (!head) return null;
  const tail = compressed ? parseSide(halves[1]) : [];
  if (!tail) return null;
  if (!compressed) return head.length === 8 ? head : null;
  const missing = 8 - head.length - tail.length;
  if (missing < 1) return null;
  return [...head, ...new Array<number>(missing).fill(0), ...tail];
}

function isPublicIpv6(ip: string): boolean {
  const groups = expandIpv6Groups(ip);
  if (!groups) return false;
  const [g0, g1, g2, g3, g4, g5] = groups;
  if (groups.every(group => group === 0)) return false; // :: unspecified
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) return false; // ::/96 — gồm ::1 loopback và IPv4-compatible
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) return false; // ::ffff:0:0/96 IPv4-mapped
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0) return false; // NAT64 well-known 64:ff9b::/96
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) return false; // NAT64 local-use 64:ff9b:1::/48
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return false; // discard-only 100::/64
  if ((g0 & 0xfe00) === 0xfc00) return false; // unique-local fc00::/7
  if ((g0 & 0xffc0) === 0xfe80) return false; // link-local fe80::/10
  if ((g0 & 0xffc0) === 0xfec0) return false; // site-local (deprecated) fec0::/10
  if ((g0 & 0xff00) === 0xff00) return false; // multicast ff00::/8
  if (g0 === 0x2001 && g1 === 0x0db8) return false; // documentation 2001:db8::/32
  return true;
}

/**
 * Pure check: một IP (IPv4 hoặc IPv6) có public/global không.
 * Trả false cho mọi dải private/loopback/link-local/CGNAT/benchmark/reserved/multicast
 * và mọi dạng IPv6 nhúng IPv4 (mapped ::ffff:0:0/96, compatible ::/96, NAT64 64:ff9b::/96)
 * — kể cả khi IPv4 bên trong là public, vì nguồn nội dung không bao giờ cần các dạng đó.
 * Input không phải IP hợp lệ cũng trả false.
 */
export function isPublicIp(ip: unknown): boolean {
  if (typeof ip !== 'string') return false;
  const family = isIP(ip);
  if (family === 4) return isPublicIpv4(ip);
  if (family === 6) return isPublicIpv6(ip);
  return false;
}

/**
 * Lớp guard async chống DNS-rebinding: resolve host của URL bằng dns.promises.lookup
 * với { all: true } rồi throw {@link SourceUrlBlockedError} nếu có BẤT KỲ address nào
 * không public (kể cả khi các address khác public — một answer private là đủ để chặn).
 * Phải gọi ngay TRƯỚC MỖI fetch, giữ nguyên isSafeSourceUrl làm lớp đầu (sync).
 *
 * Lưu ý: vẫn còn một TOCTOU nhỏ giữa lúc lookup và lúc fetch thực sự; để chặn triệt để
 * hơn nữa cần pin IP đã resolve vào kết nối (custom dispatcher), nhưng lớp này đã chặn
 * toàn bộ vector rebinding thông thường (domain public đổi answer về IP private).
 */
export async function assertResolvesToPublicIp(value: unknown): Promise<void> {
  let url: URL;
  try {
    url = new URL(String(value));
  } catch {
    throw new SourceUrlBlockedError(`URL tidak valid: ${String(value)}`);
  }
  if (url.protocol !== 'https:') {
    throw new SourceUrlBlockedError(`URL harus https, diterima: ${url.protocol}//`);
  }
  const rawHost = url.hostname.toLowerCase();
  // URL giữ ngoặc vuông cho IPv6 literal: [::1] -> ::1
  const host = rawHost.startsWith('[') && rawHost.endsWith(']') ? rawHost.slice(1, -1) : rawHost;
  if (!host) throw new SourceUrlBlockedError('URL tidak punya host');
  if (isIP(host) !== 0) {
    if (!isPublicIp(host)) throw new SourceUrlBlockedError(`IP literal tidak public: ${host}`);
    return;
  }
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.promises.lookup(host, { all: true });
  } catch (error) {
    throw new SourceUrlBlockedError(`Host tidak bisa di-resolve: ${host} (${(error as Error)?.message || error})`);
  }
  if (!addresses.length) throw new SourceUrlBlockedError(`Host tidak mengembalikan address apa pun: ${host}`);
  for (const { address } of addresses) {
    if (!isPublicIp(address)) {
      throw new SourceUrlBlockedError(`Host ${host} resolve ke IP tidak public (${address}) — kemungkinan DNS rebinding, fetch ditolak`);
    }
  }
}
