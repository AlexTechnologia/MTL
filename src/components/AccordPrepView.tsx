import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Gauge,
  Package,
  Thermometer,
  Wrench,
} from 'lucide-react';
import { ACCORD_SPECS, PRETRIP_CHECKLIST } from '../data/tripData';

interface AccordPrepViewProps {
  checkedItems: Record<string, boolean>;
  onToggleCheck: (id: string) => void;
}

export function AccordPrepView({ checkedItems, onToggleCheck }: AccordPrepViewProps) {
  const [inflationEnv, setInflationEnv] = useState<'outdoor' | 'garage'>('outdoor');

  const completedPreTrip = PRETRIP_CHECKLIST.filter((i) => checkedItems[i.id]).length;
  const payloadPercent = Math.round(
    (ACCORD_SPECS.estimatedTotalLoadLbs / ACCORD_SPECS.maxPayloadLbs) * 100
  );

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span>2004 Honda Accord i4 (K24)</span>
          <span aria-hidden="true">·</span>
          <span>5-Speed Automatic</span>
          <span aria-hidden="true">·</span>
          <span>Québec Winter Tire Compliant</span>
          <span aria-hidden="true">·</span>
          <span>Fresh Oil &amp; 3× DW-1 ATF</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Accord Mechanical Record &amp; Pre-Trip Prep
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Complete maintenance log, active winter wheel/tire setup, loaded tire pressure targets, cargo payload check, and spring mount deferral record.
        </p>
      </div>

      {/* Top Grid: 2-Minute Pre-Trip Check + Tire Pressure & Payload */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 6 Cols: Interactive 2-Minute Pre-Trip Check (Day Before Jan 4) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                2-Minute Pre-Trip Check (Sun, Jan 3)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Day-before verification before loading up for the 6:00 AM Monday roll-out
              </p>
            </div>
            <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs font-semibold text-slate-700 shrink-0">
              <ClipboardList className="w-4 h-4 text-slate-400" />
              <span>
                {completedPreTrip}/{PRETRIP_CHECKLIST.length}
              </span>
            </div>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {PRETRIP_CHECKLIST.map((item) => {
              const checked = !!checkedItems[item.id];
              return (
                <label
                  key={item.id}
                  className="py-3 flex items-start gap-3 cursor-pointer select-none"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggleCheck(item.id)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      checked
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'border-slate-300 bg-white hover:border-slate-400'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        checked ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {item.label}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.detail}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Right 6 Cols: Loaded Tire Pressures + Wheel Setup + Payload */}
        <div className="lg:col-span-6 space-y-6">
          {/* Interactive Tire Pressure Target Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Loaded Winter Tire Pressures
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  4 people + trunk luggage · adjust for garage vs. outdoor air temperature
                </p>
              </div>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setInflationEnv('outdoor')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inflationEnv === 'outdoor'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cold Outdoors
                </button>
                <button
                  type="button"
                  onClick={() => setInflationEnv('garage')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inflationEnv === 'garage'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Warm Garage (15–20°C)
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-xs text-slate-500">Front Axle Target</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                  {inflationEnv === 'outdoor' ? '33 PSI' : '35–36 PSI'}
                </div>
                <div className="mt-1.5 text-xs text-slate-600">
                  225/50R17 Pirelli Winter Ice Zero Asimmetrico
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-xs text-slate-500">Rear Axle Target</div>
                <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-blue-700">
                  {inflationEnv === 'outdoor' ? '34–35 PSI' : '37–38 PSI'}
                </div>
                <div className="mt-1.5 text-xs text-slate-600">
                  225/50R17 Continental WinterContact SI+
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-start gap-2">
                <Thermometer className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  {inflationEnv === 'outdoor'
                    ? 'Measured cold in outdoor winter temperatures. Keep Pirelli on front for sharper steering & braking, and deeper-tread Continental on rear against hydroplaning/fishtailing.'
                    : 'Inflating in a warm 15–20°C garage adds +2–3 PSI compensation for pressure drop once exposed to sub-zero winter air.'}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Gauge className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  <span className="font-medium text-slate-800">Rims:</span> {ACCORD_SPECS.winterWheels}.{' '}
                  <span className="font-medium text-slate-800">Stored Summer Setup:</span> {ACCORD_SPECS.summerSetup}.
                </span>
              </div>
            </div>
          </div>

          {/* Passenger & Cargo Payload Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Passenger &amp; Cargo Fit
              </h2>
              <Package className="w-4 h-4 text-slate-400" />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Rear Legroom</div>
                <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {ACCORD_SPECS.rearLegroomInches}&quot;
                </div>
              </div>
              <div>
                <div className="text-slate-500">Trunk Volume</div>
                <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900">
                  {ACCORD_SPECS.trunkCuFt.toFixed(1)} cu. ft.
                </div>
              </div>
              <div>
                <div className="text-slate-500">Payload Rating</div>
                <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900">
                  ~{ACCORD_SPECS.maxPayloadLbs} lbs
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-600">
                  Est. Load: <span className="font-medium text-slate-900">{ACCORD_SPECS.estimatedTotalLoadRange}</span>
                </span>
                <span className="font-mono tabular-nums text-emerald-700 font-medium">
                  Within Limit (~{payloadPercent}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-700 rounded-full"
                  style={{ width: `${Math.min(100, payloadPercent)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {ACCORD_SPECS.estimatedPassengersLbs} + {ACCORD_SPECS.estimatedGearLbs}.
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Packing Rule:</span> {ACCORD_SPECS.packingRule}
            </div>
          </div>
        </div>
      </div>

      {/* Build & Maintenance Logs: 3 Clean Structured Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Installed Upgrades */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Installed Chassis, Brakes &amp; Exhaust
            </h2>
            <Wrench className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {ACCORD_SPECS.installedUpgrades.map((item) => (
              <div key={item.part} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{item.part}</span>
                  {item.partNumber && (
                    <span className="font-mono tabular-nums text-[11px] text-slate-500">
                      {item.partNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{item.spec}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Completed Drivetrain & Engine Maintenance */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Completed Drivetrain &amp; Engine
            </h2>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {ACCORD_SPECS.completedMaintenance.map((item) => (
              <div key={item.part} className="py-2.5 first:pt-0 last:pb-0">
                <div className="text-xs font-semibold text-slate-900">{item.part}</div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.spec}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-900">
              Drive Shift Clunk Mitigation
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {ACCORD_SPECS.driveClunkNote}
            </p>
          </div>
        </div>

        {/* Unboxed Spring Parts Queue */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Spring Install Queue (Unboxed)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Safe to defer until after the trip</p>
            </div>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {ACCORD_SPECS.springMountsQueue.map((item) => (
              <div key={item.part} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{item.part}</span>
                  {item.partNumber && (
                    <span className="font-mono tabular-nums text-[11px] font-medium text-blue-700 shrink-0">
                      {item.partNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{item.spec}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
