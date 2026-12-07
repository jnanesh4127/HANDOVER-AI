import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSearch,
  GitBranch,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Languages,
  Layers,
  Rocket,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Button, Card, ProgressBar } from '../components/ui/Primitives.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';

const FAQS = [
  {
    q: 'How does Handover AI prevent hallucinated information?',
    a: 'Every AI extraction, gap analysis, and assistant response is strictly grounded in verified handover records and uploaded documents. If an answer is absent, the assistant explicitly reports that the handover does not contain it.',
  },
  {
    q: 'Does opening a document mark a successor as ready?',
    a: 'No. Successor readiness combines verified responsibility acknowledgements, confirmed document reviews, task acknowledgements, dependency comprehension, and a grounded readiness assessment.',
  },
  {
    q: 'Can AI approve and archive a handover automatically?',
    a: 'Never. AI checks completeness and highlights risks, while final acceptance requires explicit human acknowledgement from the successor and formal sign-off by an authorized manager.',
  },
  {
    q: 'Which languages does the AI Successor Assistant support?',
    a: 'The Successor Assistant supports both English and Kannada (ಕನ್ನಡ), including text chat, browser speech input, and speech playback where supported.',
  },
];

export default function LandingPage() {
  const { isAuthenticated, enterDemoMode } = useAuth();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleLaunchDemo = () => {
    enterDemoMode('Successor');
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      {/* Strict 3-zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-16 px-6 flex items-center justify-between gap-8">
          <Link to="/" className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Handover <span className="text-[#4338CA]">AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B]">
            <a href="#features" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#workflow" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#organizations" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              Organizations
            </a>
            <a href="#security" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>

          <div className="shrink-0">
            <Button onClick={() => navigate(isAuthenticated ? '/app' : '/auth')}>
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-14">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold text-[#4338CA] tracking-wide mb-3">
              Universal Organizational Knowledge Continuity Platform
            </p>
            <h1 className="text-4xl lg:text-[46px] font-bold tracking-tight text-[#111827] leading-[1.12] mb-5 [text-wrap:balance]">
              Your Organization&apos;s Knowledge Should Never Leave With People.
            </h1>
            <p className="text-base lg:text-lg text-[#64748B] leading-relaxed mb-8 max-w-xl">
              Capture knowledge. Transfer responsibilities. Ensure continuity. Let AI make every handover smarter.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate(isAuthenticated ? '/app' : '/auth')}>
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={handleLaunchDemo}>
                Explore Interactive Demo
              </Button>
              <a
                href="#features"
                className="px-3 py-2 text-sm font-medium text-[#64748B] hover:text-[#111827] transition-colors whitespace-nowrap"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
              <span>Companies &amp; Startups</span>
              <span aria-hidden="true">·</span>
              <span>Universities &amp; Technical Clubs</span>
              <span aria-hidden="true">·</span>
              <span>NGOs &amp; Public Departments</span>
            </div>
          </div>

          {/* Product Dashboard Preview */}
          <div className="lg:col-span-6">
            <Card className="overflow-hidden border-slate-200 shadow-lg">
              <div className="bg-[#111827] px-5 py-3 flex items-center justify-between text-white">
                <div className="text-xs font-semibold">
                  Handover <span className="text-indigo-400">AI</span> · Seshadripuram Technical Club
                </div>
                <span className="text-xs text-slate-400">Interactive Workspace Preview</span>
              </div>
              <div className="p-5 bg-[#F8FAFC] space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="text-[11px] text-[#64748B]">Completeness</div>
                    <div className="text-xl font-bold text-[#F59E0B] tabular-nums mt-0.5">72%</div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="text-[11px] text-[#64748B]">Open Gaps</div>
                    <div className="text-xl font-bold text-[#DC2626] tabular-nums mt-0.5">3</div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200 p-3">
                    <div className="text-[11px] text-[#64748B]">Readiness</div>
                    <div className="text-xl font-bold text-[#4338CA] tabular-nums mt-0.5">62%</div>
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111827]">Annual Technical Fest Leadership Transfer</span>
                    <span className="text-[#4338CA] font-medium">In review</span>
                  </div>
                  <ProgressBar value={72} tone="amber" />
                  <div className="space-y-2 pt-1 text-xs">
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-[#111827]">Venue booking confirmation missing</span>
                      <span className="font-medium text-[#DC2626]">High Risk</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-[#111827]">Sponsorship follow-up has no owner</span>
                      <span className="font-medium text-[#DC2626]">High Risk</span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[#111827]">Budget Approval → Venue Booking → Promotion</span>
                      <span className="font-medium text-[#16A34A]">Mapped</span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="p-7">
            <p className="text-xs font-semibold text-[#DC2626] mb-2">The Continuity Problem</p>
            <h2 className="text-xl font-bold text-[#111827] mb-3">
              Critical operational context disappears during transitions
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              When senior engineers resign, student club presidents graduate, or NGO coordinators rotate,
              vendor agreements, pending approvals, blocked dependencies, and unwritten lessons vanish across scattered chats and drives.
            </p>
          </Card>

          <Card className="p-7">
            <p className="text-xs font-semibold text-[#16A34A] mb-2">The Handover AI Solution</p>
            <h2 className="text-xl font-bold text-[#111827] mb-3">
              Structured capture, gap detection, and verified successor readiness
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Handover AI extracts responsibilities and tasks from existing documents, exposes missing owners and unverified risks, maps task dependencies, and requires genuine successor readiness before human approval.
            </p>
          </Card>
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-14">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl lg:text-3xl font-bold text-[#111827] mb-2">
            Built for measurable operational continuity
          </h2>
          <p className="text-sm text-[#64748B]">
            Every module connects real documents, tasks, dependencies, and human sign-off into one auditable workflow.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: FileSearch,
              title: 'AI Knowledge Extraction',
              desc: 'Upload PDF, DOCX, CSV, TXT, or images to extract responsibilities, deadlines, contacts, and past decisions for human verification.',
            },
            {
              icon: AlertTriangle,
              title: 'Knowledge Gap Detector',
              desc: 'Transparent completeness scoring exposes missing owners, undefined approvers, and missing confirmation files before the outgoing member leaves.',
            },
            {
              icon: GitBranch,
              title: 'Dependency & Risk Map',
              desc: 'Interactive React Flow graph highlights blocked upstream tasks, critical paths, and downstream schedule risk.',
            },
            {
              icon: UserCheck,
              title: 'Successor Readiness Engine',
              desc: 'Evaluates reviewed documents, acknowledged tasks, dependency comprehension, and a grounded knowledge quiz prior to acceptance.',
            },
            {
              icon: Languages,
              title: 'English & Kannada AI Assistant',
              desc: 'Ask questions by text or voice and get answers grounded strictly in verified handover records with source citations.',
            },
            {
              icon: CheckCircle2,
              title: 'Human Approval & Knowledge Archive',
              desc: 'Multi-stage sign-off from outgoing submission to successor acknowledgement and manager approval, archived for future cohorts.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="p-6">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-[#4338CA] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-[#111827] mb-2">{feat.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{feat.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="workflow" className="max-w-7xl mx-auto px-6 py-12">
        <Card className="p-8">
          <h2 className="text-2xl font-bold text-[#111827] mb-6">How Handover AI Works</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Capture & Extract', desc: 'Select an organization template, upload runbooks or sheets, and verify AI-extracted tasks and contacts.' },
              { step: '02', title: 'Detect Gaps & Risks', desc: 'Run deterministic + AI gap analysis to assign missing owners, deadlines, and approval authorities.' },
              { step: '03', title: 'Train & Verify Successor', desc: 'Successors review resources, query the bilingual AI assistant, and pass the verified readiness quiz.' },
              { step: '04', title: 'Approve & Archive', desc: 'Manager reviews readiness and completeness scores, signs off, and preserves the handover in the Knowledge Archive.' },
            ].map((item) => (
              <div key={item.step} className="border-t border-slate-200 pt-4">
                <div className="font-mono text-xs font-semibold text-[#4338CA] mb-2">{item.step}</div>
                <h3 className="text-sm font-semibold text-[#111827] mb-1.5">{item.title}</h3>
                <p className="text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Organization Categories */}
      <section id="organizations" className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#111827] mb-2">
            Designed for every organization facing leadership or role transitions
          </h2>
          <p className="text-sm text-[#64748B]">
            Configurable templates adapt automatically to corporate, academic, community, and public-sector workflows.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Building2, name: 'Companies', template: 'Employee resignation & service ownership transition' },
            { icon: GraduationCap, name: 'Colleges & Universities', template: 'Final-year to junior lab & capstone handover' },
            { icon: Layers, name: 'Technical Clubs', template: 'Outgoing president & fest committee transition' },
            { icon: HeartHandshake, name: 'NGOs', template: 'Field coordinator & grant compliance handover' },
            { icon: Rocket, name: 'Startups', template: 'Founder, vendor billing & operations transfer' },
            { icon: Landmark, name: 'Government Departments', template: 'Auditable officer charge & docket transition' },
          ].map((org) => {
            const Icon = org.icon;
            return (
              <Card key={org.name} className="p-5 flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#4338CA] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">{org.name}</h3>
                  <p className="text-xs text-[#64748B] mt-1">{org.template}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Security & Illustrative Testimonials */}
      <section id="security" className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <Card className="lg:col-span-5 p-7 bg-[#111827] text-white border-slate-800">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold mb-3">Enterprise Security &amp; Governance</h2>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>· Organization-scoped Firestore security rules with verified email enforcement</li>
              <li>· Server-side Gemini API execution—API keys never enter browser bundles</li>
              <li>· Prompt-injection isolation treating uploaded documents strictly as untrusted data</li>
              <li>· Immutable activity audit logs and mandatory human approval gates</li>
            </ul>
          </Card>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#111827]">Transition Outcomes</h2>
              <span className="text-xs text-[#64748B]">Illustrative sample profiles</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Card className="p-5">
                <p className="text-sm text-[#111827] leading-relaxed mb-4">
                  &ldquo;Before Handover AI, incoming club presidents spent 3 weeks tracking down vendor numbers and auditorium letters. The Gap Detector surfaced every missing owner on day one.&rdquo;
                </p>
                <div className="text-xs font-semibold text-[#111827]">Nisha Patel (Illustrative Sample)</div>
                <div className="text-xs text-[#64748B]">Incoming President · Seshadripuram Technical Club</div>
              </Card>
              <Card className="p-5">
                <p className="text-sm text-[#111827] leading-relaxed mb-4">
                  &ldquo;Having the successor pass a quiz grounded in our actual Kubernetes runbooks before sign-off cut transition escalations by half across our platform team.&rdquo;
                </p>
                <div className="text-xs font-semibold text-[#111827]">Rahul Joshi (Illustrative Sample)</div>
                <div className="text-xs text-[#64748B]">Engineering Manager · NovaCloud Systems</div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-6 py-12">
        <h2 className="text-2xl font-bold text-[#111827] mb-6">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <Card key={item.q} className="overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <span className="text-sm font-semibold text-[#111827]">{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#64748B] transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-sm text-[#64748B] border-t border-slate-100 pt-3">
                  {item.a}
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="font-semibold text-[#111827]">
            Handover <span className="text-[#4338CA]">AI</span> · Never Lose Knowledge. Never Interrupt Progress.
          </div>
          <div className="flex items-center gap-6">
            <Link to="/auth" className="hover:text-[#111827]">Sign In</Link>
            <button type="button" onClick={handleLaunchDemo} className="hover:text-[#111827] cursor-pointer">
              Interactive Demo
            </button>
            <span>Built with Firebase &amp; Gemini AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
