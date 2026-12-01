/**
 * src/components/Navbar.tsx
 * Top navigation bar for ResQVision.
 * Follows the 3-zone header layout from the visual reference:
 * Left: ResQLogo + RESQVISION | Center/Right: 5 route links with glowing orange underline on active |
 * Far Right: "Get Started →" outline pill button linking to /dashboard.
 * Includes an accessible responsive drawer menu on mobile viewports.
 */

import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';
import { ResQLogo } from './ResQLogo';

interface NavItem {
  label: string;
  to: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Features', to: '/features' },
  { label: 'Impact', to: '/impact' },
  { label: 'Contact', to: '/contact' },
];

/**
 * Navbar component: renders the sticky dark glass navigation bar and mobile menu.
 */
export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  // Close the mobile navigation drawer automatically whenever the user navigates to a new route
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  /**
   * Computes link styling so the active route renders in crisp white with a short glowing
   * copper/orange underline beneath it, closely matching the reference image.
   */
  function getNavLinkClass(isActive: boolean): string {
    return [
      'relative py-2 text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B] rounded-sm',
      isActive ? 'text-white' : 'text-[#BDB5B0] hover:text-white',
    ].join(' ');
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#F28A4B]/12 bg-[#090707]/80 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Brand ring logo + RESQVISION */}
        <Link
          to="/"
          aria-label="ResQVision Home"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B] rounded-md shrink-0"
        >
          <ResQLogo size={32} showWordmark />
        </Link>

        {/* Zone 2 & 3 on desktop: Right-aligned nav links + outline CTA pill */}
        <div className="hidden md:flex items-center gap-8 lg:gap-10">
          <nav aria-label="Main navigation" className="flex items-center gap-6 lg:gap-8">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => getNavLinkClass(isActive)}
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -bottom-0.5 h-[2.5px] w-9 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#F28A4B] to-[#D99A54] shadow-[0_0_12px_rgba(242,138,75,0.9)]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Far right outline pill CTA */}
          <Link
            to="/dashboard"
            className="resq-btn-outline inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B]"
          >
            <span>Get Started</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {/* Mobile menu toggle button (44x44 touch target for accessibility) */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#F28A4B]/30 bg-[#140D0A]/80 text-white hover:border-[#F28A4B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A4B]"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden border-t border-[#F28A4B]/15 bg-[#0E0907]/95 backdrop-blur-xl px-5 py-5"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  [
                    'flex items-center justify-between rounded-xl px-4 py-3 text-base font-medium transition-colors',
                    isActive
                      ? 'bg-[#F28A4B]/12 text-white border border-[#F28A4B]/35'
                      : 'text-[#BDB5B0] hover:bg-white/5 hover:text-white',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="h-1.5 w-6 rounded-full bg-gradient-to-r from-[#F28A4B] to-[#D99A54]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}

            <Link
              to="/dashboard"
              className="resq-btn-primary mt-3 inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
            >
              <span>Get Started</span>
              <span aria-hidden="true">→</span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
