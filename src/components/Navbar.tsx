import {
  Compass,
  FilePlus2,
  Home,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';

export type AppView = 'landing' | 'report' | 'track' | 'map' | 'officer';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}> = [
  { id: 'landing', label: 'Overview', mobileLabel: 'Home', icon: Home },
  { id: 'report', label: 'Report', mobileLabel: 'Report', icon: FilePlus2 },
  { id: 'track', label: 'Track', mobileLabel: 'Track', icon: SearchCheck },
  { id: 'map', label: 'Map & Impact', mobileLabel: 'Map', icon: Compass },
  { id: 'officer', label: 'Officer', mobileLabel: 'Officer', icon: ShieldCheck },
];

export default function Navbar({ activeView, onNavigate }: NavbarProps) {
  return (
    <>
      {/* Desktop & Tablet Top Bar (strict 3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#F9F8F3]/95 backdrop-blur-md border-b border-[#E2E6DC]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-[#123524] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#047857]"
          >
            VoiceEco
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#047857] ${
                    isActive
                      ? 'border-[#047857] text-[#123524] font-semibold'
                      : 'border-transparent text-[#435248] hover:text-[#123524]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#047857] hover:bg-[#065F46] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]"
            >
              Report Waste
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (48px) */}
      <header className="md:hidden sticky top-0 z-30 h-12 bg-[#F9F8F3]/95 backdrop-blur-md border-b border-[#E2E6DC] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display text-lg font-bold tracking-tight text-[#123524] whitespace-nowrap shrink-0"
        >
          VoiceEco
        </button>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#047857] rounded-lg whitespace-nowrap shrink-0"
        >
          Report Issue
        </button>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (56px + safe area) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E6DC] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive ? 'text-[#047857] font-semibold' : 'text-[#66756B]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
