/**
 * src/pages/ContactPage.tsx
 * Contact page for ResQVision (route: /contact).
 * Provides a validated contact form for emergency agencies, municipalities, and partners,
 * displaying clear field validation errors and a dismissible success toast upon submission.
 */

import { useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Mail, MapPin, Shield, X } from 'lucide-react';

interface ContactFormState {
  fullName: string;
  organization: string;
  email: string;
  inquiryType: string;
  message: string;
}

interface ContactFormErrors {
  fullName?: string;
  email?: string;
  message?: string;
}

const INITIAL_FORM: ContactFormState = {
  fullName: '',
  organization: '',
  email: '',
  inquiryType: 'Municipal Flood Response Pilot',
  message: '',
};

/**
 * Validates required contact form fields and basic email format before submission.
 */
function validateForm(values: ContactFormState): ContactFormErrors {
  const errors: ContactFormErrors = {};

  if (!values.fullName.trim()) {
    errors.fullName = 'Please enter your full name.';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!values.email.trim()) {
    errors.email = 'Please enter a valid email address.';
  } else if (!emailPattern.test(values.email.trim())) {
    errors.email = 'Email format looks invalid (example: name@agency.org).';
  }

  if (values.message.trim().length < 12) {
    errors.message = 'Please include a short description of at least 12 characters.';
  }

  return errors;
}

/**
 * ContactPage component: renders the ResQVision inquiry form and accessible success toast.
 */
export function ContactPage() {
  const [formData, setFormData] = useState<ContactFormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  /**
   * Handles form submission, validates inputs, resets the form, and triggers the success toast.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationErrors = validateForm(formData);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setFormData(INITIAL_FORM);
    setShowSuccessToast(true);
  }

  return (
    <div className="resq-radial-canvas min-h-screen">
      {/* Floating success toast notification */}
      <AnimatePresence>
        {showSuccessToast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25 }}
            className="fixed right-4 top-22 z-50 flex max-w-md items-start gap-3 rounded-2xl border border-[#F28A4B]/60 bg-[#1A100B]/95 p-4 text-white shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:right-6"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#F28A4B]" aria-hidden="true" />
            <div className="flex-1 text-sm">
              <p className="font-display font-semibold text-white">Inquiry received</p>
              <p className="mt-0.5 text-xs text-[#BDB5B0]">
                Thank you for contacting ResQVision. Our disaster-response engineering team will
                reply shortly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSuccessToast(false)}
              aria-label="Dismiss confirmation message"
              className="rounded-lg p-1 text-[#BDB5B0] hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left column: Context and coordination details */}
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F28A4B]">
              Contact ResQVision
            </p>
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance">
              Partner for <span className="resq-gradient-text">resilient flood response</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#BDB5B0]">
              Connect with our team to discuss municipal flood-monitoring pilots, UAV feed
              integrations, or simulated emergency drills.
            </p>

            <div className="mt-10 space-y-5">
              <div className="flex items-start gap-4 rounded-2xl resq-glass-card p-5">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Response Coordination Desk
                  </h2>
                  <p className="mt-1 text-xs text-[#BDB5B0]">coordination@resqvision.org</p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl resq-glass-card p-5">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                  <Shield className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Agency Readiness Support
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#BDB5B0]">
                    Supports civil defense agencies, basin authorities, and volunteer search teams.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl resq-glass-card p-5">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F28A4B]/30 bg-[#F28A4B]/10 text-[#F28A4B]">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Global Basin Coverage
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#BDB5B0]">
                    Configurable for urban flash-flood corridors, coastal deltas, and river valleys.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Validated contact form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="resq-glass-card rounded-3xl p-6 sm:p-9 space-y-5"
            >
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="fullName" className="block text-xs font-medium text-[#E8DFD9]">
                    Full Name <span className="text-[#F28A4B]">*</span>
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Jordan Alvarez"
                    className="mt-2 w-full rounded-xl border border-[#F28A4B]/25 bg-black/40 px-4 py-3 text-sm text-white placeholder-[#BDB5B0]/50 focus:border-[#F28A4B] focus:outline-none focus:ring-2 focus:ring-[#F28A4B]/30"
                  />
                  {errors.fullName && (
                    <p className="mt-1.5 text-xs text-[#F28A4B]">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="organization" className="block text-xs font-medium text-[#E8DFD9]">
                    Organization / Agency
                  </label>
                  <input
                    id="organization"
                    type="text"
                    value={formData.organization}
                    onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                    placeholder="Metro Emergency Management"
                    className="mt-2 w-full rounded-xl border border-[#F28A4B]/25 bg-black/40 px-4 py-3 text-sm text-white placeholder-[#BDB5B0]/50 focus:border-[#F28A4B] focus:outline-none focus:ring-2 focus:ring-[#F28A4B]/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="email" className="block text-xs font-medium text-[#E8DFD9]">
                    Email Address <span className="text-[#F28A4B]">*</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="jordan@agency.org"
                    className="mt-2 w-full rounded-xl border border-[#F28A4B]/25 bg-black/40 px-4 py-3 text-sm text-white placeholder-[#BDB5B0]/50 focus:border-[#F28A4B] focus:outline-none focus:ring-2 focus:ring-[#F28A4B]/30"
                  />
                  {errors.email && (
                    <p className="mt-1.5 text-xs text-[#F28A4B]">{errors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="inquiryType" className="block text-xs font-medium text-[#E8DFD9]">
                    Inquiry Topic
                  </label>
                  <select
                    id="inquiryType"
                    value={formData.inquiryType}
                    onChange={(e) => setFormData({ ...formData, inquiryType: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-[#F28A4B]/25 bg-[#120B08] px-4 py-3 text-sm text-white focus:border-[#F28A4B] focus:outline-none focus:ring-2 focus:ring-[#F28A4B]/30"
                  >
                    <option value="Municipal Flood Response Pilot">
                      Municipal Flood Response Pilot
                    </option>
                    <option value="Satellite & Drone Integration">
                      Satellite &amp; Drone Integration
                    </option>
                    <option value="Simulation Drill Walkthrough">
                      Simulation Drill Walkthrough
                    </option>
                    <option value="Research & Humanitarian Partnership">
                      Research &amp; Humanitarian Partnership
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="message" className="block text-xs font-medium text-[#E8DFD9]">
                  Message <span className="text-[#F28A4B]">*</span>
                </label>
                <textarea
                  id="message"
                  rows={5}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Share your flood region, sensor feeds, or drill goals..."
                  className="mt-2 w-full rounded-xl border border-[#F28A4B]/25 bg-black/40 px-4 py-3 text-sm text-white placeholder-[#BDB5B0]/50 focus:border-[#F28A4B] focus:outline-none focus:ring-2 focus:ring-[#F28A4B]/30"
                />
                {errors.message && (
                  <p className="mt-1.5 text-xs text-[#F28A4B]">{errors.message}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <p className="text-xs text-[#BDB5B0]">
                  Fields marked <span className="text-[#F28A4B]">*</span> are required.
                </p>
                <button
                  type="submit"
                  className="resq-btn-primary rounded-full px-7 py-3 text-sm font-semibold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Send Message →
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
