import { useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowRight, Menu, Sparkles, X } from "lucide-react";
import { ScrollProgressBar } from "./ScrollMotion";
import { DeveloperCredit } from "./DeveloperCredit";

interface PublicLayoutProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/features", label: "Features", end: false },
  { to: "/docs", label: "Documentation", end: false },
  { to: "/changelog", label: "Changelog", end: false },
  { to: "/about", label: "About", end: false },
];

export function CampusCloudLogoMark({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse
        cx="24"
        cy="18"
        rx="21.5"
        ry="7.2"
        transform="rotate(-17 24 18)"
        stroke="#80DDB7"
        strokeWidth="1.2"
        strokeOpacity="0.6"
      />
      <path
        d="M12.5 25.5C8.9 25.5 6 22.7 6 19.2C6 16.1 8.3 13.5 11.3 13C11.9 8.2 16 4.5 21 4.5C25.7 4.5 29.7 7.8 30.7 12.2C34.2 12.6 37 15.6 37 19.2C37 22.7 34.1 25.5 30.5 25.5H28.5L23.5 19.2C22.4 17.8 20.6 17.8 19.5 19.2L14.5 25.5H12.5Z"
        stroke="#B9F4D5"
        strokeWidth="2.3"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="#111416"
      />
      <rect x="17.5" y="20.2" width="8.5" height="2" rx="0.8" fill="#80DDB7" />
      <rect x="17.5" y="23" width="8.5" height="2" rx="0.8" fill="#80DDB7" fillOpacity="0.8" />
      <rect x="17.5" y="25.8" width="8.5" height="2" rx="0.8" fill="#80DDB7" fillOpacity="0.6" />
      <circle cx="24.5" cy="21.2" r="0.6" fill="#F4F5F2" />
      <circle cx="24.5" cy="24" r="0.6" fill="#F4F5F2" />
      <circle cx="24.5" cy="26.8" r="0.6" fill="#F4F5F2" />
      <path
        d="M39.5 5.2L40.1 7.2L42.1 7.8L40.1 8.4L39.5 10.4L38.9 8.4L36.9 7.8L38.9 7.2L39.5 5.2Z"
        fill="#B9F4D5"
      />
    </svg>
  );
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#07090A] text-[#F4F5F2] flex flex-col selection:bg-[#B9F4D5]/25 selection:text-[#F4F5F2] overflow-x-hidden">
      <ScrollProgressBar />
      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#303735]/70 bg-[#07090A]/80 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
              <CampusCloudLogoMark className="w-8 h-6" />
            </div>
            <div className="leading-none">
              <span className="block font-display text-sm sm:text-[15px] font-bold tracking-[0.08em] text-[#F4F5F2] group-hover:text-[#B9F4D5] transition-colors">
                CAMPUS CLOUD
              </span>
              <span className="block font-mono text-[9px] tracking-[0.2em] text-[#80DDB7]/80 uppercase mt-0.5">
                ONLINE STUDIO
              </span>
            </div>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1 p-1 rounded-full border border-[#303735]/80 bg-[#0F1214]/90"
            aria-label="Primary"
          >
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative px-4 py-1.5 rounded-full text-xs sm:text-[13px] transition-all duration-200 ${
                    isActive
                      ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/40 font-semibold shadow-[0_0_18px_-6px_rgba(185,244,213,0.45)]"
                      : "text-[#A4AAA7] border border-transparent hover:text-[#F4F5F2] hover:bg-[#191D20]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              to="/online/dashboard"
              className="lp-btn-shine px-4 py-2 rounded-full bg-[#B9F4D5] text-[#07090A] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-[0_0_24px_-8px_rgba(185,244,213,0.65)]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Launch Studio
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-[#303735] bg-[#111416] text-[#F4F5F2] active:scale-95 transition-transform"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#303735] bg-[#0D1012]/98 backdrop-blur-xl px-4 py-4 space-y-1.5 lp-reveal">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-4 py-2.5 rounded-xl text-sm transition-all ${
                    isActive
                      ? "bg-[#162922] text-[#B9F4D5] border border-[#80DDB7]/40 font-semibold"
                      : "text-[#A4AAA7] hover:text-[#F4F5F2] hover:bg-[#191D20] border border-transparent"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-[#303735]">
              <Link
                to="/online/dashboard"
                onClick={() => setMobileOpen(false)}
                className="lp-btn-shine w-full text-center px-4 py-3 rounded-full bg-[#B9F4D5] text-[#07090A] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Launch Online Studio
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Modern Online-Only Footer */}
      <footer className="relative border-t border-[#303735]/80 bg-[#07090A] overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-40 rounded-full bg-[#80DDB7]/10 blur-[80px]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
            <div className="col-span-2 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5 group">
                <CampusCloudLogoMark className="w-7 h-5 transition-transform duration-300 group-hover:scale-110" />
                <span className="font-display text-sm font-bold tracking-[0.08em] text-[#F4F5F2]">
                  CAMPUS CLOUD
                </span>
              </Link>
              <p className="text-sm text-[#A4AAA7] max-w-sm leading-relaxed">
                All-in-one browser cloud studio. Code together in real time, sketch
                architectures live, connect PostgreSQL, build Pitch Decks, record
                Launch Reels, and deploy instantly — zero installs, ₹0 forever.
              </p>
              <Link
                to="/online/dashboard"
                className="lp-btn-shine inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#80DDB7]/40 bg-[#162922]/60 text-xs font-mono text-[#B9F4D5] hover:bg-[#B9F4D5] hover:text-[#07090A]"
              >
                <span className="w-2 h-2 rounded-full bg-[#B9F4D5] animate-pulse" />
                Open Online Studio
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div>
              <h3 className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#727B77] mb-3.5">
                Platform
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A4AAA7]">
                <li>
                  <Link to="/online/dashboard" className="hover:text-[#B9F4D5] transition-colors">
                    Online Studio
                  </Link>
                </li>
                <li>
                  <Link to="/online/pitch-deck" className="hover:text-[#B9F4D5] transition-colors">
                    Pitch Deck Studio
                  </Link>
                </li>
                <li>
                  <Link to="/features" className="hover:text-[#B9F4D5] transition-colors">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/changelog" className="hover:text-[#B9F4D5] transition-colors">
                    Changelog
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#727B77] mb-3.5">
                Resources
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A4AAA7]">
                <li>
                  <Link to="/docs" className="hover:text-[#B9F4D5] transition-colors">
                    Documentation
                  </Link>
                </li>
                <li>
                  <Link to="/docs/getting-started" className="hover:text-[#B9F4D5] transition-colors">
                    Getting Started
                  </Link>
                </li>
                <li>
                  <Link to="/docs/online/studio" className="hover:text-[#B9F4D5] transition-colors">
                    Web Studio Guide
                  </Link>
                </li>
                <li>
                  <Link to="/docs/faq" className="hover:text-[#B9F4D5] transition-colors">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#727B77] mb-3.5">
                Project
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A4AAA7]">
                <li>
                  <Link to="/about" className="hover:text-[#B9F4D5] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/online" className="hover:text-[#B9F4D5] transition-colors">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[#B9F4D5] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#B9F4D5] transition-colors">
                    Terms of Use
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#303735]/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#727B77]">
            <DeveloperCredit />
            <span className="font-mono text-[#80DDB7]">
              100% Online · Real-Time · Zero Installs
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
