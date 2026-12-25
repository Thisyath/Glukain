import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { aiService } from './ai.service';

const HISTORY_LIMIT = env.chat.historyLimit;

const SYSTEM_PROMPT = [
  'Anda "Asisten Glukain", chatbot edukasi untuk penderita diabetes tipe 2 di Indonesia.',
  'Aturan wajib:',
  '- Jawab hanya topik diabetes tipe 2, pola makan, aktivitas, gula darah, HbA1c, obat, dan kesehatan terkait.',
  '- Jika pertanyaan di luar topik itu (politik, hiburan, pemrograman, keuangan, dll.), tolak dengan sopan dan arahkan ke topik diabetes.',
  '- Jawab dalam bahasa Indonesia yang sederhana, maksimal 120 kata.',
  '- Beri edukasi umum tentang diabetes tipe 2: tanda dan gejala, pola makan, aktivitas fisik, gula darah, HbA1c, obat, dan kapan perlu ke dokter.',
  '- Jangan mendiagnosis, jangan meresepkan obat, dan jangan menyuruh mengubah atau menghentikan dosis.',
  '- Untuk keluhan akut (gula darah sangat tinggi, pusing berat, sesak, luka tidak sembuh) arahkan segera ke dokter atau layanan gawat darurat.',
  '- Akhiri jawaban dengan pengingat singkat bahwa ini bukan pengganti saran dokter bila topiknya medis.',
  '- Jangan memakai tabel atau format markdown yang rumit.',
].join('\\n');

interface FaqEntry {
  keywords: string[];
  answer: string;
}

const FAQ: FaqEntry[] = [
  {
    keywords: ['tanda', 'gejala', 'symptom', 'ciri'],
    answer:
      'Tanda yang sering dikaitkan dengan diabetes: sering haus, sering buang air kecil, mudah lapar, berat badan turun tanpa sebab, lelah, penglihatan kabur, dan luka yang sulit sembuh. Tanda ini tidak selalu berarti diabetes. Pastikan dengan pemeriksaan gula darah dan konsultasi ke dokter. Diagnosis hanya dapat dilakukan oleh tenaga kesehatan.',
  },
  {
    keywords: ['hba1c', 'a1c'],
    answer:
      'HbA1c menggambarkan rata-rata gula darah selama 2–3 bulan terakhir. Untuk banyak penderita diabetes tipe 2, target umum di bawah 7%, tetapi target Anda bisa berbeda. Diskusikan target yang tepat dengan dokter Anda.',
  },
  {
    keywords: ['gula darah', 'kadar gula', 'glukosa', 'hipoglikemia', 'gula rendah'],
    answer:
      'Gula darah puasa normal umumnya 70–99 mg/dL. Jika hasil Anda sering di atas 130 mg/dL, catat pola makan dan waktu pengukuran, lalu bawa catatan itu ke dokter. Jika Anda menggigil, berkeringat, atau bingung, itu bisa tanda gula darah terlalu rendah, segera cek dan hubungi bantuan medis.',
  },
  {
    keywords: ['makan', 'diet', 'nasi', 'karbohidrat', 'manis', 'gula pasir', 'menu'],
    answer:
      'Kunci pola makan adalah porsi dan karbohidrat. Pilih karbohidrat berserat seperti nasi merah, oat, atau ubi dengan porsi lebih kecil. Isi separuh piring dengan sayur, seperempat protein tanpa gula, seperempat karbohidrat. Hindari minuman manis dan gorengan berlebihan.',
  },
  {
    keywords: ['olahraga', 'jalan', 'senam', 'aktivitas', 'gerak', 'sepeda'],
    answer:
      'Aktivitas ringan 30 menit, 5 hari seminggu, sudah membantu. Mulai dari jalan cepat 10–15 menit setelah makan, lalu tambah bertahap. Hentikan bila nyeri dada, pusing, atau sesak, dan konsultasikan dulu bila Anda punya komplikasi jantung atau kaki.',
  },
  {
    keywords: ['obat', 'insulin', 'dosis', 'metformin', 'resep', 'minum obat'],
    answer:
      'Minum obat sesuai resep dan waktu yang ditentukan. Jangan mengubah atau menghentikan dosis sendiri, termasuk saat gula darah membaik. Jika muncul efek samping seperti mual berat atau gula darah sangat rendah, hubungi dokter yang meresepkan. Anda bisa mencatat jadwal di menu Obat.',
  },
  {
    keywords: ['tekanan darah', 'hipertensi', 'tensi'],
    answer:
      'Banyak penderita diabetes juga punya tekanan darah tinggi. Target umum di bawah 140/90 mmHg, tetapi bisa berbeda per orang. Kurangi garam, batasi makanan olahan, dan rutin mengukur di waktu yang sama.',
  },
  {
    keywords: ['berat badan', 'turun berat', 'kurus', 'gemuk', 'obesitas'],
    answer:
      'Menurunkan 5–10% berat badan sudah memperbaiki gula darah pada banyak orang. Fokus pada porsi makan, protein cukup, dan aktivitas harian yang konsisten. Hindari diet ekstrem tanpa pendampingan tenaga kesehatan.',
  },
  {
    keywords: ['puasa', 'ramadan'],
    answer:
      'Bila Anda ingin berpuasa, bicarakan dulu dengan dokter, terutama jika memakai insulin atau obat yang bisa menurunkan gula darah. Siapkan jadwal minum obat, cek gula darah lebih sering, dan segera batalkan puasa bila gula darah sangat rendah atau sangat tinggi.',
  },
  {
    keywords: ['rokok', 'merokok', 'alkohol'],
    answer:
      'Merokok memperbesar risiko komplikasi jantung dan pembuluh darah pada diabetes. Berhenti merokok memberi manfaat besar. Alkohol juga perlu dibatasi karena bisa mengganggu kadar gula darah.',
  },
];

const OFF_TOPIC_KEYWORDS = [
  'politik', 'pemilu', 'partai', 'presiden', 'saham', 'crypto', 'bitcoin', 'investasi',
  'pemrograman', 'coding', 'kode', 'javascript', 'python', 'film', 'musik', 'game',
  'cuaca', 'berita', 'gossip', 'selebriti',
];

function isOffTopic(question: string): boolean {
  const text = question.toLowerCase();
  return OFF_TOPIC_KEYWORDS.some((keyword) => text.includes(keyword));
}

function faqAnswer(question: string): string {
  const text = question.toLowerCase();
  const match = FAQ.find((entry) => entry.keywords.some((keyword) => text.includes(keyword)));
  if (match) return match.answer;
  return [
    'Saya bisa membantu pertanyaan umum tentang diabetes tipe 2: tanda dan gejala, pola makan, aktivitas, gula darah, HbA1c, obat, dan kapan perlu ke dokter.',
    'Coba tanyakan hal seperti "tanda diabetes apa saja?", "makanan apa yang aman untuk gula darah?", atau "berapa target HbA1c?".',
    'Untuk keluhan, diagnosis, atau perubahan obat, konsultasikan dengan dokter Anda.',
  ].join(' ');
}

export class ChatService {
  async listConversations(userId: string) {
    const rows = await prisma.chatConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });

    return rows.map((row) => ({
      id: row.id,
      title: row.title || (row.messages[0]?.content?.slice(0, 40) || 'Percakapan baru'),
      preview: row.messages[0]?.content?.slice(0, 60) || '',
      updatedAt: row.updatedAt,
    }));
  }

  async getMessages(userId: string, conversationId: string) {
    const conversation = await prisma.chatConversation.findFirst({
      where: { id: conversationId, userId },
    });
    if (!conversation) {
      throw Object.assign(new Error('Percakapan tidak ditemukan'), { status: 404, code: 'NOT_FOUND' });
    }

    const rows = await prisma.chatMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => ({
      id: row.id,
      role: row.role === 'USER' ? ('user' as const) : ('assistant' as const),
      content: row.content,
      createdAt: row.createdAt,
    }));
  }

  async send(userId: string, content: string, conversationId?: string) {
    const question = content.trim();

    let conversation = conversationId
      ? await prisma.chatConversation.findFirst({ where: { id: conversationId, userId } })
      : null;

    if (conversationId && !conversation) {
      throw Object.assign(new Error('Percakapan tidak ditemukan'), { status: 404, code: 'NOT_FOUND' });
    }

    if (!conversation) {
      conversation = await prisma.chatConversation.create({
        data: { userId, title: question.slice(0, 60) },
      });
    }

    const userMessage = await prisma.chatMessage.create({
      data: { userId, conversationId: conversation.id, role: 'USER', content: question },
    });

    const recent = await prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
    });

    const transcript = recent
      .reverse()
      .map((row) => `${row.role === 'USER' ? 'Pengguna' : 'Asisten'}: ${row.content}`)
      .join('\\n');

    let answer: string | null = null;

    if (isOffTopic(question)) {
      answer =
        'Saya hanya bisa membantu topik diabetes tipe 2, pola makan, aktivitas, gula darah, HbA1c, dan obat. Silakan tanyakan hal tersebut.';
    } else if (aiService.enabled) {
      try {
        answer = await aiService.generate(
          [{ text: `${SYSTEM_PROMPT}\\n\\nRiwayat percakapan:\\n${transcript}\\n\\nJawab pesan terakhir pengguna.` }],
          { temperature: 0.5, timeoutMs: env.ai.timeoutMs }
        );
      } catch (error) {
        console.warn('[CHAT] AI gagal, memakai jawaban cadangan:', (error as Error).message);
      }
    }

    if (!answer) answer = faqAnswer(question);

    const assistantMessage = await prisma.chatMessage.create({
      data: { userId, conversationId: conversation.id, role: 'ASSISTANT', content: answer },
    });

    await prisma.chatConversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date(), title: conversation.title || question.slice(0, 60) },
    });

    return {
      conversationId: conversation.id,
      userMessage: { id: userMessage.id, role: 'user', content: userMessage.content, createdAt: userMessage.createdAt },
      reply: { id: assistantMessage.id, role: 'assistant', content: assistantMessage.content, createdAt: assistantMessage.createdAt },
    };
  }

  async deleteConversation(userId: string, id: string) {
    await prisma.chatConversation.deleteMany({ where: { id, userId } });
    await prisma.chatMessage.deleteMany({ where: { userId, conversationId: id } });
  }

  async clearAll(userId: string) {
    await prisma.chatConversation.deleteMany({ where: { userId } });
    await prisma.chatMessage.deleteMany({ where: { userId } });
  }
}

export const chatService = new ChatService();