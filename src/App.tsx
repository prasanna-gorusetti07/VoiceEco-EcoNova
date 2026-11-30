import { useEffect, useState } from 'react';
import CitizenDashboard from './components/CitizenDashboard';
import LandingPage from './components/LandingPage';
import MapAndImpact from './components/MapAndImpact';
import Navbar, { type AppView } from './components/Navbar';
import OfficerDashboard from './components/OfficerDashboard';
import TrackComplaint from './components/TrackComplaint';
import { fetchHealth } from './services/api';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [trackComplaintId, setTrackComplaintId] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((res) => setAiConfigured(res.aiConfigured))
      .catch(() => setAiConfigured(null));
  }, []);

  function navigateTo(view: AppView) {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleTrackComplaint(complaintId: string) {
    setTrackComplaintId(complaintId);
    setActiveView('track');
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
