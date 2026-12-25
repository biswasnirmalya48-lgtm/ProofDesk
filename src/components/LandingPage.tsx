import { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Globe,
  ListChecks,
  MoreHorizontal,
  Search,
} from 'lucide-react';
import { useScrollProgress, useScrollReveal } from '../hooks/useMotion';
import { BrandMark, HeadlineDiscs, SparkDiamond } from './ThemeMarks';

interface LandingPageProps {
  onSignIn: () => void;
  signingIn: boolean;
  authError: string;
}

const HERO_IMG = '/src/assets/images/hero_research_desk_1798192878232.jpg';

export function LandingPage({ onSignIn, signingIn, authError }: LandingPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);

  useScrollProgress(progressRef);
  useScrollReveal();

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      {/* Capsule Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/92 backdrop-blur-md px-4 sm:px-6 pt-4 pb-3">
        <div className="max-w-[1280px] mx-auto relative">
          <div className="anim-fade-up [--d:0ms] bg-[#E7E1D6] border-[1.5px] border-[#111111] rounded-full px-4 sm:px-6 h-[58px] flex items-center justify-between gap-4 md:gap-6 overflow-hidden relative">
            <a
              href="#top"
              className="group inline-flex items-center gap-2.5 font-display text-[17px] font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0"
            >
              <BrandMark className="w-6 h-6" />
              <span>Proofdesk</span>
            </a>

            <span className="hidden lg:block h-[1px] flex-1 max-w-[120px] bg-[#111111]/70" aria-hidden="true" />

            <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[13.5px] font-medium">
              <a href="#workflow" className="hover:text-[#C2410C] transition-colors whitespace-nowrap shrink-0">
                Workflow
              </a>
              <a href="#capabilities" className="hover:text-[#C2410C] transition-colors whitespace-nowrap shrink-0">
                Capabilities
              </a>
            </nav>

            <span className="hidden lg:block h-[1px] flex-1 max-w-[120px] bg-[#111111]/70" aria-hidden="true" />

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="theme-btn bg-[#F4F899] hover:bg-[#EDF374] text-[#111111] text-[13px] font-semibold px-5 py-2 whitespace-nowrap cursor-pointer"
              >
                {signingIn ? 'Signing in...' : 'Sign in'}
              </button>
            </div>
          </div>

          {/* Hairline rAF-driven scroll progress indicator */}
          <div className="px-6 mt-1.5 pointer-events-none" aria-hidden="true">
            <div className="h-[2.5px] w-full rounded-full overflow-hidden bg-transparent">
              <div ref={progressRef} className="scroll-progress-bar h-full w-full bg-[#F25C1F] rounded-full" />
            </div>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Asymmetric Bento Hero */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 pb-14 md:pt-7 md:pb-20">
          <div className="grid lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
            {/* Left 2-Column Bento Stack (5 cols) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4 items-stretch">
              {/* Column A: Angles Card + Ticket Brief Card */}
              <div className="flex flex-col gap-4">
                <div className="group theme-card hover-lift anim-fade-up [--d:60ms] flex flex-col justify-between overflow-hidden min-h-[210px]">
                  <div className="p-4 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-[28px] font-medium leading-none tracking-tight tabular-nums">
                        Up to 4
                      </p>
                      <p className="text-[12px] text-[#5C574E] mt-1.5">Research angles</p>
                    </div>
                    <a
                      href="#workflow"
                      aria-label="View workflow"
                      className="w-9 h-9 rounded-full bg-[#F4F899] border-[1.5px] border-[#111111] flex items-center justify-center shrink-0 hover:bg-[#EDF374] transition-transform duration-200 group-hover:rotate-45"
                    >
                      <ArrowUpRight className="w-4 h-4 text-[#111111]" />
                    </a>
                  </div>
                  <div className="h-[108px] border-t-[1.5px] border-[#111111] rounded-t-[20px] bg-gradient-to-b from-[#DEDAD1] to-[#F7F5F0] flex items-center justify-center relative overflow-hidden">
                    <div className="relative w-28 h-16 flex items-center justify-center" aria-hidden="true">
                      <span className="fan-card fan-card-1 absolute w-11 h-11 bg-[#111111] opacity-15 rotate-[36deg] translate-x-9 rounded-[4px]" />
                      <span className="fan-card fan-card-2 absolute w-11 h-11 bg-[#111111] opacity-30 rotate-[30deg] translate-x-5 rounded-[4px]" />
                      <span className="fan-card fan-card-3 absolute w-11 h-11 bg-[#111111] opacity-55 rotate-[24deg] translate-x-1 rounded-[4px]" />
                      <span className="fan-card fan-card-4 absolute w-11 h-11 bg-[#111111] opacity-80 rotate-[18deg] -translate-x-3 rounded-[4px]" />
                      <span className="fan-card fan-card-5 absolute w-11 h-11 bg-[#111111] rotate-[12deg] -translate-x-7 rounded-[4px]" />
                    </div>
                  </div>
                </div>

                {/* Ticket-Style Brief Card */}
                <div className="group theme-card hover-lift anim-fade-up [--d:140ms] overflow-hidden flex-1 flex flex-col">
                  <div className="bg-[#E7E1D6] p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-[19px] font-medium leading-[1.15] tracking-tight">
                        Plan first workflow
                      </h2>
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-[#F4F899] border border-[#111111] rounded-full whitespace-nowrap shrink-0">
                        Free
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2 pt-2">
                      <p className="text-[11px] text-[#5C574E] leading-snug max-w-[125px]">
                        Review angles and refine before searching
                      </p>
                      <div className="text-right font-display font-medium text-[15px] leading-none tabular-nums">
                        $0
                      </div>
                    </div>
                  </div>

                  {/* Ticket Divider */}
                  <div className="relative bg-white border-t-[1.5px] border-[#111111] p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-[#5C574E] font-medium">
                      <span>Web search</span>
                      <span>Cited</span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="font-display text-[20px] font-medium leading-none tracking-tight">
                          Synced
                        </p>
                        <p className="text-[10px] text-[#5C574E] mt-1">Google cloud</p>
                      </div>
                      <svg viewBox="0 0 54 28" className="w-12 h-7 shrink-0" aria-hidden="true">
                        <rect className="barcode-bar [--bd:0ms]" x="0" y="0" width="2" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:35ms]" x="4" y="0" width="1" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:70ms]" x="7" y="0" width="3" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:105ms]" x="13" y="0" width="1.5" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:140ms]" x="17" y="0" width="2.5" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:175ms]" x="22" y="0" width="1" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:210ms]" x="25" y="0" width="3" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:245ms]" x="30" y="0" width="1.5" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:280ms]" x="34" y="0" width="2" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:315ms]" x="39" y="0" width="1" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:350ms]" x="42" y="0" width="3" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:385ms]" x="48" y="0" width="1.5" height="28" fill="#111111" />
                        <rect className="barcode-bar [--bd:420ms]" x="52" y="0" width="2" height="28" fill="#111111" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* Column B: Diamonds Strip + Workflow Card + Orange Spotlight Card */}
              <div className="flex flex-col gap-4">
                <div className="group anim-pop [--d:100ms] bg-white border-[1.5px] border-[#111111] rounded-full px-3 py-2 flex items-center justify-between gap-2 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="flex items-center -space-x-0.5">
                    {[0, 1, 2, 3, 4].map((n) => (
                      <SparkDiamond key={n} className="spark-hover w-4 h-4" />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-[#111111] whitespace-nowrap">
                    Live sources
                  </span>
                </div>

                {/* Sand Stages Card */}
                <div className="group theme-card-sand hover-lift anim-fade-up [--d:160ms] p-4 space-y-3">
                  <div className="flex items-center -space-x-2">
                    {[
                      { icon: ListChecks, bg: 'bg-white', cls: 'stage-orb-1' },
                      { icon: Search, bg: 'bg-[#F4F899]', cls: 'stage-orb-2' },
                      { icon: Globe, bg: 'bg-[#F25C1F]', cls: 'stage-orb-3' },
                      { icon: FileText, bg: 'bg-[#111111] text-white', cls: 'stage-orb-4' },
                    ].map((step, i) => {
                      const Icon = step.icon;
                      return (
                        <span
                          key={i}
                          className={`stage-orb ${step.cls} w-8 h-8 rounded-full border-[1.5px] border-[#111111] flex items-center justify-center shrink-0 ${step.bg}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                      );
                    })}
                  </div>
                  <div>
                    <h2 className="font-display text-[21px] font-medium leading-tight tracking-tight">
                      Agent loop
                    </h2>
                    <p className="text-[11.5px] text-[#5C574E] mt-1 leading-snug">
                      Plans, searches, reads sources, and drafts cited briefs
                    </p>
                  </div>
                </div>

                {/* Sand Spotlight Card with Circular Orange Artwork */}
                <div className="group theme-card-sand hover-lift anim-fade-up [--d:220ms] p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-[11px] text-[#5C574E]">
                    <span>Live grounding</span>
                    <MoreHorizontal className="w-4 h-4 text-[#111111] transition-transform duration-200 group-hover:rotate-90" aria-hidden="true" />
                  </div>

                  <div className="flex items-center justify-center py-1">
                    <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[#F25C1F] border-[1.5px] border-[#111111] overflow-hidden shrink-0">
                      {!imgFailed ? (
                        <img
                          src={HERO_IMG}
                          alt="Editorial illustration of a researcher desk with folders and magnifying lens"
                          referrerPolicy="no-referrer"
                          onError={() => setImgFailed(true)}
                          className="w-full h-full object-cover block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Search className="w-10 h-10 text-[#111111]" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-display text-[22px] font-medium leading-tight tracking-tight">
                      Cited briefs
                    </h2>
                    <p className="text-[11.5px] text-[#5C574E] mt-1 leading-snug">
                      Every claim linked directly to checked pages
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Editorial Headline + Primary CTA + Split Specs Card (7 cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-8 lg:pl-6 py-2">
              <div className="space-y-6 my-auto">
                <h1 className="anim-fade-up [--d:80ms] font-display text-[clamp(2.5rem,5.2vw,4.35rem)] font-medium leading-[1.06] tracking-[-0.035em] text-[#111111] max-w-[14ch]">
                  Research briefs that show their work
                  <HeadlineDiscs />
                </h1>

                <p className="anim-fade-up [--d:160ms] text-[15.5px] text-[#5C574E] leading-[1.65] max-w-[52ch]">
                  Draft an investigation plan before running web lookups, inspect live reasoning
                  and checked sources as evidence comes in, and keep every cited report synced to
                  your Google account.
                </p>

                <div className="anim-fade-up [--d:230ms] pt-2 space-y-3">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className="group theme-btn bg-[#111111] hover:bg-[#2A2A27] text-white text-[14px] font-medium px-7 py-3.5 inline-flex items-center gap-3 whitespace-nowrap cursor-pointer"
                  >
                    <span>{signingIn ? 'Opening Google...' : 'Get started'}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>

                  {authError && (
                    <p
                      role="alert"
                      className="anim-pop text-sm font-medium text-[#111111] bg-[#F4F899] border-[1.5px] border-[#111111] rounded-[16px] px-4 py-2.5 max-w-[48ch]"
                    >
                      {authError}
                    </p>
                  )}
                </div>
              </div>

              {/* Joined Split Card with Real Specs */}
              <div className="theme-card hover-lift anim-fade-up [--d:290ms] grid sm:grid-cols-2 overflow-hidden">
                <div className="group p-6 space-y-4 sm:border-r-[1.5px] border-b-[1.5px] sm:border-b-0 border-[#111111]">
                  <div className="flex items-center gap-3">
                    <SparkDiamond className="spark-hover w-4 h-4 shrink-0" />
                    <span className="h-[1px] flex-1 bg-[#111111]/60" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-[30px] font-medium leading-none tracking-tight tabular-nums">
                      $0 tier
                    </p>
                    <p className="text-[12.5px] text-[#5C574E] leading-relaxed mt-2">
                      Runs on free-tier Gemini Helium with zero paid-only agents required
                    </p>
                  </div>
                </div>

                <div className="group p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <SparkDiamond className="spark-hover w-4 h-4 shrink-0" />
                    <span className="h-[1px] flex-1 bg-[#111111]/60" aria-hidden="true" />
                    <span className="px-2.5 py-0.5 text-[11px] font-medium border border-[#111111] rounded-full whitespace-nowrap">
                      research
                    </span>
                  </div>
                  <div>
                    <p className="font-display text-[30px] font-medium leading-none tracking-tight tabular-nums">
                      3 tools
                    </p>
                    <p className="text-[12.5px] text-[#5C574E] leading-relaxed mt-2">
                      Web search, URL reader, and code analysis available on every research run
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Step Workflow Strip */}
          <div
            id="workflow"
            className="scroll-mt-[88px] mt-14 pt-10 border-t-[1.5px] border-[#111111] grid md:grid-cols-3 gap-6"
          >
            {[
              {
                num: '01',
                delay: '[--d:0ms]',
                title: 'Review the plan first',
                desc: 'Shape sub-questions, refine emphasis, and pick report sections before running any web lookups.',
              },
              {
                num: '02',
                delay: '[--d:90ms]',
                title: 'Inspect live proof of work',
                desc: 'Follow real search queries, pages consulted, and reasoning notes as Proofdesk gathers evidence.',
              },
              {
                num: '03',
                delay: '[--d:180ms]',
                title: 'Keep & interrogate reports',
                desc: 'Every brief saves to your Google account with clickable citations, Markdown export, and follow-ups.',
              },
            ].map((item) => (
              <div key={item.num} className={`scroll-reveal ${item.delay}`}>
                <div className="group theme-card-sand hover-lift h-full p-6 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <SparkDiamond className="spark-hover w-3.5 h-3.5" />
                    <span className="font-mono text-xs font-medium text-[#5C574E] tabular-nums">
                      {item.num}
                    </span>
                  </div>
                  <h2 className="font-display text-[20px] font-medium tracking-tight">{item.title}</h2>
                  <p className="text-[14px] text-[#5C574E] leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Bento Row */}
        <section id="capabilities" className="scroll-mt-[84px] border-t-[1.5px] border-[#111111] bg-[#E7E1D6]/40 py-16">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {[
              {
                title: 'Collaborative Plans',
                delay: '[--d:0ms]',
                desc: 'Adjust angle priorities, narrow regions or dates, and approve the exact outline before synthesis runs.',
                tone: 'theme-card',
              },
              {
                title: 'Grounded Web Search',
                delay: '[--d:70ms]',
                desc: 'Live web search and URL reading pull current evidence directly into structured briefs with clickable links.',
                tone: 'theme-card-sand',
              },
              {
                title: 'Follow-Up Questions',
                delay: '[--d:140ms]',
                desc: 'Dig deeper into any table, number, or section right below the report without losing context or restarting.',
                tone: 'theme-card',
              },
              {
                title: 'Personal Cloud Library',
                delay: '[--d:210ms]',
                desc: 'Sign in with Google to sync pinned briefs, search history, and full Markdown reports privately across devices.',
                tone: 'theme-card-sand',
              },
            ].map((cap) => (
              <div key={cap.title} className={`scroll-reveal ${cap.delay}`}>
                <div className={`group ${cap.tone} hover-lift h-full p-6 flex flex-col justify-between gap-4`}>
                  <SparkDiamond className="spark-hover w-4 h-4" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-medium tracking-tight">{cap.title}</h3>
                    <p className="text-[13.5px] text-[#5C574E] leading-relaxed">{cap.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="scroll-reveal px-4 sm:px-6 py-8 bg-[#E7E1D6]/40">
        <div className="max-w-[1280px] mx-auto bg-[#E7E1D6] border-[1.5px] border-[#111111] rounded-[24px] sm:rounded-full px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
          <span className="group inline-flex items-center gap-2 font-display font-semibold text-[#111111]">
            <BrandMark className="w-5 h-5" />
            Proofdesk
          </span>
          <p className="font-display text-[13.5px] font-medium tracking-normal text-[#111111] whitespace-nowrap">
            Made by <span className="font-semibold">Nirmalya</span> with{' '}
            <span role="img" aria-label="love">
              ❤️
            </span>
          </p>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="theme-btn bg-[#F4F899] hover:bg-[#EDF374] text-[#111111] text-xs font-semibold px-5 py-2 cursor-pointer"
          >
            Open Workspace
          </button>
        </div>
      </footer>
    </div>
  );
}
