import { DocumentStatus } from '@prisma/client';
import { validationRanges } from '../config/thresholds';
import { z } from 'zod';
import fs from 'fs/promises';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { aiService } from './ai.service';
import { pdfToPng } from 'pdf-to-png-converter';

// Peringatan saat start bila kunci API AI belum diatur: ekstraksi dokumen tidak bisa berjalan.
if (env.nodeEnv !== 'production' && !env.ai.apiKey) {
  console.warn(
    '[DEV] AI_API_KEY kosong — ekstraksi dokumen akan gagal. Isi AI_API_KEY (Gemini) di backend/.env untuk memakai OCR sungguhan.'
  );
}

// Validation schema for extraction values
export const extractionValuesSchema = z.object({
  hba1c: z.number().min(validationRanges.hba1c.min).max(validationRanges.hba1c.max).optional(),
  fastingGlucose: z.number().int().min(validationRanges.fastingGlucose.min).max(validationRanges.fastingGlucose.max).optional(),
  randomGlucose: z.number().int().min(validationRanges.randomGlucose.min).max(validationRanges.randomGlucose.max).optional(),
  totalCholesterol: z.number().int().min(validationRanges.totalCholesterol.min).max(validationRanges.totalCholesterol.max).optional(),
  ldl: z.number().int().min(validationRanges.ldl.min).max(validationRanges.ldl.max).optional(),
  hdl: z.number().int().min(validationRanges.hdl.min).max(validationRanges.hdl.max).optional(),
  triglyceride: z.number().int().min(validationRanges.triglyceride.min).max(validationRanges.triglyceride.max).optional(),
  systolic: z.number().int().min(validationRanges.systolic.min).max(validationRanges.systolic.max).optional(),
  diastolic: z.number().int().min(validationRanges.diastolic.min).max(validationRanges.diastolic.max).optional(),
  weightKg: z.number().min(validationRanges.weightKg.min).max(validationRanges.weightKg.max).optional(),
}).refine(data => {
  // At least one value must be present
  return Object.values(data).some(v => v !== undefined);
}, { message: 'Minimal satu nilai medis harus diisi' });

export class ExtractionService {
  async createManualDocument(userId: string, checkupDate?: Date): Promise<{ id: string; status: DocumentStatus }> {
    const doc = await prisma.medicalDocument.create({
      data: {
        userId,
        filePath: 'manual',
        originalName: 'Input manual',
        mimeType: 'text/plain',
        sizeBytes: 0,
        status: 'EXTRACTED',
        checkupDate: checkupDate || null,
      },
    });

    await prisma.extractionResult.create({
      data: {
        documentId: doc.id,
        userId,
        isConfirmed: false,
      },
    });

    return { id: doc.id, status: 'EXTRACTED' };
  }

  async uploadDocument(userId: string, file: Express.Multer.File, checkupDate?: Date): Promise<{ id: string; status: DocumentStatus }> {
    // Check daily quota
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const uploadCount = await prisma.medicalDocument.count({
      where: { userId, uploadedAt: { gte: today } },
    });
    if (uploadCount >= env.upload.dailyQuota) {
      throw Object.assign(
        new Error(`Batas unggah harian tercapai (${env.upload.dailyQuota}/hari)`),
        { code: 'DAILY_QUOTA_EXCEEDED', status: 429 }
      );
    }

    const doc = await prisma.medicalDocument.create({
      data: {
        userId,
        filePath: file.path,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        status: 'PROCESSING',
        checkupDate: checkupDate || null,
      },
    });

    // Start async extraction
    this.extractData(doc.id, userId, file.path, file.mimetype).catch(console.error);

    return { id: doc.id, status: 'PROCESSING' };
  }

  async extractData(documentId: string, userId: string, filePath: string, mimeType?: string): Promise<void> {
    try {
      const doc = await prisma.medicalDocument.findUnique({ where: { id: documentId } });
      const mime = mimeType || doc?.mimeType || 'application/octet-stream';

      let extracted: { values: any; confidence: any } | null = null;

      if (!env.ai.apiKey) {
        throw Object.assign(new Error('Kunci API AI belum diatur. Isi AI_API_KEY di backend/.env.'), {
          code: 'AI_DISABLED',
          status: 503,
        });
      }

      extracted = await this.extractWithAi(filePath, mime);

      if (!extracted || Object.keys(extracted.values).length === 0 || !Object.values(extracted.values).some((v) => v !== null && v !== undefined)) {
        await prisma.medicalDocument.update({
          where: { id: documentId },
          data: { status: 'UNRECOGNIZED' },
        });
        return;
      }

      await prisma.extractionResult.create({
        data: {
          documentId,
          userId,
          ...extracted.values,
          confidence: extracted.confidence,
          isConfirmed: false,
        },
      });

      await prisma.medicalDocument.update({
        where: { id: documentId },
        data: { status: 'EXTRACTED' },
      });
    } catch (error) {
      console.error('[EXTRACTION] gagal:', (error as Error).message);
      const message = (error as any)?.message || 'Ekstraksi gagal';
      await prisma.medicalDocument.update({
        where: { id: documentId },
        data: { status: 'FAILED', errorMessage: message },
      });
    }
  }

  private async extractWithAi(filePath: string, mimeType: string): Promise<{ values: any; confidence: any } | null> {
    const prompt = [
      'Anda membaca hasil laboratorium diabetes dari gambar/PDF ini.',
      'Tentukan dulu apakah dokumen ini adalah hasil laboratorium medis (pemeriksaan darah/urine/fisik).',
      'Ekstrak nilai medis berikut bila ada. Kembalikan HANYA JSON valid dengan bentuk:',
      '{',
      '  "isLabReport": boolean,',
      '  "values": { "hba1c": number|null, "fastingGlucose": number|null, "randomGlucose": number|null, "totalCholesterol": number|null, "ldl": number|null, "hdl": number|null, "triglyceride": number|null, "systolic": number|null, "diastolic": number|null, "weightKg": number|null },',
      '  "confidence": { "hba1c": number, "fastingGlucose": number, "systolic": number, "diastolic": number }',
      '}',
      'Aturan:',
      '- hba1c dalam persen (mis. 8.2), sisanya mg/dL atau kg sesuai label.',
      '- isLabReport: true hanya jika dokumen adalah hasil laboratorium medis. Untuk foto makanan, KTP, selfie, struk, surat, atau gambar lain, isi false.',
      '- Jika isLabReport false, isi semua nilai null dan jangan ekstrak angka apa pun.',
      '- Jika dokumen bukan hasil laboratorium medis (mis. foto makanan, KTP, selfie, struk), isi semua nilai null.',
      '- Jika nilai tidak ada atau tidak terbaca, isi null.',
      '- confidence 0-1 untuk field yang terbaca; boleh hanya beberapa field.',
      '- Jangan menambahkan teks di luar JSON.',
    ].join('\n');

    // Susun part gambar: PDF dikonversi ke PNG per halaman (maks. 5 halaman pertama).
    const imageParts: { inlineData: { mimeType: string; data: string } }[] = [];
    const isPdf = mimeType === 'application/pdf' || filePath.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      try {
        const fileBuffer = await fs.readFile(filePath);
        const pages = await pdfToPng(fileBuffer, { viewportScale: 2, returnPageContent: true });
        const limited = pages.slice(0, env.upload.maxPdfPages);
        for (const page of limited) {
          if (page.content) {
            imageParts.push({ inlineData: { mimeType: 'image/png', data: (page.content as Buffer).toString('base64') } });
          }
        }
        if (imageParts.length === 0) {
          throw Object.assign(new Error('PDF tidak memiliki halaman yang bisa dirender'), { code: 'PDF_EMPTY', status: 422 });
        }
      } catch (err: any) {
        console.error('[EXTRACTION] gagal konversi PDF:', err?.message);
        throw err;
      }
    } else {
      const base64 = (await fs.readFile(filePath)).toString('base64');
      imageParts.push({ inlineData: { mimeType, data: base64 } });
    }

    const result = await aiService.generateJson<any>(
      [
        { text: prompt },
        ...imageParts,
      ],
      { temperature: 0.1, timeoutMs: env.ai.extractionTimeoutMs, json: true }
    );

    if (!result || result.isLabReport !== true || !result.values) return null;

    const r = result.values;
    const values = {
      hba1c: this.toNumberOrNull(r.hba1c, validationRanges.hba1c.min, validationRanges.hba1c.max, false),
      fastingGlucose: this.toIntOrNull(r.fastingGlucose, validationRanges.fastingGlucose.min, validationRanges.fastingGlucose.max),
      randomGlucose: this.toIntOrNull(r.randomGlucose, validationRanges.randomGlucose.min, validationRanges.randomGlucose.max),
      totalCholesterol: this.toIntOrNull(r.totalCholesterol, validationRanges.totalCholesterol.min, validationRanges.totalCholesterol.max),
      ldl: this.toIntOrNull(r.ldl, validationRanges.ldl.min, validationRanges.ldl.max),
      hdl: this.toIntOrNull(r.hdl, validationRanges.hdl.min, validationRanges.hdl.max),
      triglyceride: this.toIntOrNull(r.triglyceride, validationRanges.triglyceride.min, validationRanges.triglyceride.max),
      systolic: this.toIntOrNull(r.systolic, validationRanges.systolic.min, validationRanges.systolic.max),
      diastolic: this.toIntOrNull(r.diastolic, validationRanges.diastolic.min, validationRanges.diastolic.max),
      weightKg: this.toNumberOrNull(r.weightKg, validationRanges.weightKg.min, validationRanges.weightKg.max, false),
    };

    const confidence = result.confidence && typeof result.confidence === 'object' ? result.confidence : {};

    return { values, confidence };
  }

  private toIntOrNull(value: unknown, min: number, max: number): number | null {
    const n = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
    if (!Number.isFinite(n)) return null;
    const rounded = Math.round(n);
    if (rounded < min || rounded > max) return null;
    return rounded;
  }

  private toNumberOrNull(value: unknown, min: number, max: number, _integer: boolean): number | null {
    const n = typeof value === 'string' ? Number(value.replace(',', '.')) : Number(value);
    if (!Number.isFinite(n)) return null;
    if (n < min || n > max) return null;
    return Math.round(n * 100) / 100;
  }

  async confirmExtraction(documentId: string, userId: string, values: any, checkupDate?: Date): Promise<void> {
    const extraction = await prisma.extractionResult.findFirst({
      where: { documentId, userId },
    });

    if (!extraction) {
      throw Object.assign(new Error('Hasil ekstraksi tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    const validated = extractionValuesSchema.parse(values);

    await prisma.$transaction([
      prisma.extractionResult.update({
        where: { id: extraction.id },
        data: {
          ...validated,
          isConfirmed: true,
          confirmedAt: new Date(),
        },
      }),
      prisma.medicalDocument.update({
        where: { id: documentId },
        data: { status: 'CONFIRMED', checkupDate: checkupDate || extraction.createdAt },
      }),
    ]);
  }

  // Get document with extraction result
  async getDocument(documentId: string, userId: string): Promise<any> {
    const doc = await prisma.medicalDocument.findFirst({
      where: { id: documentId, userId },
      include: { extractionResult: true },
    });

    if (!doc) {
      throw Object.assign(new Error('Dokumen tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    return this.toDocumentDto(doc);
  }

  // Get dokumen mentah untuk keperluan internal (mis. menyajikan berkas)
  async getDocumentFile(
    documentId: string,
    userId: string
  ): Promise<{ filePath: string; mimeType: string; originalName: string }> {
    const doc = await prisma.medicalDocument.findFirst({
      where: { id: documentId, userId },
    });

    if (!doc) {
      throw Object.assign(new Error('Dokumen tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    return { filePath: doc.filePath, mimeType: doc.mimeType, originalName: doc.originalName };
  }

  /**
   * Field-level dokumen yang dipakai bersama oleh endpoint daftar dan detail.
   * Eksplisit agar bentuk respons API tidak ikut berubah saat kolom Prisma berubah.
   */
  private toDocumentBase(doc: any) {
    return {
      id: doc.id,
      status: doc.status,
      originalName: doc.originalName,
      isManual: doc.filePath === 'manual',
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      errorMessage: doc.errorMessage,
      checkupDate: doc.checkupDate,
      uploadedAt: doc.uploadedAt,
    };
  }

  /**
   * Bentuk respons dokumen + hasil ekstraksi agar konsisten dengan kontrak API
   * (PRD §10.4): nilai medis dibungkus di `extraction.values`, bukan field datar
   * hasil Prisma. Decimal dikonversi ke number agar tidak jadi string di JSON.
   */
  private toDocumentDto(doc: any) {
    const ex = doc.extractionResult;

    return {
      ...this.toDocumentBase(doc),
      extraction: ex
        ? {
            id: ex.id,
            values: {
              hba1c: ex.hba1c !== null && ex.hba1c !== undefined ? Number(ex.hba1c) : null,
              fastingGlucose: ex.fastingGlucose,
              randomGlucose: ex.randomGlucose,
              totalCholesterol: ex.totalCholesterol,
              ldl: ex.ldl,
              hdl: ex.hdl,
              triglyceride: ex.triglyceride,
              systolic: ex.systolic,
              diastolic: ex.diastolic,
              weightKg: ex.weightKg !== null && ex.weightKg !== undefined ? Number(ex.weightKg) : null,
            },
            confidence: ex.confidence,
            isConfirmed: ex.isConfirmed,
            confirmedAt: ex.confirmedAt,
            createdAt: ex.createdAt,
          }
        : null,
    };
  }

  // List documents — bentuk konsisten dengan detail, tanpa nested extraction
  async listDocuments(userId: string, page: number = 1, limit: number = 10): Promise<any[]> {
    const docs = await prisma.medicalDocument.findMany({
      where: { userId },
      orderBy: { uploadedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return docs.map((doc) => this.toDocumentBase(doc));
  }

  // Retry extraction
  async retryExtraction(documentId: string, userId: string): Promise<void> {
    const doc = await prisma.medicalDocument.findFirst({
      where: { id: documentId, userId },
    });

    if (!doc) {
      throw Object.assign(new Error('Dokumen tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    await prisma.medicalDocument.update({
      where: { id: documentId },
      data: { status: 'PROCESSING', errorMessage: null },
    });

    this.extractData(documentId, userId, doc.filePath, doc.mimeType).catch(console.error);
  }

}

export const extractionService = new ExtractionService();
