/**
 * src/components/AutoRescueLoop.tsx
 * Renders the #how-it-works 6-step "Auto Rescue Loop" section on the landing page.
 * Displays the 6 connected glass cards (Satellite hotspots -> Drone mission -> Detect &
 * Georeference -> Stranded check -> Self-check accuracy -> Agent rescue plan) and lets
 * users click any step to inspect its input signal and output action.
 */

import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Satellite,
  Plane,
  ScanSearch,
  UserCheck,
  ShieldCheck,
  Route,
  ArrowRight,
} from 'lucide-react';
import { getAutoRescueLoopSteps, type RescueLoopStep } from '../data/resqvisionData';

/**
 * Maps each step ID to its matching Lucide icon for clear visual recognition.
 */
function getStepIcon(stepId: string) {
  switch (stepId) {
    case 'satellite-hotspots':
      return Satellite;
    case 'drone-mission':
      return Plane;
    case 'detect-georeference':
      return ScanSearch;
    case 'stranded-check':
      return UserCheck;
    case 'self-check-accuracy':
      return ShieldCheck;
    case 'agent-rescue-plan':
    default:
      return Route;
  }
}

/**
 * AutoRescueLoop component: renders the interactive 6-step connected glass pipeline.
 */
export function AutoRescueLoop() {
  const steps = getAutoRescueLoopSteps();
  const [selectedStepId, setSelectedStepId] = useState<string>(steps[0].id);

  const activeStep: RescueLoopStep =
    steps.find((step) => step.id === selectedStepId) ?? steps[0];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-10 lg:py-24"
    >
      {/* Section Header */}
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
          How It Works
        </p>
        <h2
          id="how-it-works-heading"
          className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl text-balance"
        >
          The 6-Step <span className="resq-gradient-text">Auto Rescue Loop</span>
        </h2>
        <p className="mt-4 text-base leading-relaxed text-[#BDB5B0]">
          From cloud-penetrating satellite detection to verified boat and air dispatch, every
          stage feeds the next in a continuous self-checking cycle.
        </p>
      </div>

      {/* Connected 6-step grid */}
      <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, index) => {
          const IconComponent = getStepIcon(step.id);
          const isSelected = step.id === selectedStepId;

          return (
            <motion.button
              key={step.id}
              type="button"
              onClick={() => setSelectedStepId(step.id)}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
              aria-pressed={isSelected}
              className={[
                'group relative flex flex-col justify-between rounded-2xl p-6 text-left transition-all duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B]',
                isSelected
                  ? 'resq-glass-card border-[#F28A4B]/70 shadow-[0_0_28px_rgba(242,138,75,0.2)]'
                  : 'resq-glass-card resq-glass-card-hover',
              ].join(' ')}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                    <IconComponent className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#D99A54]">
                    {step.stepNumber} · {step.shortLabel}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-lg font-semibold text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#BDB5B0]">{step.summary}</p>
              </div>

              {/* Connection indicator showing loop handoff */}
              <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-3.5 text-xs text-[#BDB5B0]">
                <span>{isSelected ? 'Inspecting stage below' : 'Select to inspect flow'}</span>
                <ArrowRight
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isSelected
                      ? 'translate-x-0.5 text-[#F28A4B]'
                      : 'text-[#BDB5B0] group-hover:translate-x-0.5 group-hover:text-[#F28A4B]'
                  }`}
                />
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Selected Step Inspector Panel */}
      <div className="mt-8 rounded-2xl resq-glass-card p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 text-xs font-medium text-[#F28A4B]">
              <span className="font-mono tabular-nums">Stage {activeStep.stepNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{activeStep.shortLabel}</span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-white sm:text-2xl">
              {activeStep.title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[#BDB5B0] sm:text-base">
              {activeStep.detail}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:min-w-[380px]">
            <div className="rounded-xl border border-white/10 bg-black/25 p-4">
              <p className="text-xs font-medium text-[#BDB5B0]">Input Signal</p>
              <p className="mt-1 text-sm font-medium text-white">{activeStep.inputSignal}</p>
            </div>
            <div className="rounded-xl border border-[#F28A4B]/25 bg-[#F28A4B]/8 p-4">
              <p className="text-xs font-medium text-[#D99A54]">Verified Output</p>
              <p className="mt-1 text-sm font-medium text-white">{activeStep.outputAction}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
