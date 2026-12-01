/**
 * src/pages/HomePage.tsx
 * Landing page for ResQVision (route: /).
 * Structure:
 * 1. Centered Hero section over HeroBackground SVG scene (matches reference layout & lighting)
 * 2. Problem Overview (why critical hours are lost in flood response)
 * 3. #how-it-works 6-Step Auto Rescue Loop
 * 4. Key AI Capabilities asymmetric bento showcase
 * 5. Impact Stats clearly labelled "Illustrative demo figures"
 * 6. Bottom Conversion CTA
 */

import { Link } from 'react-router';
import { motion } from 'motion/react';
import {
  Satellite,
  Play,
  CloudOff,
  Compass,
  AlertTriangle,
  Layers,
  Cpu,
  Navigation,
  ArrowRight,
} from 'lucide-react';
import { HeroBackground } from '../components/HeroBackground';
import { AutoRescueLoop } from '../components/AutoRescueLoop';
import { getIllustrativeImpactMetrics } from '../data/resqvisionData';

/**
 * Smoothly scrolls to the #how-it-works section when the user clicks "See How It Works".
 */
function scrollToHowItWorks() {
  const section = document.getElementById('how-it-works');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * HomePage component: renders the full ResQVision landing experience.
 */
export function HomePage() {
  const impactMetrics = getIllustrativeImpactMetrics();

  return (
    <div className="resq-radial-canvas">
      {/* 1. HERO SECTION */}
      <section className="relative flex min-h-[calc(100vh-4.5rem)] items-center justify-center overflow-hidden px-4 py-20 sm:px-6 lg:px-10">
        <HeroBackground />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center"
        >
          {/* Pill badge with satellite icon */}
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#F28A4B]/45 bg-[#190F0B]/80 px-4 py-1.5 text-xs font-medium text-[#F5E6DA] backdrop-blur-md shadow-[0_0_20px_rgba(242,138,75,0.16)] sm:text-sm">
            <Satellite className="h-4 w-4 text-[#F28A4B]" aria-hidden="true" />
            <span>AI-Powered Disaster Intelligence</span>
          </div>

          {/* Huge two-line hero heading matching reference scale and gradient highlights */}
          <h1 className="mt-7 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[4.25rem] text-balance">
            <span className="block">
              AI for a <span className="resq-gradient-text">Safer,</span>
            </span>
            <span className="mt-1 block">
              <span className="resq-gradient-text">Disaster-Resilient</span> Future
            </span>
          </h1>

          {/* Concise value-proposition subtext */}
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#BDB5B0] sm:text-lg">
            Detect. Assess. Respond. — Transforming satellite and drone intelligence into faster,
            smarter emergency response.
          </p>

          {/* Primary & secondary action buttons */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/dashboard"
              className="resq-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold whitespace-nowrap shrink-0 sm:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Get Started</span>
              <span aria-hidden="true">→</span>
            </Link>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              className="resq-btn-outline inline-flex items-center gap-2.5 rounded-full px-6 py-3.5 text-sm font-medium whitespace-nowrap shrink-0 sm:text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B]"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#F28A4B]" aria-hidden="true" />
              <span>See How It Works</span>
            </button>
          </div>
        </motion.div>
      </section>

      {/* 2. PROBLEM OVERVIEW */}
      <section
        aria-labelledby="problem-heading"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-10 lg:py-24"
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
              The Operational Gap
            </p>
            <h2
              id="problem-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance"
            >
              Why critical flood hours are lost before rescue arrives
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#BDB5B0]">
              During severe floods, emergency coordinators face fragmented imagery, storm cloud
              blackouts, and outdated road maps—forcing rescue boats to search blind while water
              levels keep climbing.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-7">
            <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                <CloudOff className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                01. Storm Blind Spots
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#BDB5B0]">
                Optical satellites fail under dense cyclone clouds, hiding rapidly expanding flood
                perimeters for hours.
              </p>
            </article>

            <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                02. Unverified Sightings
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#BDB5B0]">
                Raw drone feeds overwhelm analysts with false positives from roof glare and floating
                debris.
              </p>
            </article>

            <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                03. Severed Corridors
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#BDB5B0]">
                Static street maps direct responders onto submerged bridges, delaying urgent
                evacuations.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS: 6-STEP AUTO RESCUE LOOP */}
      <AutoRescueLoop />

      {/* 4. KEY AI CAPABILITIES (Asymmetric Bento Grid) */}
      <section
        aria-labelledby="capabilities-heading"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-10 lg:py-24"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
              Core Architecture
            </p>
            <h2
              id="capabilities-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance"
            >
              Built for multimodal flood intelligence
            </h2>
          </div>

          <Link
            to="/features"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#F28A4B] hover:text-[#D99A54] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Explore all 8 capabilities</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Featured wide card */}
          <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-7 lg:col-span-7">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-white">
              Eight-Layer Geospatial Fusion
            </h3>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#BDB5B0] sm:text-base">
              ResQVision aligns SAR flood footprints, optical imagery, live UAV video, population
              density, road passability, shelter beds, hospital capacity, and hazard risk in a
              single coordinate frame.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/8 pt-4 text-xs text-[#D99A54]">
              <span>SAR + Optical</span>
              <span aria-hidden="true">·</span>
              <span>Drone Telemetry</span>
              <span aria-hidden="true">·</span>
              <span>Shelters &amp; Hospitals</span>
            </div>
          </article>

          {/* Secondary card */}
          <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-7 lg:col-span-5">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-white">
              Self-Auditing Agent Loop
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0] sm:text-base">
              Before dispatching a boat or helicopter, the AI agent audits detection confidence
              across multiple drone frames and terrain depth maps to eliminate false alerts.
            </p>
          </article>

          {/* Bottom pair */}
          <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-7 lg:col-span-5">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Navigation className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-white">
              Dynamic Safe-Route Planning
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0] sm:text-base">
              Automatically removes flooded intersections and compromised bridges, routing units
              along verified high-ground roads and calm water channels.
            </p>
          </article>

          <article className="resq-glass-card resq-glass-card-hover rounded-2xl p-7 lg:col-span-7">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Satellite className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-5 font-display text-xl font-bold text-white">
              People, Vehicle &amp; Structural Triage
            </h3>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#BDB5B0] sm:text-base">
              Detects stranded civilians on rooftops, submerged vehicles, and damaged buildings,
              ranking clusters by water rise rate and isolation severity so crews help the most
              vulnerable first.
            </p>
          </article>
        </div>
      </section>

      {/* 5. IMPACT STATS (Explicitly labelled "Illustrative demo figures") */}
      <section
        aria-labelledby="impact-preview-heading"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-20"
      >
        <div className="rounded-3xl resq-glass-card p-8 sm:p-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
                Illustrative demo figures
              </p>
              <h2
                id="impact-preview-heading"
                className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Projected operational impact in simulated flood drills
              </h2>
            </div>

            <Link
              to="/impact"
              className="text-sm font-medium text-[#D99A54] hover:text-[#F28A4B] transition-colors whitespace-nowrap shrink-0"
            >
              View full impact breakdown →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {impactMetrics.map((metric) => (
              <div
                key={metric.id}
                className="rounded-2xl border border-white/10 bg-black/30 p-5"
              >
                <p className="font-mono text-3xl font-bold tabular-nums resq-gradient-text sm:text-4xl">
                  {metric.value}
                </p>
                <p className="mt-2 font-display text-sm font-semibold text-white">
                  {metric.label}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#BDB5B0]">
                  {metric.context}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs text-[#BDB5B0]/80">
            Note: All figures above are illustrative demo figures derived from simulated flood-drill
            scenarios for prototype evaluation.
          </p>
        </div>
      </section>

      {/* 6. BOTTOM CTA */}
      <section className="mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 lg:px-10 lg:py-24">
        <div className="rounded-3xl resq-glass-card px-6 py-14 sm:px-12">
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance">
            Coordinate faster flood response from{' '}
            <span className="resq-gradient-text">orbit to street level</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#BDB5B0]">
            Launch the ResQVision workspace preview or reach out to our team to discuss regional
            emergency integration.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/dashboard"
              className="resq-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <span>Get Started</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              to="/contact"
              className="resq-btn-outline inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <span>Contact Response Team</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
