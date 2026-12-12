import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageSquare } from 'lucide-react';
import { SPEED_SCENARIOS, TRIP_ADDRESSES } from '../data/tripData';

interface GroupBriefViewProps {
  returnOption: 'return-morning' | 'return-evening';
  onChangeReturnOption: (opt: 'return-morning' | 'return-evening') => void;
  selectedSpeedId: 'reference' | 'recommended' | 'fast';
  gasPrice: number;
}

export function buildGroupChatMessage({
  returnOption,
  selectedSpeedId,
  gasPrice,
  includeParkingNote,
  includeCornwallNote,
  pickupNote,
  format,
}: {
  returnOption: 'return-morning' | 'return-evening';
  selectedSpeedId: 'reference' | 'recommended' | 'fast';
  gasPrice: number;
  includeParkingNote: boolean;
  includeCornwallNote: boolean;
  pickupNote: string;
  format: 'short' | 'detailed';
}): string {
  const scenario =
    SPEED_SCENARIOS.find((s) => s.id === selectedSpeedId) ?? SPEED_SCENARIOS[1];
  const minCost = ((1274 / 100) * scenario.efficiencyMin * gasPrice) / 4;
  const maxCost = ((1274 / 100) * scenario.efficiencyMax * gasPrice) / 4;
  const splitStr =
    Math.abs(maxCost - minCost) < 0.1
      ? `~$${minCost.toFixed(2)}`
      : `~$${minCost.toFixed(2)}–$${maxCost.toFixed(2)}`;

  const returnLine =
    returnOption === 'return-morning'
      ? 'Fri, Jan 8 @ 10:00–10:30 AM (home ~4:30–5:00 PM before sunset; 4-person HOV lanes past Toronto)'
      : 'Fri, Jan 8 @ 6:30–7:30 PM (skips MTL Friday rush, empty GTA highways, home ~1:00–2:00 AM)';

  if (format === 'short') {
    const lines = [
      'Montréal Trip Plan (Jan 4–8, 2027)',
      '',
      `• Leave Breslau: Mon, Jan 4 @ 6:00–6:30 AM (arriving 3600 Ave du Parc ~12:30–1:00 PM)`,
      `• Head Back: ${returnLine}`,
      `• Gas Split (4 ways @ $${gasPrice.toFixed(2)}/L, ~${scenario.label}): ${splitStr} each round trip (toll-free 401/A-20)`,
      `• Packing Rule: Soft duffel bags or backpacks ONLY — no hard-shell suitcases so all 4 bags + winter boots fit cleanly in the Accord trunk`,
    ];
    if (pickupNote.trim()) {
      lines.push(`• Pickup / Load-Up: ${pickupNote.trim()}`);
    }
    if (includeParkingNote) {
      lines.push(
        `• Parking Reminder: Please confirm visitor plate registration / dash pass & garage fob or code for 3600 Ave du Parc`
      );
    }
    if (includeCornwallNote) {
      lines.push(`• Pit Stop: Quick gas + coffee stop at Cornwall Exit 789 (Brookdale Ave) before crossing into QC`);
    }
    return lines.join('\n');
  }

  const lines = [
    'Montréal Road Trip Details — Mon, Jan 4 to Fri, Jan 8, 2027',
    '',
    'SCHEDULE & ROUTE',
    `• Outbound: Leaving Breslau (31 Tristan Cres) Mon, Jan 4 between 6:00–6:30 AM to beat GTA rush → arriving ${TRIP_ADDRESSES.destinationShort} around 12:30–1:00 PM (~6–6.5 hrs incl. stops).`,
    `• Return: ${returnLine}.`,
    `• Route: ON-401 E → A-20 E (637 km each way, toll-free, no Hwy 407).`,
    '',
    'GAS SPLIT (2004 Accord i4, No Roof Box)',
    `• Target cruise: ${scenario.label} @ ~$${gasPrice.toFixed(2)}/L CAD → ${splitStr} CAD per person (split 4 ways for the full 1,274 km round trip).`,
    ...(includeCornwallNote
      ? ['• Refuel stop: Cornwall, ON (Exit 789 Brookdale Ave) before the QC border to avoid higher Québec gas taxes.']
      : []),
    '',
    'PACKING RULES',
    '• Soft duffel bags or backpacks ONLY (no hard-shell suitcases) so 4 bags, winter boots, and emergency gear fit easily in the 14 cu. ft. trunk without blocking rear visibility.',
    ...(pickupNote.trim() ? [`• Pickup note: ${pickupNote.trim()}`] : []),
    ...(includeParkingNote
      ? [
          '',
          'PARKING AT 3600 AVE DU PARC',
          '• Please confirm ahead of time if building management needs visitor plate registration / dash pass and grab the garage fob or entry code if it’s underground.',
        ]
      : []),
  ];
  return lines.join('\n');
}

export function GroupBriefView({
  returnOption,
  onChangeReturnOption,
  selectedSpeedId,
  gasPrice,
}: GroupBriefViewProps) {
  const [format, setFormat] = useState<'short' | 'detailed'>('short');
  const [includeParkingNote, setIncludeParkingNote] = useState(true);
  const [includeCornwallNote, setIncludeCornwallNote] = useState(true);
  const [pickupNote, setPickupNote] = useState(
    'Be packed & ready 10 min early Monday morning so we roll out by 6:15 AM.'
  );
  const [copied, setCopied] = useState(false);

  const message = useMemo(
    () =>
      buildGroupChatMessage({
        returnOption,
        selectedSpeedId,
        gasPrice,
        includeParkingNote,
        includeCornwallNote,
        pickupNote,
        format,
      }),
    [
      returnOption,
      selectedSpeedId,
      gasPrice,
      includeParkingNote,
      includeCornwallNote,
      pickupNote,
      format,
    ]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea selection if clipboard permission is restricted
      const el = document.createElement('textarea');
      el.value = message;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span>4 Passengers</span>
          <span aria-hidden="true">·</span>
          <span>Pickup Times</span>
          <span aria-hidden="true">·</span>
          <span>Soft-Bag Packing Rule</span>
          <span aria-hidden="true">·</span>
          <span>4-Way Gas Split</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Group-Chat Message Builder
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Customize your Friday return window and trip reminders, then copy a ready-to-paste brief for your friends.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Options (Left 5 Cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-900 mb-2">
              Message Length
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setFormat('short')}
                className={`py-1.5 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'short'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Short Group Chat
              </button>
              <button
                type="button"
                onClick={() => setFormat('detailed')}
                className={`py-1.5 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  format === 'detailed'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Detailed Breakdown
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-900 mb-2">
              Friday Return Window (Jan 8)
            </label>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onChangeReturnOption('return-morning')}
                className={`w-full text-left p-3 rounded-md border text-xs transition-colors cursor-pointer ${
                  returnOption === 'return-morning'
                    ? 'border-blue-700 bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-900">
                  Option A — Fri Morning (10:00–10:30 AM)
                </div>
                <div className="text-slate-500 mt-0.5">
                  Home ~4:30–5:00 PM before sunset · HOV lanes through GTA
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeReturnOption('return-evening')}
                className={`w-full text-left p-3 rounded-md border text-xs transition-colors cursor-pointer ${
                  returnOption === 'return-evening'
                    ? 'border-blue-700 bg-blue-50/40'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-900">
                  Option B — Fri Evening (6:30–7:30 PM)
                </div>
                <div className="text-slate-500 mt-0.5">
                  Avoids Friday rush · empty GTA highways · home ~1:00–2:00 AM
                </div>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <label htmlFor="pickup-note" className="block text-xs font-semibold text-slate-900 mb-1.5">
              Custom Pickup / Meet-Up Note
            </label>
            <textarea
              id="pickup-note"
              rows={2}
              value={pickupNote}
              onChange={(e) => setPickupNote(e.target.value)}
              placeholder="e.g., Picking everyone up starting 5:50 AM..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeParkingNote}
                onChange={(e) => setIncludeParkingNote(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Include 3600 Ave du Parc parking pass / fob reminder
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeCornwallNote}
                onChange={(e) => setIncludeCornwallNote(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Include Cornwall Exit 789 gas &amp; coffee stop note
            </label>
          </div>
        </div>

        {/* Live Message Preview (Right 7 Cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">Ready-to-Send Preview</h2>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied to Clipboard' : 'Copy Message'}
            </button>
          </div>

          <div className="p-5 bg-slate-50/70">
            <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed bg-white border border-slate-200 rounded-md p-4">
              {message}
            </pre>
            <p className="mt-3 text-xs text-slate-500">
              Gas split automatically syncs with your speed &amp; fuel price settings from the Fuel &amp; Split tab.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
