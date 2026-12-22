import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Menu,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { DOC_PAGES, type DocPage } from "./docsRegistry";
import { CampusCloudLogoMark } from "../public/PublicLayout";
import { ScrollProgressBar, ScrollReveal } from "../public/ScrollMotion";
import { DeveloperCredit } from "../public/DeveloperCredit";

function CodeBlock({ label, content }: { label: string; content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-4 rounded-xl border border-[#303735] bg-[#111416] overflow-hidden">
      <div className="px-4 py-2 border-b border-[#303735] bg-[#191D20] flex items-center justify-between text-xs font-mono text-[#A4AAA7]">
        <span>{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#B9F4D5]" />
              <span className="text-[#B9F4D5]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-[#F4F5F2] overflow-x-auto leading-relaxed">
        {content}
      </pre>
    </div>
  );
}

export function DocsLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const currentIndex = useMemo(() => {
    const idx = DOC_PAGES.findIndex((p) => p.path === location.pathname);
    return idx >= 0 ? idx : 0;
  }, [location.pathname]);

  const currentPage: DocPage = DOC_PAGES[currentIndex];
  const prevPage = currentIndex > 0 ? DOC_PAGES[currentIndex - 1] : null;
  const nextPage = currentIndex < DOC_PAGES.length - 1 ? DOC_PAGES[currentIndex + 1] : null;

  const groupedPages = useMemo(() => {
    const map = new Map<string, DocPage[]>();
    for (const p of DOC_PAGES) {
      const list = map.get(p.category) ?? [];
      list.push(p);
      map.set(p.category, list);
    }
    return Array.from(map.entries());
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setQuery("");
        setMobileNavOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: { page: DocPage; sectionId: string; sectionTitle: string; snippet: string }[] = [];
    for (const page of DOC_PAGES) {
      for (const sec of page.sections) {
        const hay = `${page.title} ${sec.title} ${sec.paragraphs.join(" ")}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            page,
            sectionId: sec.id,
            sectionTitle: sec.title,
            snippet: sec.paragraphs[0] ?? page.summary,
          });
        }
      }
    }
    return hits.slice(0, 10);
  }, [query]);

  return (
    <div className="min-h-screen bg-[#07090A] text-[#F4F5F2] flex flex-col overflow-x-hidden">
      <ScrollProgressBar />

      {/* Sticky Glass Docs Header */}
      <header className="sticky top-0 z-40 border-b border-[#303735]/80 bg-[#07090A]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-[#303735] bg-[#111416] text-[#F4F5F2] active:scale-95 transition-transform"
              aria-label="Toggle docs sidebar"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link to="/" className="flex items-center gap-2 text-sm text-[#F4F5F2] hover:text-[#B9F4D5] transition-colors">
              <CampusCloudLogoMark className="w-7 h-5" />
              <span className="font-display font-bold tracking-[0.06em] hidden sm:inline">
                CAMPUS CLOUD
              </span>
            </Link>
            <span className="text-[#303735] hidden sm:inline">/</span>
            <Link
              to="/docs"
              className="text-xs font-mono uppercase tracking-wider text-[#B9F4D5] hidden sm:flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Docs
            </Link>
          </div>

          {/* Search */}
          <div className="relative flex-1 max-w-md min-w-0">
            <Search className="w-4 h-4 text-[#727B77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search docs..."
              className="w-full pl-9 pr-3 py-2 rounded-full border border-[#303735] bg-[#111416] text-xs sm:text-sm text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5] transition-colors"
            />
            {query.trim() && (
              <div className="absolute left-0 right-0 mt-2 rounded-xl border border-[#303735] bg-[#111416] shadow-2xl overflow-hidden z-50">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-xs text-[#727B77]">
                    No matching documentation sections found.
                  </div>
                ) : (
                  <div className="divide-y divide-[#303735]/70 max-h-80 overflow-y-auto">
                    {searchResults.map((hit) => (
                      <button
                        key={`${hit.page.path}-${hit.sectionId}`}
                        type="button"
                        onClick={() => {
                          setQuery("");
                          navigate(`${hit.page.path}#${hit.sectionId}`);
                          setTimeout(() => {
                            document
                              .getElementById(hit.sectionId)
                              ?.scrollIntoView({ behavior: "smooth" });
                          }, 50);
                        }}
                        className="w-full text-left p-3 hover:bg-[#191D20] transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-mono text-[#B9F4D5]">
                          {hit.page.title} · {hit.sectionTitle}
                        </div>
                        <div className="text-xs text-[#A4AAA7] line-clamp-1 mt-0.5">
                          {hit.snippet}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs shrink-0">
            <Link
              to="/online/dashboard"
              className="lp-btn-shine px-3 sm:px-4 py-2 rounded-full bg-[#B9F4D5] text-[#07090A] font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Launch Studio</span>
              <span className="sm:hidden">Open</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main 3-Column Responsive Docs Layout */}
      <div className="mx-auto max-w-7xl w-full flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 grid lg:grid-cols-12 gap-8 relative">
        {/* Mobile Backdrop */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 top-16 bg-black/65 backdrop-blur-[2px] z-30 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        {/* Left Navigation (Overlay Drawer on Mobile) */}
        <aside
          className={`${
            mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } fixed lg:static top-16 bottom-0 left-0 w-72 lg:w-auto lg:col-span-3 bg-[#090B0C] lg:bg-transparent border-r lg:border-0 border-[#303735] p-4 lg:p-0 z-40 lg:z-auto transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-y-auto`}
        >
          <div className="lg:sticky lg:top-24 space-y-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#727B77] hover:text-[#B9F4D5] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>

            {groupedPages.map(([category, pages]) => (
              <div key={category} className="space-y-1.5">
                <div className="px-3 text-[10px] font-mono uppercase tracking-[0.16em] text-[#727B77]">
                  {category}
                </div>
                <nav className="space-y-0.5">
                  {pages.map((page) => (
                    <NavLink
                      key={page.path}
                      to={page.path}
                      end={page.path === "/docs"}
                      onClick={() => setMobileNavOpen(false)}
                      className={({ isActive }) =>
                        `block px-3 py-2 rounded-xl text-sm transition-all duration-200 ${
                          isActive
                            ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/40 font-semibold"
                            : "text-[#A4AAA7] hover:text-[#F4F5F2] hover:bg-[#111416] border border-transparent"
                        }`
                      }
                    >
                      {page.title}
                    </NavLink>
                  ))}
                </nav>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Article Column */}
        <article key={currentPage.path} className="lg:col-span-6 space-y-8 min-w-0 lp-reveal">
          {/* Breadcrumbs */}
          <nav
            className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-[#727B77]"
            aria-label="Breadcrumb"
          >
            <Link to="/docs" className="hover:text-[#B9F4D5]">
              Docs
            </Link>
            <ChevronRight className="w-3 h-3" />
            <span>{currentPage.category}</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[#F4F5F2]">{currentPage.title}</span>
          </nav>

          <header className="space-y-3 pb-6 border-b border-[#303735]">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F5F2]">
              {currentPage.title}
            </h1>
            <p className="text-sm sm:text-base text-[#A4AAA7] leading-relaxed">
              {currentPage.summary}
            </p>
          </header>

          <div className="space-y-8">
            {currentPage.sections.map((section, idx) => (
              <ScrollReveal key={section.id} delayMs={idx * 70}>
                <section
                  id={section.id}
                  className="scroll-mt-24 p-5 sm:p-6 rounded-2xl border border-[#303735]/80 bg-[#0E1214] space-y-3 hover:border-[#80DDB7]/35 transition-colors"
                >
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F5F2]">
                    {section.title}
                  </h2>
                  {section.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="text-sm sm:text-[15px] text-[#A4AAA7] leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {section.code && (
                    <CodeBlock label={section.code.label} content={section.code.content} />
                  )}
                </section>
              </ScrollReveal>
            ))}
          </div>

          {/* Previous / Next Navigation */}
          <div className="pt-8 mt-8 border-t border-[#303735] grid sm:grid-cols-2 gap-4">
            {prevPage ? (
              <Link
                to={prevPage.path}
                className="lp-card p-4 rounded-xl border border-[#303735] bg-[#111416] space-y-1"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#727B77] inline-flex items-center gap-1">
                  <ArrowLeft className="w-3 h-3" /> Previous
                </div>
                <div className="text-sm font-semibold text-[#F4F5F2]">{prevPage.title}</div>
              </Link>
            ) : (
              <div />
            )}

            {nextPage && (
              <Link
                to={nextPage.path}
                className="lp-card p-4 rounded-xl border border-[#303735] bg-[#111416] text-right space-y-1"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#727B77] inline-flex items-center gap-1 justify-end w-full">
                  Next <ArrowRight className="w-3 h-3" />
                </div>
                <div className="text-sm font-semibold text-[#F4F5F2]">{nextPage.title}</div>
              </Link>
            )}
          </div>
        </article>

        {/* Right TOC */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 p-5 rounded-2xl border border-[#303735] bg-[#101416] space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#80DDB7]">
              On this page
            </div>
            <ul className="space-y-2 text-xs">
              {currentPage.sections.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`#${sec.id}`}
                    className="text-[#A4AAA7] hover:text-[#B9F4D5] transition-colors block"
                  >
                    {sec.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Docs Footer with Sole-Developer Credit */}
      <footer className="border-t border-[#303735]/70 bg-[#07090A]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <DeveloperCredit />
          <span className="font-mono text-xs text-[#727B77]">
            CAMPUS CLOUD · Documentation
          </span>
        </div>
      </footer>
    </div>
  );
}
