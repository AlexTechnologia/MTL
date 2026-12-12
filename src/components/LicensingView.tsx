import React from 'react';
import { Calendar, ShieldAlert, ShieldCheck } from 'lucide-react';
import { LICENSING_DATA } from '../data/tripData';

export function LicensingView() {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span>Driver Age {LICENSING_DATA.driverAge}</span>
          <span aria-hidden="true">·</span>
          <span>G2 Held ~19 Months by Jan 2027</span>
          <span aria-hidden="true">·</span>
          <span>Ontario &amp; Québec Compliance</span>
          <span aria-hidden="true">·</span>
          <span>March 2027 Renewal Target</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          G2 Compliance, Full G Road Test &amp; Insurance Plan
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Legal passenger verification for all hours of the Montréal trip, strict zero-tolerance &amp; demerit thresholds, and optimal Full G test timing before your March insurance renewal.
        </p>
      </div>

      {/* 3 Core Legal Rules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {LICENSING_DATA.rules.map((rule) => {
          const isCompliant = rule.status === 'Compliant';
          return (
            <div
              key={rule.title}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span
                    className={`text-xs font-semibold ${
                      isCompliant ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                  >
                    {rule.status}
                  </span>
                  {isCompliant ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                  )}
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">{rule.title}</h2>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{rule.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Timeline + Full G Booking Windows */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Chronological Licensing Milestone Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Licensing &amp; Insurance Timeline
            </h2>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {LICENSING_DATA.timeline.map((step) => (
              <div
                key={step.date}
                className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4"
              >
                <div className="sm:col-span-3 font-mono tabular-nums text-xs font-semibold text-blue-700">
                  {step.date}
                </div>
                <div className="sm:col-span-9">
                  <div className="text-sm font-semibold text-slate-900">{step.title}</div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 5 Cols: Recommended Full G Road Test Windows */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Best Windows for Your Full G Test
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Eligible since June 2026 · target a 5%–15% March renewal discount
            </p>
          </div>

          <div className="space-y-4">
            {LICENSING_DATA.testWindows.map((win) => (
              <div
                key={win.window}
                className="p-4 rounded-md border border-slate-200 bg-slate-50/50"
              >
                <div className="font-mono tabular-nums text-xs font-semibold text-blue-700">
                  {win.window}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{win.title}</div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{win.detail}</p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-900">Why timing matters:</span> Most Ontario insurers generate your annual March renewal quote 30–45 days in advance. Upgrading to Full G before February gives you time to notify your broker before the quote locks.
          </div>
        </div>
      </div>
    </div>
  );
}
