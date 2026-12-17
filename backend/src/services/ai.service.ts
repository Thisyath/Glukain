import { env } from '../config/env';

/**
 * Klien tipis untuk Google Gemini (generative language API).
 *
 * Aplikasi tetap bisa jalan tanpa `AI_API_KEY`: pemanggil harus menangani
 * `enabled === false` dengan jawaban cadangan (lihat chat & food service).
 */

export interface AiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GenerateOptions {
  temperature?: number;
  /** Minta Gemini mengembalikan JSON murni. */
  json?: boolean;
  timeoutMs?: number;
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export class AiService {
  get enabled(): boolean {
    return Boolean(env.ai.apiKey);
  }

  async generate(parts: AiPart[], options: GenerateOptions = {}): Promise<string> {
    if (!this.enabled) {
      throw Object.assign(new Error('Kunci API AI belum diatur'), {
        code: 'AI_DISABLED',
        status: 503,
      });
    }

    if (env.ai.provider !== 'gemini') {
      return this.generateOpenAiCompatible(parts, options);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25000);

    try {
      const response = await fetch(
        `${ENDPOINT}/${encodeURIComponent(env.ai.model)}:generateContent?key=${encodeURIComponent(
          env.ai.apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: options.temperature ?? 0.4,
              maxOutputTokens: 1024,
              ...(options.json ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        }
      );

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw Object.assign(new Error(`AI menolak permintaan (${response.status})`), {
          code: 'AI_ERROR',
          status: 502,
          detail: detail.slice(0, 300),
        });
      }

      const payload: any = await response.json();
      const text = payload?.candidates?.[0]?.content?.parts
        ?.map((part: any) => part?.text ?? '')
        .join('')
        .trim();

      if (!text) {
        throw Object.assign(new Error('AI tidak mengembalikan jawaban'), {
          code: 'AI_EMPTY',
          status: 502,
        });
      }

      return text;
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw Object.assign(new Error('AI tidak merespons tepat waktu'), {
          code: 'AI_TIMEOUT',
          status: 504,
        });
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private async generateOpenAiCompatible(parts: AiPart[], options: GenerateOptions = {}): Promise<string> {
    const baseUrl = (env.ai.baseUrl || this.defaultOpenAiBaseUrl()).replace(/\/$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25000);

    try {
      const content = parts.map((part) => {
        if (part.text !== undefined) {
          return { type: 'text', text: part.text };
        }
        if (part.inlineData) {
          return {
            type: 'image_url',
            image_url: {
              url: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
            },
          };
        }
        return { type: 'text', text: '' };
      });

      const body: any = {
        model: env.ai.model,
        messages: [{ role: 'user', content }],
        temperature: options.temperature ?? 0.4,
        max_tokens: 1024,
      };
      if (options.json) {
        body.response_format = { type: 'json_object' };
      }

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw Object.assign(new Error(`AI menolak permintaan (${response.status})`), {
          code: 'AI_ERROR',
          status: 502,
          detail: detail.slice(0, 300),
        });
      }

      const payload: any = await response.json();
      const text = payload?.choices?.[0]?.message?.content?.toString().trim();
      if (!text) {
        throw Object.assign(new Error('AI tidak mengembalikan jawaban'), {
          code: 'AI_EMPTY',
          status: 502,
        });
      }
      return text;
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw Object.assign(new Error('AI tidak merespons tepat waktu'), {
          code: 'AI_TIMEOUT',
          status: 504,
        });
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private defaultOpenAiBaseUrl(): string {
    if (env.ai.provider === 'groq') return 'https://api.groq.com/openai/v1';
    if (env.ai.provider === 'openrouter') return 'https://openrouter.ai/api/v1';
    return env.ai.baseUrl || 'https://api.groq.com/openai/v1';
  }

  /** Panggil AI dan baca hasilnya sebagai JSON. Mengembalikan null bila gagal. */
  async generateJson<T>(parts: AiPart[], options: GenerateOptions = {}): Promise<T | null> {
    try {
      const text = await this.generate(parts, { ...options, json: true });
      return parseJson<T>(text);
    } catch (error) {
      console.warn('[AI] Permintaan JSON gagal:', (error as Error).message);
      return null;
    }
  }
}

/** Gemini kadang membungkus JSON dengan pagar kode ```json … ```. */
export function parseJson<T>(text: string): T | null {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
}

export const aiService = new AiService();
