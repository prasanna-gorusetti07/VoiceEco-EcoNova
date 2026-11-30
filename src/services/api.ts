import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintRecord,
  ComplaintStatus,
  DatasetMetrics,
  HealthResponse,
  StatsResponse,
  WasteAnalysisResult,
  WasteClassification,
} from '../types';

const LOCAL_FALLBACK_KEY = 'voiceeco_local_demo_complaints_v1';

export interface CreateComplaintPayload {
  category: ComplaintCategory;
  language: ComplaintLanguage;
  description: string;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  imageData: string | null;
  aiClassification: WasteClassification | 'NOT_ANALYZED';
  aiEvidence: string[];
  aiExplanation: string | null;
  aiConfidence: 'High' | 'Medium' | 'Low' | null;
  aiIsRealAI: boolean;
}

export interface ApiListResult {
  complaints: ComplaintRecord[];
  usingLocalFallback: boolean;
}

export interface ApiCreateResult {
  complaint: ComplaintRecord;
  usingLocalFallback: boolean;
}

function readLocalFallback(): ComplaintRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ComplaintRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(records: ComplaintRecord[]): void {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(records.slice(0, 50)));
  } catch {
    // Ignore quota errors in local fallback storage
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Backend health check unavailable.');
  }
  return (await res.json()) as HealthResponse;
}

const inFlightAnalysisRequests = new Map<string, Promise<WasteAnalysisResult>>();

export async function analyzeWastePhoto(
  imageData: string,
): Promise<WasteAnalysisResult> {
  const existing = inFlightAnalysisRequests.get(imageData);
  if (existing) {
    return existing;
  }

  const requestPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 26_000);

    try {
      const res = await fetch('/api/analyze-waste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData }),
        signal: controller.signal,
      });

      const payload = (await res.json()) as WasteAnalysisResult & {
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        throw new Error(
          payload.error ||
            'AI vision analysis service is currently unavailable. Please try again later.',
        );
      }
      return payload;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(
          'AI image analysis timed out. Please try again or submit your complaint with manual details.',
        );
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      inFlightAnalysisRequests.delete(imageData);
    }
  })();

  inFlightAnalysisRequests.set(imageData, requestPromise);
  return requestPromise;
}

export async function fetchComplaints(params?: {
  status?: string;
  category?: string;
  q?: string;
  includeDemo?: boolean;
}): Promise<ApiListResult> {
  const query = new URLSearchParams();
  if (params?.status && params.status !== 'All') query.set('status', params.status);
  if (params?.category && params.category !== 'All') {
    query.set('category', params.category);
  }
  if (params?.q) query.set('q', params.q);
  if (params?.includeDemo === false) query.set('includeDemo', 'false');

  const url = `/api/complaints${query.toString() ? `?${query.toString()}` : ''}`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Failed to load complaints from database.');
    }
    const data = (await res.json()) as { complaints: ComplaintRecord[] };
    return { complaints: data.complaints, usingLocalFallback: false };
  } catch {
    const local = readLocalFallback();
    return { complaints: local, usingLocalFallback: true };
  }
}

export async function lookupComplaintById(id: string): Promise<{
  complaint: ComplaintRecord | null;
  usingLocalFallback: boolean;
  error?: string;
}> {
  const normalized = id.trim().toUpperCase();
  if (!normalized) {
    return { complaint: null, usingLocalFallback: false, error: 'Please enter a complaint ID.' };
  }

  try {
    const res = await fetch(`/api/complaints/${encodeURIComponent(normalized)}`);
    if (res.status === 404) {
      return {
        complaint: null,
        usingLocalFallback: false,
        error: `No complaint found matching ID "${normalized}".`,
      };
    }
    if (!res.ok) {
      throw new Error('Server lookup failed.');
    }
    const data = (await res.json()) as { complaint: ComplaintRecord };
    return { complaint: data.complaint, usingLocalFallback: false };
  } catch {
    const local = readLocalFallback();
    const match = local.find((c) => c.id.toUpperCase() === normalized) ?? null;
    return {
      complaint: match,
      usingLocalFallback: true,
      error: match
        ? undefined
        : `Database unreachable. No local fallback complaint found for "${normalized}".`,
    };
  }
}

export async function submitComplaint(
  payload: CreateComplaintPayload,
): Promise<ApiCreateResult> {
  try {
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await res.json()) as {
      complaint?: ComplaintRecord;
      error?: string;
    };
    if (!res.ok || !data.complaint) {
      throw new Error(data.error || 'Could not submit complaint.');
    }
    return { complaint: data.complaint, usingLocalFallback: false };
  } catch (err) {
    // Only fall back to local demo storage on network/server outage, never on validation 400
    if (err instanceof TypeError || (err instanceof Error && /failed to fetch|network/i.test(err.message))) {
      const existing = readLocalFallback();
      const seq = existing.length + 1;
      const now = new Date().toISOString();
      const fallbackRecord: ComplaintRecord = {
        id: `LOCAL-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`,
        category: payload.category,
        language: payload.language,
        description: payload.description,
        locationText: payload.locationText,
        latitude: payload.latitude,
        longitude: payload.longitude,
        imageData: payload.imageData,
        aiClassification: payload.aiClassification,
        aiEvidence: payload.aiEvidence,
        aiExplanation: payload.aiExplanation,
        aiConfidence: payload.aiConfidence,
        aiIsRealAI: payload.aiIsRealAI,
        status: 'Submitted',
        officerNotes: '',
        assignedUnit: '',
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      };
      writeLocalFallback([fallbackRecord, ...existing]);
      return { complaint: fallbackRecord, usingLocalFallback: true };
    }
    throw err;
  }
}

export async function updateComplaintStatus(
  id: string,
  updates: {
    status: ComplaintStatus;
    officerNotes: string;
    assignedUnit: string;
  },
): Promise<ComplaintRecord> {
  const res = await fetch(`/api/complaints/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data = (await res.json()) as {
    complaint?: ComplaintRecord;
    error?: string;
  };
  if (!res.ok || !data.complaint) {
    throw new Error(data.error || 'Failed to update complaint record.');
  }
  return data.complaint;
}

export async function fetchImpactStats(): Promise<StatsResponse> {
  const res = await fetch('/api/stats');
  if (!res.ok) {
    throw new Error('Failed to load impact statistics.');
  }
  return (await res.json()) as StatsResponse;
}

const METRIC_CATEGORIES: ComplaintCategory[] = [
  'Illegal Dumping',
  'Overflowing Bins',
  'Plastic Waste',
  'Other',
];

const METRIC_LANGUAGES: ComplaintLanguage[] = ['en', 'te', 'hi'];

export function buildMetricsFromRecords(
  records: ComplaintRecord[],
): DatasetMetrics {
  const categoryMap = new Map<ComplaintCategory, number>();
  for (const cat of METRIC_CATEGORIES) {
    categoryMap.set(cat, 0);
  }
  const languageMap = new Map<ComplaintLanguage, number>();
  for (const lang of METRIC_LANGUAGES) {
    languageMap.set(lang, 0);
  }

  let submitted = 0;
  let assigned = 0;
  let inProgress = 0;
  let resolved = 0;
  let wasteVerified = 0;
  let cleanFlagged = 0;
  let uncertainFlagged = 0;

  for (const rec of records) {
    if (rec.status === 'Submitted') submitted++;
    else if (rec.status === 'Assigned') assigned++;
    else if (rec.status === 'In Progress') inProgress++;
    else if (rec.status === 'Resolved') resolved++;

    if (rec.aiClassification === 'WASTE') wasteVerified++;
    else if (rec.aiClassification === 'CLEAN') cleanFlagged++;
    else if (rec.aiClassification === 'UNCERTAIN') uncertainFlagged++;

    categoryMap.set(rec.category, (categoryMap.get(rec.category) ?? 0) + 1);
    languageMap.set(rec.language, (languageMap.get(rec.language) ?? 0) + 1);
  }

  return {
    total: records.length,
    submitted,
    assigned,
    inProgress,
    resolved,
    wasteVerified,
    cleanFlagged,
    uncertainFlagged,
    byCategory: METRIC_CATEGORIES.map((category) => ({
      category,
      count: categoryMap.get(category) ?? 0,
    })),
    byLanguage: METRIC_LANGUAGES.map((language) => ({
      language,
      count: languageMap.get(language) ?? 0,
    })),
  };
}

export async function urlToJpegDataUrl(imageUrl: string): Promise<string> {
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await res.blob();
  const file = new File([blob], 'sample.jpg', {
    type: blob.type || 'image/jpeg',
  });
  return await processImageFileForPreview(file);
}

export function createBlurryDarkTestImage(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }
  // Very dark, hazy, blurry scene with indistinguishable smudges
  ctx.fillStyle = '#0b0e0c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.filter = 'blur(26px)';
  ctx.fillStyle = '#1b221e';
  ctx.fillRect(40, 120, 260, 220);
  ctx.fillStyle = '#252a26';
  ctx.beginPath();
  ctx.arc(410, 270, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141715';
  ctx.fillRect(0, 340, 640, 140);

  return canvas.toDataURL('image/jpeg', 0.55);
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

export async function processImageFileForPreview(file: File): Promise<string> {
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = ALLOWED_IMAGE_MIME.has(mime);
  const hasAllowedExt = ALLOWED_IMAGE_EXT.test(file.name || '');

  // Android Chrome / content URIs may occasionally omit file.type; check extension as well
  if (!hasAllowedMime && !(mime === '' && hasAllowedExt) && !hasAllowedExt) {
    throw new Error(
      'Unsupported image format. Please choose a JPG, JPEG, PNG, or WebP photo.',
    );
  }

  if (file.size === 0) {
    throw new Error('The selected image file appears to be empty.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error(
      'Selected image exceeds 25 MB. Please choose a smaller photograph.',
    );
  }

  const maxEdge = 1024;

  // Prefer createImageBitmap with resize hints when available to avoid Android OOM on 12MP-50MP photos
  if (typeof createImageBitmap === 'function') {
    let probeBitmap: ImageBitmap | null = null;
    let resizedBitmap: ImageBitmap | null = null;
    try {
      probeBitmap = await createImageBitmap(file);
      const srcWidth = probeBitmap.width;
      const srcHeight = probeBitmap.height;

      if (srcWidth <= 0 || srcHeight <= 0) {
        throw new Error('Image dimensions could not be read.');
      }

      const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
      const targetWidth = Math.max(1, Math.round(srcWidth * scale));
      const targetHeight = Math.max(1, Math.round(srcHeight * scale));

      let drawSource: ImageBitmap = probeBitmap;
      if (scale < 1) {
        try {
          const scaled = await createImageBitmap(file, {
            resizeWidth: targetWidth,
            resizeHeight: targetHeight,
            resizeQuality: 'high',
          });
          resizedBitmap = scaled;
          drawSource = scaled;
          probeBitmap.close();
          probeBitmap = null;
        } catch {
          // Keep original probeBitmap as drawSource
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas context unavailable to prepare image preview.');
      }
      ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      if (!dataUrl.startsWith('data:image/')) {
        throw new Error('Failed to encode image preview.');
      }
      return dataUrl;
    } catch (err) {
      // If createImageBitmap fails on a specific format/browser quirk, fall through to Image + ObjectURL
      if (
        err instanceof Error &&
        /Unsupported|empty|exceeds|dimensions/i.test(err.message)
      ) {
        throw err;
      }
    } finally {
      probeBitmap?.close();
      resizedBitmap?.close();
    }
  }

  // Fallback: Image + ObjectURL -> Canvas downscale
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (srcWidth <= 0 || srcHeight <= 0) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable to prepare image preview.');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Failed to encode image preview.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

