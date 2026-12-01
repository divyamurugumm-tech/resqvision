/**
 * src/pages/ImpactPage.tsx
 * Impact page for ResQVision (route: /impact).
 * Presents projected operational gains and flood-response scenario benchmarks.
 * Every metric group is explicitly labelled "Illustrative demo figures" to maintain
 * full transparency that these are prototype simulation benchmarks.
 */

import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Clock, ShieldAlert, Navigation, CheckCircle2 } from 'lucide-react';
import { getIllustrativeImpactMetrics } from '../data/resqvisionData';

interface FloodScenario {
  id: string;
  name: string;
  terrain: string;
  manualTime: string;
  resqTime: string;
  outcome: string;
}

const FLOOD_SCENARIOS: FloodScenario[] = [
  {
    id: 'urban-flash',
    name: 'Urban Flash Flood',
    terrain: 'High-density metro district · 28 km²',
    manualTime: '4h 15m',
    resqTime: '52m',
    outcome: 'Automated rooftop cluster detection prioritized 14 cut-off apartment blocks.',
  },
  {
    id: 'coastal-surge',
    name: 'Coastal Storm Surge',
    terrain: 'Low-lying estuary & port roads · 64 km²',
    manualTime: '6h 40m',
    resqTime: '1h 35m',
    outcome: 'SAR penetration mapped submerged arterial bridges beneath dense storm clouds.',
  },
  {
    id: 'river-basin',
    name: 'River Basin Overflow',
    terrain: 'Rural valley & dispersed villages · 140 km²',
    manualTime: '9h 10m',
    resqTime: '2h 10m',
    outcome: 'Safe boat corridors linked isolated farmsteads to three regional shelters.',
  },
];

/**
 * ImpactPage component: renders clearly labelled illustrative demo figures and scenarios.
 */
export function ImpactPage() {
  const metrics = getIllustrativeImpactMetrics();

  return (
    <div className="resq-radial-canvas min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-3xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
            Illustrative demo figures
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
            Measuring faster, safer{' '}
            <span className="resq-gradient-text">flood rescue coordination</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#BDB5B0] sm:text-lg">
            Below are illustrative demo figures from simulated flood-drill evaluations comparing
            manual satellite-to-dispatch workflows against ResQVision&apos;s closed-loop agent.
          </p>
        </motion.div>

        {/* Clear transparency banner */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#F28A4B]/30 bg-[#F28A4B]/8 px-5 py-4 text-sm text-[#F5E6DA]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F28A4B]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-white">Illustrative demo figures:</strong> The
            metrics and benchmark comparisons on this page represent simulated prototype test drills
            and are not live field telemetry.
          </p>
        </div>

        {/* 4 Core KPI Cards */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <article key={metric.id} className="resq-glass-card rounded-2xl p-6">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#D99A54]">
                Illustrative demo figure
              </p>
              <p className="mt-3 font-mono text-4xl font-bold tabular-nums resq-gradient-text">
                {metric.value}
              </p>
              <h2 className="mt-2 font-display text-base font-semibold text-white">
                {metric.label}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#BDB5B0]">{metric.context}</p>
            </article>
          ))}
        </div>

        {/* Simulated Scenario Comparison */}
        <section aria-labelledby="scenarios-heading" className="mt-16">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
                Illustrative demo figures
              </p>
              <h2 id="scenarios-heading" className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Simulated Flood Drill Benchmarks
              </h2>
            </div>
            <p className="text-xs text-[#BDB5B0]">
              Comparison of triage-to-route generation time
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {FLOOD_SCENARIOS.map((scenario) => (
              <article key={scenario.id} className="resq-glass-card rounded-2xl p-6">
                <h3 className="font-display text-lg font-bold text-white">{scenario.name}</h3>
                <p className="mt-1 text-xs text-[#BDB5B0]">{scenario.terrain}</p>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-white/8 bg-black/30 p-3.5">
                  <div>
                    <span className="flex items-center gap-1.5 text-[11px] text-[#BDB5B0]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Manual Triage
                    </span>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#BDB5B0]">
                      {scenario.manualTime}
                    </p>
                  </div>
                  <div>
                    <span className="flex items-center gap-1.5 text-[11px] text-[#F28A4B]">
                      <Navigation className="h-3 w-3" aria-hidden="true" />
                      ResQVision Demo
                    </span>
                    <p className="mt-1 font-mono text-lg font-bold tabular-nums text-white">
                      {scenario.resqTime}
                    </p>
                  </div>
                </div>

                <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#E8DFD9]">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F28A4B]"
                    aria-hidden="true"
                  />
                  <span>{scenario.outcome}</span>
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA */}
        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl resq-glass-card p-7">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Want to test ResQVision with your emergency team?
            </h2>
            <p className="mt-1 text-sm text-[#BDB5B0]">
              Reach out to schedule a flood-response simulation walkthrough.
            </p>
          </div>
          <Link
            to="/contact"
            className="resq-btn-primary rounded-full px-6 py-3 text-sm font-semibold whitespace-nowrap"
          >
            Request Walkthrough →
          </Link>
        </div>
      </div>
    </div>
  );
}
