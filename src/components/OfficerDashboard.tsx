import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MapPin,
  Save,
  Search,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  formatLanguageName,
  formatTimestamp,
  STATUS_STEPS,
} from '../i18n/translations';
import { fetchComplaints, updateComplaintStatus } from '../services/api';
import type { ComplaintRecord, ComplaintStatus } from '../types';

interface OfficerDashboardProps {
  refreshSignal: number;
  onComplaintUpdated: () => void;
}

export default function OfficerDashboard({
  refreshSignal,
  onComplaintUpdated,
}: OfficerDashboardProps) {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'real' | 'demo'>('all');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Submitted');
  const [editUnit, setEditUnit] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    loadComplaints();
  }, [refreshSignal]);

  async function loadComplaints() {
    setLoading(true);
    try {
      const res = await fetchComplaints({ includeDemo: true });
      setComplaints(res.complaints);
      setUsingFallback(res.usingLocalFallback);

      if (res.complaints.length > 0 && !selectedId) {
        selectComplaint(res.complaints[0]);
      }
    } finally {
      setLoading(false);
    }
  }

  function selectComplaint(rec: ComplaintRecord) {
    setSelectedId(rec.id);
    setEditStatus(rec.status);
    setEditUnit(rec.assignedUnit);
    setEditNotes(rec.officerNotes);
    setSaveMessage(null);
    setSaveError(null);
  }

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((item) => {
      if (sourceFilter === 'real' && item.isDemo) return false;
      if (sourceFilter === 'demo' && !item.isDemo) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.id} ${item.locationText} ${item.description} ${item.assignedUnit}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, searchQuery, statusFilter, categoryFilter, sourceFilter]);

  const kpis = useMemo(() => {
    const base =
      sourceFilter === 'real'
        ? complaints.filter((c) => !c.isDemo)
        : sourceFilter === 'demo'
          ? complaints.filter((c) => c.isDemo)
          : complaints;

    return {
      total: base.length,
      pending: base.filter(
        (c) => c.status === 'Submitted' || c.status === 'Assigned',
      ).length,
      inProgress: base.filter((c) => c.status === 'In Progress').length,
      resolved: base.filter((c) => c.status === 'Resolved').length,
    };
  }, [complaints, sourceFilter]);

  const selectedRecord = useMemo(
    () => complaints.find((c) => c.id === selectedId) ?? null,
    [complaints, selectedId],
  );

  async function handleSaveUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRecord) return;

    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const updated = await updateComplaintStatus(selectedRecord.id, {
        status: editStatus,
        assignedUnit: editUnit,
        officerNotes: editNotes,
      });

      setComplaints((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSaveMessage(
        `Ticket ${updated.id} updated to "${updated.status}" at ${formatTimestamp(updated.updatedAt)}.`,
      );
      onComplaintUpdated();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to update ticket.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#047857] mb-1">
            Municipal Sanitation Operations
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight">
            Officer Dispatch &amp; Verification Console
          </h1>
        </div>

        <div
          role="group"
          aria-label="Dataset filter"
          className="inline-flex flex-wrap items-center p-1 bg-[#EBF0E6] rounded-xl border border-[#DCE2D4] self-start max-w-full"
        >
          {(
            [
              { id: 'all', label: 'All Tickets' },
              { id: 'real', label: 'Citizen Only' },
              { id: 'demo', label: 'Sample Only' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSourceFilter(opt.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceFilter === opt.id
                  ? 'bg-[#123524] text-white'
                  : 'text-[#435248] hover:text-[#123524]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {usingFallback && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs sm:text-sm text-[#92400E]">
          Database server unreachable — officer status updates require an active
          backend connection.
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5">
          <p className="text-xs font-medium text-[#66756B]">Total Complaints</p>
          <p className="font-display text-3xl font-bold text-[#123524] tabular-nums mt-1">
            {kpis.total}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5">
          <p className="text-xs font-medium text-[#66756B]">
            Pending (Submitted / Assigned)
          </p>
          <p className="font-display text-3xl font-bold text-[#B45309] tabular-nums mt-1">
            {kpis.pending}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5">
          <p className="text-xs font-medium text-[#66756B]">In Progress</p>
          <p className="font-display text-3xl font-bold text-[#0284C7] tabular-nums mt-1">
            {kpis.inProgress}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE2D4] p-5">
          <p className="text-xs font-medium text-[#66756B]">Resolved</p>
          <p className="font-display text-3xl font-bold text-[#047857] tabular-nums mt-1">
            {kpis.resolved}
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-[#DCE2D4] p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#66756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, location, unit, or description..."
            aria-label="Search complaints"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#111C16] focus:border-[#047857] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#123524] focus:border-[#047857] focus:outline-none"
        >
          <option value="All">All Statuses</option>
          {STATUS_STEPS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#123524] focus:border-[#047857] focus:outline-none"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.value}
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Queue Table / List */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE2D4] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#ECEFE7] flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#123524]">
              Ticket Queue ({filteredList.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-[#F2F4EC] animate-pulse"
                />
              ))}
            </div>
          ) : filteredList.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#66756B]">
              No complaints match your current search or filter criteria.
            </div>
          ) : (
            <div className="divide-y divide-[#ECEFE7] max-h-[640px] overflow-y-auto">
              {filteredList.map((rec) => {
                const isSelected = rec.id === selectedId;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => selectComplaint(rec)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#ECFDF5]' : 'hover:bg-[#FAFBF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-xs font-semibold text-[#047857] tabular-nums">
                        {rec.id}
                      </span>
                      <span className="text-xs font-semibold text-[#123524] inline-flex items-center gap-1">
                        {rec.status === 'Resolved' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" />
                        ) : rec.status === 'In Progress' ? (
                          <Truck className="w-3.5 h-3.5 text-[#D97706]" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[#66756B]" />
                        )}
                        <span>{rec.status}</span>
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#111C16] truncate">
                      {rec.locationText}
                    </p>
                    <p className="text-xs text-[#66756B] truncate mt-0.5">
                      {rec.category} · AI: {rec.aiClassification}
                      {rec.isDemo ? ' · Sample' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Inspection & Action Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-7">
          {!selectedRecord ? (
            <div className="py-16 text-center text-sm text-[#66756B]">
              Select any complaint from the queue to inspect photo evidence and
              update status.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#ECEFE7]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#66756B] mb-1">
                    <span className="font-mono font-semibold text-[#047857] tabular-nums">
                      {selectedRecord.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedRecord.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatLanguageName(selectedRecord.language)}</span>
                    {selectedRecord.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B45309] font-medium">
                          Sample Reference Record
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#123524]">
                    {selectedRecord.locationText}
                  </h2>
                  <p className="text-xs text-[#66756B] mt-1 tabular-nums">
                    Reported {formatTimestamp(selectedRecord.createdAt)}
                    {selectedRecord.latitude !== null &&
                      selectedRecord.longitude !== null && (
                        <>
                          {' '}
                          ·{' '}
                          <span className="font-mono inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#047857]" />
                            {selectedRecord.latitude}, {selectedRecord.longitude}
                          </span>
                        </>
                      )}
                  </p>
                </div>
              </div>

              {/* Photo + AI Verification */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  {selectedRecord.imageData ? (
                    <div className="rounded-xl overflow-hidden border border-[#DCE2D4] bg-[#111C16]">
                      <img
                        src={selectedRecord.imageData}
                        alt={`Evidence for ${selectedRecord.id}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-48 object-cover"
                      />
                    </div>
                  ) : (
                    <div className="h-48 rounded-xl border border-[#E2E6DC] bg-[#FAFBF8] flex items-center justify-center p-4 text-center text-xs text-[#66756B]">
                      No photo uploaded with this complaint.
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#66756B] mb-1">
                      Citizen Report
                    </h3>
                    <p className="text-sm text-[#111C16] leading-relaxed">
                      {selectedRecord.description}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE2D4] bg-[#FAFBF8] p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#123524]">
                      {selectedRecord.aiClassification === 'WASTE' && (
                        <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                      )}
                      {selectedRecord.aiClassification === 'CLEAN' && (
                        <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                      )}
                      {selectedRecord.aiClassification === 'UNCERTAIN' && (
                        <HelpCircle className="w-4 h-4 text-[#4B5563]" />
                      )}
                      <span>AI Image Check: {selectedRecord.aiClassification}</span>
                    </div>
                    {selectedRecord.aiExplanation && (
                      <p className="text-xs text-[#435248] leading-relaxed">
                        {selectedRecord.aiExplanation}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Officer Update Form */}
              <form
                onSubmit={handleSaveUpdate}
                className="pt-5 border-t border-[#ECEFE7] space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="officer-status"
                      className="block text-xs font-semibold text-[#123524] mb-1.5"
                    >
                      Ticket Status
                    </label>
                    <select
                      id="officer-status"
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as ComplaintStatus)
                      }
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#123524] focus:border-[#047857] focus:bg-white focus:outline-none"
                    >
                      {STATUS_STEPS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="officer-unit"
                      className="block text-xs font-semibold text-[#123524] mb-1.5"
                    >
                      Assigned Sanitation Unit
                    </label>
                    <input
                      id="officer-unit"
                      type="text"
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value)}
                      placeholder="e.g., Ward 104 Rapid Clean Crew"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#111C16] focus:border-[#047857] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="officer-notes"
                    className="block text-xs font-semibold text-[#123524] mb-1.5"
                  >
                    Officer Dispatch &amp; Clearance Notes
                  </label>
                  <textarea
                    id="officer-notes"
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Record dispatch details, truck ID, or post-cleanup inspection notes..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CFD8C6] bg-[#FAFBF8] text-sm text-[#111C16] focus:border-[#047857] focus:bg-white focus:outline-none"
                  />
                </div>

                {saveError && (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
                    {saveError}
                  </div>
                )}

                {saveMessage && (
                  <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs text-[#065F46]">
                    {saveMessage}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>Save Status &amp; Notes</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
