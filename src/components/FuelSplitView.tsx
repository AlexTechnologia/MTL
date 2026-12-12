import React, { useState } from 'react';
import { AlertTriangle, Fuel, Gauge, Info, Users } from 'lucide-react';
import { ACCORD_SPECS, SPEED_SCENARIOS, TRIP_OVERVIEW } from '../data/tripData';

interface FuelSplitViewProps {
  selectedSpeedId: 'reference' | 'recommended' | 'fast';
  onSelectSpeed: (id: 'reference' | 'recommended' | 'fast') => void;
  gasPrice: number;
  onGasPriceChange: (price: number) => void;
}

export function FuelSplitView({
  selectedSpeedId,
  onSelectSpeed,
  gasPrice,
  onGasPriceChange,
}: FuelSplitViewProps) {
  const [wetPavement, setWetPavement] = useState(false);
  const [roofBoxOn, setRoofBoxOn] = useState(false);
  const [passengers, setPassengers] = useState(4);

  const scenario =
    SPEED_SCENARIOS.find((s) => s.id === selectedSpeedId) ?? SPEED_SCENARIOS[1];

  // Wet pavement increases fuel burn 5%-10% (use 7.5% midpoint); roof box adds ~1.0-1.5 L/100 km (use 1.25 midpoint)
  const wetMultiplier = wetPavement ? 1.075 : 1.0;
  const roofBoxDelta = roofBoxOn ? 1.25 : 0;

  const estMinL100 = scenario.efficiencyMin * wetMultiplier + roofBoxDelta;
  const estMaxL100 = scenario.efficiencyMax * wetMultiplier + roofBoxDelta;

  const totalLitersMin = (TRIP_OVERVIEW.distanceRoundTripKm / 100) * estMinL100;
  const totalLitersMax = (TRIP_OVERVIEW.distanceRoundTripKm / 100) * estMaxL100;

  const totalCostMin = totalLitersMin * gasPrice;
  const totalCostMax = totalLitersMax * gasPrice;

  const perPersonMin = totalCostMin / passengers;
  const perPersonMax = totalCostMax / passengers;

  // One-way burn to Cornwall (~530 km from Breslau)
  const cornwallBurnMid = (530 / 100) * ((estMinL100 + estMaxL100) / 2);
  const remainingAtCornwall = Math.max(0, ACCORD_SPECS.tankLiters - cornwallBurnMid);

  const formatRange = (min: number, max: number, prefix = '', suffix = '', decimals = 2) => {
    if (Math.abs(max - min) < 0.05) {
      return `${prefix}${min.toFixed(decimals)}${suffix}`;
    }
    return `${prefix}${min.toFixed(decimals)} – ${prefix}${max.toFixed(decimals)}${suffix}`;
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span>{ACCORD_SPECS.vehicle}</span>
          <span aria-hidden="true">·</span>
          <span>65 L Tank</span>
          <span aria-hidden="true">·</span>
          <span>1,274 km Round Trip</span>
          <span aria-hidden="true">·</span>
          <span>4 People + Trunk Luggage</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Fuel Economy, Speed &amp; 4-Way Cost Split
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Model cruising speed, winter pavement conditions, fuel price, and roof-box drag across the 1,274 km Breslau–Montréal round trip.
        </p>
      </div>

      {/* Interactive Simulator + Output Readout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls (Left 5 Cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-900 mb-2">
              Target Highway Cruising Speed
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-md">
              {SPEED_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSpeed(s.id)}
                  className={`py-2 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedSpeedId === s.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              5th-gear engine speed: <span className="font-mono tabular-nums text-slate-800">{scenario.rpmLabel}</span>
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs mb-2">
              <label htmlFor="gas-price-slider" className="font-semibold text-slate-900">
                Regular Fuel Price (CAD / L)
              </label>
              <span className="font-mono tabular-nums font-semibold text-blue-700">
                ${gasPrice.toFixed(2)}/L
              </span>
            </div>
            <input
              id="gas-price-slider"
              type="range"
              min={1.25}
              max={1.95}
              step={0.01}
              value={gasPrice}
              onChange={(e) => onGasPriceChange(parseFloat(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400 mt-1">
              <span>$1.25</span>
              <span>$1.50 baseline</span>
              <span>$1.95</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-900">Split Ways (Passengers)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {passengers} {passengers === 1 ? 'person' : 'people'}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPassengers(n)}
                  className={`w-9 py-1.5 text-xs font-mono tabular-nums font-medium rounded transition-colors cursor-pointer ${
                    passengers === n
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Wet / Slushy Pavement (+5%–10% drag)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Adds ~0.4–0.9 L/100 km from water displacement drag (El Niño rain risk).
                </div>
              </div>
              <input
                type="checkbox"
                checked={wetPavement}
                onChange={(e) => setWetPavement(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
            </label>

            <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Mount Thule Roof Box (+1.0–1.5 L/100 km)
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Recommended OFF: saves ~$20–$30 CAD round trip &amp; avoids underground garage height limits.
                </div>
              </div>
              <input
                type="checkbox"
                checked={roofBoxOn}
                onChange={(e) => setRoofBoxOn(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
          </div>
        </div>

        {/* Live Telemetry & Strategy Output (Right 7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Simulated Round-Trip Projection
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {scenario.speedRangeLabel} · {wetPavement ? 'Wet pavement (+7.5%)' : 'Dry bare pavement'} ·{' '}
                  {roofBoxOn ? 'Roof box mounted' : 'No roof box'}
                </p>
              </div>
              <Gauge className="w-4 h-4 text-slate-400" />
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <div className="text-xs text-slate-500">Est. Efficiency</div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                  {formatRange(estMinL100, estMaxL100, '', '', 1)}
                </div>
                <div className="text-[11px] text-slate-500">L / 100 km</div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Total Fuel</div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                  {formatRange(totalLitersMin, totalLitersMax, '', ' L', 0)}
                </div>
                <div className="text-[11px] text-slate-500">1,274 km total</div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Total Gas Cost</div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-slate-900">
                  {formatRange(totalCostMin, totalCostMax, '$', '', 0)}
                </div>
                <div className="text-[11px] text-slate-500">CAD @ ${gasPrice.toFixed(2)}/L</div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Split {passengers} Ways</div>
                <div className="mt-1 font-mono tabular-nums text-lg font-semibold text-blue-700">
                  {formatRange(perPersonMin, perPersonMax, '$', '', 2)}
                </div>
                <div className="text-[11px] text-slate-500">Per person</div>
              </div>
            </div>

            {/* Warnings & Low-Fuel Light Timing */}
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Fuel className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-900">Low-Fuel Light &amp; Cornwall Margin: </span>
                  <span className="text-slate-600">
                    {scenario.lowFuelWarning}. Estimated fuel remaining arriving at Cornwall (530 km):{' '}
                    <span className="font-mono tabular-nums font-medium text-slate-900">
                      ~{remainingAtCornwall.toFixed(1)} L
                    </span>{' '}
                    of 65 L tank (light typically triggers after 45–51 L used).
                  </span>
                </div>
              </div>

              {selectedSpeedId === 'fast' && (
                <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-md p-3 text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">G2 Suspension Risk at 130 km/h: </span>
                    <span>
                      +17% aerodynamic drag over 120 km/h and saves only ~20–25 min one way, while 30 km/h over on 100 km/h ON-401 / A-20 zones carries a 4-point ticket — triggering an automatic 30-day G2 suspension.
                    </span>
                  </div>
                </div>
              )}

              {roofBoxOn && (
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-md p-3 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Roof Box Warning: </span>
                    <span>{ACCORD_SPECS.roofBoxNote}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cornwall Refueling Strategy */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Cornwall Refueling Strategy (Exit 789)
              </h2>
              <Info className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-3 space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p>
                <span className="font-semibold text-slate-900">Fill up before the Québec border:</span>{' '}
                Cornwall, ON sits ~530 km from Breslau — top up the 65 L tank here to avoid higher Québec fuel taxes before crossing onto Autoroute 20.
              </p>
              <p>
                <span className="font-semibold text-slate-900">Best exit &amp; stations:</span>{' '}
                Take <span className="font-mono tabular-nums text-slate-900">Exit 789 (Brookdale Ave)</span> — the 24-hour Petro-Canada sits right off the highway, or head a couple minutes south on Brookdale for slightly cheaper local stations like Centex. Check GasBuddy as you pass Kingston.
              </p>
              <p>
                <span className="font-semibold text-slate-900">Baseline Accord spec:</span>{' '}
                K24 5-speed automatic baseline highway rating is{' '}
                <span className="font-mono tabular-nums text-slate-900">{ACCORD_SPECS.baselineHighwayRating}</span>{' '}
                (loaded 4-person winter cruise runs higher as modeled above).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Full Exact Reference Table (1,274 km @ $1.50/L CAD, No Roof Box) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Baseline Fuel &amp; Cost Comparison Table
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              1,274 km round trip @ ~$1.50/L CAD · 4 people + trunk luggage · No roof box
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Users className="w-3.5 h-3.5" />
            <span>Click any row to load into simulator</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Cruising Speed</th>
                <th className="py-3 px-4">Engine RPM (5th)</th>
                <th className="py-3 px-4 text-right">Est. Efficiency</th>
                <th className="py-3 px-4 text-right">Total Fuel</th>
                <th className="py-3 px-4 text-right">Total Gas Cost</th>
                <th className="py-3 px-4 text-right">Split 4 Ways</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {SPEED_SCENARIOS.map((row) => {
                const isSelected = row.id === selectedSpeedId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelectSpeed(row.id)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {row.speedRangeLabel}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.rpmLabel}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 text-right whitespace-nowrap">
                      {row.efficiencyMin === row.efficiencyMax
                        ? `~${row.efficiencyMin.toFixed(1)} L/100 km`
                        : `~${row.efficiencyMin.toFixed(1)} – ${row.efficiencyMax.toFixed(1)} L/100 km`}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 text-right whitespace-nowrap">
                      {row.totalFuelLabel}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-900 font-medium text-right whitespace-nowrap">
                      {row.totalCostLabel}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-blue-700 font-semibold text-right whitespace-nowrap">
                      {row.splitFourLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-600 min-w-[240px]">{row.notes}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
