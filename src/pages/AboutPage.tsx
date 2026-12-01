/**
 * src/pages/AboutPage.tsx
 * About page for ResQVision (route: /about).
 * Explains the mission behind ResQVision, why floods demand agentic multimodal intelligence,
 * and how the 8 data layers + human-in-the-loop verification keep emergency teams safe.
 */

import { Link } from 'react-router';
import { motion } from 'motion/react';
import { ShieldCheck, Satellite, Layers, Users } from 'lucide-react';
import { getEarthLayerSegments } from '../data/resqvisionData';

/**
 * AboutPage component: renders ResQVision's mission, data-layer architecture, and governance principles.
 */
export function AboutPage() {
  const dataLayers = getEarthLayerSegments();

  return (
    <div className="resq-radial-canvas min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        {/* Intro Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-3xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
            About ResQVision
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
            Turning orbital telemetry into{' '}
            <span className="resq-gradient-text">verified human rescue</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#BDB5B0] sm:text-lg">
            ResQVision is an Agentic AI Disaster Assessment &amp; Response System built specifically
            for rapid-onset floods. By combining cloud-penetrating satellite radar with autonomous
            drone verification, we eliminate guesswork during the critical first hours of an
            emergency.
          </p>
        </motion.div>

        {/* Three Mission Pillars */}
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
          <article className="resq-glass-card rounded-2xl p-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Satellite className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-white">
              All-Weather Visibility
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0]">
              Storm clouds hide traditional optical cameras precisely when floods peak. ResQVision
              leads with Synthetic Aperture Radar (SAR) to pinpoint rising water first.
            </p>
          </article>

          <article className="resq-glass-card rounded-2xl p-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-white">
              Self-Checking Accuracy
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0]">
              Every candidate person or vehicle detection is audited across multiple UAV angles and
              terrain elevation layers before an incident commander sees a dispatch alert.
            </p>
          </article>

          <article className="resq-glass-card rounded-2xl p-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-white">
              Responder-First Clarity
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0]">
              AI plans the route and explains the priority score, while human emergency commanders
              retain final dispatch authority at every step.
            </p>
          </article>
        </div>

        {/* 8 Synchronized Intelligence Layers */}
        <section aria-labelledby="layers-heading" className="mt-16 rounded-3xl resq-glass-card p-8 sm:p-10">
          <div className="flex items-center gap-3">
            <Layers className="h-5 w-5 text-[#F28A4B]" aria-hidden="true" />
            <h2 id="layers-heading" className="font-display text-2xl font-bold text-white">
              The 8 Data Layers Inside Every Assessment
            </h2>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#BDB5B0]">
            Represented by the segmented ring on our orbital monitor, ResQVision fuses eight live
            geospatial layers before recommending any rescue corridor.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dataLayers.map((layer) => (
              <div
                key={layer.label}
                className="rounded-xl border border-white/10 bg-black/30 p-4"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 rounded-sm shrink-0"
                    style={{ backgroundColor: layer.color }}
                  />
                  <h3 className="font-display text-sm font-semibold text-white">{layer.label}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#BDB5B0]">{layer.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom navigation CTA */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F28A4B]/20 bg-[#140D0A]/70 p-6 sm:p-8">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Ready to explore the platform capabilities?
            </h2>
            <p className="mt-1 text-sm text-[#BDB5B0]">
              Inspect all eight sensing, mapping, and agentic planning modules.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/features"
              className="resq-btn-primary rounded-full px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
            >
              View Features →
            </Link>
            <Link
              to="/contact"
              className="resq-btn-outline rounded-full px-6 py-2.5 text-sm font-medium whitespace-nowrap"
            >
              Contact Team
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
