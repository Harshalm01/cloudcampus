import { useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowUpRight, Menu, Terminal, X } from "lucide-react";

interface PublicLayoutProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { to: "/features", label: "Features" },
  { to: "/desktop", label: "Desktop" },
  { to: "/online", label: "Online" },
  { to: "/docs", label: "Docs" },
  { to: "/about", label: "About" },
];

export function PublicLayout({ children }: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#070709] text-[#f5f3ee] flex flex-col selection:bg-emerald-400/20 selection:text-emerald-200">
      {/* Top Editorial Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#070709]/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="h-8 w-8 rounded-lg border border-white/15 bg-[#121216] flex items-center justify-center group-hover:border-emerald-400/50 transition-colors">
              <Terminal className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-display text-sm font-semibold tracking-wider text-[#f5f3ee]">
                CAMPUS CLOUD
              </span>
              <span className="text-[10px] font-mono text-zinc-500 tracking-wide">
                ECOSYSTEM
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-lg text-sm transition-colors ${
                    isActive
                      ? "text-[#f5f3ee] bg-white/8 font-medium"
                      : "text-zinc-400 hover:text-[#f5f3ee] hover:bg-white/4"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              to="/download"
              className="px-3.5 py-1.5 rounded-lg text-sm text-zinc-300 border border-white/10 hover:border-white/25 hover:text-white transition-colors"
            >
              Download
            </Link>
            <Link
              to="/online/dashboard"
              className="px-3.5 py-1.5 rounded-lg text-sm font-medium bg-emerald-400 text-zinc-950 hover:bg-emerald-300 transition-colors inline-flex items-center gap-1.5"
            >
              Start Online
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-white/10 text-zinc-300 hover:text-white"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/8 bg-[#0b0b0f] px-4 py-4 space-y-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded-lg text-sm ${
                    isActive
                      ? "bg-white/10 text-white font-medium"
                      : "text-zinc-400 hover:text-white hover:bg-white/5"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 border-t border-white/8 flex flex-col gap-2">
              <Link
                to="/download"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-3.5 py-2 rounded-lg text-sm border border-white/12 text-zinc-200"
              >
                Download Desktop
              </Link>
              <Link
                to="/online/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-3.5 py-2 rounded-lg text-sm font-medium bg-emerald-400 text-zinc-950"
              >
                Start Online
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-white/8 bg-[#09090d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
            <div className="col-span-2">
              <div className="flex items-center gap-2 mb-3">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-display text-sm font-semibold tracking-wider">
                  CAMPUS CLOUD
                </span>
              </div>
              <p className="text-sm text-zinc-400 max-w-sm leading-relaxed">
                Your PC. Your Cloud. Your Infrastructure. A local-first developer
                cloud OS and browser-native IDE built on open-source tooling.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-3">
                Editions
              </h3>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li>
                  <Link to="/desktop" className="hover:text-white transition-colors">
                    Desktop Edition
                  </Link>
                </li>
                <li>
                  <Link to="/online" className="hover:text-white transition-colors">
                    Online Edition
                  </Link>
                </li>
                <li>
                  <Link to="/desktop/app" className="hover:text-white transition-colors">
                    Open Desktop App
                  </Link>
                </li>
                <li>
                  <Link to="/download" className="hover:text-white transition-colors">
                    Download & Setup
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-3">
                Resources
              </h3>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li>
                  <Link to="/docs" className="hover:text-white transition-colors">
                    Documentation
                  </Link>
                </li>
                <li>
                  <Link
                    to="/docs/getting-started"
                    className="hover:text-white transition-colors"
                  >
                    Getting Started
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-white transition-colors">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/changelog" className="hover:text-white transition-colors">
                    Changelog
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-3">
                Company & Legal
              </h3>
              <ul className="space-y-2 text-sm text-zinc-400">
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-white transition-colors">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-white transition-colors">
                    Terms
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
            <span>CAMPUS CLOUD — Open-source, local-first developer infrastructure.</span>
            <span className="font-mono">Desktop OS · Online IDE · Docs</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

