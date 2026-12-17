import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Menu,
  Search,
  Terminal,
  X,
} from "lucide-react";
import { DOC_PAGES, type DocPage } from "./docsRegistry";

function CodeBlock({ label, content }: { label: string; content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-4 rounded-xl border border-white/10 bg-[#0b0b0f] overflow-hidden">
      <div className="px-4 py-2 border-b border-white/8 flex items-center justify-between text-xs font-mono text-zinc-400">
        <span>{label}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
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

  const currentPage: DocPage = useMemo(() => {
    return (
      DOC_PAGES.find((p) => p.path === location.pathname) ?? DOC_PAGES[0]
    );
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
    return hits.slice(0, 8);
  }, [query]);

  return (
    <div className="min-h-screen bg-[#070709] text-[#f5f3ee] flex flex-col">
      {/* Sticky Docs Header */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#070709]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-white/10 text-zinc-300"
              aria-label="Toggle docs sidebar"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <Link to="/" className="flex items-center gap-2 text-sm text-zinc-300 hover:text-white">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="font-display font-semibold tracking-wider">
                CAMPUS CLOUD
              </span>
            </Link>
            <span className="text-zinc-600">/</span>
            <Link
              to="/docs"
              className="text-xs font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Docs
            </Link>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentation... (press /)"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-white/10 bg-[#0d0d12] text-sm text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50"
            />
            {query.trim() && (
              <div className="absolute left-0 right-0 mt-2 rounded-xl border border-white/12 bg-[#0e0e14] shadow-2xl overflow-hidden z-50">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-xs text-zinc-500">
                    No matching documentation sections found.
                  </div>
                ) : (
                  <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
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
                        className="w-full text-left p-3 hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-mono text-emerald-400">
                          {hit.page.title} · {hit.sectionTitle}
                        </div>
                        <div className="text-xs text-zinc-400 line-clamp-1 mt-0.5">
                          {hit.snippet}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs">
            <Link
              to="/desktop/app"
              className="px-3 py-1.5 rounded-lg border border-white/10 text-zinc-300 hover:text-white transition-colors"
            >
              Desktop
            </Link>
            <Link
              to="/online/dashboard"
              className="px-3 py-1.5 rounded-lg bg-emerald-400 text-zinc-950 font-medium hover:bg-emerald-300 transition-colors"
            >
              Online
            </Link>
          </div>
        </div>
      </header>

      {/* Main 3-column Docs Layout */}
      <div className="mx-auto max-w-7xl w-full flex-1 px-4 sm:px-6 lg:px-8 py-8 grid lg:grid-cols-12 gap-8">
        {/* Left Sidebar */}
        <aside
          className={`lg:col-span-3 ${
            mobileNavOpen ? "block" : "hidden lg:block"
          }`}
        >
          <div className="sticky top-24 space-y-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Product Home
            </Link>

            <nav className="space-y-1.5">
              {DOC_PAGES.map((page) => (
                <NavLink
                  key={page.path}
                  to={page.path}
                  end={page.path === "/docs"}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2 rounded-lg text-sm transition-colors ${
                      isActive
                        ? "bg-emerald-400/10 text-emerald-300 border border-emerald-400/25 font-medium"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    }`
                  }
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    {page.category}
                  </div>
                  <div>{page.title}</div>
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        {/* Center Prose Column */}
        <article className="lg:col-span-6 max-w-none space-y-8">
          <header className="space-y-3 pb-6 border-b border-white/8">
            <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
              {currentPage.category}
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
              {currentPage.title}
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
              {currentPage.summary}
            </p>
          </header>

          <div className="space-y-10">
            {currentPage.sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
                <h2 className="font-display text-xl font-medium text-[#f5f3ee]">
                  {section.title}
                </h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.code && (
                  <CodeBlock label={section.code.label} content={section.code.content} />
                )}
              </section>
            ))}
          </div>
        </article>

        {/* Right TOC */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 p-4 rounded-xl border border-white/8 bg-[#0b0b0f] space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              On this page
            </div>
            <ul className="space-y-2 text-xs">
              {currentPage.sections.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`#${sec.id}`}
                    className="text-zinc-400 hover:text-emerald-300 transition-colors block"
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

