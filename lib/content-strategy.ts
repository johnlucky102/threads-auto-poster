import { getContentPillar } from './content-pillars';

export interface ContentStrategy {
  label: string;
  topicTag: string;
  keywords: string[];
  hookInstruction: string;
  hookMechanism: string;
  contentFormat: string;
  formatInstruction: string;
  ctaMechanism: string;
  ctaInstruction: string;
}

type Strategy = {
  label: string;
  topicTag: string;
  clusters: string[][];
};

const STRATEGIES: Record<string, Strategy> = {
  github: {
    label: 'GitHub repo terbaik',
    topicTag: 'GitHub',
    clusters: [
      ['repo GitHub terbaik', 'repository open source', 'tools developer gratis'],
      ['GitHub trending', 'repo open source terbaru', 'project coding untuk portofolio'],
      ['proyek open source untuk pemula', 'contoh project GitHub', 'belajar coding dari GitHub'],
    ],
  },
  ai: {
    label: 'AI agent skill terbaik',
    topicTag: 'Artificial Intelligence',
    clusters: [
      ['AI agent', 'tools AI untuk kerja', 'otomatisasi dengan AI'],
      ['agent skill', 'workflow AI agent', 'skill AI agent terbaik'],
      ['tools AI gratis', 'cara memakai AI untuk kerja', 'otomatisasi kerja dengan AI'],
    ],
  },
  umkm: {
    label: 'Website untuk UMKM',
    topicTag: 'Small Business',
    clusters: [
      ['website UMKM', 'website bisnis profesional', 'cara membuat website usaha'],
      ['jasa pembuatan website', 'website untuk bisnis kecil', 'digital marketing UMKM'],
      ['go digital UMKM', 'contoh website usaha', 'website untuk meningkatkan penjualan'],
    ],
  },
  security: {
    label: 'Cyber security',
    topicTag: 'Cybersecurity',
    clusters: [
      ['keamanan siber', 'tips keamanan akun', 'cara menghindari phishing'],
      ['keamanan website', 'cyber security untuk bisnis', 'melindungi akun online'],
      ['cara mengamankan akun', 'tanda phishing', 'keamanan data bisnis'],
    ],
  },
  'ai-news-update': {
    label: 'NewsAI / Berita AI terbaru',
    topicTag: 'AI News',
    clusters: [
      ['berita AI terbaru', 'perkembangan kecerdasan buatan', 'update AI hari ini'],
      ['rilis model AI', 'riset AI terbaru', 'dampak AI untuk developer'],
      ['AI agents terbaru', 'kebijakan AI', 'tren AI global'],
    ],
  },
  'programmer-quotes': {
    label: 'Quotes of the day — Programmer/VibeCoder',
    topicTag: 'Programmer Mindset',
    clusters: [
      ['quote programmer', 'kutipan coding', 'mindset developer'],
      ['quote software engineering', 'clean code', 'belajar programming'],
      ['VibeCoder', 'developer mindset', 'kualitas kode'],
    ],
  },
};

const FALLBACK: Strategy = STRATEGIES.github;
const EN_STRATEGIES: Record<string, Strategy> = {
  github: { label: 'Best GitHub repositories', topicTag: 'GitHub', clusters: [['best GitHub repositories', 'open source repositories', 'free developer tools'], ['GitHub trending', 'new open source repositories', 'coding projects for portfolios']] },
  ai: { label: 'Best AI agent skills', topicTag: 'Artificial Intelligence', clusters: [['AI agents', 'AI tools for work', 'automation with AI'], ['agent skills', 'AI agent workflows', 'best AI agent skills']] },
  umkm: { label: 'Websites for small businesses', topicTag: 'Small Business', clusters: [['small business website', 'professional business website', 'how to build a business website'], ['website for small businesses', 'small business digital marketing', 'grow a small business online']] },
  security: { label: 'Cybersecurity', topicTag: 'Cybersecurity', clusters: [['cybersecurity', 'account security tips', 'how to avoid phishing'], ['website security', 'cybersecurity for business', 'protect online accounts']] },
};

const HOOK_MECHANISMS = ['source_impact', 'tradeoff', 'symptom_diagnosis', 'evidence_result', 'curiosity_answered', 'practical_observation', 'misconception_correction', 'self_diagnosis', 'before_after', 'decision_consequence', 'quick_test', 'specific_question'];
const CONTENT_FORMATS = [
  ['source_consequence', 'Mulai dari satu temuan sumber, lalu tunjukkan akibatnya dalam situasi kerja pembaca.'],
  ['tradeoff', 'Bandingkan dua pilihan nyata; beri pembaca alasan memilih, bukan sekadar definisi.'],
  ['mini_case', 'Buat teardown pendek: masalah yang terlihat, keputusan kecil, lalu dampaknya. Jangan mengarang hasil atau pengalaman pribadi.'],
  ['checklist', 'Tulis 2-3 cek cepat yang bisa dilakukan hari ini, bukan daftar teori.'],
  ['misconception', 'Buka dengan asumsi yang sering muncul, lalu koreksi dengan bukti dan contoh kerja nyata.'],
  ['process_story', 'Gunakan alur gesekan → langkah → pelajaran praktis tanpa mengaku punya pengalaman yang tidak ada di sumber.'],
  ['evidence_opinion', 'Buat opini tegas tapi wajar, lalu uji dengan satu bukti dan satu batasannya.'],
] as const;
const CTA_MECHANISMS = [
  ['choice_ab', 'Akhiri dengan satu pilihan A/B yang mudah dijawab.'],
  ['field_experience', 'Akhiri dengan satu pertanyaan pengalaman lapangan yang spesifik.'],
  ['self_diagnosis', 'Akhiri dengan satu pertanyaan diagnosis singkat untuk kondisi pembaca.'],
  ['counter_opinion', 'Akhiri dengan satu pertanyaan pendapat kontra yang relevan.'],
] as const;

const HOOK_INSTRUCTIONS = [
  'Mulai dari masalah atau kerugian nyata yang dapat dijelaskan oleh SOURCE EXCERPTS.',
  'Mulai dari kontras yang membantah asumsi umum, lalu buktikan dengan SOURCE EXCERPTS.',
  'Mulai dari gejala spesifik yang bisa dikenali pembaca, lalu tunjukkan penyebab atau langkah berikutnya.',
  'Mulai dari hasil atau perubahan yang bisa dibuktikan oleh SOURCE EXCERPTS, bukan janji.',
  'Mulai dengan rasa ingin tahu yang jujur: sebut detail penting dari SOURCE EXCERPTS, lalu jawab di isi.',
  'Mulai dari observasi atau pola praktis yang muncul dari SOURCE EXCERPTS.',
  'Mulai dari trade-off nyata: apa yang dikorbankan jika satu pilihan diabaikan.',
  'Mulai dari miskonsepsi yang dikoreksi oleh SOURCE EXCERPTS.',
  'Mulai dari pertanyaan diagnosis yang membuat pembaca mengecek kondisi mereka sendiri.',
  'Mulai dari perbandingan sebelum/sesudah atau lama/baru yang didukung SOURCE EXCERPTS.',
  'Mulai dari keputusan praktis yang harus diambil pembaca, dengan konsekuensi yang jelas.',
  'Mulai dari langkah uji singkat yang dapat langsung dilakukan pembaca berdasarkan SOURCE EXCERPTS.',
];
const EN_HOOK_INSTRUCTIONS = [
  'Start with a real problem or loss that SOURCE EXCERPTS can explain.',
  'Start with a contrast that challenges a common assumption, then prove it with SOURCE EXCERPTS.',
  'Start with a specific symptom readers can recognize, then show the cause or next step.',
  'Start with a result supported by SOURCE EXCERPTS, not a promise.',
  'Start with honest curiosity: name an important detail from SOURCE EXCERPTS, then answer it.',
  'Start with a practical observation or pattern from SOURCE EXCERPTS.',
  'Start with a real trade-off and what gets sacrificed when one option is ignored.',
  'Start with a misconception corrected by SOURCE EXCERPTS.',
  'Start with a diagnostic question that makes readers check their own situation.',
  'Start with a before/after or old/new comparison supported by SOURCE EXCERPTS.',
  'Start with a practical decision readers need to make and its consequence.',
  'Start with a short test readers can do today based on SOURCE EXCERPTS.',
];
const EN_CONTENT_FORMATS = [
  ['source_consequence', 'Start from one source finding and show its consequence in the reader\'s work.'],
  ['tradeoff', 'Compare two real choices and explain when each is useful.'],
  ['mini_case', 'Use a short teardown: visible problem, small decision, and evidence-based impact.'],
  ['checklist', 'Give 2-3 checks the reader can do today, not a theory list.'],
  ['misconception', 'Open with a common assumption and correct it with evidence and a real example.'],
  ['process_story', 'Use friction → step → practical lesson without claiming personal experience not in the source.'],
  ['evidence_opinion', 'Give a clear opinion, test it with one piece of evidence, and state one limit.'],
] as const;
const EN_CTA_MECHANISMS = [
  ['choice_ab', 'End with one easy A/B choice.'],
  ['field_experience', 'End with one specific question about practical experience.'],
  ['self_diagnosis', 'End with one short diagnostic question.'],
  ['counter_opinion', 'End with one relevant counter-opinion question.'],
] as const;

// ===== Bộ chiến lược tiếng Việt (locale 'vi') =====
// topicTag giữ ASCII để an toàn khi gửi lên Threads API; keywords là tiếng Việt tự nhiên,
// ngắn, dễ xuất hiện tự nhiên trong 100 ký tự đầu bài (yêu cầu của quality gate).
const VI_STRATEGIES: Record<string, Strategy> = {
  'ai-news': {
    label: 'Tin AI & công nghệ',
    topicTag: 'AI News',
    clusters: [
      ['trí tuệ nhân tạo', 'công nghệ AI', 'mô hình AI'],
      ['AI tạo sinh', 'xu hướng AI', 'ứng dụng AI'],
    ],
  },
  'ai-tools': {
    label: 'Công cụ AI',
    topicTag: 'AI Tools',
    clusters: [
      ['công cụ AI', 'tự động hóa', 'ứng dụng AI'],
      ['AI agent', 'workflow AI', 'AI cho công việc'],
    ],
  },
  'tech-vn': {
    label: 'Công nghệ Việt Nam',
    topicTag: 'Tech Vietnam',
    clusters: [
      ['công nghệ Việt Nam', 'startup Việt', 'sản phẩm công nghệ'],
      ['tin công nghệ', 'công ty công nghệ', 'đổi mới sáng tạo'],
    ],
  },
  'dev-insights': {
    label: 'Góc nhìn lập trình viên',
    topicTag: 'Developer Insights',
    clusters: [
      ['kinh nghiệm lập trình', 'lập trình viên', 'clean code'],
      ['học lập trình', 'tips coding', 'career developer'],
    ],
  },
  'ai-research': {
    label: 'Nghiên cứu AI',
    topicTag: 'AI Research',
    clusters: [
      ['nghiên cứu AI', 'machine learning', 'mô hình AI'],
      ['đột phá AI', 'xu hướng AI', 'bài nghiên cứu'],
    ],
  },
};

const VI_HOOK_INSTRUCTIONS = [
  'Bắt đầu từ vấn đề hoặc thiệt hại thực tế mà SOURCE EXCERPTS có thể giải thích.',
  'Bắt đầu từ một tương phản bác bỏ giả định phổ biến, rồi chứng minh bằng SOURCE EXCERPTS.',
  'Bắt đầu từ triệu chứng cụ thể người đọc nhận ra, rồi chỉ ra nguyên nhân hoặc bước tiếp theo.',
  'Bắt đầu từ kết quả hoặc thay đổi được SOURCE EXCERPTS chứng minh, không phải lời hứa.',
  'Bắt đầu bằng sự tò mò chân thật: nêu một chi tiết quan trọng từ SOURCE EXCERPTS, rồi trả lời trong nội dung.',
  'Bắt đầu từ quan sát hoặc mô hình thực tế xuất hiện trong SOURCE EXCERPTS.',
  'Bắt đầu từ trade-off thực tế: điều gì bị đánh đổi nếu bỏ qua một lựa chọn.',
  'Bắt đầu từ một ngộ nhận được SOURCE EXCERPTS sửa lại.',
  'Bắt đầu từ câu hỏi chẩn đoán khiến người đọc tự kiểm tra tình trạng của mình.',
  'Bắt đầu từ so sánh trước/sau hoặc cũ/mới được SOURCE EXCERPTS hỗ trợ.',
  'Bắt đầu từ quyết định thực tế người đọc phải đưa ra, với hậu quả rõ ràng.',
  'Bắt đầu từ bước thử ngắn người đọc làm được ngay hôm nay dựa trên SOURCE EXCERPTS.',
];
const VI_CONTENT_FORMATS = [
  ['source_consequence', 'Bắt đầu từ một phát hiện trong nguồn, rồi chỉ ra hệ quả trong công việc của người đọc.'],
  ['tradeoff', 'So sánh hai lựa chọn thực tế; cho người đọc lý do chọn, không chỉ định nghĩa.'],
  ['mini_case', 'Làm teardown ngắn: vấn đề nhìn thấy, quyết định nhỏ, rồi tác động có bằng chứng. Không bịa kết quả hay trải nghiệm cá nhân.'],
  ['checklist', 'Viết 2-3 mục kiểm tra nhanh làm được hôm nay, không phải danh sách lý thuyết.'],
  ['misconception', 'Mở bằng một giả định phổ biến, rồi sửa bằng bằng chứng và ví dụ thực tế.'],
  ['process_story', 'Dùng mạch ma sát → bước → bài học thực tế, không nhận trải nghiệm không có trong nguồn.'],
  ['evidence_opinion', 'Đưa quan điểm rõ ràng nhưng hợp lý, kiểm chứng bằng một bằng chứng và nêu một giới hạn.'],
] as const;
const VI_CTA_MECHANISMS = [
  ['choice_ab', 'Kết thúc bằng một lựa chọn A/B dễ trả lời.'],
  ['field_experience', 'Kết thúc bằng một câu hỏi về trải nghiệm thực tế cụ thể.'],
  ['self_diagnosis', 'Kết thúc bằng một câu hỏi chẩn đoán ngắn cho tình trạng người đọc.'],
  ['counter_opinion', 'Kết thúc bằng một câu hỏi ý kiến phản biện liên quan.'],
] as const;

export function getContentStrategy(pillar: string, seed = '', variation = 0, locale: 'id' | 'en' | 'vi' = 'id'): ContentStrategy {
  const configuredPillar = getContentPillar(pillar);
  const useVi = locale === 'vi';
  const useEn = locale === 'en';
  const strategyMap = useVi ? VI_STRATEGIES : useEn ? EN_STRATEGIES : STRATEGIES;
  const strategy = strategyMap[pillar] || (configuredPillar ? {
    label: configuredPillar.name,
    topicTag: configuredPillar.name,
    clusters: useVi
      ? [[configuredPillar.name, 'công nghệ', 'AI']]
      : [[configuredPillar.name, `${configuredPillar.name} practical`, `how to use ${configuredPillar.name}`]],
  } : useVi ? VI_STRATEGIES['ai-news'] : useEn ? EN_STRATEGIES.github : FALLBACK);
  const hookInstructions = useVi ? VI_HOOK_INSTRUCTIONS : useEn ? EN_HOOK_INSTRUCTIONS : HOOK_INSTRUCTIONS;
  const contentFormats = useVi ? VI_CONTENT_FORMATS : useEn ? EN_CONTENT_FORMATS : CONTENT_FORMATS;
  const ctaMechanisms = useVi ? VI_CTA_MECHANISMS : useEn ? EN_CTA_MECHANISMS : CTA_MECHANISMS;
  const safeVariation = Math.max(0, Math.floor(variation));
  const cluster = strategy.clusters[(stableIndex(`${pillar}:${seed}`, strategy.clusters.length) + safeVariation) % strategy.clusters.length];
  const hookIndex = (stableIndex(pillar, hookInstructions.length) + safeVariation) % hookInstructions.length;
  const format = contentFormats[(stableIndex(`${pillar}:format:${seed}`, contentFormats.length) + safeVariation) % contentFormats.length];
  const cta = ctaMechanisms[(stableIndex(`${pillar}:cta:${seed}`, ctaMechanisms.length) + safeVariation) % ctaMechanisms.length];
  return { label: strategy.label, topicTag: strategy.topicTag, keywords: cluster, hookInstruction: hookInstructions[hookIndex], hookMechanism: HOOK_MECHANISMS[hookIndex], contentFormat: format[0], formatInstruction: format[1], ctaMechanism: cta[0], ctaInstruction: cta[1] };
}

function stableIndex(value: string, length: number): number {
  let hash = 0;
  for (const char of value) hash = ((hash * 31) + char.charCodeAt(0)) >>> 0;
  return hash % length;
}
