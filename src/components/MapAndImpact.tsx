import L from 'leaflet';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  MapPin,
  WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatLanguageName, formatTimestamp } from '../i18n/translations';
import {
  buildMetricsFromRecords,
  fetchComplaints,
  fetchImpactStats,
} from '../services/api';
import type {
  ComplaintRecord,
  DatasetMetrics,
  StatsResponse,
} from '../types';

interface MapAndImpactProps {
  refreshSignal: number;
  onTrackComplaint: (complaintId: string) => void;
}

type DatasetFilter = 'combined' | 'real' | 'demo';

function markerColorForStatus(status: ComplaintRecord['status']): string {
  if (status === 'Resolved') return '#047857';
  if (status === 'In Progress') return '#D97706';
  if (status === 'Assigned') return '#0284C7';
  return '#DC2626';
}

function createPinIcon(status: ComplaintRecord['status']): L.DivIcon {
  const color = markerColorForStatus(status);
  return L.divIcon({
    className: 'voiceeco-map-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function combineMetrics(real: DatasetMetrics, demo: DatasetMetrics): DatasetMetrics {
  const byCategory = real.byCategory.map((item) => {
    const match = demo.byCategory.find((d) => d.category === item.category);
    return { category: item.category, count: item.count + (match?.count ?? 0) };
  });

  const byLanguage = real.byLanguage.map((item) => {
    const match = demo.byLanguage.find((d) => d.language === item.language);
    return { language: item.language, count: item.count + (match?.count ?? 0) };
  });

  return {
    total: real.total + demo.total,
    submitted: real.submitted + demo.submitted,
    assigned: real.assigned + demo.assigned,
    inProgress: real.inProgress + demo.inProgress,
    resolved: real.resolved + demo.resolved,
    wasteVerified: real.wasteVerified + demo.wasteVerified,
    cleanFlagged: real.cleanFlagged + demo.cleanFlagged,
    uncertainFlagged: real.uncertainFlagged + demo.uncertainFlagged,
    byCategory,
    byLanguage,
  };
}

export default function MapAndImpact({
  refreshSignal,
  onTrackComplaint,
}: MapAndImpactProps) {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [datasetFilter, setDatasetFilter] = useState<DatasetFilter>('combined');
  const [loading, setLoading] = useState(true);
  const [tileError, setTileError] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    loadData();
  }, [refreshSignal]);

  async function loadData() {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        fetchComplaints({ includeDemo: true }),
        fetchImpactStats().catch(() => null),
      ]);
      setComplaints(listRes.complaints);
      setUsingFallback(listRes.usingLocalFallback);
      if (statsRes) {
        setStats(statsRes);
      } else {
        const real = listRes.complaints.filter((c) => !c.isDemo);
        const demo = listRes.complaints.filter((c) => c.isDemo);
        setStats({
          storageMode: 'sqlite',
          real: buildMetricsFromRecords(real),
          demo: buildMetricsFromRecords(demo),
        });
      }
    } finally {
      setLoading(false);
    }
  }

  const filteredComplaints = useMemo(() => {
    if (datasetFilter === 'real') return complaints.filter((c) => !c.isDemo);
    if (datasetFilter === 'demo') return complaints.filter((c) => c.isDemo);
    return complaints;
  }, [complaints, datasetFilter]);

  const geoComplaints = useMemo(
    () =>
      filteredComplaints.filter(
        (c) => c.latitude !== null && c.longitude !== null,
      ),
    [filteredComplaints],
  );

  const missingGeoComplaints = useMemo(
    () =>
      filteredComplaints.filter(
        (c) => c.latitude === null || c.longitude === null,
      ),
    [filteredComplaints],
  );

  // Build Hotspot Summary grouped by location keyword/area
  const hotspots = useMemo(() => {
    const buckets = new Map<
      string,
      {
        area: string;
        count: number;
        unresolved: number;
        hasDemo: boolean;
        hasReal: boolean;
      }
    >();

    for (const item of filteredComplaints) {
      const areaKey = item.locationText.split(',')[0].trim() || item.locationText;
      const existing = buckets.get(areaKey) ?? {
        area: areaKey,
        count: 0,
        unresolved: 0,
        hasDemo: false,
        hasReal: false,
      };
      existing.count += 1;
      if (item.status !== 'Resolved') existing.unresolved += 1;
      if (item.isDemo) existing.hasDemo = true;
      else existing.hasReal = true;
      buckets.set(areaKey, existing);
    }

    return Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  }, [filteredComplaints]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [17.435, 78.402],
      zoom: 12,
      scrollWheelZoom: false,
    });

    const tiles = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      },
    );

    tiles.on('tileerror', () => {
      setTileError(true);
    });

    tiles.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Sync markers whenever filtered geo complaints change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (geoComplaints.length === 0) return;

    const bounds: L.LatLngTuple[] = [];
    for (const item of geoComplaints) {
      if (item.latitude === null || item.longitude === null) continue;
      const coords: L.LatLngTuple = [item.latitude, item.longitude];
      bounds.push(coords);

      const marker = L.marker(coords, {
        icon: createPinIcon(item.status),
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1 max-w-[220px]';

      const idEl = document.createElement('div');
      idEl.className = 'font-mono font-bold text-[#047857]';
      idEl.textContent = `${item.id}${item.isDemo ? ' (Sample)' : ''}`;

      const locEl = document.createElement('div');
      locEl.className = 'font-semibold text-[#123524]';
      locEl.textContent = item.locationText;

      const metaEl = document.createElement('div');
      metaEl.className = 'text-[#435248]';
      metaEl.textContent = `${item.category} · ${item.status}`;

      const btnEl = document.createElement('button');
      btnEl.type = 'button';
      btnEl.className =
        'mt-1 text-xs font-semibold text-[#047857] underline cursor-pointer';
      btnEl.textContent = 'View ticket details';
      btnEl.onclick = () => onTrackComplaint(item.id);

      popupEl.appendChild(idEl);
      popupEl.appendChild(locEl);
      popupEl.appendChild(metaEl);
      popupEl.appendChild(btnEl);

      marker.bindPopup(popupEl);
      marker.addTo(group);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [geoComplaints, onTrackComplaint]);

  const activeMetrics = useMemo(() => {
    if (!stats) return null;
    if (datasetFilter === 'real') return stats.real;
    if (datasetFilter === 'demo') return stats.demo;
    return combineMetrics(stats.real, stats.demo);
  }, [stats, datasetFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Header & Dataset Distinction Control */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#047857] mb-1">
            Geospatial Hotspots &amp; Civic Metrics
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight">
            Waste Hotspot Map &amp; Impact Dashboard
          </h1>
          <p className="text-sm sm:text-base text-[#435248] mt-1">
            Real citizen submissions are strictly separated from sample reference
            records so counts remain transparent.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter map and metrics dataset"
          className="inline-flex flex-wrap items-center p-1 bg-[#EBF0E6] rounded-xl border border-[#DCE2D4] self-start max-w-full"
        >
          {(
            [
              { id: 'combined', label: 'All Records' },
              { id: 'real', label: 'Real Only' },
              { id: 'demo', label: 'Sample Only' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDatasetFilter(opt.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                datasetFilter === opt.id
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
          Database server unreachable — displaying local browser fallback records.
        </div>
      )}

      {/* Map + Hotspot Zones */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE2D4] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#ECEFE7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#047857]" />
              <span className="text-sm font-semibold text-[#123524]">
                OpenStreetMap Complaint Pins ({geoComplaints.length} mapped)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#435248]">
              <span>Red: Submitted</span>
              <span>Blue: Assigned</span>
              <span>Amber: In Progress</span>
              <span>Green: Resolved</span>
            </div>
          </div>

          {tileError && (
            <div className="px-5 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                OpenStreetMap tiles are unavailable offline; complaint pins and
                hotspot coordinates remain accessible below.
              </span>
            </div>
          )}

          <div
            ref={mapContainerRef}
            className="w-full h-[360px] sm:h-[420px] bg-[#EEF2EA]"
          />

          {geoComplaints.length === 0 && !loading && (
            <div className="px-5 py-3 border-t border-[#ECEFE7] text-xs text-[#66756B]">
              No GPS-tagged complaints match the current dataset filter. Citizens
              can attach coordinates with &ldquo;Detect GPS&rdquo; when reporting.
            </div>
          )}
        </div>

        {/* Hotspot Information & Non-GPS Queue */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE2D4] p-5 sm:p-6 flex flex-col justify-between space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#123524] mb-1">
              Hotspot Zones
            </h2>
            <p className="text-xs text-[#66756B] mb-4">
              Areas ordered by reported waste frequency
            </p>

            {hotspots.length === 0 ? (
              <p className="text-sm text-[#66756B]">
                No hotspots recorded for this filter yet.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEFE7] max-h-[260px] overflow-y-auto">
                {hotspots.map((spot) => (
                  <div key={spot.area} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#123524] truncate">
                        {spot.area}
                      </p>
                      <span className="font-mono text-xs font-semibold text-[#047857] tabular-nums shrink-0">
                        {spot.count} {spot.count === 1 ? 'report' : 'reports'}
                      </span>
                    </div>
                    <p className="text-xs text-[#66756B] mt-0.5">
                      {spot.unresolved} unresolved ·{' '}
                      {spot.hasReal && spot.hasDemo
                        ? 'Real + Sample'
                        : spot.hasReal
                          ? 'Real Citizen Data'
                          : 'Sample Reference'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {missingGeoComplaints.length > 0 && (
            <div className="pt-4 border-t border-[#ECEFE7]">
              <h3 className="text-xs font-semibold text-[#435248] mb-2">
                Reports Without GPS Coordinates ({missingGeoComplaints.length})
              </h3>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {missingGeoComplaints.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onTrackComplaint(rec.id)}
                    className="w-full text-left text-xs p-2 rounded-lg bg-[#FAFBF8] border border-[#E2E6DC] hover:border-[#047857] cursor-pointer"
                  >
                    <span className="font-mono font-semibold text-[#047857]">
                      {rec.id}
                    </span>{' '}
                    · {rec.locationText}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </section>

      {/* Impact Dashboard Section */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#047857]" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#123524]">
              Impact &amp; Resolution Statistics
            </h2>
          </div>
          {stats && (
            <p className="text-xs text-[#435248] tabular-nums">
              Live citizen records:{' '}
              <strong className="text-[#123524]">{stats.real.total}</strong> ·
              Sample reference records:{' '}
              <strong className="text-[#B45309]">{stats.demo.total}</strong>
            </p>
          )}
        </div>

        {/* Strict Real vs Sample Comparison Banner */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#047857]">
                  Real Submitted Citizen Records (Persistent SQLite)
                </p>
                <p className="font-display text-3xl font-bold text-[#123524] tabular-nums mt-1">
                  {stats.real.total}
                </p>
                <p className="text-xs text-[#31473A] mt-1 tabular-nums">
                  {stats.real.resolved} resolved · {stats.real.wasteVerified} AI
                  waste-verified
                </p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-[#047857] shrink-0" />
            </div>

            <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#B45309]">
                  Sample Reference Dataset (Demo Seed Records)
                </p>
                <p className="font-display text-3xl font-bold text-[#123524] tabular-nums mt-1">
                  {stats.demo.total}
                </p>
                <p className="text-xs text-[#78350F] mt-1 tabular-nums">
                  {stats.demo.resolved} resolved · Clearly excluded when
                  filtering &ldquo;Real Submitted Only&rdquo;
                </p>
              </div>
              <AlertTriangle className="w-8 h-8 text-[#B45309] shrink-0" />
            </div>
          </div>
        )}

        {activeMetrics && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Status Breakdown */}
            <div className="bg-white rounded-2xl border border-[#DCE2D4] p-6">
              <h3 className="font-display text-base font-bold text-[#123524] mb-4">
                Resolution Pipeline
              </h3>
              <div className="space-y-3">
                {[
                  { label: 'Submitted', value: activeMetrics.submitted },
                  { label: 'Assigned', value: activeMetrics.assigned },
                  { label: 'In Progress', value: activeMetrics.inProgress },
                  { label: 'Resolved', value: activeMetrics.resolved },
                ].map((row) => {
                  const pct =
                    activeMetrics.total > 0
                      ? Math.round((row.value / activeMetrics.total) * 100)
                      : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-[#123524] tabular-nums">
                        <span>{row.label}</span>
                        <span>
                          {row.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#ECEFE7] overflow-hidden">
                        <div
                          className="h-full bg-[#047857] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="bg-white rounded-2xl border border-[#DCE2D4] p-6">
              <h3 className="font-display text-base font-bold text-[#123524] mb-4">
                Complaints by Category
              </h3>
              <div className="divide-y divide-[#ECEFE7]">
                {activeMetrics.byCategory.map((row) => (
                  <div
                    key={row.category}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-sm"
                  >
                    <span className="text-[#435248]">{row.category}</span>
                    <span className="font-mono font-semibold text-[#123524] tabular-nums">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Language & AI Audit Breakdown */}
            <div className="bg-white rounded-2xl border border-[#DCE2D4] p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#123524] mb-3">
                  Reporting Languages
                </h3>
                <div className="divide-y divide-[#ECEFE7]">
                  {activeMetrics.byLanguage.map((row) => (
                    <div
                      key={row.language}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between text-sm"
                    >
                      <span className="text-[#435248]">
                        {formatLanguageName(row.language)}
                      </span>
                      <span className="font-mono font-semibold text-[#123524] tabular-nums">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#ECEFE7]">
                <h4 className="text-xs font-semibold text-[#66756B] mb-2">
                  AI Visual Triage Outcomes
                </h4>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#123524] tabular-nums">
                  <span>WASTE: {activeMetrics.wasteVerified}</span>
                  <span>CLEAN: {activeMetrics.cleanFlagged}</span>
                  <span>UNCERTAIN: {activeMetrics.uncertainFlagged}</span>
                </div>
                <p className="text-[11px] text-[#66756B] mt-2">
                  Updated {formatTimestamp(new Date().toISOString())}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
