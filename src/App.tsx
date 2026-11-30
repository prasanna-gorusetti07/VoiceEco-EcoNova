import { useEffect, useState } from 'react';
import CitizenDashboard from './components/CitizenDashboard';
import LandingPage from './components/LandingPage';
import MapAndImpact from './components/MapAndImpact';
import Navbar, { type AppView } from './components/Navbar';
import OfficerDashboard from './components/OfficerDashboard';
import TrackComplaint from './components/TrackComplaint';
import { fetchHealth } from './services/api';

const VALID_VIEWS = new Set<AppView>([
  'landing',
  'report',
  'track',
  'map',
  'officer',
]);

const TRACK_ID_STORAGE_KEY = 'voiceeco_active_track_id_v1';

function readViewFromHash(): AppView {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (raw === 'overview' || raw === 'home') return 'landing';
    if (VALID_VIEWS.has(raw as AppView)) {
      return raw as AppView;
    }
  } catch {
    // Ignore hash read errors
  }
  return 'landing';
}

function readStoredTrackId(): string | null {
  try {
    return sessionStorage.getItem(TRACK_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() => readViewFromHash());
  const [trackComplaintId, setTrackComplaintId] = useState<string | null>(() =>
    readStoredTrackId(),
  );
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((res) => setAiConfigured(res.aiConfigured))
      .catch(() => setAiConfigured(null));
  }, []);

  useEffect(() => {
    function handleHashChange() {
      const nextView = readViewFromHash();
      setActiveView(nextView);
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  function syncHash(view: AppView) {
    const targetHash = view === 'landing' ? '#overview' : `#${view}`;
    if (window.location.hash !== targetHash) {
      try {
        window.history.replaceState(null, '', targetHash);
      } catch {
        window.location.hash = targetHash;
      }
    }
  }

  function navigateTo(view: AppView) {
    setActiveView(view);
    syncHash(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleTrackComplaint(complaintId: string) {
    setTrackComplaintId(complaintId);
    try {
      sessionStorage.setItem(TRACK_ID_STORAGE_KEY, complaintId);
    } catch {
      // Ignore storage errors
    }
    setActiveView('track');
    syncHash('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bumpRefresh() {
    setRefreshSignal((prev) => prev + 1);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F3] text-[#111C16]">
      <Navbar activeView={activeView} onNavigate={navigateTo} />

      <main className="flex-1 pb-20 md:pb-8">
        {activeView === 'landing' && <LandingPage onNavigate={navigateTo} />}

        {activeView === 'report' && (
          <CitizenDashboard
            aiConfigured={aiConfigured}
            onTrackComplaint={handleTrackComplaint}
            onComplaintCreated={bumpRefresh}
          />
        )}

        {activeView === 'track' && (
          <TrackComplaint
            initialComplaintId={trackComplaintId}
            refreshSignal={refreshSignal}
          />
        )}

        {activeView === 'map' && (
          <MapAndImpact
            refreshSignal={refreshSignal}
            onTrackComplaint={handleTrackComplaint}
          />
        )}

        {activeView === 'officer' && (
          <OfficerDashboard
            refreshSignal={refreshSignal}
            onComplaintUpdated={bumpRefresh}
          />
        )}
      </main>
    </div>
  );
}
