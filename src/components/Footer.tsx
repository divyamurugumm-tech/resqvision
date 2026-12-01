/**
 * src/components/Footer.tsx
 * Clean, quiet footer for ResQVision across all routes.
 * Mirrors top-level navigation and provides direct links to the operational dashboard and contact page.
 */

import { Link } from 'react-router';
import { ResQLogo } from './ResQLogo';

/**
 * Footer component: renders the brand lockup, navigation links, and copyright notice.
 */
export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[#F28A4B]/15 bg-[#070505]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          {/* Brand summary */}
          <div className="max-w-sm space-y-3">
            <Link to="/" className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B] rounded-md">
              <ResQLogo size={30} showWordmark />
            </Link>
            <p className="text-sm leading-relaxed text-[#BDB5B0]">
              Agentic AI-powered flood assessment and response intelligence turning orbital SAR and
              drone streams into verified rescue routes.
            </p>
          </div>

          {/* Site links */}
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm">
            <Link to="/" className="text-[#BDB5B0] hover:text-white transition-colors whitespace-nowrap">
              Home
            </Link>
            <Link to="/about" className="text-[#BDB5B0] hover:text-white transition-colors whitespace-nowrap">
              About
            </Link>
            <Link to="/features" className="text-[#BDB5B0] hover:text-white transition-colors whitespace-nowrap">
              Features
            </Link>
            <Link to="/impact" className="text-[#BDB5B0] hover:text-white transition-colors whitespace-nowrap">
              Impact
            </Link>
            <Link to="/contact" className="text-[#BDB5B0] hover:text-white transition-colors whitespace-nowrap">
              Contact
            </Link>
            <Link
              to="/dashboard"
              className="text-[#F28A4B] hover:text-[#D99A54] font-medium transition-colors whitespace-nowrap"
            >
              Dashboard →
            </Link>
          </nav>
        </div>

        {/* Bottom copyright bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-white/8 pt-6 text-xs text-[#BDB5B0]/80 sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} ResQVision Disaster Intelligence. Built for resilient flood response.</p>
          <p>Satellite SAR · Tactical UAV · Agentic Dispatch</p>
        </div>
      </div>
    </footer>
  );
}
