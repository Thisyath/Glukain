import fs from 'fs/promises';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { aiService } from './ai.service';

interface AiFoodResult {
  isFood?: unknown;
  foodName?: unknown;
  estSugarG?: unknown;
  estCarbG?: unknown;
  verdict?: unknown;
  reason?: unknown;
}

const PROMPT = [
  'Anda asisten gizi untuk penderita diabetes tipe 2 di Indonesia.',
  'Lihat foto ini. Jika berisi makanan atau minuman, termasuk makanan kemasan, perkirakan kandungan gizinya untuk satu porsi yang terlihat.',
  'Balas HANYA dengan JSON valid tanpa penjelasan lain, dengan bentuk:',
  '{"isFood": boolean, "foodName": string, "estSugarG": number, "estCarbG": number, "verdict": "SAFE" | "RISKY" | "UNRECOGNIZED", "reason": string}',
  'Aturan:',
  '- foodName: nama makanan dalam bahasa Indonesia, mis. "Nasi putih dengan ayam goreng".',
  '- estSugarG: perkiraan gula total dalam gram (angka, boleh desimal).',
  '- estCarbG: perkiraan karbohidrat total dalam gram (angka).',
  '- isFood: true jika gambar berisi makanan atau minuman, termasuk makanan kemasan, bungkus, botol, kaleng, atau produk siap santap (mis. Indomie, mie instan, snack, minuman kemasan).',
  '- isFood: false hanya jika gambar bukan makanan/minuman (orang, hewan, dokumen, lanskap, objek non-makanan).',
  '- Jika makanan ada di dalam kemasan dan label terlihat, gunakan nama produk pada kemasan.',
  '- verdict: "SAFE" bila porsi rendah gula dan karbohidrat, "RISKY" bila tinggi gula atau karbohidrat, "UNRECOGNIZED" bila foto bukan makanan atau tidak jelas.',
  '- reason: satu kalimat singkat (maksimal 140 karakter) dalam bahasa Indonesia, tanpa istilah medis rumit.',
].join('\n');

function toNumber(value: unknown, max: number): number | null {
  const parsed = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(Math.min(parsed, max) * 10) / 10;
}

function toText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function toVerdict(value: unknown): 'SAFE' | 'RISKY' | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase();
  return upper === 'SAFE' || upper === 'RISKY' ? upper : null;
}

export class FoodService {
  async analyze(userId: string, file: Express.Multer.File) {
    if (!aiService.enabled) {
      throw Object.assign(
        new Error(
          'Analisis foto sedang tidak tersedia. Coba lagi nanti atau tanyakan pilihan makanan Anda ke ahli gizi.'
        ),
        { code: 'AI_UNAVAILABLE', status: 503 }
      );
    }

    let recognized: AiFoodResult | null = null;

    try {
      const base64 = (await fs.readFile(file.path)).toString('base64');
      recognized = await aiService.generateJson<AiFoodResult>(
        [
          { text: PROMPT },
          { inlineData: { mimeType: file.mimetype, data: base64 } },
        ],
        { temperature: 0.2, timeoutMs: env.ai.foodTimeoutMs }
      );
    } catch (error) {
      console.warn('[FOOD] Analisis foto gagal:', (error as Error).message);
      recognized = null;
    }

    const isFood = recognized?.isFood === true;
    const foodName = toText(recognized?.foodName, 255);
    const estSugarG = toNumber(recognized?.estSugarG, 500);
    const estCarbG = toNumber(recognized?.estCarbG, 500);
    const verdictFromAi = toVerdict(recognized?.verdict);
    const reason = toText(recognized?.reason, 500);

    const hasNumbers = estSugarG !== null && estCarbG !== null;
    const verdict: 'SAFE' | 'RISKY' | 'UNRECOGNIZED' =
      isFood && hasNumbers && verdictFromAi ? verdictFromAi : 'UNRECOGNIZED';

    const saved = await prisma.foodAnalysis.create({
      data: {
        userId,
        photoPath: file.path,
        foodName: verdict === 'UNRECOGNIZED' ? null : foodName,
        estSugarG: verdict === 'UNRECOGNIZED' ? null : estSugarG,
        estCarbG: verdict === 'UNRECOGNIZED' ? null : estCarbG,
        verdict,
        reason:
          verdict === 'UNRECOGNIZED'
            ? 'Makanan pada foto ini belum bisa dikenali. Coba foto ulang dari jarak dekat dengan cahaya yang cukup.'
            : reason,
      },
    });

    return this.toDto(saved);
  }

  async list(userId: string, limit: number = 10) {
    const rows = await prisma.foodAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 30),
    });
    return rows.map((row) => this.toDto(row));
  }

  async delete(userId: string, id: string) {
    await prisma.foodAnalysis.deleteMany({ where: { id, userId } });
  }

  async clear(userId: string) {
    await prisma.foodAnalysis.deleteMany({ where: { userId } });
  }

  private toDto(row: any) {
    return {
      id: row.id,
      foodName: row.foodName,
      estSugarG: row.estSugarG === null || row.estSugarG === undefined ? null : Number(row.estSugarG),
      estCarbG: row.estCarbG === null || row.estCarbG === undefined ? null : Number(row.estCarbG),
      verdict: row.verdict,
      reason: row.reason,
      createdAt: row.createdAt,
    };
  }
}

export const foodService = new FoodService();
