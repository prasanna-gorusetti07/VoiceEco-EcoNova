export type ComplaintCategory =
  | 'Illegal Dumping'
  | 'Overflowing Bins'
  | 'Plastic Waste'
  | 'Other';

export type ComplaintLanguage = 'en' | 'te' | 'hi';

export type ComplaintStatus =
  | 'Submitted'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved';

export type WasteClassification = 'WASTE' | 'CLEAN' | 'UNCERTAIN';

export interface WasteAnalysisResult {
  classification: WasteClassification;
  headlineMessage: string;
  visibleEvidence: string[];
  explanation: string;
  confidence: 'High' | 'Medium' | 'Low' | null;
  isRealAI: boolean;
  analyzedAt: string;
}

export interface ComplaintRecord {
  id: string;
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
  status: ComplaintStatus;
  officerNotes: string;
  assignedUnit: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryBreakdown {
  category: ComplaintCategory;
  count: number;
}

export interface LanguageBreakdown {
  language: ComplaintLanguage;
  count: number;
}

export interface DatasetMetrics {
  total: number;
  submitted: number;
  assigned: number;
  inProgress: number;
  resolved: number;
  wasteVerified: number;
  cleanFlagged: number;
  uncertainFlagged: number;
  byCategory: CategoryBreakdown[];
  byLanguage: LanguageBreakdown[];
}

export interface StatsResponse {
  storageMode: 'sqlite';
  real: DatasetMetrics;
  demo: DatasetMetrics;
}

export interface HealthResponse {
  ok: boolean;
  storage: 'sqlite';
  aiConfigured: boolean;
  timestamp: string;
}
