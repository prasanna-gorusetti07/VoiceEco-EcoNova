import { GoogleGenAI, Type } from '@google/genai';
import type { WasteAnalysisResult, WasteClassification } from '../src/types.ts';

const SYSTEM_INSTRUCTION = `You are a strict civic sanitation visual verification model for VoiceEco.
Inspect ONLY the actual pixels of the provided photograph. Do NOT assume garbage exists based on user expectations or text.

You MUST output one of exactly three classifications:
1. "WASTE": Clear, unmistakable visible evidence of discarded human garbage or litter — such as discarded plastic bottles, snack wrappers, plastic carry bags, food waste, illegal garbage piles, scattered urban rubbish, or overflowing municipal garbage bins with trash spilling out.
2. "CLEAN": The photograph is sufficiently clear and well-lit, and shows NO visible discarded garbage. Examples include clean paved roads, gardens, parks, buildings, trees, lawns, healthy plants, and normal urban or natural surroundings. CRITICAL: Do NOT confuse natural soil, tree shadows, rocks, gravel, dry autumn leaves, twigs, moss, or tree bark with discarded garbage unless clear man-made litter is visibly present.
3. "UNCERTAIN": The photograph is too blurry, out of focus, severely underexposed/dark, heavily obstructed, or lacks sufficient visual clarity to reliably determine whether discarded waste is present.

Rules:
- Never default to WASTE when unsure; choose UNCERTAIN instead.
- Never invent confidence percentages. For confidence, return "High", "Medium", or "Low" strictly reflecting visual clarity of the scene.
- List only concrete visual objects actually observed in the photograph under visibleEvidence.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    classification: {
      type: Type.STRING,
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
      description:
        'Qualitative visual clarity confidence: High, Medium, or Low.',
    },
  },
  required: ['classification', 'visibleEvidence', 'explanation'],
};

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

export async function analyzeWasteImage(
  imageDataUrl: string,
): Promise<WasteAnalysisResult> {
  if (!isGeminiConfigured()) {
    const err = new Error(
      'Gemini Vision API key is not configured on the server. AI verification cannot run without GEMINI_API_KEY.',
    );
    (err as Error & { code?: string }).code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const { mimeType, base64 } = parseDataUrl(imageDataUrl);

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
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
            {
              text: 'Analyze this photograph carefully and classify it as WASTE, CLEAN, or UNCERTAIN based strictly on visible evidence.',
            },
          ],
        },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });
      break;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isClientFatal = /API_KEY_INVALID|PERMISSION_DENIED|400|403/i.test(msg);
      if (isClientFatal || attempt === 2) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }

  if (!response) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Vision model request failed after retries.');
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
