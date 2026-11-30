import {
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
  Mic,
  SearchCheck,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { AppView } from './Navbar';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
}

const DEMO_IMPACT_STATS = [
  {
    label: 'Sample Reports Logged',
    value: '1,284',
    note: 'Illustrative demo dataset',
  },
  {
    label: 'Median Triage Time',
    value: '14 min',
    note: 'Sample civic dispatch benchmark',
  },
  {
    label: 'Languages Supported',
    value: '3',
    note: 'Telugu · Hindi · English',
  },
  {
    label: 'Sample Bins Cleared',
    value: '942',
    note: 'Illustrative demo dataset',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Speak or Type in Your Language',
    detail:
      'Choose Telugu, Hindi, or English and dictate the waste issue hands-free or enter a short note with landmark details.',
  },
  {
    step: '02',
    title: 'Verify Photograph with AI Vision',
    detail:
      'Our server-side Gemini Vision inspection checks the actual image pixels for discarded waste, clean scenes, or blurry framing.',
  },
  {
    step: '03',
    title: 'Receive a Trackable Civic ID',
    detail:
      'Every submitted complaint is persisted with an ID such as EG-2026-0001, optional GPS coordinates, and timestamp.',
  },
  {
    step: '04',
    title: 'Municipal Dispatch to Resolution',
    detail:
      'Sanitation officers review photos, update status from Assigned to Resolved, and publish clearance notes transparently.',
  },
];

export default function LandingPage({ onNavigate }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [communityImgFailed, setCommunityImgFailed] = useState(false);

  return (
    <div className="bg-[#F9F8F3] text-[#111C16]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Hero Narrative */}
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm font-medium text-[#047857] mb-3">
                Team EcoNova · Civic Waste Intelligence
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-[#123524] text-balance mb-5">
                Speak Up for a Cleaner Tomorrow
              </h1>
              <p className="text-base sm:text-lg text-[#435248] leading-relaxed max-w-xl mb-4">
                Report illegal garbage dumping, overflowing municipal bins, and
                plastic waste using your voice or text in{' '}
                <span className="font-semibold text-[#123524]">
                  తెలుగు (Telugu)
                </span>
                ,{' '}
                <span className="font-semibold text-[#123524]">
                  हिन्दी (Hindi)
                </span>
                , and{' '}
                <span className="font-semibold text-[#123524]">English</span>.
              </p>
              <p className="text-sm text-[#66756B] mb-8">
                Your Voice. Your Community. A Cleaner Tomorrow.
              </p>

              {/* Primary + Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="min-h-[44px] px-6 py-3 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]"
                >
                  <span>Report an Issue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="min-h-[44px] px-6 py-3 rounded-xl bg-white hover:bg-[#F2F4EC] text-[#123524] border border-[#D4DCCB] font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]"
                >
                  <SearchCheck className="w-4 h-4 text-[#047857]" />
                  <span>Track Complaint</span>
                </button>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E2E6DC] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#435248]">
              <span>Voice-first Telugu, Hindi &amp; English intake</span>
              <span aria-hidden="true">·</span>
              <span>Pixel-level AI waste verification</span>
              <span aria-hidden="true">·</span>
              <span>OpenStreetMap civic hotspots</span>
            </div>
          </div>

          {/* Right Hero Visual */}
          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-2xl overflow-hidden border border-[#DCE2D4] bg-[#E8EFE5] min-h-[240px] lg:min-h-[380px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_clean_city_1795963668886.jpg"
                  alt="Clean green neighborhood street with solar rooftops, sorted municipal waste bins, and tree-lined park walkways"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#123524] to-[#047857] text-white">
                  <CheckCircle2 className="w-10 h-10 mb-3 text-[#D9F99D]" />
                  <p className="font-display text-xl font-semibold">
                    Cleaner Neighborhoods Start With One Report
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Environmental Impact Preview Strip (Explicitly Labeled Demo Data) */}
      <section className="border-y border-[#E2E6DC] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
            <h2 className="font-display text-lg font-semibold text-[#123524]">
              Civic Cleanliness Snapshot
            </h2>
            <p className="text-xs text-[#66756B]">
              Demo data for illustration · View live citizen records in Map &amp; Impact
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {DEMO_IMPACT_STATS.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tabular-nums">
                  {stat.value}
                </p>
                <p className="text-sm font-medium text-[#111C16]">
                  {stat.label}
                </p>
                <p className="text-xs text-[#66756B]">{stat.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Capabilities Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-18">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight text-balance mb-3">
            Built for Fast Field Reporting and Honest Visual Verification
          </h2>
          <p className="text-base text-[#435248] leading-relaxed">
            Citizens shouldn&apos;t struggle with complex portals, and sanitation
            officers shouldn&apos;t waste dispatches on misclassified alerts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Feature 1 — Larger focal span */}
          <div className="lg:col-span-2 rounded-2xl bg-white border border-[#DCE2D4] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <span className="font-mono text-xs font-medium text-[#047857]">
                  01. Multilingual Voice Reporting
                </span>
                <Mic className="w-5 h-5 text-[#047857]" />
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#123524] mb-3">
                Speak Naturally in Telugu, Hindi, or English
              </h3>
              <p className="text-sm sm:text-base text-[#435248] leading-relaxed max-w-2xl mb-6">
                Tap the microphone button and describe an overflowing bin or
                dumped waste in your preferred language. Where browser speech
                recognition isn&apos;t supported, a responsive text input lets
                you file in seconds.
              </p>
            </div>
            <div className="pt-4 border-t border-[#ECEFE7] flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#123524] font-medium">
              <span>తెలుగు · te-IN</span>
              <span>हिन्दी · hi-IN</span>
              <span>English · en-IN</span>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="rounded-2xl bg-[#123524] text-[#F9F8F3] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <span className="font-mono text-xs font-medium text-[#D9F99D]">
                  02. AI Waste Detection
                </span>
                <Camera className="w-5 h-5 text-[#D9F99D]" />
              </div>
              <h3 className="font-display text-xl font-bold mb-3">
                Three-Way Visual Triage
              </h3>
              <p className="text-sm text-[#DCE7DF] leading-relaxed mb-6">
                Server-side Gemini Vision inspects uploaded photographs—never
                just text—and classifies scenes as WASTE, CLEAN, or UNCERTAIN.
                Soil, shadows, and dry leaves are never flagged as garbage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D9F99D] hover:bg-[#BEF264] text-[#123524] font-semibold text-sm transition-colors cursor-pointer"
            >
              Test Photo Verification
            </button>
          </div>

          {/* Feature 3 */}
          <div className="rounded-2xl bg-white border border-[#DCE2D4] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="font-mono text-xs font-medium text-[#047857]">
                03. Complaint Tracking
              </span>
              <SearchCheck className="w-5 h-5 text-[#047857]" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524] mb-3">
              End-to-End Ticket Transparency
            </h3>
            <p className="text-sm text-[#435248] leading-relaxed mb-5">
              Track any complaint ID from Submitted through Assigned, In
              Progress, and Resolved with real timestamps and officer notes.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="text-sm font-semibold text-[#047857] hover:text-[#065F46] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Search by Complaint ID</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Feature 4 */}
          <div className="rounded-2xl bg-white border border-[#DCE2D4] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="font-mono text-xs font-medium text-[#047857]">
                04. Hotspot Mapping
              </span>
              <MapPin className="w-5 h-5 text-[#047857]" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524] mb-3">
              OpenStreetMap Ward Hotspots
            </h3>
            <p className="text-sm text-[#435248] leading-relaxed mb-5">
              Plot GPS-tagged complaints on interactive Leaflet maps to spot
              recurring dumping corners and overflowing collection points.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-sm font-semibold text-[#047857] hover:text-[#065F46] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Explore Live Map</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Feature 5 */}
          <div className="rounded-2xl bg-white border border-[#DCE2D4] p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="font-mono text-xs font-medium text-[#047857]">
                05. Officer Command
              </span>
              <ShieldCheck className="w-5 h-5 text-[#047857]" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#123524] mb-3">
              Sanitation Officer Console
            </h3>
            <p className="text-sm text-[#435248] leading-relaxed mb-5">
              Filter incoming citizen tickets, review attached photos and AI
              findings, assign ward crews, and log resolution updates.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('officer')}
              className="text-sm font-semibold text-[#047857] hover:text-[#065F46] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Open Officer View</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-white border-t border-[#E2E6DC] py-14 lg:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#DCE2D4] aspect-[4/3] bg-[#E8EFE5]">
                {!communityImgFailed ? (
                  <img
                    src="/src/assets/images/community_stewardship_1795963669914.jpg"
                    alt="Civic volunteers and municipal officers collaborating outdoors with digital tablets along a clean green park path"
                    referrerPolicy="no-referrer"
                    onError={() => setCommunityImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#1B4332] text-white">
                    <p className="font-display text-lg font-semibold">
                      Citizens &amp; Sanitation Teams Working Together
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#123524] tracking-tight mb-6">
                How VoiceEco Works
              </h2>
              <div className="divide-y divide-[#ECEFE7]">
                {HOW_IT_WORKS.map((item) => (
                  <div
                    key={item.step}
                    className="py-4 first:pt-0 last:pb-0 flex gap-4 sm:gap-6 items-start"
                  >
                    <span className="font-mono text-sm font-semibold text-[#047857] pt-0.5 shrink-0 tabular-nums">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-semibold text-[#123524] mb-1">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#435248] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#123524] text-[#E6ECE8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-white/15">
            <div>
              <p className="font-display text-xl font-bold text-white">
                VoiceEco
              </p>
              <p className="text-sm text-[#C4D5C9] mt-1">
                Your Voice. Your Community. A Cleaner Tomorrow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="hover:text-[#D9F99D] transition-colors cursor-pointer"
              >
                Report Issue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="hover:text-[#D9F99D] transition-colors cursor-pointer"
              >
                Track Complaint
              </button>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="hover:text-[#D9F99D] transition-colors cursor-pointer"
              >
                Map &amp; Impact
              </button>
              <button
                type="button"
                onClick={() => onNavigate('officer')}
                className="hover:text-[#D9F99D] transition-colors cursor-pointer"
              >
                Officer Dashboard
              </button>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#9BB4A3]">
            <p>Built by Team EcoNova · National Hackathon Civic Tech Prototype</p>
            <p>Supports Telugu, Hindi &amp; English · Powered by Leaflet &amp; OpenStreetMap</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
