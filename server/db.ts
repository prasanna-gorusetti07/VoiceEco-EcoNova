import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintRecord,
  ComplaintStatus,
  DatasetMetrics,
  StatsResponse,
  WasteClassification,
} from '../src/types.ts';

interface ComplaintRow {
  id: string;
  category: string;
  language: string;
  description: string;
  location_text: string;
  latitude: number | null;
  longitude: number | null;
  image_data: string | null;
  ai_classification: string | null;
  ai_evidence: string | null;
  ai_explanation: string | null;
  ai_confidence: string | null;
  ai_is_real_ai: number;
  status: string;
  officer_notes: string;
  assigned_unit: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

const VALID_CATEGORIES: ComplaintCategory[] = [
  'Illegal Dumping',
  'Overflowing Bins',
  'Plastic Waste',
  'Other',
];

const VALID_LANGUAGES: ComplaintLanguage[] = ['en', 'te', 'hi'];

const VALID_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Assigned',
  'In Progress',
  'Resolved',
];

let dbInstance: Database.Database | null = null;

function resolveDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH?.trim();
  if (configured) {
    return path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), 'data', 'voiceeco.db');
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      language TEXT NOT NULL,
      description TEXT NOT NULL,
      location_text TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      image_data TEXT,
      ai_classification TEXT DEFAULT 'NOT_ANALYZED',
      ai_evidence TEXT DEFAULT '[]',
      ai_explanation TEXT,
      ai_confidence TEXT,
      ai_is_real_ai INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Submitted',
      officer_notes TEXT NOT NULL DEFAULT '',
      assigned_unit TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  seedSampleDataIfEmpty(db);
  dbInstance = db;
  return db;
}

function seedSampleDataIfEmpty(db: Database.Database): void {
  const countRow = db
    .prepare('SELECT COUNT(*) as total FROM complaints')
    .get() as { total: number };
  if (countRow.total > 0) {
    return;
  }

  const now = Date.now();
  const sampleRecords: Array<{
    id: string;
    category: ComplaintCategory;
    language: ComplaintLanguage;
    description: string;
    locationText: string;
    latitude: number;
    longitude: number;
    imageData: string | null;
    aiClassification: WasteClassification | 'NOT_ANALYZED';
    aiEvidence: string[];
    aiExplanation: string;
    aiConfidence: 'High' | 'Medium' | 'Low' | null;
    status: ComplaintStatus;
    officerNotes: string;
    assignedUnit: string;
    createdAt: string;
    updatedAt: string;
  }> = [
    {
      id: 'DEMO-2026-0001',
      category: 'Overflowing Bins',
      language: 'te',
      description:
        'మాదాపూర్ మెయిన్ రోడ్ దగ్గర చెత్త డబ్బా నిండిపోయి రోడ్డు మీద పడుతోంది. (Municipal bin overflowing onto footpath near Madhapur Main Road.)',
      locationText: 'Madhapur Main Road, Pillar 1742, Hyderabad',
      latitude: 17.4486,
      longitude: 78.3908,
      imageData: '/src/assets/images/sample_overflowing_bin_1795963670450.jpg',
      aiClassification: 'WASTE',
      aiEvidence: [
        'Green public waste bin overflowing beyond rim capacity',
        'Black and blue plastic trash bags spilled across pavement',
      ],
      aiExplanation:
        'Sample reference record: visible overflowing municipal bin with bags and cartons on the sidewalk.',
      aiConfidence: 'High',
      status: 'In Progress',
      officerNotes:
        'Compactor vehicle GHMC-W12 dispatched for afternoon clearance.',
      assignedUnit: 'Zone West · Ward 104 Crew',
      createdAt: new Date(now - 36 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 6 * 3600 * 1000).toISOString(),
    },
    {
      id: 'DEMO-2026-0002',
      category: 'Plastic Waste',
      language: 'hi',
      description:
        'सेक्टर 4 बस स्टॉप के पास प्लास्टिक की बोतलें और रैपर बिखरे हुए हैं। (Plastic bottles and snack wrappers scattered near Sector 4 bus stop.)',
      locationText: 'Jubilee Hills Checkpost Bus Bay, Hyderabad',
      latitude: 17.4285,
      longitude: 78.4126,
      imageData: '/src/assets/images/sample_plastic_bottles_1795963669888.jpg',
      aiClassification: 'WASTE',
      aiEvidence: [
        'Crushed clear plastic water bottles beside concrete curb',
        'Discarded snack wrappers and crumpled carry bag on pavement',
      ],
      aiExplanation:
        'Sample reference record: scattered single-use plastic bottles and wrappers visible along curb.',
      aiConfidence: 'High',
      status: 'Assigned',
      officerNotes:
        'Assigned to morning sweeping beat; requested placement of dry-waste bin.',
      assignedUnit: 'Ward 95 Sweeping Unit',
      createdAt: new Date(now - 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 10 * 3600 * 1000).toISOString(),
    },
    {
      id: 'DEMO-2026-0003',
      category: 'Illegal Dumping',
      language: 'en',
      description:
        'Mixed household bags dumped overnight behind the community lake walking trail entrance.',
      locationText: 'Durgam Cheruvu North Trail Gate, Hyderabad',
      latitude: 17.4324,
      longitude: 78.3879,
      imageData: null,
      aiClassification: 'NOT_ANALYZED',
      aiEvidence: [],
      aiExplanation:
        'Sample reference record without attached AI vision scan.',
      aiConfidence: null,
      status: 'Submitted',
      officerNotes: '',
      assignedUnit: '',
      createdAt: new Date(now - 12 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 12 * 3600 * 1000).toISOString(),
    },
    {
      id: 'DEMO-2026-0004',
      category: 'Other',
      language: 'en',
      description:
        'Neighborhood park footpath verification after weekend community cleanup drive.',
      locationText: 'KBR Park Perimeter Walkway, Hyderabad',
      latitude: 17.4212,
      longitude: 78.4214,
      imageData: '/src/assets/images/sample_clean_park_1795963669814.jpg',
      aiClassification: 'CLEAN',
      aiEvidence: [
        'Clean paved road and concrete walkway',
        'Trimmed green hedges and natural dry leaves on soil',
      ],
      aiExplanation:
        'Sample reference record: walkway verified clear of discarded waste following cleanup.',
      aiConfidence: 'High',
      status: 'Resolved',
      officerNotes:
        'Verified clean during morning inspection. Closing ticket.',
      assignedUnit: 'Central Greenbelt Patrol',
      createdAt: new Date(now - 72 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 18 * 3600 * 1000).toISOString(),
    },
  ];

  const insertStmt = db.prepare(`
    INSERT INTO complaints (
      id, category, language, description, location_text,
      latitude, longitude, image_data,
      ai_classification, ai_evidence, ai_explanation, ai_confidence, ai_is_real_ai,
      status, officer_notes, assigned_unit, is_demo, created_at, updated_at
    ) VALUES (
      @id, @category, @language, @description, @locationText,
      @latitude, @longitude, @imageData,
      @aiClassification, @aiEvidence, @aiExplanation, @aiConfidence, 0,
      @status, @officerNotes, @assignedUnit, 1, @createdAt, @updatedAt
    )
  `);

  const insertMany = db.transaction(() => {
    for (const item of sampleRecords) {
      insertStmt.run({
        id: item.id,
        category: item.category,
        language: item.language,
        description: item.description,
        locationText: item.locationText,
        latitude: item.latitude,
        longitude: item.longitude,
        imageData: item.imageData,
        aiClassification: item.aiClassification,
        aiEvidence: JSON.stringify(item.aiEvidence),
        aiExplanation: item.aiExplanation,
        aiConfidence: item.aiConfidence,
        status: item.status,
        officerNotes: item.officerNotes,
        assignedUnit: item.assignedUnit,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
    }
  });

  insertMany();
}

function mapRow(row: ComplaintRow): ComplaintRecord {
  let evidence: string[] = [];
  if (row.ai_evidence) {
    try {
      const parsed = JSON.parse(row.ai_evidence);
      if (Array.isArray(parsed)) {
        evidence = parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      evidence = [];
    }
  }

  const aiClass =
    row.ai_classification === 'WASTE' ||
    row.ai_classification === 'CLEAN' ||
    row.ai_classification === 'UNCERTAIN'
      ? row.ai_classification
      : 'NOT_ANALYZED';

  const confidence =
    row.ai_confidence === 'High' ||
    row.ai_confidence === 'Medium' ||
    row.ai_confidence === 'Low'
      ? row.ai_confidence
      : null;

  return {
    id: row.id,
    category: VALID_CATEGORIES.includes(row.category as ComplaintCategory)
      ? (row.category as ComplaintCategory)
      : 'Other',
    language: VALID_LANGUAGES.includes(row.language as ComplaintLanguage)
      ? (row.language as ComplaintLanguage)
      : 'en',
    description: row.description,
    locationText: row.location_text,
    latitude: row.latitude,
    longitude: row.longitude,
    imageData: row.image_data,
    aiClassification: aiClass,
    aiEvidence: evidence,
    aiExplanation: row.ai_explanation,
    aiConfidence: confidence,
    aiIsRealAI: row.ai_is_real_ai === 1,
    status: VALID_STATUSES.includes(row.status as ComplaintStatus)
      ? (row.status as ComplaintStatus)
      : 'Submitted',
    officerNotes: row.officer_notes ?? '',
    assignedUnit: row.assigned_unit ?? '',
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listComplaints(filters?: {
  status?: string;
  category?: string;
  q?: string;
  includeDemo?: boolean;
}): ComplaintRecord[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Record<string, string | number> = {};

  if (filters?.status && filters.status !== 'All') {
    conditions.push('status = @status');
    params.status = filters.status;
  }

  if (filters?.category && filters.category !== 'All') {
    conditions.push('category = @category');
    params.category = filters.category;
  }

  if (filters?.includeDemo === false) {
    conditions.push('is_demo = 0');
  }

  if (filters?.q && filters.q.trim().length > 0) {
    conditions.push(
      '(LOWER(id) LIKE @search OR LOWER(location_text) LIKE @search OR LOWER(description) LIKE @search OR LOWER(assigned_unit) LIKE @search)',
    );
    params.search = `%${filters.q.trim().toLowerCase()}%`;
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT * FROM complaints ${whereClause} ORDER BY is_demo ASC, created_at DESC`,
    )
    .all(params) as ComplaintRow[];

  return rows.map(mapRow);
}

export function getComplaintById(id: string): ComplaintRecord | null {
  const db = getDb();
  const normalized = id.trim().toUpperCase();
  if (!normalized) return null;

  const row = db
    .prepare('SELECT * FROM complaints WHERE UPPER(id) = @id')
    .get({ id: normalized }) as ComplaintRow | undefined;

  return row ? mapRow(row) : null;
}

export interface CreateComplaintInput {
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

export function createComplaint(input: CreateComplaintInput): ComplaintRecord {
  const db = getDb();
  const year = new Date().getFullYear();
  const prefix = `EG-${year}-`;

  const createTx = db.transaction((payload: CreateComplaintInput) => {
    const existingRows = db
      .prepare('SELECT id FROM complaints WHERE id LIKE @prefix')
      .all({ prefix: `${prefix}%` }) as Array<{ id: string }>;

    let maxSeq = 0;
    for (const row of existingRows) {
      const suffix = row.id.slice(prefix.length);
      const num = Number.parseInt(suffix, 10);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }

    const nextId = `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();

    db.prepare(
      `
      INSERT INTO complaints (
        id, category, language, description, location_text,
        latitude, longitude, image_data,
        ai_classification, ai_evidence, ai_explanation, ai_confidence, ai_is_real_ai,
        status, officer_notes, assigned_unit, is_demo, created_at, updated_at
      ) VALUES (
        @id, @category, @language, @description, @locationText,
        @latitude, @longitude, @imageData,
        @aiClassification, @aiEvidence, @aiExplanation, @aiConfidence, @aiIsRealAI,
        'Submitted', '', '', 0, @createdAt, @updatedAt
      )
    `,
    ).run({
      id: nextId,
      category: payload.category,
      language: payload.language,
      description: payload.description,
      locationText: payload.locationText,
      latitude: payload.latitude,
      longitude: payload.longitude,
      imageData: payload.imageData,
      aiClassification: payload.aiClassification,
      aiEvidence: JSON.stringify(payload.aiEvidence ?? []),
      aiExplanation: payload.aiExplanation,
      aiConfidence: payload.aiConfidence,
      aiIsRealAI: payload.aiIsRealAI ? 1 : 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const created = db
      .prepare('SELECT * FROM complaints WHERE id = @id')
      .get({ id: nextId }) as ComplaintRow;

    return mapRow(created);
  });

  return createTx(input);
}

export function updateComplaintOfficer(
  id: string,
  updates: {
    status?: ComplaintStatus;
    officerNotes?: string;
    assignedUnit?: string;
  },
): ComplaintRecord | null {
  const db = getDb();
  const existing = getComplaintById(id);
  if (!existing) {
    return null;
  }

  const nextStatus =
    updates.status && VALID_STATUSES.includes(updates.status)
      ? updates.status
      : existing.status;
  const nextNotes =
    typeof updates.officerNotes === 'string'
      ? updates.officerNotes.trim().slice(0, 1000)
      : existing.officerNotes;
  const nextUnit =
    typeof updates.assignedUnit === 'string'
      ? updates.assignedUnit.trim().slice(0, 120)
      : existing.assignedUnit;
  const nowIso = new Date().toISOString();

  db.prepare(
    `
    UPDATE complaints
    SET status = @status,
        officer_notes = @officerNotes,
        assigned_unit = @assignedUnit,
        updated_at = @updatedAt
    WHERE id = @id
  `,
  ).run({
    id: existing.id,
    status: nextStatus,
    officerNotes: nextNotes,
    assignedUnit: nextUnit,
    updatedAt: nowIso,
  });

  return getComplaintById(existing.id);
}

function buildMetrics(records: ComplaintRecord[]): DatasetMetrics {
  const categoryMap = new Map<ComplaintCategory, number>();
  for (const cat of VALID_CATEGORIES) {
    categoryMap.set(cat, 0);
  }

  const languageMap = new Map<ComplaintLanguage, number>();
  for (const lang of VALID_LANGUAGES) {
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
    byCategory: VALID_CATEGORIES.map((category) => ({
      category,
      count: categoryMap.get(category) ?? 0,
    })),
    byLanguage: VALID_LANGUAGES.map((language) => ({
      language,
      count: languageMap.get(language) ?? 0,
    })),
  };
}

export function getStats(): StatsResponse {
  const all = listComplaints();
  const realRecords = all.filter((item) => !item.isDemo);
  const demoRecords = all.filter((item) => item.isDemo);

  return {
    storageMode: 'sqlite',
    real: buildMetrics(realRecords),
    demo: buildMetrics(demoRecords),
  };
}
