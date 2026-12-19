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
  X,
} from "lucide-react";
import { DOC_PAGES, type DocPage } from "./docsRegistry";
import { CampusCloudLogoMark } from "../public/PublicLayout";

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
    <div className="min-h-screen bg-[#090B0C] text-[#F4F5F2] flex flex-col">
      {/* Sticky Docs Header */}
      <header className="sticky top-0 z-40 border-b border-[#303735]/80 bg-[#090B0C]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-[#303735] bg-[#111416] text-[#F4F5F2]"
              aria-label="Toggle docs sidebar"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link to="/" className="flex items-center gap-2 text-sm text-[#F4F5F2] hover:text-[#B9F4D5]">
              <CampusCloudLogoMark className="w-7 h-5" />
              <span className="font-display font-bold tracking-[0.06em] hidden sm:inline">
                CAMPUS CLOUD
              </span>
            </Link>
            <span className="text-[#303735]">/</span>
            <Link
              to="/docs"
              className="text-xs font-mono uppercase tracking-wider text-[#B9F4D5] flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Docs
            </Link>
          </div>

          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#727B77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search docs... (press /)"
              className="w-full pl-9 pr-3 py-2 rounded-full border border-[#303735] bg-[#111416] text-sm text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5]"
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

          <div className="hidden sm:flex items-center gap-2 text-xs shrink-0">
            <Link
              to="/download"
              className="px-3.5 py-2 rounded-full border border-[#303735] bg-[#111416] text-[#F4F5F2] hover:border-[#B9F4D5] transition-colors"
            >
              Download
            </Link>
            <Link
              to="/online/dashboard"
              className="px-3.5 py-2 rounded-full bg-[#B9F4D5] text-[#090B0C] font-semibold hover:bg-[#80DDB7] transition-colors"
            >
              Online
            </Link>
          </div>
        </div>
      </header>

      {/* Main 3-Column Docs Layout */}
      <div className="mx-auto max-w-7xl w-full flex-1 px-4 sm:px-6 lg:px-8 py-8 grid lg:grid-cols-12 gap-8">
        {/* Left Navigation */}
        <aside className={`lg:col-span-3 ${mobileNavOpen ? "block" : "hidden lg:block"}`}>
          <div className="sticky top-24 space-y-6 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#727B77] hover:text-[#B9F4D5]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>

            {groupedPages.map(([category, pages]) => (
              <div key={category} className="space-y-1.5">
                <div className="px-3 text-[10px] font-mono uppercase tracking-widest text-[#727B77]">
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
                        `block px-3 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? "bg-[#191D20] text-[#B9F4D5] border border-[#303735] font-medium"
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
        <article className="lg:col-span-6 space-y-8 min-w-0">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-1.5 text-xs font-mono text-[#727B77]" aria-label="Breadcrumb">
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

          <div className="space-y-10">
            {currentPage.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
                <h2 className="font-display text-xl font-semibold text-[#F4F5F2]">
                  {section.title}
                </h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-sm sm:text-[15px] text-[#A4AAA7] leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.code && (
                  <CodeBlock label={section.code.label} content={section.code.content} />
                )}
              </section>
            ))}
          </div>

          {/* Previous / Next Navigation */}
          <div className="pt-8 mt-8 border-t border-[#303735] grid sm:grid-cols-2 gap-4">
            {prevPage ? (
              <Link
                to={prevPage.path}
                className="p-4 rounded-xl border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] transition-colors space-y-1"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#727B77] inline-flex items-center gap-1">
                  <ArrowLeft className="w-3 h-3" /> Previous
                </div>
                <div className="text-sm font-medium text-[#F4F5F2]">{prevPage.title}</div>
              </Link>
            ) : (
              <div />
            )}

            {nextPage && (
              <Link
                to={nextPage.path}
                className="p-4 rounded-xl border border-[#303735] bg-[#111416] hover:border-[#B9F4D5] transition-colors text-right space-y-1"
              >
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#727B77] inline-flex items-center gap-1 justify-end w-full">
                  Next <ArrowRight className="w-3 h-3" />
                </div>
                <div className="text-sm font-medium text-[#F4F5F2]">{nextPage.title}</div>
              </Link>
            )}
          </div>
        </article>

        {/* Right TOC */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 p-5 rounded-xl border border-[#303735] bg-[#111416] space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#727B77]">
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
    </div>
  );
}
