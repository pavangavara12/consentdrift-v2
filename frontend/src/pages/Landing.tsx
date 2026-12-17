import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  ArrowRight,
  CheckCircle2,
  Quote,
  Sun,
  Moon,
} from 'lucide-react';
import { api } from '../api';
import { AnalysisRead } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export const Landing: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  const [originalPurpose, setOriginalPurpose] = useState(
    'We collect your email address and academic transcript solely to evaluate your scholarship application.'
  );
  const [evidenceText, setEvidenceText] = useState(
    'By continuing to use our portal, your contact details may be shared with selected advertising partners for promotional campaigns and personalized offers.'
  );
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<AnalysisRead | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimError(null);
    setSimLoading(true);
    try {
      const res = await api.analyzePlayground(originalPurpose, evidenceText);
      setSimResult(res);
    } catch (err: any) {
      setSimError(err.message || 'Unable to run simulator.');
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] dark:bg-[#121613] text-[#202720] dark:text-[#F0EFE7]">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-[#F7F6F0]/90 dark:bg-[#121613]/90 backdrop-blur border-b border-[#E8E7DE] dark:border-[#2A322B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="bg-[#174D32] p-1.5 rounded-[8px] text-white">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[15px] font-semibold tracking-tight block leading-none">
                ConsentDrift
              </span>
              <span className="text-[10px] text-[#777F76] block mt-0.5 leading-none">
                Privacy Intelligence
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#777F76]">
            <a href="#problem" className="hover:text-[#202720] dark:hover:text-white transition">
              Why It Matters
            </a>
            <a href="#how-it-works" className="hover:text-[#202720] dark:hover:text-white transition">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#202720] dark:hover:text-white transition">
              Capabilities
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-[8px] text-[#777F76] hover:bg-[#F0EFE7] dark:hover:bg-[#1E241F] transition"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-[8px] text-xs font-medium text-[#202720] dark:text-[#F0EFE7] hover:bg-[#F0EFE7] dark:hover:bg-[#1E241F] transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-xs font-medium transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-16 sm:pt-24 sm:pb-20">
        <div className="max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-widest text-[#174D32] dark:text-[#A8B9A4] mb-4">
            Personal Privacy Intelligence
          </p>
          <h1 className="font-serif text-4xl sm:text-6xl tracking-tight text-[#174D32] dark:text-[#F0EFE7] leading-[1.08]">
            Your data.
            <br />
            Your consent.
            <br />
            Your control.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-[#777F76] max-w-xl leading-relaxed">
            Understand how organizations may use your personal information beyond the purposes you originally agreed to.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-sm font-medium transition"
            >
              Get Started
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] hover:bg-[#F0EFE7] text-sm font-medium text-[#202720] dark:text-[#F0EFE7] transition"
            >
              Explore How It Works
            </a>
          </div>
        </div>

        {/* Refined Product Preview / Live Simulator */}
        <div className="mt-14 bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[#E8E7DE] dark:border-[#2A322B]">
            <div>
              <h2 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">
                Interactive Purpose Drift Preview
              </h2>
              <p className="text-xs text-[#777F76] mt-0.5">
                Compare an original consent statement against a later email or policy update.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#174D32] dark:text-[#A8B9A4] bg-[#EDE8D9] dark:bg-[#174D32]/30 px-2.5 py-1 rounded-full self-start">
              Verbatim Quote Verification
            </span>
          </div>

          <form onSubmit={handleSimulate} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Original Consent Purpose
              </label>
              <textarea
                rows={4}
                value={originalPurpose}
                onChange={(e) => setOriginalPurpose(e.target.value)}
                className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3 text-sm focus:outline-none focus:border-[#174D32]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202720] dark:text-[#F0EFE7] mb-1.5">
                Subsequent Evidence Text
              </label>
              <textarea
                rows={4}
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                className="w-full bg-[#F7F6F0] dark:bg-[#121613] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3 text-sm focus:outline-none focus:border-[#174D32]"
              />
            </div>
            <div className="md:col-span-2 flex items-center justify-between gap-4">
              <p className="text-xs text-[#777F76]">
                Deterministic rules run locally with zero fabricated quotations.
              </p>
              <button
                type="submit"
                disabled={simLoading}
                className="px-4 py-2 rounded-[8px] bg-[#174D32] hover:bg-[#286343] disabled:opacity-50 text-white text-xs font-medium transition"
              >
                {simLoading ? 'Analyzing...' : 'Run Comparison'}
              </button>
            </div>
          </form>

          {simError && <p className="mt-4 text-xs text-[#BD5148]">{simError}</p>}

          {simResult && (
            <div className="mt-6 pt-5 border-t border-[#E8E7DE] dark:border-[#2A322B] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <RiskBadge risk={simResult.risk} />
                  <span className="text-xs font-medium text-[#777F76]">
                    Risk Score: {simResult.score}/100
                  </span>
                </div>
                <span className="text-xs text-[#777F76] capitalize">Mode: {simResult.mode}</span>
              </div>
              <p className="text-sm text-[#202720] dark:text-[#F0EFE7] leading-relaxed">
                {simResult.explanation}
              </p>
              {simResult.evidence_quotes?.length > 0 && (
                <div className="bg-[#EDE8D9]/60 dark:bg-[#1E241F] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[8px] p-3 text-xs text-[#202720] dark:text-[#F0EFE7] flex items-start gap-2">
                  <Quote className="w-3.5 h-3.5 text-[#174D32] shrink-0 mt-0.5" />
                  <span>&ldquo;{simResult.evidence_quotes[0]}&rdquo;</span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Section 1: The Problem */}
      <section id="problem" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5">
            <p className="text-xs font-medium uppercase tracking-widest text-[#777F76] mb-2">
              The Problem
            </p>
            <h2 className="font-serif text-3xl text-[#202720] dark:text-[#F0EFE7] leading-snug">
              Consent is often given once, then quietly expanded.
            </h2>
          </div>
          <div className="md:col-span-7 text-sm text-[#777F76] leading-relaxed space-y-4">
            <p>
              When you apply for a scholarship, register for a job portal, or create an online account, you agree to a specific, narrow purpose. Months later, updated privacy policies, promotional emails, or partner disclosures can introduce new uses—such as advertising, profiling, or third-party sharing—that were never part of your original expectation.
            </p>
            <p>
              ConsentDrift gives individuals a structured, evidence-backed record to compare what was originally promised against what is later disclosed.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: How ConsentDrift Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <p className="text-xs font-medium uppercase tracking-widest text-[#777F76] mb-2">
          Workflow
        </p>
        <h2 className="font-serif text-3xl text-[#202720] dark:text-[#F0EFE7]">
          How ConsentDrift works
        </h2>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              num: '01',
              title: 'Establish your consent',
              desc: 'Record the organization, service, data categories, and exact purpose you agreed to at the start.',
            },
            {
              num: '02',
              title: 'Submit new evidence',
              desc: 'Add follow-up emails, policy updates, SMS, or PDFs. Every submission is SHA-256 hashed for integrity.',
            },
            {
              num: '03',
              title: 'Understand potential purpose drift',
              desc: 'Inspect verified verbatim quotes, deterministic risk scoring, and draft polite clarification requests.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-6"
            >
              <span className="font-serif text-2xl text-[#174D32] dark:text-[#A8B9A4]">
                {step.num}
              </span>
              <h3 className="mt-3 text-base font-medium text-[#202720] dark:text-[#F0EFE7]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm text-[#777F76] leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Core Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <h2 className="font-serif text-3xl text-[#202720] dark:text-[#F0EFE7]">
          Core capabilities
        </h2>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { title: 'Baseline consent management', desc: 'Store structured records of original purposes, consent dates, and authorized data categories.' },
            { title: 'Evidence collection', desc: 'Capture emails, policies, and notifications via web workspace, file upload, or Chrome extension.' },
            { title: 'AI-assisted analysis', desc: 'Compare disclosures against baselines using deterministic rules and optional LLM extraction.' },
            { title: 'Verbatim evidence validation', desc: 'Every displayed quotation is checked as an exact substring of the submitted evidence.' },
            { title: 'Risk assessment', desc: 'Transparent 0–100 scoring across Low, Medium, High, and Insufficient Evidence tiers.' },
            { title: 'Clarification requests', desc: 'Generate editable, non-accusatory inquiries tailored to GDPR, CCPA, DPDP, or general review.' },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-white dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[10px] p-5"
            >
              <h3 className="text-sm font-medium text-[#202720] dark:text-[#F0EFE7]">{f.title}</h3>
              <p className="mt-1.5 text-xs text-[#777F76] leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Evidence-Based Intelligence */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <div className="bg-[#F0EFE7] dark:bg-[#181D19] border border-[#E8E7DE] dark:border-[#2A322B] rounded-[12px] p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#174D32] dark:text-[#A8B9A4] mb-2">
              Evidence-Based Intelligence
            </p>
            <h2 className="font-serif text-3xl text-[#202720] dark:text-[#F0EFE7]">
              Deterministic safeguards over speculation.
            </h2>
          </div>
          <ul className="space-y-3 text-sm text-[#202720] dark:text-[#F0EFE7]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#438A63] shrink-0 mt-0.5" />
              <span>Unverified or paraphrased AI quotes are automatically discarded.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#438A63] shrink-0 mt-0.5" />
              <span>High-risk findings without verified verbatim evidence are downgraded.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#438A63] shrink-0 mt-0.5" />
              <span>Directly stated quotes are always separated from AI interpretations.</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Section 5: Final CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20 text-center border-t border-[#E8E7DE] dark:border-[#2A322B]">
        <h2 className="font-serif text-3xl sm:text-4xl text-[#174D32] dark:text-[#F0EFE7]">
          Make your consent meaningful.
        </h2>
        <p className="mt-3 text-sm text-[#777F76] max-w-md mx-auto">
          Start documenting your consent baselines and verifying privacy disclosures with clarity.
        </p>
        <div className="mt-7">
          <Link
            to={user ? '/dashboard' : '/register'}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[8px] bg-[#174D32] hover:bg-[#286343] text-white text-sm font-medium transition"
          >
            Get Started
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E8E7DE] dark:border-[#2A322B] bg-white dark:bg-[#141915] py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#777F76]">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#174D32]" />
            <span className="font-medium text-[#202720] dark:text-[#F0EFE7]">ConsentDrift</span>
            <span>· Privacy Intelligence</span>
          </div>
          <p>Findings indicate potential discrepancies from submitted evidence, not legal proof of violations.</p>
        </div>
      </footer>
    </div>
  );
};
