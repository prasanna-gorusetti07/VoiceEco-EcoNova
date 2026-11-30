import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { WasteAnalysisResult, WasteClassification } from '../src/types.ts';

const SYSTEM_INSTRUCTION = `You are a strict civic sanitation visual verification model for VoiceEco.
Inspect ONLY the actual pixels of the provided photograph. Do NOT assume waste exists from external text or expectations.

Classify the photograph into EXACTLY ONE of these three categories:

1. "WASTE":
   - Clear, unmistakable visible evidence of discarded human garbage or litter in the scene.
   - Examples: discarded plastic bottles, snack/food wrappers, plastic bags, dumped household or construction rubbish piles, scattered street litter, food waste, or overflowing municipal garbage bins with trash spilling over the rim or piled around the base.

2. "CLEAN":
   - Sufficiently clear, well-lit photograph of an outdoor or public/civic location (e.g., paved road, street, sidewalk, park, garden, lawn, courtyard, residential/commercial exterior, or neat closed waste bin with no spilling trash) with NO visible discarded garbage or illegal dumping.
   - CRITICAL FALSE-POSITIVE GUARD: Do NOT classify an image as WASTE merely because it contains natural soil, dirt, mud, shadows, rocks, gravel, dry leaves, fallen petals, twigs, tree bark, puddles, parked vehicles, buildings, fences, or clean bins.

3. "UNCERTAIN":
   - The photograph is blurry, out of focus, severely underexposed/dark, heavily obstructed, or too low-resolution to reliably verify whether discarded waste is present.
   - ALSO classify as "UNCERTAIN" if the photograph is unrelated or non-environmental (e.g., indoor selfie/portrait, computer screenshot, chart/UI graphic, document/text page, blank wall, close-up of an unrelated indoor object, meme, or food plate) where outdoor/civic waste dumping cannot be determined.

Rules:
- Never default to WASTE when unsure; choose UNCERTAIN instead.
- Never invent percentage accuracy scores. For confidence, return "High", "Medium", or "Low" strictly reflecting how clearly the scene supports your classification.
- Under visibleEvidence, list 2 to 4 concise factual visual observations directly seen in the image pixels.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    classification: {
      type: Type.STRING,
      enum: ['WASTE', 'CLEAN', 'UNCERTAIN'],
      description: 'Must be exactly WASTE, CLEAN, or UNCERTAIN.',
    },
    visibleEvidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        '2 to 4 concise factual observations directly visible in the image.',
    },
    explanation: {
      type: Type.STRING,
      description:
        'A concise 1 to 2 sentence explanation based solely on visible evidence.',
    },
    confidence: {
      type: Type.STRING,
      enum: ['High', 'Medium', 'Low'],
      description:
        'Qualitative visual clarity confidence: High, Medium, or Low.',
    },
  },
  required: ['classification', 'visibleEvidence', 'explanation'],
};

const PER_ATTEMPT_TIMEOUT_MS = 20_000;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim(),
  );
  if (!match) {
    throw new Error(
      'Invalid image format. Please upload a JPEG, PNG, or WebP photograph.',
    );
  }
  const mimeType =
    match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2];

  if (base64.length === 0) {
    throw new Error('Uploaded image data is empty.');
  }

  // Roughly ~5.5MB binary cap (~7.5M base64 chars)
  if (base64.length > 7_500_000) {
    throw new Error('Image exceeds maximum 5 MB upload size.');
  }

  return { mimeType, base64 };
}

function headlineForClassification(classification: WasteClassification): string {
  if (classification === 'CLEAN') {
    return 'No visible waste detected. The location appears clean.';
  }
  if (classification === 'UNCERTAIN') {
    return 'Unable to determine waste presence. Please upload a clearer image.';
  }
  return 'Visible evidence of discarded waste detected.';
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error(
            'AI image analysis timed out. Please try again with a smaller or clearer image.',
          );
          (timeoutErr as Error & { code?: string }).code = 'AI_TIMEOUT';
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function normalizeGeminiError(err: unknown): Error & { code?: string } {
  const existing = err as Error & { code?: string };
  if (
    existing?.code === 'AI_NOT_CONFIGURED' ||
    existing?.code === 'AI_TIMEOUT'
  ) {
    return existing;
  }

  const rawMsg = existing?.message || String(err);

  if (/429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
    const out = new Error(
      'AI verification quota or rate limit reached for the configured Gemini API key. You can still submit your complaint manually.',
    ) as Error & { code?: string };
    out.code = 'AI_QUOTA_EXCEEDED';
    return out;
  }

  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMsg)) {
    const out = new Error(
      'Gemini API key is invalid or lacks permission. Please verify GEMINI_API_KEY on the server.',
    ) as Error & { code?: string };
    out.code = 'AI_KEY_INVALID';
    return out;
  }

  const out = new Error(
    rawMsg.startsWith('{')
      ? 'AI vision service returned an upstream error. Please try again shortly.'
      : rawMsg,
  ) as Error & { code?: string };
  out.code = 'AI_UPSTREAM_ERROR';
  return out;
}

export async function analyzeWasteImage(
  imageDataUrl: string,
  options?: { timeoutMs?: number },
): Promise<WasteAnalysisResult> {
  if (!isGeminiConfigured()) {
    const err = new Error(
      'Gemini Vision API key is not configured on the server. AI verification cannot run without GEMINI_API_KEY.',
    );
    (err as Error & { code?: string }).code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const { mimeType, base64 } = parseDataUrl(imageDataUrl);
  const timeoutMs = options?.timeoutMs ?? PER_ATTEMPT_TIMEOUT_MS;

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let response;
  let lastError: unknown;
  // Fast low-latency vision classification with max 1 retry on transient 5xx network errors
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64,
                },
              },
              {
                text: 'Inspect this image carefully and classify it as WASTE, CLEAN, or UNCERTAIN based strictly on visible evidence.',
              },
            ],
          },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        timeoutMs,
      );
      break;
    } catch (err) {
      lastError = err;
      const errWithCode = err as Error & { code?: string };
      const msg = errWithCode.message || String(err);
      const isNonRetryable =
        errWithCode.code === 'AI_TIMEOUT' ||
        /429|RESOURCE_EXHAUSTED|quota|API_KEY_INVALID|PERMISSION_DENIED|400|401|403|404/i.test(
          msg,
        );
      if (isNonRetryable || attempt === 1) {
        throw normalizeGeminiError(err);
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  if (!response) {
    throw normalizeGeminiError(lastError);
  }

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Vision model returned an empty response.');
  }

  let parsed: {
    classification?: string;
    visibleEvidence?: unknown;
    explanation?: string;
    confidence?: string;
  };

  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Vision model returned malformed JSON output.');
  }

  const rawClass = String(parsed.classification ?? '')
    .trim()
    .toUpperCase();

  let classification: WasteClassification;
  if (rawClass === 'WASTE' || rawClass === 'CLEAN' || rawClass === 'UNCERTAIN') {
    classification = rawClass;
  } else {
    classification = 'UNCERTAIN';
  }

  const visibleEvidence = Array.isArray(parsed.visibleEvidence)
    ? parsed.visibleEvidence
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const explanation =
    typeof parsed.explanation === 'string' && parsed.explanation.trim().length > 0
      ? parsed.explanation.trim()
      : headlineForClassification(classification);

  const rawConf = typeof parsed.confidence === 'string' ? parsed.confidence.trim() : '';
  const confidence: 'High' | 'Medium' | 'Low' | null =
    rawConf === 'High' || rawConf === 'Medium' || rawConf === 'Low'
      ? rawConf
      : null;

  return {
    classification,
    headlineMessage: headlineForClassification(classification),
    visibleEvidence,
    explanation,
    confidence,
    isRealAI: true,
    analyzedAt: new Date().toISOString(),
  };
}
