import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { RouteMapView } from './components/RouteMapView';
import { FuelSplitView } from './components/FuelSplitView';
import { AccordPrepView } from './components/AccordPrepView';
import { LicensingView } from './components/LicensingView';
import { GroupBriefView, buildGroupChatMessage } from './components/GroupBriefView';

type TabId = 'route' | 'fuel' | 'accord' | 'licensing' | 'brief';

const CHECKLIST_STORAGE_KEY = 'mtl_trip_2027_checklist_v1';

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'route', label: 'Route & Map' },
  { id: 'fuel', label: 'Fuel & Split' },
  { id: 'accord', label: 'Accord Prep' },
  { id: 'licensing', label: 'Licensing' },
  { id: 'brief', label: 'Group Brief' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('route');
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [selectedWindowId, setSelectedWindowId] = useState<
    'outbound' | 'return-morning' | 'return-evening'
  >('outbound');
  const [returnOption, setReturnOption] = useState<'return-morning' | 'return-evening'>(
    'return-morning'
  );
  const [selectedSpeedId, setSelectedSpeedId] = useState<'reference' | 'recommended' | 'fast'>(
    'recommended'
  );
  const [gasPrice, setGasPrice] = useState<number>(1.5);
  const [headerCopied, setHeaderCopied] = useState(false);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedItems));
    } catch {
      // Ignore storage quota errors in private contexts
    }
  }, [checkedItems]);

  const handleToggleCheck = (id: string) => {
    setCheckedItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleSelectWindow = (id: 'outbound' | 'return-morning' | 'return-evening') => {
    setSelectedWindowId(id);
    if (id === 'return-morning' || id === 'return-evening') {
      setReturnOption(id);
    }
  };

  const handleQuickCopyBrief = async () => {
    const text = buildGroupChatMessage({
      returnOption,
      selectedSpeedId,
      gasPrice,
      includeParkingNote: true,
      includeCornwallNote: true,
      pickupNote: 'Be packed & ready 10 min early Monday morning so we roll out by 6:15 AM.',
      format: 'short',
    });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setHeaderCopied(true);
    window.setTimeout(() => setHeaderCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Mandatory Demo Key Quota Banner (Case A — sticky top, non-intrusive) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('route')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Breslau → Montréal
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Trip sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-slate-950 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-950 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickCopyBrief}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {headerCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {headerCopied ? 'Brief Copied' : 'Copy Group Brief'}
            </button>
          </div>
        </div>

        {/* Mobile horizontal tab bar */}
        <div className="md:hidden border-t border-slate-100 overflow-x-auto">
          <div className="flex items-center gap-4 px-4 py-2">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-xs font-medium pb-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-blue-700 border-blue-700'
                      : 'text-slate-600 border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'route' && (
          <RouteMapView
            checkedItems={checkedItems}
            onToggleCheck={handleToggleCheck}
            selectedWindowId={selectedWindowId}
            onSelectWindow={handleSelectWindow}
          />
        )}

        {activeTab === 'fuel' && (
          <FuelSplitView
            selectedSpeedId={selectedSpeedId}
            onSelectSpeed={setSelectedSpeedId}
            gasPrice={gasPrice}
            onGasPriceChange={setGasPrice}
          />
        )}

        {activeTab === 'accord' && (
          <AccordPrepView
            checkedItems={checkedItems}
            onToggleCheck={handleToggleCheck}
          />
        )}

        {activeTab === 'licensing' && <LicensingView />}

        {activeTab === 'brief' && (
          <GroupBriefView
            returnOption={returnOption}
            onChangeReturnOption={setReturnOption}
            selectedSpeedId={selectedSpeedId}
            gasPrice={gasPrice}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Breslau, ON (N0B 1M0) ↔ Montréal, QC (H2X 3R2) · Jan 4–8, 2027</span>
          <span>Checklist progress is saved automatically in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
