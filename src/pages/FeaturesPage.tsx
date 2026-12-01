/**
 * src/pages/FeaturesPage.tsx
 * Features page for ResQVision (route: /features).
 * Displays the 8 required flood-intelligence cards:
 * 1. Satellite Analysis
 * 2. Drone Detection
 * 3. People, Vehicle & Building Detection
 * 4. Flood & Damage Assessment
 * 5. Geospatial Mapping
 * 6. Smart Rescue Priority
 * 7. Safe Routes
 * 8. Agentic AI Planning
 * Includes working interactive category filter buttons.
 */

import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import {
  Satellite,
  Plane,
  ScanSearch,
  Waves,
  Map,
  ListOrdered,
  Route,
  Cpu,
  Check,
} from 'lucide-react';
import { getPlatformFeatures, type PlatformFeature } from '../data/resqvisionData';

type FeatureFilter = 'all' | PlatformFeature['category'];

const FILTER_OPTIONS: Array<{ id: FeatureFilter; label: string }> = [
  { id: 'all', label: 'All Capabilities (8)' },
  { id: 'sensing', label: 'Sensing & Vision' },
  { id: 'geospatial', label: 'Geospatial' },
  { id: 'agentic', label: 'Agentic Dispatch' },
];

/**
 * Returns the Lucide icon component matching each feature card ID.
 */
function getFeatureIcon(id: string) {
  switch (id) {
    case 'satellite-analysis':
      return Satellite;
    case 'drone-detection':
      return Plane;
    case 'object-detection':
      return ScanSearch;
    case 'flood-damage-assessment':
      return Waves;
    case 'geospatial-mapping':
      return Map;
    case 'smart-rescue-priority':
      return ListOrdered;
    case 'safe-routes':
      return Route;
    case 'agentic-ai-planning':
    default:
      return Cpu;
  }
}

/**
 * FeaturesPage component: renders the filterable 8-card ResQVision capability grid.
 */
export function FeaturesPage() {
  const allFeatures = getPlatformFeatures();
  const [activeFilter, setActiveFilter] = useState<FeatureFilter>('all');

  const visibleFeatures =
    activeFilter === 'all'
      ? allFeatures
      : allFeatures.filter((feature) => feature.category === activeFilter);

  return (
    <div className="resq-radial-canvas min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        {/* Page Heading */}
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
            Platform Capabilities
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
            Eight integrated modules from{' '}
            <span className="resq-gradient-text">satellite scan to rescue route</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#BDB5B0] sm:text-lg">
            Every module in ResQVision works together inside our closed-loop flood response
            pipeline, translating raw aerial feeds into actionable commander briefings.
          </p>
        </div>

        {/* Interactive Category Filter Controls */}
        <div
          role="group"
          aria-label="Filter features by category"
          className="mt-10 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#F28A4B]/20 bg-[#120B08]/80 p-1.5"
        >
          {FILTER_OPTIONS.map((option) => {
            const isSelected = activeFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setActiveFilter(option.id)}
                aria-pressed={isSelected}
                className={[
                  'rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B]',
                  isSelected
                    ? 'bg-gradient-to-r from-[#F28A4B] to-[#D99A54] text-[#140B06] font-semibold shadow-sm'
                    : 'text-[#BDB5B0] hover:text-white hover:bg-white/5',
                ].join(' ')}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* 8 Feature Glass Cards Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleFeatures.map((feature, index) => {
            const IconComponent = getFeatureIcon(feature.id);

            return (
              <motion.article
                key={feature.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.04 }}
                className="resq-glass-card resq-glass-card-hover flex flex-col justify-between rounded-2xl p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                      <IconComponent className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#D99A54]">
                      {feature.number} · {feature.categoryLabel}
                    </span>
                  </div>

                  <h2 className="mt-5 font-display text-xl font-bold text-white">
                    {feature.title}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0]">
                    {feature.description}
                  </p>
                </div>

                <ul className="mt-6 space-y-2 border-t border-white/8 pt-4">
                  {feature.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs text-[#E8DFD9]">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F28A4B]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            );
          })}
        </div>

        {/* Bottom Action */}
        <div className="mt-14 text-center">
          <Link
            to="/dashboard"
            className="resq-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold whitespace-nowrap"
          >
            <span>Open Dashboard Preview</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
