import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  GitBranch,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CampusCloudLogoMark } from "../public/PublicLayout";
import { setStoredToken } from "../lib/api";
import { webApi } from "./services/webApi";

interface WebAuthGateProps {
  onAuthenticated: (username: string) => void;
  onBackHome?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (res: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

export function WebAuthGate({ onAuthenticated, onBackHome }: WebAuthGateProps) {
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleHint, setGoogleHint] = useState<string | null>(null);

  const [step, setStep] = useState<"email" | "otp" | "verified">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [shakeOtp, setShakeOtp] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [otpChallenge, setOtpChallenge] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tokenClientRef = useRef<{ requestAccessToken: (opts?: { prompt?: string }) => void } | null>(null);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const otpCode = digits.join("");

  useEffect(() => {
    let cancelled = false;
    webApi
      .authConfig()
      .then((cfg) => {
        if (cancelled) return;
        if (cfg.google_enabled && cfg.google_client_id) {
          setGoogleClientId(cfg.google_client_id);
        }
      })
      .catch(() => {
        // ignore if config endpoint unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  useEffect(() => {
    if (!googleClientId) return;

    const initOAuth = () => {
      if (!window.google?.accounts?.oauth2) return;
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid email profile",
        prompt: "select_account",
        callback: async (resp) => {
          if (resp.error || !resp.access_token) return;
          setError(null);
          setBusy(true);
          try {
            const auth = await webApi.googleSignIn("", resp.access_token);
            setStoredToken(auth.token);
            setStep("verified");
            window.setTimeout(() => onAuthenticated(auth.username), 480);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google Sign-In failed.");
          } finally {
            setBusy(false);
          }
        },
      });
      setGoogleReady(true);
    };

    if (window.google?.accounts?.oauth2) {
      initOAuth();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener("load", initOAuth);
      return () => existing.removeEventListener("load", initOAuth);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initOAuth;
    document.head.appendChild(script);
  }, [googleClientId, onAuthenticated]);

  const submitOtpCode = useCallback(
    async (codeToVerify: string) => {
      if (codeToVerify.length !== 6 || busy) return;
      setError(null);
      setBusy(true);
      try {
        const res = await webApi.verifyOtp(email.trim(), codeToVerify, otpChallenge);
        setStoredToken(res.token);
        setStep("verified");
        window.setTimeout(() => onAuthenticated(res.username), 500);
      } catch (err) {
        setShakeOtp(true);
        window.setTimeout(() => setShakeOtp(false), 380);
        setError(err instanceof Error ? err.message : "Invalid or expired OTP.");
      } finally {
        setBusy(false);
      }
    },
    [busy, email, onAuthenticated, otpChallenge]
  );

  async function requestOtpCode() {
    setError(null);
    setDevOtp(null);
    setOtpChallenge(null);
    setBusy(true);
    try {
      const res = await webApi.requestOtp(email.trim());
      if (res.delivery === "local_dev" && res.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      if (res.challenge) {
        setOtpChallenge(res.challenge);
      }
      setDigits(["", "", "", "", "", ""]);
      setStep("otp");
      setResendIn(45);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    await requestOtpCode();
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    await submitOtpCode(otpCode);
  }

  function handleDigitChange(idx: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setDigits(next);
      const focusIdx = Math.min(chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      if (chars.length === 6) {
        submitOtpCode(next.join(""));
      }
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === 6) {
      submitOtpCode(joined);
    }
  }

  function handleDigitKeyDown(idx: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  }

  function handleDigitPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    pasted.split("").forEach((c, i) => {
      next[i] = c;
    });
    setDigits(next);
    otpRefs.current[Math.min(pasted.length - 1, 5)]?.focus();
    if (pasted.length === 6) {
      submitOtpCode(pasted);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#090B0C] text-[#F4F5F2] grid grid-cols-1 lg:grid-cols-12 relative overflow-hidden">
      {/* Animated Architectural Grid Background */}
      <div className="absolute inset-0 cc-auth-grid opacity-60 pointer-events-none" />

      {/* Left Column — Full-Screen Brand Showcase */}
      <div className="lg:col-span-7 relative flex flex-col justify-between p-8 sm:p-12 xl:p-16 border-b lg:border-b-0 lg:border-r border-[#303735]/80">
        {/* Top Bar */}
        <div className="flex items-center justify-between cc-auth-enter">
          <div className="flex items-center gap-3.5">
            <CampusCloudLogoMark className="w-12 h-9 cc-orbit-float" />
            <div>
              <div className="font-display text-lg font-bold tracking-[0.08em] text-[#F4F5F2]">
                CAMPUS CLOUD
              </div>
              <div className="font-mono text-[11px] text-[#80DDB7] uppercase tracking-[0.2em]">
                Online Ecosystem
              </div>
            </div>
          </div>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="h-10 px-4 rounded-full border border-[#303735] bg-[#111416] text-sm font-medium text-[#A4AAA7] hover:text-[#F4F5F2] hover:border-[#B9F4D5] transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </button>
          )}
        </div>

        {/* Center Hero Headline + Animated Orbital Core */}
        <div className="my-12 lg:my-0 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-10">
          <div className="max-w-xl space-y-6">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#162922] border border-[#80DDB7]/35 font-mono text-xs uppercase tracking-widest text-[#B9F4D5] cc-auth-enter cc-auth-delay-1">
              <Sparkles className="w-3.5 h-3.5" />
              Persistent Cloud Workspaces
            </span>

            <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.05] text-[#F4F5F2] cc-auth-enter cc-auth-delay-2">
              Code. Build.{" "}
              <span className="text-[#B9F4D5]">Deploy.</span>
              <br />
              From Anywhere.
            </h1>

            <p className="text-base sm:text-lg text-[#A4AAA7] leading-relaxed max-w-lg cc-auth-enter cc-auth-delay-3">
              Sign in to unlock your personal Web Studio, saved GitHub &amp; Vercel
              integrations, and one-click public deployments. Every file and token
              stays tied to your account.
            </p>
          </div>

          {/* Animated Orbital Visual */}
          <div className="hidden sm:flex relative w-64 h-64 xl:w-72 xl:h-72 shrink-0 items-center justify-center cc-auth-enter cc-auth-delay-3">
            {/* Pulsing Radar Ring */}
            <div className="absolute inset-4 rounded-full border border-[#80DDB7]/30 cc-auth-pulse-ring" />
            {/* Outer Spinning Dashed Ring */}
            <div className="absolute inset-0 rounded-full border border-dashed border-[#303735] cc-auth-spin" />
            {/* Inner Counter-Spinning Ring */}
            <div className="absolute inset-8 rounded-full border border-[#80DDB7]/35 border-t-[#B9F4D5] cc-auth-spin-rev" />

            {/* Core Logo Badge */}
            <div className="relative z-10 w-24 h-24 rounded-3xl bg-[#111416] border border-[#80DDB7]/50 flex items-center justify-center shadow-2xl cc-orbit-float">
              <CampusCloudLogoMark className="w-16 h-12" />
            </div>

            {/* Orbiting Feature Pills */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#111416] border border-[#303735] font-mono text-[11px] text-[#B9F4D5] inline-flex items-center gap-1.5 shadow-lg">
              <Code2 className="w-3.5 h-3.5" /> Studio
            </div>
            <div className="absolute bottom-3 -left-3 px-3 py-1 rounded-full bg-[#111416] border border-[#303735] font-mono text-[11px] text-[#F4F5F2] inline-flex items-center gap-1.5 shadow-lg">
              <GitBranch className="w-3.5 h-3.5 text-[#80DDB7]" /> GitHub
            </div>
            <div className="absolute bottom-3 -right-3 px-3 py-1 rounded-full bg-[#111416] border border-[#303735] font-mono text-[11px] text-[#F4F5F2] inline-flex items-center gap-1.5 shadow-lg">
              <Rocket className="w-3.5 h-3.5 text-[#80DDB7]" /> Deploy
            </div>
          </div>
        </div>

        {/* Bottom Capability Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 cc-auth-enter cc-auth-delay-4">
          {[
            { icon: Code2, title: "Cloud Web Studio", desc: "Monaco IDE with live preview & autosave" },
            { icon: GitBranch, title: "GitHub Integration", desc: "Import repos, branch, commit & push" },
            { icon: Lock, title: "Encrypted Tokens", desc: "Saved safely across every session" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-4 rounded-2xl border border-[#303735] bg-[#111416] hover:border-[#80DDB7]/50 transition-colors"
              >
                <Icon className="w-5 h-5 text-[#B9F4D5] mb-2.5" />
                <div className="text-sm font-semibold text-[#F4F5F2]">{item.title}</div>
                <div className="text-xs text-[#727B77] mt-1">{item.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column — Full-Height Interactive Auth Panel */}
      <div className="lg:col-span-5 relative bg-[#0D1012] flex items-center justify-center p-8 sm:p-12 xl:p-16">
        <div className="w-full max-w-md space-y-8 cc-auth-enter cc-auth-delay-2">
          {step === "verified" ? (
            <div className="py-16 text-center space-y-5 animate-view-enter">
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-3xl border border-[#80DDB7]/50 cc-auth-pulse-ring" />
                <div className="w-20 h-20 rounded-3xl bg-[#162922] border-2 border-[#B9F4D5] flex items-center justify-center cc-otp-filled">
                  <CheckCircle2 className="w-10 h-10 text-[#B9F4D5]" />
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-3xl font-bold text-[#F4F5F2]">
                  Identity Verified
                </h2>
                <p className="text-base text-[#A4AAA7]">
                  Opening your Cloud Studio workspace...
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#80DDB7]">
                  <span className="w-2 h-2 rounded-full bg-[#B9F4D5] animate-pulse" />
                  Cloud Auth
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F5F2]">
                  {step === "email" ? "Sign in" : "Check your email"}
                </h2>
                <p className="text-sm sm:text-base text-[#A4AAA7] leading-relaxed">
                  {step === "email"
                    ? "Continue with Google or a 6-digit Email OTP to access your saved projects and integrations."
                    : "Enter the 6-digit verification code we dispatched to unlock your account."}
                </p>
              </div>

              {/* One-Click Google Sign-In */}
              {step === "email" && (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!googleClientId) {
                        setGoogleHint(
                          "Google One-Click requires CAMPUSCLOUD_GOOGLE_CLIENT_ID to be configured on the server. Use Email OTP below."
                        );
                        return;
                      }
                      if (!tokenClientRef.current) {
                        setGoogleHint("Google Sign-In is still loading — please try again in a second.");
                        return;
                      }
                      setError(null);
                      setGoogleHint(null);
                      tokenClientRef.current.requestAccessToken({ prompt: "select_account" });
                    }}
                    className="w-full h-14 px-6 rounded-full border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] hover:bg-[#22272A] active:scale-[0.99] transition-all flex items-center justify-center gap-3 text-base font-semibold text-[#F4F5F2] cursor-pointer disabled:opacity-60"
                  >
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    {googleClientId && !googleReady ? "Loading Google..." : "Continue with Google"}
                  </button>
                  {googleHint && (
                    <div className="p-3.5 rounded-xl bg-[#191D20] border border-[#303735] text-xs text-[#A4AAA7] leading-relaxed">
                      {googleHint}
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-3 text-xs font-mono text-[#727B77]">
                    <div className="flex-1 h-px bg-[#303735]" />
                    <span>OR EMAIL OTP</span>
                    <div className="flex-1 h-px bg-[#303735]" />
                  </div>
                </div>
              )}

              {/* Email OTP Step */}
              {step === "email" ? (
                <form key="step-email" onSubmit={handleRequestOtp} className="space-y-5 animate-view-enter">
                  <div className="space-y-2">
                    <label className="block text-xs font-mono uppercase tracking-widest text-[#A4AAA7]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-5 h-5 text-[#727B77] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-14 pl-12 pr-4 rounded-2xl bg-[#090B0C] border border-[#303735] text-base text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5] transition-all"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-4 rounded-2xl bg-[#1F1215] border border-[#5B212A] text-sm text-[#FCA5A5]">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !email.trim()}
                    className="w-full h-14 px-6 rounded-full bg-[#B9F4D5] text-[#090B0C] text-base font-bold hover:bg-[#80DDB7] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-5 h-5" />
                    )}
                    {busy ? "Dispatching OTP..." : "Send 6-Digit OTP"}
                  </button>
                </form>
              ) : (
                <form key="step-otp" onSubmit={handleVerifyOtp} className="space-y-6 animate-view-enter">
                  <div className="flex items-center justify-between text-sm text-[#A4AAA7] p-3.5 rounded-2xl bg-[#111416] border border-[#303735]">
                    <span className="truncate font-mono text-[#B9F4D5]">{email}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep("email");
                        setDigits(["", "", "", "", "", ""]);
                        setDevOtp(null);
                        setError(null);
                      }}
                      className="text-xs font-semibold text-[#F4F5F2] hover:text-[#B9F4D5] shrink-0 ml-3 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  {devOtp && (
                    <div className="p-4 rounded-2xl bg-[#162922] border border-[#80DDB7]/40 text-sm text-[#B9F4D5] flex items-center justify-between">
                      <span>Local Dev OTP:</span>
                      <span className="font-mono text-lg font-bold tracking-[0.2em] text-[#F4F5F2]">
                        {devOtp}
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <label className="block text-xs font-mono uppercase tracking-widest text-[#A4AAA7]">
                      6-Digit Verification Code
                    </label>
                    <div className={`grid grid-cols-6 gap-2.5 ${shakeOtp ? "cc-otp-shake" : ""}`}>
                      {digits.map((d, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={d}
                          onChange={(e) => handleDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                          onPaste={handleDigitPaste}
                          aria-label={`OTP digit ${idx + 1}`}
                          className={`h-16 w-full rounded-2xl border-2 text-center font-mono text-2xl font-bold transition-all focus:outline-none ${
                            d
                              ? "bg-[#162922] border-[#B9F4D5] text-[#B9F4D5] cc-otp-filled"
                              : "bg-[#090B0C] border-[#303735] text-[#F4F5F2] focus:border-[#B9F4D5] focus:bg-[#111416]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {error && (
                    <div className="p-4 rounded-2xl bg-[#1F1215] border border-[#5B212A] text-sm text-[#FCA5A5]">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="w-full h-14 px-6 rounded-full bg-[#B9F4D5] text-[#090B0C] text-base font-bold hover:bg-[#80DDB7] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-5 h-5" />
                    )}
                    {busy ? "Verifying..." : "Verify & Enter Studio"}
                  </button>

                  <div className="flex items-center justify-between text-xs font-mono text-[#727B77]">
                    <span>Expires in 10 minutes</span>
                    <button
                      type="button"
                      disabled={resendIn > 0 || busy}
                      onClick={requestOtpCode}
                      className="inline-flex items-center gap-1.5 text-[#80DDB7] hover:text-[#B9F4D5] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                      {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
                    </button>
                  </div>
                </form>
              )}

              <p className="text-xs text-[#727B77] leading-relaxed pt-2 border-t border-[#303735]/60">
                No dummy accounts. Your projects, Studio files, and encrypted tokens
                persist securely across every sign-out and sign-in.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
