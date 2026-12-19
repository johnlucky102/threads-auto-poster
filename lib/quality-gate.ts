import { THREADS_LIMITS } from './threads-api';

export interface QualityResult {
  passed: boolean;
  score: number;
  reasons: string[];
}

export interface PostContent {
  text: string;
  replies: string[];
  pillar?: string;
  keywords: string[];
  requiredKeywords?: string[];
  sourceUrls: string[];
  allowedSourceUrls?: string[];
  requiredResourceUrl?: string;
  postType: 'education' | 'promotion';
  softSelling: boolean;
  standaloneOnly?: boolean;
  promoOffer?: string;
  promoReason?: string;
  promoWebsiteUrl?: string;
  language?: 'id' | 'en' | 'vi';
  requireAccountPositioning?: boolean;
  rejectUnverifiedOutcomeClaims?: boolean;
}

const HASHTAG_PATTERN = /#[\p{L}\p{N}_]+/gu;
const URL_PATTERN = /https?:\/\/[^\s<>()]+/gi;
const LINK_SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'buff.ly']);
const TRACKING_PARAM = /^(?:utm_[a-z_]+|fbclid|gclid|mc_[a-z_]+)$/i;
const ENGAGEMENT_BAIT_PATTERNS = [
  /\b(?:like|suka|love)\s+(?:postingan|post|ini)\b/i,
  /\b(?:share|bagikan|repost)\s+(?:postingan|post|ini|ke\s+\d+|ke semua)\b/i,
  /\b(?:tag|tandai)\s+(?:\d+\s*)?(?:teman|orang)\b/i,
  /\b(?:follow|ikuti)\b.{0,48}\b(?:untuk|agar|biar|supaya)\b/i,
  /\b(?:tulis|ceritakan|jawab|balas|komen|komentar)\b.{0,64}\b(?:komentar|komen|di bawah)\b/i,
  /\b(?:tulis|komen|komentar|balas)\b.{0,64}\b(?:done|hadir|amin|setuju|angka|kata)\b/i,
  /\b(?:simpan|save)\s+(?:postingan|post|panduan|catatan)\s+ini\b/i,
];
const PILLAR_HASHTAG_RULES: Record<string, { allowed: string[]; fallback: string }> = {
  github: { allowed: ['#github', '#Tech'], fallback: '#github' },
  ai: { allowed: ['#vibecoding', '#AI'], fallback: '#AI' },
  security: { allowed: ['#vibecoding', '#AI'], fallback: '#AI' },
  umkm: { allowed: ['#UMKM'], fallback: '#UMKM' },
};

export function runQualityGate(content: PostContent, recentPosts: string[] = []): QualityResult {
  const reasons: string[] = [];
  let score = 100;
  const mainText = content.text.trim();
  const fullText = `${mainText} ${(content.replies || []).join(' ')}`.trim();
  const hook = firstSentence(mainText);
  if (content.requireAccountPositioning && !hasAccountPositioning(fullText)) {
    reasons.push('Nội dung phải gắn với định vị tài khoản: công việc UMKM/builder với AI, automation hoặc website');
    score -= 100;
  }
  if (content.rejectUnverifiedOutcomeClaims && hasUnverifiedOutcomeClaim(fullText)) {
    reasons.push('Cấm tuyên bố kết quả, khách hàng, testimoni, thu nhập hoặc chuyển đổi không có bằng chứng xác thực');
    score -= 100;
  }
  if (content.standaloneOnly && content.replies.some(Boolean)) {
    reasons.push('Nội dung phải đứng riêng trong một post; không dùng replies của thread');
    score -= 100;
  }

  // 1. Hook check
  if (hook.length < 20) {
    reasons.push('Hook quá ngắn — phải mạnh ngay ở câu đầu tiên');
    score -= 20;
  }
  if (!hasHookSignal(hook, content.language || 'id')) {
    reasons.push('Hook phải thể hiện vấn đề, tương phản, câu hỏi, bằng chứng/quan sát từ nguồn, tò mò được nội dung trả lời, con số hoặc kết quả cụ thể');
    score -= 35;
  }

  const misleadingBait = [
    /pasti viral/i,
    /dijamin viral/i,
    /rahasia yang (?:tidak|mereka) (?:ingin|mau) kamu tahu/i,
    /100% (?:berhasil|ampuh)/i,
    /tanpa (?:usaha|modal|risiko) sama sekali/i,
  ];
  if (misleadingBait.some(pattern => pattern.test(hook))) {
    reasons.push('Hook chứa tuyên bố clickbait không thể xác minh');
    score -= 25;
  }

  // Meta's published policy is about deceptive or artificial engagement, not a secret list of words.
  // Keep natural questions, but reject explicit engagement-bait instructions.
  if (ENGAGEMENT_BAIT_PATTERNS.some(pattern => pattern.test(fullText))) {
    reasons.push('Cấm CTA engagement bait; dùng một câu hỏi trải nghiệm tự nhiên');
    score -= 100;
  }

  // 2. SEO keyword plan: trust the server-selected plan, not model metadata.
  const requiredKeywords = uniqueKeywords(content.requiredKeywords?.length ? content.requiredKeywords : content.keywords);
  if (requiredKeywords.length > 0) {
    const [primaryKeyword, ...derivatives] = requiredKeywords;
    if (!containsKeyword(mainText.slice(0, 100), primaryKeyword)) {
      reasons.push(`Từ khóa chính ("${primaryKeyword}") phải nằm trong 100 ký tự đầu`);
      score -= 15;
    }
    if (derivatives.length > 0 && !derivatives.some(keyword => containsKeyword(fullText, keyword))) {
      reasons.push('Phải dùng ít nhất một từ khóa phụ một cách tự nhiên');
      score -= 15;
    }
  } else {
    reasons.push('Không có kế hoạch từ khóa SEO');
    score -= 15;
  }

  // 3. Source check
  if (!content.sourceUrls?.length) {
    reasons.push('Không có liên kết nguồn');
    score -= 25;
  } else {
    for (const url of content.sourceUrls) {
      try {
        new URL(url);
      } catch {
        reasons.push(`Liên kết không hợp lệ: ${url}`);
        score -= 10;
      }
    }
  }

  // 4. Required repository/skill URL check
  if (content.requiredResourceUrl && !fullText.includes(content.requiredResourceUrl)) {
    reasons.push(`URL ${content.requiredResourceUrl} bắt buộc phải được ghi đầy đủ trong nội dung`);
    score -= 100;
  }

  const contentUrls = extractContentUrls(fullText);
  if (contentUrls.length > 1) {
    reasons.push('Tối đa một URL external canonical mỗi nội dung; không dồn nhiều liên kết');
    score -= 100;
  }
  for (const url of contentUrls) {
    if (url.protocol !== 'https:') {
      reasons.push('URL public phải là HTTPS');
      score -= 100;
    }
    if (url.username || url.password || LINK_SHORTENERS.has(url.hostname.toLocaleLowerCase('en-US'))) {
      reasons.push('Cấm URL shortener hoặc URL chứa thông tin đăng nhập');
      score -= 100;
    }
    if ([...url.searchParams.keys()].some(key => TRACKING_PARAM.test(key))) {
      reasons.push('Cấm URL tracking; dùng liên kết canonical');
      score -= 100;
    }
  }
  if (content.allowedSourceUrls?.length) {
    const allowed = new Set(content.allowedSourceUrls.map(normalizeUrlHref));
    for (const url of contentUrls) {
      if (!allowed.has(url.href)) {
        reasons.push(`URL không thuộc nguồn được cấp: ${url.href}`);
        score -= 100;
      }
    }
  }

  // 5. Length check
  if (fullText.length > THREADS_LIMITS.TEXT_LIMIT * (1 + (content.replies?.length || 0))) {
    reasons.push(`Nội dung quá dài (${fullText.length} ký tự)`);
    score -= 20;
  }
  const overlongPart = [mainText, ...(content.replies || [])].findIndex(part => part.length > THREADS_LIMITS.TEXT_LIMIT);
  if (overlongPart >= 0) {
    reasons.push(`${overlongPart === 0 ? 'Post chính' : `Reply ${overlongPart}`} vượt quá ${THREADS_LIMITS.TEXT_LIMIT} ký tự`);
    score -= 100;
  }

  // 5. Hard selling check
  const hardSellingPatterns = [
    /beli sekarang/i,
    /diskon terbatas/i,
    /harga promo/i,
    /hanya hari ini/i,
    /stock limited/i,
    /order now/i,
    /limited time/i,
  ];
  for (const pattern of hardSellingPatterns) {
    if (pattern.test(fullText)) {
      reasons.push(`Phát hiện hard selling: "${pattern.source}"`);
      score -= 30;
    }
  }

  // 6. Conversation prompt — exactly one substantive, natural question.
  const ctaCount = countNaturalQuestionCtas(fullText);
  if (ctaCount === 0) {
    reasons.push('Nội dung bắt buộc có một CTA tương tác tự nhiên');
    score -= 40;
  }
  if (ctaCount > 1) {
    reasons.push('Quá nhiều CTA (tối đa 1 mỗi bài)');
    score -= 15;
  }

  // 7. Core-topic duplicate check: rejects paraphrases, not only byte-identical copy.
  for (const recent of recentPosts) {
    if (topicSimilarity(fullText, recent) >= 0.4) {
      reasons.push('Nội dung chính quá giống bài trong 14 ngày gần nhất');
      score -= 100;
      break;
    }
  }

  const currentYear = String(new Date().getFullYear());
  const staleYears = (fullText.match(/\b20\d{2}\b/g) || []).filter(year => year !== currentYear);
  if (staleYears.length > 0) {
    reasons.push(`Nội dung nhắc năm cũ: ${[...new Set(staleYears)].join(', ')}`);
    score -= 100;
  }

  // 8. Education/promotion boundary
  if (content.postType === 'education' && content.promoWebsiteUrl && fullText.toLocaleLowerCase('en-US').includes(content.promoWebsiteUrl.toLocaleLowerCase('en-US'))) {
    reasons.push(`Nội dung giáo dục không được chứa ${content.promoWebsiteUrl} hoặc CTA bán hàng`);
    score -= 100;
  }
  if (content.postType === 'promotion') {
    if (!content.softSelling) {
      reasons.push('Bài quảng bá phải là soft selling');
      score -= 20;
    }
    if (content.promoOffer && !containsKeyword(fullText, content.promoOffer)) {
      reasons.push('Bài quảng bá bắt buộc nêu offer liên quan');
      score -= 40;
    }
    if (content.promoReason && !containsKeyword(fullText, content.promoReason)) {
      reasons.push('Bài quảng bá bắt buộc nêu lý do/lợi ích liên quan');
      score -= 40;
    }
  }

  // 9. Language check
  const englishPhrases = ['in today', 'in this', 'is a', 'this is a'];
  if ((content.language || 'id') === 'id' && englishPhrases.filter(phrase => fullText.toLowerCase().includes(phrase)).length > 2) {
    reasons.push('Nội dung có quá nhiều tiếng Anh');
    score -= 10;
  }

  // 10. Hashtag check
  const hashtags = fullText.match(HASHTAG_PATTERN) || [];
  if (hashtags.length < 1 || hashtags.length > 3) {
    reasons.push('Số hashtag phải là 1-3 và liên quan');
    score -= 10;
  } else if (new Set(hashtags.map(tag => tag.toLocaleLowerCase('id-ID'))).size !== hashtags.length) {
    reasons.push('Hashtag không được lặp lại');
    score -= 10;
  }
  const hashtagRule = content.pillar ? PILLAR_HASHTAG_RULES[content.pillar] : undefined;
  if (hashtagRule && !hashtagRule.allowed.some(tag => tag.toLocaleLowerCase('id-ID') === hashtags[0]?.toLocaleLowerCase('id-ID'))) {
    reasons.push(`Hashtag đầu tiên bắt buộc ${hashtagRule.allowed.join(' hoặc ')}`);
    score -= 100;
  }

  return { passed: score >= 70, score: Math.max(0, score), reasons };
}

export function formatPostText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map(paragraph => paragraph.split('\n').map(line => line.trim().replace(/[\t ]+/g, ' ')).filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function ensureNaturalQuestionCta(text: string, replies: string[], mechanism = '', language: 'id' | 'en' | 'vi' = 'id'): { text: string; replies: string[] } {
  const parts = [text, ...replies];
  if (countNaturalQuestionCtas(parts.join(' ')) === 1) return { text, replies };
  const options = language === 'vi'
    ? mechanism === 'choice_ab'
      ? ['Bạn sẽ sửa phần nào trước: quy trình hay tính năng mới?', 'Nếu phải chọn một, bạn ưu tiên củng cố nền tảng hay thêm tính năng mới?']
      : mechanism === 'self_diagnosis'
        ? ['Phần nào trong quy trình của bạn hay bị kẹt ở giữa?', 'Ở đâu quy trình của bạn thường phải kiểm tra lại lần hai?']
        : mechanism === 'counter_opinion'
          ? ['Phần nào trong cách tiếp cận này bạn thấy cần tranh luận nhất?', 'Bạn có đồng ý ưu tiên bước này không, hay có ưu tiên khác?']
          : ['Theo kinh nghiệm của bạn, phần nào hay bị tắc nghẽn nhất?', 'Vấn đề này thường xuất hiện ở khâu nào trong nhóm của bạn?']
    : language === 'en'
    ? mechanism === 'choice_ab'
      ? ['Which would you fix first: the workflow or the next feature?', 'Would you fix the foundation now or add another feature first?']
      : mechanism === 'self_diagnosis'
        ? ['Which part of your workflow most often gets stuck?', 'Where does your process most often need a second check?']
        : mechanism === 'counter_opinion'
          ? ['Which part of this approach would you challenge?', 'Would you prioritize this step, or choose another first?']
          : ['Where does this problem most often appear in your team?', 'What part of this process causes the most friction for you?']
    : mechanism === 'choice_ab'
      ? ['Di kerjaanmu, kamu lebih pilih rapikan alurnya sekarang atau tunggu masalahnya makin sering muncul?', 'Kalau harus pilih satu dulu, kamu rapikan fondasi atau tambah fitur baru?']
      : mechanism === 'self_diagnosis'
        ? ['Bagian mana dari alur kerjamu yang paling sering bikin proses berhenti di tengah?', 'Di titik mana prosesmu paling sering butuh dicek ulang?']
        : mechanism === 'counter_opinion'
          ? ['Menurutmu, bagian mana dari pendekatan ini yang paling layak diperdebatkan?', 'Kamu setuju langkah ini didahulukan, atau ada prioritas lain?']
          : ['Pengalamanmu, bagian mana yang paling sering jadi titik macet?', 'Masalah seperti ini paling sering muncul di bagian mana di timmu?'];
  const cta = options[text.length % options.length];
  const last = parts.length - 1;
  const candidate = `${parts[last]}\n\n${cta}`;
  if (candidate.length <= THREADS_LIMITS.TEXT_LIMIT) parts[last] = candidate;
  else parts.push(cta);
  return { text: parts[0], replies: parts.slice(1) };
}

export function splitOverlongThreadParts(text: string, replies: string[]): { text: string; replies: string[] } {
  const parts = [text, ...replies].flatMap(splitThreadPart);
  return { text: parts[0] || '', replies: parts.slice(1) };
}

function splitThreadPart(value: string): string[] {
  const parts: string[] = [];
  let remaining = value.trim();
  while (remaining.length > THREADS_LIMITS.TEXT_LIMIT) {
    const window = remaining.slice(0, THREADS_LIMITS.TEXT_LIMIT + 1);
    const splitAt = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '), window.lastIndexOf(' '));
    const cut = splitAt > 120 ? splitAt + (/[.!?]/.test(remaining[splitAt]) ? 1 : 0) : THREADS_LIMITS.TEXT_LIMIT;
    parts.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function normalizePillarHashtags(text: string, replies: string[], pillar: string): { text: string; replies: string[] } {
  const rule = PILLAR_HASHTAG_RULES[pillar];
  const parts = [text, ...replies];
  if (!rule) return { text: formatPostText(text), replies: replies.map(formatPostText) };

  const hashtags = parts.flatMap(part => part.match(HASHTAG_PATTERN) || []);
  const allowed = new Map(rule.allowed.map(tag => [tag.toLocaleLowerCase('id-ID'), tag]));
  const selected = allowed.get(hashtags.find(tag => allowed.has(tag.toLocaleLowerCase('id-ID')))?.toLocaleLowerCase('id-ID') || '') || rule.fallback;
  const seen = new Set(allowed.keys());
  const extras: string[] = [];
  for (const tag of hashtags) {
    const key = tag.toLocaleLowerCase('id-ID');
    if (seen.has(key)) continue;
    seen.add(key);
    extras.push(tag);
    if (extras.length === 2) break;
  }

  const normalized = parts.map(part => formatPostText(part.replace(HASHTAG_PATTERN, ' ')));
  const target = normalized.length - 1;
  const selectedTags = [selected];
  for (const extra of extras) {
    const candidate = formatPostText(`${normalized[target]}\n\n${[...selectedTags, extra].join(' ')}`);
    if (candidate.length <= THREADS_LIMITS.TEXT_LIMIT) selectedTags.push(extra);
  }
  const candidate = formatPostText(`${normalized[target]}\n\n${selectedTags.join(' ')}`);
  if (candidate.length <= THREADS_LIMITS.TEXT_LIMIT) normalized[target] = candidate;
  else normalized.push(selected);
  return { text: normalized[0], replies: normalized.slice(1) };
}

function firstSentence(text: string): string {
  return (text.slice(0, 140).match(/^[\s\S]*?[.!?](?=\s|$)|^[\s\S]+$/)?.[0] || '').trim();
}

function hasHookSignal(hook: string, language: 'id' | 'en' | 'vi' = 'id'): boolean {
  if (language === 'vi') {
    // JS \b is ASCII-only and never matches Vietnamese diacritics, so use Unicode letter lookarounds.
    // Wordlist keeps only discriminative signals (contrast, problem, how-to, observation); overly common
    // words (có, được, đã, đang, mà...) are deliberately excluded so the gate still separates good/bad hooks.
    const vi = (words: string) => new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, 'iu');
    return [
      /\b\d+\b/,
      /\?$/,
      vi('nhưng|tuy nhiên|tuy|thay vì|trong khi|so với|ngược lại|thực tế|thực ra'),
      vi('không|chưa|lỗi|vấn đề|sai|chậm|khó|nguy|rủi ro|thất bại|tránh|lãng phí|tốn kém'),
      vi('cách|bước|mẹo|kiểm tra|thử|so sánh|số liệu|dữ liệu|báo cáo|nghiên cứu|nên'),
      vi('người ta|vẫn nghĩ|vẫn tưởng|cho rằng|đa số|phần lớn|theo nguồn'),
    ].some(pattern => pattern.test(hook));
  }
  if (language === 'en') return [
    /\b\d+\b/,
    /\?$/,
    /\b(?:instead|rather|although|but|yet|before|after|only|first|most|why|how|what|when|problem|mistake|result|cost|risk|source)\b/i,
    /\b(?:không|chưa|đã|đang|thường|hay|nên|tránh|lỗi|vấn đề|sai|chậm|khó|quan trọng|có|được|bị)\b/i,
  ].some(pattern => pattern.test(hook));
  return [
    /\b\d+\b/,
    /\?$/,
    /\b(bukan|ternyata|alih-alih|daripada|padahal|meski|walau)\b/i,
    /\b(banyak\s+(?:pembeli|pesanan|transaksi|pemilik|usaha|akun|tim)|coba|tes|pilih)\b/i,
    /\b(?:banyak yang (?:kira|mengira|anggap|menganggap)|terlalu|observasi|dulu|bikin|bereskan|pakai|rugi|abaikan|mengabaikan|mengorbankan|percuma|masih|sering|saat|ketika|tanpa|faktanya|nyatanya|uji|pasrah)\b/i,
    /\b(kesalahan|jangan|hindari|stop|masalah|sulit|bingung|lambat|lelet|sepi|gagal|batal|rugi|boros)\b/i,
    /\b(cara|langkah|contoh|template|checklist|ceklist|tips|panduan)\b/i,
    /\b(?:pasang|mulai|pilih|pakai|cek|ukur|bandingkan|hindari|tunda|putuskan|patuhi)\b[\s\S]{0,100}\batau\b/i,
    /\b(menurut|berdasarkan|data|laporan|catatan|dokumentasi|riset|studi)\b/i,
    /\b(ini yang|yang sering|yang bikin|yang membuat|alasannya|dampaknya|hasilnya)\b/i,
  ].some(pattern => pattern.test(hook));
}

function hasAccountPositioning(text: string): boolean {
  const appliedTopic = /\b(?:ai|automation|otomasi|website|web|landing page|seo|coding|developer|deploy|agent)\b/i.test(text);
  const audience = /\b(?:umkm|usaha|bisnis|toko|pemilik|builder|developer|tim|freelance|klien)\b/i.test(text);
  return appliedTopic && audience;
}

function hasUnverifiedOutcomeClaim(text: string): boolean {
  return [
    /\b(?:klien|client|customer)\s+(?:kami|saya|aku)\b/i,
    /\b(?:proyek|project)\s+(?:kami|saya|aku)\b/i,
    /\b(?:omzet|revenue|pendapatan|konversi|conversion)\b.{0,32}\b(?:naik|turun|meningkat|bertambah|hasil)\b/i,
    /\b(?:testimonial|testimoni)\b/i,
  ].some(pattern => pattern.test(text));
}

function countNaturalQuestionCtas(text: string): number {
  const cleaned = text.replace(/(?:#[\p{L}\p{N}_]+\s*)+$/gu, '').trim();
  const tailStart = Math.max(0, cleaned.length - 280);
  const tail = cleaned.slice(tailStart);
  // Từ khóa câu hỏi tiếng Việt. Dùng (?<!\p{L})/(?!\p{L}) thay \b vì \b không hoạt động
  // với ký tự có dấu (vd "Bạn", "đã"...). Từ dài xếp trước từ ngắn.
  const questions = [...tail.matchAll(/(?:\b(?:apa|apakah|mana|bagaimana|kenapa|kamu|kalian|pilih|pernah|sudah|masih|lebih suka|atau|tim|menurutmu|which|what|where|when|why|how|would|could|should|your|you|team|experience)\b|\b[\p{L}]+mu\b|(?<![\p{L}])(?:bạn|anh|chị|em|mình|ta|đã|chưa|thường|hay|nên|thấy|nghĩ|muốn|dùng|sử dụng|thử|áp dụng|khi nào|tại sao|như thế nào|ra sao|thế nào|có thể|bao giờ)(?![\p{L}]))[^?]{0,180}\?/giu)];
  const question = questions.at(-1);
  let count = question ? 1 : 0;
  if (!question && /\bpilih(?: mana)?\s*:\s*A[.):][\s\S]{0,100}\bB[.):]/iu.test(tail)) count = 1;
  // Dạng A/B tiếng Việt: "Bạn chọn A hay B?"
  if (!question && /(?<![\p{L}])(?:bạn|anh|chị|mình)(?![\p{L}])[^?]{0,80}\bA[.):][\s\S]{0,60}(?:hay|hoặc|or)\s*B[.):]/iu.test(tail)) count = 1;
  return count;
}

function extractContentUrls(text: string): URL[] {
  const urls: URL[] = [];
  for (const match of text.match(URL_PATTERN) || []) {
    try { urls.push(new URL(match.replace(/[.,!?]+$/, ''))); } catch {}
  }
  return urls;
}

function normalizeUrlHref(value: string): string {
  try { return new URL(value).href; } catch { return value; }
}

export function listUrlsInText(text: string): string[] {
  return extractContentUrls(text).map(url => url.href);
}

function uniqueKeywords(keywords: string[] = []): string[] {
  return [...new Set(keywords.map(keyword => keyword.trim()).filter(Boolean))];
}

function containsKeyword(text: string, keyword: string): boolean {
  return normalize(text).includes(normalize(keyword));
}

function topicSimilarity(left: string, right: string): number {
  const tokens = (value: string) => new Set((normalize(value).match(/[a-z0-9]{4,}/g) || []).filter(token => !STOP_WORDS.has(token)));
  const a = tokens(left);
  const b = tokens(right);
  const shared = [...a].filter(token => b.has(token)).length;
  return shared / Math.max(1, a.size + b.size - shared);
}

const STOP_WORDS = new Set('yang dan untuk dengan dari pada ini itu di ke adalah sebagai bisa agar atau juga dalam karena buat bagi sudah akan tidak lebih jika kamu kami saya'.split(' '));

function normalize(value: string): string {
  // Strip dấu tiếng Việt ĐÚNG cách trước khi loại ký tự không phải a-z0-9:
  // NFD tách dấu thành combining marks rồi bỏ chúng; đ/Đ là chữ riêng phải map thủ công.
  // Nhờ vậy "Công nghệ" -> "cong nghe" và keyword/CTA/duplicate-check hoạt động với tiếng Việt.
  // Tiếng Indonesia/Anh không có dấu nên hành vi không đổi.
  return ` ${value
    .toLocaleLowerCase('id-ID')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // combining marks U+0300–U+036F
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()} `;
}
