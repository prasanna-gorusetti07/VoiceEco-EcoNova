import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintRecord,
  ComplaintStatus,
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

export async function analyzeWastePhoto(
  imageData: string,
): Promise<WasteAnalysisResult> {
  const res = await fetch('/api/analyze-waste', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageData }),
  });

  const payload = (await res.json()) as WasteAnalysisResult & { error?: string };
  if (!res.ok) {
    throw new Error(
      payload.error || 'AI vision analysis failed. Please try again or upload a clearer photo.',
    );
  }
  return payload;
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

export async function urlToJpegDataUrl(imageUrl: string): Promise<string> {
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error('Could not load sample image.');
  }
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert image to data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('File read error.'));
    reader.readAsDataURL(blob);
  });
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
