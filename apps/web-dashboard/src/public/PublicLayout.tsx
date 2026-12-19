import { useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";

interface PublicLayoutProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/docs", label: "Documentation", end: false },
  { to: "/features", label: "Features", end: false },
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
      {/* Orbital ring behind */}
      <ellipse
        cx="24"
        cy="18"
        rx="21.5"
        ry="7.2"
        transform="rotate(-17 24 18)"
        stroke="#80DDB7"
        strokeWidth="1.2"
        strokeOpacity="0.55"
      />
      {/* Cloud + inner peak arch */}
      <path
        d="M12.5 25.5C8.9 25.5 6 22.7 6 19.2C6 16.1 8.3 13.5 11.3 13C11.9 8.2 16 4.5 21 4.5C25.7 4.5 29.7 7.8 30.7 12.2C34.2 12.6 37 15.6 37 19.2C37 22.7 34.1 25.5 30.5 25.5H28.5L23.5 19.2C22.4 17.8 20.6 17.8 19.5 19.2L14.5 25.5H12.5Z"
        stroke="#B9F4D5"
        strokeWidth="2.3"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="#111416"
      />
      {/* 3 stacked server rack bars inside arch */}
      <rect x="17.5" y="20.2" width="8.5" height="2" rx="0.8" fill="#80DDB7" />
      <rect x="17.5" y="23" width="8.5" height="2" rx="0.8" fill="#80DDB7" fillOpacity="0.8" />
      <rect x="17.5" y="25.8" width="8.5" height="2" rx="0.8" fill="#80DDB7" fillOpacity="0.6" />
      <circle cx="24.5" cy="21.2" r="0.6" fill="#F4F5F2" />
      <circle cx="24.5" cy="24" r="0.6" fill="#F4F5F2" />
      <circle cx="24.5" cy="26.8" r="0.6" fill="#F4F5F2" />
      {/* Orbital star glint */}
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
    <div className="min-h-screen bg-[#090B0C] text-[#F4F5F2] flex flex-col selection:bg-[#B9F4D5]/20 selection:text-[#F4F5F2]">
      {/* Sticky Minimal Graphite Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#303735]/70 bg-[#090B0C]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <CampusCloudLogoMark className="w-8 h-6" />
            <span className="font-display text-sm sm:text-[15px] font-bold tracking-[0.06em] text-[#F4F5F2]">
              CAMPUS CLOUD
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 h-full" aria-label="Primary">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative h-full px-4 flex items-center text-sm transition-colors ${
                    isActive
                      ? "text-[#F4F5F2] font-medium"
                      : "text-[#A4AAA7] hover:text-[#F4F5F2]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#B9F4D5]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/online/dashboard"
              className="px-4 py-2 rounded-full border border-[#303735] bg-[#111416] text-sm font-medium text-[#F4F5F2] hover:border-[#B9F4D5] hover:text-[#B9F4D5] transition-colors inline-flex items-center gap-1.5"
            >
              Get Started
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-[#303735] bg-[#111416] text-[#F4F5F2]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#303735] bg-[#111416] px-4 py-4 space-y-1.5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3.5 py-2.5 rounded-lg text-sm ${
                    isActive
                      ? "bg-[#191D20] text-[#B9F4D5] border border-[#303735] font-medium"
                      : "text-[#A4AAA7] hover:text-[#F4F5F2] hover:bg-[#191D20]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-[#303735] flex flex-col gap-2">
              <Link
                to="/online/dashboard"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-4 py-2.5 rounded-full bg-[#B9F4D5] text-[#090B0C] text-sm font-semibold"
              >
                Use Online Edition
              </Link>
              <Link
                to="/download"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center px-4 py-2.5 rounded-full border border-[#303735] bg-[#090B0C] text-[#A4AAA7] text-sm font-medium"
              >
                Desktop Edition · Coming Soon
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Graphite Footer */}
      <footer className="border-t border-[#303735]/80 bg-[#090B0C]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
            <div className="col-span-2 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <CampusCloudLogoMark className="w-7 h-5" />
                <span className="font-display text-sm font-bold tracking-[0.06em] text-[#F4F5F2]">
                  CAMPUS CLOUD
                </span>
              </Link>
              <p className="text-sm text-[#A4AAA7] max-w-sm leading-relaxed">
                Your PC. Your Cloud. Your Infrastructure. Build, run, manage and
                deploy applications with infrastructure you control — locally or
                online.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#727B77] mb-3.5">
                Product
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A4AAA7]">
                <li>
                  <Link to="/desktop" className="hover:text-[#B9F4D5] transition-colors">
                    Desktop Edition
                  </Link>
                </li>
                <li>
                  <Link to="/online" className="hover:text-[#B9F4D5] transition-colors">
                    Online Edition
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
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#727B77] mb-3.5">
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
                  <Link to="/docs/faq" className="hover:text-[#B9F4D5] transition-colors">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link to="/docs/troubleshooting" className="hover:text-[#B9F4D5] transition-colors">
                    Troubleshooting
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#727B77] mb-3.5">
                Project &amp; Legal
              </h3>
              <ul className="space-y-2.5 text-sm text-[#A4AAA7]">
                <li>
                  <Link to="/about" className="hover:text-[#B9F4D5] transition-colors">
                    About
                  </Link>
                </li>
                <li>
                  <Link to="/download" className="hover:text-[#B9F4D5] transition-colors">
                    Download
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-[#B9F4D5] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#B9F4D5] transition-colors">
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#303735]/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#727B77]">
            <span>CAMPUS CLOUD — Local-first developer infrastructure ecosystem.</span>
            <span className="font-mono text-[#A4AAA7]">
              Desktop OS · Online Studio · Documentation
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
