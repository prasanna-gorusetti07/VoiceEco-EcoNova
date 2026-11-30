import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CATEGORIES,
  formatLanguageName,
  formatTimestamp,
  LANGUAGE_COPY,
} from '../i18n/translations';
import {
  analyzeWastePhoto,
  createBlurryDarkTestImage,
  fetchComplaints,
  processImageFileForPreview,
  submitComplaint,
  urlToJpegDataUrl,
} from '../services/api';
import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintRecord,
  WasteAnalysisResult,
} from '../types';

const REPORT_DRAFT_STORAGE_KEY = 'voiceeco_report_draft_v1';

interface ReportDraft {
  language?: ComplaintLanguage;
  category?: ComplaintCategory;
  description?: string;
  locationText?: string;
  latitude?: number | null;
  longitude?: number | null;
  imageData?: string | null;
  imageLabel?: string | null;
  analysisResult?: WasteAnalysisResult | null;
  reviewAcknowledged?: boolean;
}

function readReportDraft(): ReportDraft | null {
  try {
    const raw = sessionStorage.getItem(REPORT_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReportDraft;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function clearReportDraftStorage(): void {
  try {
    sessionStorage.removeItem(REPORT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
}

interface CitizenDashboardProps {
  aiConfigured: boolean | null;
  onTrackComplaint: (complaintId: string) => void;
  onComplaintCreated: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

const SAMPLE_TEST_PHOTOS = [
  {
    id: 'clean-park',
    label: 'Clean Park & Road',
    expected: 'Tests CLEAN classification',
    url: '/src/assets/images/sample_clean_park_1795963669814.jpg',
    type: 'image' as const,
  },
  {
    id: 'plastic-bottles',
    label: 'Plastic Bottles & Wrappers',
    expected: 'Tests WASTE classification',
    url: '/src/assets/images/sample_plastic_bottles_1795963669888.jpg',
    type: 'image' as const,
  },
  {
    id: 'overflowing-bin',
    label: 'Overflowing Bin',
    expected: 'Tests WASTE classification',
    url: '/src/assets/images/sample_overflowing_bin_1795963670450.jpg',
    type: 'image' as const,
  },
  {
    id: 'blurry-dark',
    label: 'Blurry / Dark Scene',
    expected: 'Tests UNCERTAIN classification',
    url: '',
    type: 'blurry' as const,
  },
];

export default function CitizenDashboard({
  aiConfigured,
  onTrackComplaint,
  onComplaintCreated,
}: CitizenDashboardProps) {
  const [initialDraft] = useState<ReportDraft | null>(() => readReportDraft());

  const [language, setLanguage] = useState<ComplaintLanguage>(
    initialDraft?.language ?? 'en',
  );
  const [category, setCategory] = useState<ComplaintCategory>(
    initialDraft?.category ?? 'Overflowing Bins',
  );
  const [description, setDescription] = useState(
    initialDraft?.description ?? '',
  );
  const [locationText, setLocationText] = useState(
    initialDraft?.locationText ?? '',
  );
  const [latitude, setLatitude] = useState<number | null>(
    initialDraft?.latitude ?? null,
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialDraft?.longitude ?? null,
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [imageData, setImageData] = useState<string | null>(
    initialDraft?.imageData ?? null,
  );
  const [imageLabel, setImageLabel] = useState<string | null>(
    initialDraft?.imageLabel ?? null,
  );
  const [imageProcessing, setImageProcessing] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [analyzedImageData, setAnalyzedImageData] = useState<string | null>(
    initialDraft?.analysisResult && initialDraft?.imageData
      ? initialDraft.imageData
      : null,
  );
  const [analysisResult, setAnalysisResult] = useState<WasteAnalysisResult | null>(
    initialDraft?.analysisResult ?? null,
  );
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [reviewAcknowledged, setReviewAcknowledged] = useState(
    initialDraft?.reviewAcknowledged ?? false,
  );

  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    complaint: ComplaintRecord;
    usingLocalFallback: boolean;
  } | null>(null);

  const [recentComplaints, setRecentComplaints] = useState<ComplaintRecord[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentFallback, setRecentFallback] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const copy = LANGUAGE_COPY[language];

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    loadRecentComplaints();

    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    try {
      const hasDraftContent =
        Boolean(description.trim()) ||
        Boolean(locationText.trim()) ||
        Boolean(imageData) ||
        latitude !== null ||
        longitude !== null;

      if (!hasDraftContent) {
        clearReportDraftStorage();
        return;
      }

      const draft: ReportDraft = {
        language,
        category,
        description,
        locationText,
        latitude,
        longitude,
        imageData,
        imageLabel,
        analysisResult,
        reviewAcknowledged,
      };
      sessionStorage.setItem(REPORT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // If sessionStorage quota is exceeded on very small devices, keep working in memory
    }
  }, [
    language,
    category,
    description,
    locationText,
    latitude,
    longitude,
    imageData,
    imageLabel,
    analysisResult,
    reviewAcknowledged,
  ]);

  async function loadRecentComplaints() {
    setRecentLoading(true);
    try {
      const result = await fetchComplaints({ includeDemo: true });
      setRecentComplaints(result.complaints.slice(0, 5));
      setRecentFallback(result.usingLocalFallback);
    } finally {
      setRecentLoading(false);
    }
  }

  function toggleVoiceInput() {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice(
        'Browser speech recognition is unavailable on this device. Please type your complaint below.',
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = copy.speechLocale;
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        let spokenText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            spokenText += `${item[0].transcript} `;
          }
        }
        const trimmed = spokenText.trim();
        if (trimmed) {
          setDescription((prev) => (prev.trim() ? `${prev.trim()} ${trimmed}` : trimmed));
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice(
            'Microphone access was denied. Please enable microphone permission or type manually below.',
          );
        } else {
          setVoiceNotice(
            `Voice capture stopped (${event.error}). You can edit or type the description manually.`,
          );
        }
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      setVoiceNotice(null);
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNotice(
        'Unable to start speech recognition in this browser. Please type your complaint manually.',
      );
    }
  }

  function detectGps() {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser. Enter address manually.');
      return;
    }

    setGpsLoading(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setGpsLoading(false);
        setGpsStatus(`GPS locked: ${lat}, ${lng}`);
        if (!locationText.trim()) {
          setLocationText(`GPS Location (${lat}, ${lng})`);
        }
      },
      (err) => {
        setGpsLoading(false);
        setGpsStatus(
          err.code === err.PERMISSION_DENIED
            ? 'GPS permission declined. Please type your street address or landmark.'
            : 'Unable to acquire GPS signal. Enter location manually.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handleFileSelected(file: File | null) {
    if (!file) return;

    setImageProcessing(true);
    setImageUploadError(null);
    setAnalysisError(null);
    setFormError(null);

    try {
      const processedDataUrl = await processImageFileForPreview(file);
      setImageData(processedDataUrl);
      setImageLabel(file.name || 'Selected gallery photo');
      setAnalyzedImageData(null);
      setAnalysisResult(null);
      setAnalysisError(null);
      setImageUploadError(null);
      setReviewAcknowledged(false);
    } catch (err) {
      setImageUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to process the selected image. Please choose a valid JPG, JPEG, PNG, or WebP photo.',
      );
    } finally {
      setImageProcessing(false);
    }
  }

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    e.stopPropagation();
    const selected = e.currentTarget.files?.[0] ?? null;
    // Reset input value so selecting the same photo again triggers onChange cleanly
    e.currentTarget.value = '';
    void handleFileSelected(selected);
  }

  async function loadSamplePhoto(sample: (typeof SAMPLE_TEST_PHOTOS)[number]) {
    setImageUploadError(null);
    setAnalysisError(null);
    setAnalyzedImageData(null);
    setAnalysisResult(null);
    setReviewAcknowledged(false);

    try {
      if (sample.type === 'blurry') {
        const generated = createBlurryDarkTestImage();
        if (!generated) {
          throw new Error('Could not generate blurry sample canvas.');
        }
        setImageData(generated);
        setImageLabel('Test Sample: Blurry / Dark Scene');
      } else {
        const dataUrl = await urlToJpegDataUrl(sample.url);
        setImageData(dataUrl);
        setImageLabel(`Test Sample: ${sample.label}`);
      }
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'Could not load sample image.',
      );
    }
  }

  async function runWasteAnalysis() {
    if (!imageData) {
      setAnalysisError('Upload or select a photograph first.');
      return;
    }

    // Prevent duplicate API requests while in-flight or already analyzed for the exact same upload
    if (analyzingImage) {
      return;
    }
    if (analysisResult && analyzedImageData === imageData) {
      return;
    }

    const targetImage = imageData;
    setAnalyzingImage(true);
    setAnalysisError(null);
    setAnalysisResult(null);
    setReviewAcknowledged(false);

    try {
      const result = await analyzeWastePhoto(targetImage);
      setAnalyzedImageData(targetImage);
      setAnalysisResult(result);
    } catch (err) {
      setAnalyzedImageData(null);
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'AI vision analysis service is unavailable. Please try again or submit manually.',
      );
    } finally {
      setAnalyzingImage(false);
    }
  }

  function clearPhoto() {
    setImageData(null);
    setImageLabel(null);
    setImageUploadError(null);
    setAnalyzedImageData(null);
    setAnalysisResult(null);
    setAnalysisError(null);
    setReviewAcknowledged(false);
    if (galleryInputRef.current) {
      galleryInputRef.current.value = '';
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedDesc = description.trim();
    const trimmedLoc = locationText.trim();

    if (trimmedDesc.length < 5) {
      setFormError('Please provide a description of at least 5 characters.');
      return;
    }
    if (trimmedLoc.length < 3) {
      setFormError('Please provide a street address or landmark (at least 3 characters).');
      return;
    }

    if (
      analysisResult &&
      (analysisResult.classification === 'CLEAN' ||
        analysisResult.classification === 'UNCERTAIN') &&
      !reviewAcknowledged
    ) {
      setFormError(
        'Please confirm your review of the AI visual inspection finding or upload a clearer waste photograph before submitting.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitComplaint({
        category,
        language,
        description: trimmedDesc,
        locationText: trimmedLoc,
        latitude,
        longitude,
        imageData,
        aiClassification: analysisResult?.classification ?? 'NOT_ANALYZED',
        aiEvidence: analysisResult?.visibleEvidence ?? [],
        aiExplanation: analysisResult?.explanation ?? null,
        aiConfidence: analysisResult?.confidence ?? null,
        aiIsRealAI: analysisResult?.isRealAI ?? false,
      });

      setSubmittedRecord(result);
      setDescription('');
      setLocationText('');
      setLatitude(null);
      setLongitude(null);
      setGpsStatus(null);
      clearPhoto();
      clearReportDraftStorage();
      onComplaintCreated();
      await loadRecentComplaints();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit complaint. Please check your inputs and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header Banner */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#047857] mb-1">
            Citizen Reporting Portal
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight">
            {copy.welcomeTitle}
          </h1>
          <p className="text-sm sm:text-base text-[#435248] mt-1 max-w-2xl">
            {copy.welcomeSubtitle}
          </p>
        </div>

        {/* Language Selector */}
        <div
          role="group"
          aria-label="Select reporting language"
          className="inline-flex items-center p-1 bg-[#EBF0E6] rounded-xl border border-[#DCE2D4] self-start"
        >
          {(['en', 'te', 'hi'] as ComplaintLanguage[]).map((langCode) => {
            const active = language === langCode;
            return (
              <button
                key={langCode}
                type="button"
                onClick={() => setLanguage(langCode)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#123524] text-white'
                    : 'text-[#435248] hover:text-[#123524]'
                }`}
              >
                {LANGUAGE_COPY[langCode].nativeLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Submission Confirmation Alert */}
      {submittedRecord && (
        <div className="mb-8 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#047857] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#123524]">
                  Complaint Registered:{' '}
                  <span className="font-mono tabular-nums">
                    {submittedRecord.complaint.id}
                  </span>
                </h2>
                <p className="text-sm text-[#31473A] mt-1">
                  Submitted on {formatTimestamp(submittedRecord.complaint.createdAt)}{' '}
                  · Status: {submittedRecord.complaint.status}
                  {submittedRecord.usingLocalFallback
                    ? ' · Saved in local browser demo storage (database server unreachable)'
                    : ' · Saved to persistent database'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onTrackComplaint(submittedRecord.complaint.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                Track Complaint
              </button>
              <button
                type="button"
                onClick={() => setSubmittedRecord(null)}
                className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#31473A] hover:bg-[#D1FAE5] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-8 space-y-7"
        >
          {/* 1. Category Selection */}
          <div>
            <label className="block text-sm font-semibold text-[#123524] mb-3">
              1. {copy.categoryLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CATEGORIES.map((item) => {
                const selected = category === item.value;
                const localizedTitle =
                  language === 'te'
                    ? item.te
                    : language === 'hi'
                      ? item.hi
                      : item.en;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setCategory(item.value)}
                    className={`min-h-[56px] text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#047857] bg-[#ECFDF5]'
                        : 'border-[#DCE2D4] bg-[#FAFBF8] hover:border-[#A7B9A5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#123524]">
                        {localizedTitle}
                      </span>
                      <span className="text-xs text-[#66756B]">
                        {language !== 'en' ? item.en : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#66756B] mt-0.5">{item.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Voice Input & Description */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <label
                htmlFor="complaint-description"
                className="text-sm font-semibold text-[#123524]"
              >
                2. {copy.descriptionLabel}
              </label>

              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  listening
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#123524] hover:bg-[#1B4332] text-white'
                }`}
              >
                {listening ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    <span>{copy.voiceButtonStop}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>{copy.voiceButtonStart}</span>
                  </>
                )}
              </button>
            </div>

            {listening && (
              <p className="text-xs font-medium text-[#DC2626] mb-2">
                {copy.voiceListeningHint}
              </p>
            )}

            {voiceNotice && (
              <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2 mb-2">
                {voiceNotice}
              </p>
            )}

            <textarea
              id="complaint-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={copy.descriptionPlaceholder}
              className="w-full rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] px-4 py-3 text-sm text-[#111C16] placeholder:text-[#7D8B80] focus:border-[#047857] focus:bg-white focus:outline-none"
            />
            <p className="text-xs text-[#66756B] mt-1.5">
              {speechSupported
                ? copy.voiceFallbackHint
                : 'Speech recognition is unavailable in this browser; please enter your description manually.'}
            </p>
          </div>

          {/* 3. Location & Optional GPS */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <label
                htmlFor="complaint-location"
                className="text-sm font-semibold text-[#123524]"
              >
                3. {copy.locationLabel}
              </label>

              <button
                type="button"
                onClick={detectGps}
                disabled={gpsLoading}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#CFD8C6] bg-white hover:bg-[#F2F4EC] text-xs font-semibold text-[#123524] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {gpsLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#047857]" />
                ) : (
                  <MapPin className="w-4 h-4 text-[#047857]" />
                )}
                <span>{copy.gpsButton}</span>
              </button>
            </div>

            <input
              id="complaint-location"
              type="text"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder={copy.locationPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] px-4 py-2.5 text-sm text-[#111C16] placeholder:text-[#7D8B80] focus:border-[#047857] focus:bg-white focus:outline-none"
            />
            {gpsStatus && (
              <p className="text-xs text-[#435248] mt-1.5 font-mono tabular-nums">
                {gpsStatus}
              </p>
            )}
          </div>

          {/* 4. Photo Evidence & AI Waste Detection */}
          <div className="pt-2 border-t border-[#ECEFE7]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#123524]">
                  4. {copy.photoLabel} &amp; AI Visual Verification
                </h2>
                <p className="text-xs text-[#66756B] mt-0.5">
                  AI inspects the actual image pixels for WASTE, CLEAN, or UNCERTAIN evidence.
                </p>
              </div>
              {aiConfigured === false && (
                <span className="text-xs font-medium text-[#B45309]">
                  Server AI key not configured
                </span>
              )}
            </div>

            {/* Dedicated Gallery file input (no capture attribute so Android Chrome opens Photo Gallery cleanly) */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={handleFileInputChange}
              onClick={(e) => e.stopPropagation()}
              className="hidden"
            />

            {/* Optional direct Camera capture input */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png"
              capture="environment"
              onChange={handleFileInputChange}
              onClick={(e) => e.stopPropagation()}
              className="hidden"
            />

            {imageProcessing ? (
              <div className="rounded-xl border border-[#DCE2D4] bg-[#FAFBF8] p-8 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#047857] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#123524]">
                  Preparing photograph preview...
                </p>
                <p className="text-xs text-[#66756B] mt-1">
                  Optimizing image resolution for mobile display
                </p>
              </div>
            ) : !imageData ? (
              <div className="rounded-xl border-2 border-dashed border-[#CFD8C6] bg-[#FAFBF8] p-6 text-center">
                <Upload className="w-7 h-7 text-[#047857] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#123524] mb-1">
                  Choose a photo from your gallery or take a new photo
                </p>
                <p className="text-xs text-[#66756B] mb-4">
                  Supports JPG, JPEG, PNG, and WebP photos (preview works offline without AI key)
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      galleryInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#CFD8C6] hover:bg-[#F2F4EC] text-sm font-semibold text-[#123524] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#047857]" />
                    <span>Choose from Gallery</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      cameraInputRef.current?.click();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#CFD8C6] hover:bg-[#F2F4EC] text-sm font-semibold text-[#123524] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#047857]" />
                    <span>Take Photo</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl overflow-hidden border border-[#DCE2D4] bg-[#111C16]">
                  <img
                    src={imageData}
                    alt={imageLabel || 'Uploaded scene preview'}
                    className="w-full max-h-72 object-contain mx-auto"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#435248] truncate max-w-xs">
                    {imageLabel || 'Selected photograph'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        galleryInputRef.current?.click();
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[#CFD8C6] text-xs font-semibold text-[#123524] hover:bg-[#F2F4EC] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#047857]" />
                      <span>Change Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[#CFD8C6] text-xs font-semibold text-[#435248] hover:bg-[#F2F4EC] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                    <button
                      type="button"
                      onClick={runWasteAnalysis}
                      disabled={
                        analyzingImage ||
                        (Boolean(analysisResult) && analyzedImageData === imageData)
                      }
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#123524] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {analyzingImage ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Analyzing image...</span>
                        </>
                      ) : analysisResult && analyzedImageData === imageData ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[#D9F99D]" />
                          <span>Image Analyzed</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-[#D9F99D]" />
                          <span>{copy.analyzeButton}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {analyzingImage && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-[#DCE2D4] bg-[#FAFBF8] px-4 py-3 flex items-center gap-3"
                  >
                    <Loader2 className="w-4 h-4 animate-spin text-[#047857] shrink-0" />
                    <p className="text-xs sm:text-sm font-medium text-[#123524]">
                      Analyzing image... Inspecting uploaded photograph pixels for visible waste.
                    </p>
                  </div>
                )}
              </div>
            )}

            {imageUploadError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#991B1B]">
                    Image Could Not Be Processed
                  </p>
                  <p className="text-xs text-[#7F1D1D] mt-1">{imageUploadError}</p>
                </div>
              </div>
            )}

            {/* Quick Hackathon Test Scenarios Strip */}
            <div className="mt-4 pt-4 border-t border-[#ECEFE7]">
              <p className="text-xs font-medium text-[#435248] mb-2">
                Quick verification test photos (click to load &amp; inspect with AI):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SAMPLE_TEST_PHOTOS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => loadSamplePhoto(sample)}
                    className="min-h-[44px] text-left p-2.5 rounded-xl border border-[#DCE2D4] bg-[#FAFBF8] hover:bg-[#ECFDF5] hover:border-[#047857] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#123524] truncate">
                      {sample.label}
                    </p>
                    <p className="text-[11px] text-[#66756B] truncate">
                      {sample.expected}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* AI Analysis Error State (Never defaults to WASTE) */}
            {analysisError && (
              <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#991B1B]">
                    AI Verification Unavailable / Unclear
                  </p>
                  <p className="text-xs text-[#7F1D1D] mt-1">{analysisError}</p>
                </div>
              </div>
            )}

            {/* AI Structured Result Panel */}
            {analysisResult && (
              <div
                className={`mt-4 rounded-xl border p-4 sm:p-5 ${
                  analysisResult.classification === 'WASTE'
                    ? 'border-[#FDE68A] bg-[#FFFBEB]'
                    : analysisResult.classification === 'CLEAN'
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]'
                      : 'border-[#E5E7EB] bg-[#F9FAFB]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    {analysisResult.classification === 'WASTE' && (
                      <AlertTriangle className="w-5 h-5 text-[#B45309]" />
                    )}
                    {analysisResult.classification === 'CLEAN' && (
                      <CheckCircle2 className="w-5 h-5 text-[#047857]" />
                    )}
                    {analysisResult.classification === 'UNCERTAIN' && (
                      <HelpCircle className="w-5 h-5 text-[#4B5563]" />
                    )}
                    <span className="font-display text-sm font-bold text-[#111C16]">
                      Classification: {analysisResult.classification}
                    </span>
                  </div>
                  <span className="text-xs text-[#435248]">
                    {analysisResult.isRealAI
                      ? 'Verified by Gemini Vision'
                      : 'Unverified'}
                    {analysisResult.confidence
                      ? ` · Clarity: ${analysisResult.confidence}`
                      : ''}
                  </span>
                </div>

                <p className="text-sm font-semibold text-[#123524] mb-2">
                  {analysisResult.headlineMessage}
                </p>

                <p className="text-xs sm:text-sm text-[#435248] leading-relaxed mb-3">
                  {analysisResult.explanation}
                </p>

                {analysisResult.visibleEvidence.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-[#123524] mb-1">
                      Visible Evidence:
                    </p>
                    <ul className="list-disc pl-5 text-xs text-[#435248] space-y-0.5">
                      {analysisResult.visibleEvidence.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(analysisResult.classification === 'CLEAN' ||
                  analysisResult.classification === 'UNCERTAIN') && (
                  <label className="mt-3 pt-3 border-t border-black/10 flex items-start gap-2.5 text-xs text-[#123524] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reviewAcknowledged}
                      onChange={(e) => setReviewAcknowledged(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#047857]"
                    />
                    <span>
                      I have reviewed this{' '}
                      <strong>{analysisResult.classification}</strong> visual
                      finding and still want to submit this report with my
                      notes.
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
              {formError}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#66756B]">
              Generates a unique tracking ID (e.g. EG-2026-0001).
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>{copy.submitButton}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Column: Recent Complaints & Language Guide */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-lg font-bold text-[#123524]">
                Recent Complaints
              </h2>
              <span className="text-xs text-[#66756B]">
                {recentFallback ? 'Local demo' : 'Live DB'}
              </span>
            </div>

            {recentLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-16 rounded-xl bg-[#F2F4EC] animate-pulse"
                  />
                ))}
              </div>
            ) : recentComplaints.length === 0 ? (
              <p className="text-sm text-[#66756B]">
                No complaints logged yet. Submit your first report using the form.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEFE7]">
                {recentComplaints.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onTrackComplaint(rec.id)}
                    className="w-full text-left py-3 first:pt-0 last:pb-0 hover:bg-[#FAFBF8] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#047857] tabular-nums">
                        {rec.id}
                      </span>
                      <span className="text-xs font-medium text-[#123524]">
                        {rec.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#111C16] truncate mt-0.5">
                      {rec.locationText}
                    </p>
                    <p className="text-xs text-[#66756B] truncate mt-0.5">
                      {rec.category} · {formatLanguageName(rec.language)}
                      {rec.isDemo ? ' · Sample' : ''}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#123524] text-[#F9F8F3] p-5 sm:p-6">
            <h3 className="font-display text-base font-bold mb-2">
              AI Safety &amp; Honest Triage
            </h3>
            <p className="text-xs sm:text-sm text-[#DCE7DF] leading-relaxed">
              VoiceEco never assumes every uploaded photo contains trash. Clean
              roads, green lawns, shadows, and natural dry leaves are classified
              as <strong className="text-[#D9F99D]">CLEAN</strong>, while dark
              or blurry photos are marked{' '}
              <strong className="text-[#D9F99D]">UNCERTAIN</strong> for your
              review.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
