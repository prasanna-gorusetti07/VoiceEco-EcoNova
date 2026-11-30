import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatLanguageName,
  formatTimestamp,
  STATUS_STEPS,
} from '../i18n/translations';
import { fetchComplaints, lookupComplaintById } from '../services/api';
import type { ComplaintRecord, ComplaintStatus } from '../types';

interface TrackComplaintProps {
  initialComplaintId: string | null;
  refreshSignal: number;
}

function stepIndex(status: ComplaintStatus): number {
  return STATUS_STEPS.indexOf(status);
}

export default function TrackComplaint({
  initialComplaintId,
  refreshSignal,
}: TrackComplaintProps) {
  const [searchId, setSearchId] = useState(initialComplaintId ?? '');
  const [selectedComplaint, setSelectedComplaint] =
    useState<ComplaintRecord | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);

  const [allRecords, setAllRecords] = useState<ComplaintRecord[]>([]);
  const [listLoading, setListLoading] = useState(true);

  useEffect(() => {
    loadList();
  }, [refreshSignal]);

  useEffect(() => {
    if (initialComplaintId) {
      setSearchId(initialComplaintId);
      performLookup(initialComplaintId);
    }
  }, [initialComplaintId]);

  async function loadList() {
    setListLoading(true);
    try {
      const res = await fetchComplaints({ includeDemo: true });
      setAllRecords(res.complaints);
      setUsingFallback(res.usingLocalFallback);

      if (!initialComplaintId && !selectedComplaint && res.complaints.length > 0) {
        setSelectedComplaint(res.complaints[0]);
        setSearchId(res.complaints[0].id);
      }
    } finally {
      setListLoading(false);
    }
  }

  async function performLookup(idToFind: string) {
    const trimmed = idToFind.trim();
    if (!trimmed) {
      setLookupError('Enter a complaint ID such as EG-2026-0001.');
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await lookupComplaintById(trimmed);
      setUsingFallback(res.usingLocalFallback);
      if (res.complaint) {
        setSelectedComplaint(res.complaint);
      } else {
        setSelectedComplaint(null);
        setLookupError(res.error || 'Complaint ID not found.');
      }
    } finally {
      setLookupLoading(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    performLookup(searchId);
  }

  const currentIdx = selectedComplaint
    ? stepIndex(selectedComplaint.status)
    : -1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-[#047857] mb-1">
          Transparent Ticket Resolution
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight">
          Track Complaint Status
        </h1>
        <p className="text-sm sm:text-base text-[#435248] mt-1">
          Search by unique complaint ID (for example{' '}
          <span className="font-mono text-[#123524]">EG-2026-0001</span> or{' '}
          <span className="font-mono text-[#123524]">DEMO-2026-0001</span>) to
          view live progress, timestamps, and sanitation officer notes.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-2xl border border-[#DCE2D4] p-4 sm:p-5 mb-8 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#66756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="Enter Complaint ID (e.g., EG-2026-0001)"
            aria-label="Complaint ID"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] font-mono text-sm text-[#111C16] focus:border-[#047857] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={lookupLoading}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {lookupLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Searching...</span>
            </>
          ) : (
            <span>Find Complaint</span>
          )}
        </button>
      </form>

      {usingFallback && (
        <div className="mb-6 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs sm:text-sm text-[#92400E]">
          Database server unreachable — displaying local browser demo storage
          records.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Main Ticket Detail */}
        <div className="lg:col-span-8">
          {lookupError && (
            <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#991B1B]">
              {lookupError}
            </div>
          )}

          {!lookupError && !selectedComplaint && !listLoading && (
            <div className="rounded-2xl bg-white border border-[#DCE2D4] p-8 text-center">
              <p className="text-sm text-[#435248]">
                Select a complaint from the list or search by ID to inspect its
                status timeline.
              </p>
            </div>
          )}

          {selectedComplaint && (
            <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-8 space-y-7">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#ECEFE7]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#66756B] mb-1">
                    <span className="font-mono font-semibold text-[#047857] tabular-nums">
                      {selectedComplaint.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedComplaint.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatLanguageName(selectedComplaint.language)}</span>
                    {selectedComplaint.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#B45309]">
                          Sample Reference Record
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123524]">
                    {selectedComplaint.locationText}
                  </h2>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs text-[#66756B]">Current Status</p>
                  <p className="font-display text-lg font-bold text-[#047857] inline-flex items-center gap-1.5">
                    {selectedComplaint.status === 'Resolved' ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : selectedComplaint.status === 'In Progress' ? (
                      <Truck className="w-5 h-5" />
                    ) : selectedComplaint.status === 'Assigned' ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : (
                      <Clock className="w-5 h-5" />
                    )}
                    <span>{selectedComplaint.status}</span>
                  </p>
                </div>
              </div>

              {/* 4-Stage Status Progress */}
              <div>
                <h3 className="text-xs font-semibold text-[#435248] mb-4">
                  Resolution Progress
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {STATUS_STEPS.map((step, idx) => {
                    const completed = idx <= currentIdx;
                    const active = idx === currentIdx;
                    return (
                      <div
                        key={step}
                        className={`rounded-xl p-3 border ${
                          active
                            ? 'border-[#047857] bg-[#ECFDF5]'
                            : completed
                              ? 'border-[#BBF7D0] bg-[#F4FBF7]'
                              : 'border-[#E2E6DC] bg-[#FAFBF8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-mono text-xs tabular-nums text-[#66756B]">
                            0{idx + 1}
                          </span>
                          {completed && (
                            <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                          )}
                        </div>
                        <p
                          className={`text-sm font-semibold ${
                            completed ? 'text-[#123524]' : 'text-[#66756B]'
                          }`}
                        >
                          {step}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Description & Timestamps */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[#66756B] mb-1">
                      Citizen Description
                    </h3>
                    <p className="text-sm text-[#111C16] leading-relaxed">
                      {selectedComplaint.description}
                    </p>
                  </div>

                  <div className="space-y-1 text-xs text-[#435248] tabular-nums">
                    <p>
                      <span className="font-semibold text-[#123524]">
                        Submitted:
                      </span>{' '}
                      {formatTimestamp(selectedComplaint.createdAt)}
                    </p>
                    <p>
                      <span className="font-semibold text-[#123524]">
                        Last Updated:
                      </span>{' '}
                      {formatTimestamp(selectedComplaint.updatedAt)}
                    </p>
                    {selectedComplaint.latitude !== null &&
                      selectedComplaint.longitude !== null && (
                        <p className="font-mono inline-flex items-center gap-1 pt-1">
                          <MapPin className="w-3.5 h-3.5 text-[#047857]" />
                          <span>
                            {selectedComplaint.latitude},{' '}
                            {selectedComplaint.longitude}
                          </span>
                        </p>
                      )}
                  </div>

                  {/* Officer Dispatch & Notes */}
                  <div className="pt-3 border-t border-[#ECEFE7] space-y-2">
                    <h3 className="text-xs font-semibold text-[#123524]">
                      Sanitation Officer Update
                    </h3>
                    <p className="text-xs text-[#435248]">
                      <span className="font-semibold">Assigned Unit:</span>{' '}
                      {selectedComplaint.assignedUnit || 'Pending ward assignment'}
                    </p>
                    <p className="text-sm text-[#111C16]">
                      {selectedComplaint.officerNotes ||
                        'No officer field notes recorded yet.'}
                    </p>
                  </div>
                </div>

                {/* Photo & AI Inspection Summary */}
                <div className="space-y-4">
                  {selectedComplaint.imageData ? (
                    <div className="rounded-xl overflow-hidden border border-[#DCE2D4] bg-[#111C16]">
                      <img
                        src={selectedComplaint.imageData}
                        alt={`Evidence for ${selectedComplaint.id}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-56 object-cover"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E2E6DC] bg-[#FAFBF8] p-6 text-center text-xs text-[#66756B]">
                      No photograph attached to this ticket.
                    </div>
                  )}

                  {selectedComplaint.aiClassification !== 'NOT_ANALYZED' && (
                    <div className="rounded-xl border border-[#DCE2D4] bg-[#FAFBF8] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#123524] inline-flex items-center gap-1.5">
                          {selectedComplaint.aiClassification === 'WASTE' && (
                            <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                          )}
                          {selectedComplaint.aiClassification === 'CLEAN' && (
                            <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                          )}
                          {selectedComplaint.aiClassification === 'UNCERTAIN' && (
                            <HelpCircle className="w-4 h-4 text-[#4B5563]" />
                          )}
                          <span>
                            AI Verification: {selectedComplaint.aiClassification}
                          </span>
                        </span>
                        <span className="text-[11px] text-[#66756B]">
                          {selectedComplaint.aiIsRealAI
                            ? 'Gemini Vision'
                            : 'Sample Record'}
                        </span>
                      </div>
                      {selectedComplaint.aiExplanation && (
                        <p className="text-xs text-[#435248] leading-relaxed">
                          {selectedComplaint.aiExplanation}
                        </p>
                      )}
                      {selectedComplaint.aiEvidence.length > 0 && (
                        <ul className="list-disc pl-4 text-xs text-[#435248] space-y-0.5">
                          {selectedComplaint.aiEvidence.map((ev, i) => (
                            <li key={i}>{ev}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Quick-Select Directory */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-[#123524] mb-4">
            All Trackable Tickets
          </h2>
          {listLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl bg-[#F2F4EC] animate-pulse"
                />
              ))}
            </div>
          ) : allRecords.length === 0 ? (
            <p className="text-xs text-[#66756B]">No tickets available.</p>
          ) : (
            <div className="divide-y divide-[#ECEFE7] max-h-[520px] overflow-y-auto pr-1">
              {allRecords.map((rec) => {
                const isSelected = selectedComplaint?.id === rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      setSearchId(rec.id);
                      setSelectedComplaint(rec);
                      setLookupError(null);
                    }}
                    className={`w-full text-left py-3 px-2 rounded-lg transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-[#FAFBF8]'
                    }`}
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
                    <p className="text-xs text-[#66756B] mt-0.5">
                      {rec.category}
                      {rec.isDemo ? ' · Sample Data' : ' · Citizen Submitted'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
