import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { ArrowRight, CheckCircle2, Loader2, Mail, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { CampusCloudLogoMark } from "../public/PublicLayout";
import { setStoredToken } from "../lib/api";
import { webApi } from "./services/webApi";

interface WebAuthGateProps {
  onAuthenticated: (username: string) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function WebAuthGate({ onAuthenticated }: WebAuthGateProps) {
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleHint, setGoogleHint] = useState<string | null>(null);

  const [step, setStep] = useState<"email" | "otp" | "verified">("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [shakeOtp, setShakeOtp] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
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
    if (!googleClientId || !googleBtnRef.current) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          setError(null);
          setBusy(true);
          try {
            const auth = await webApi.googleSignIn(resp.credential);
            setStoredToken(auth.token);
            setStep("verified");
            window.setTimeout(() => onAuthenticated(auth.username), 420);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google Sign-In failed.");
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "filled_black",
        size: "large",
        shape: "rectangular",
        width: 340,
        text: "continue_with",
      });
      setGoogleReady(true);
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [googleClientId, onAuthenticated]);

  const submitOtpCode = useCallback(
    async (codeToVerify: string) => {
      if (codeToVerify.length !== 6 || busy) return;
      setError(null);
      setBusy(true);
      try {
        const res = await webApi.verifyOtp(email.trim(), codeToVerify);
        setStoredToken(res.token);
        setStep("verified");
        window.setTimeout(() => onAuthenticated(res.username), 450);
      } catch (err) {
        setShakeOtp(true);
        window.setTimeout(() => setShakeOtp(false), 360);
        setError(err instanceof Error ? err.message : "Invalid or expired OTP.");
      } finally {
        setBusy(false);
      }
    },
    [busy, email, onAuthenticated]
  );

  async function requestOtpCode() {
    setError(null);
    setDevOtp(null);
    setBusy(true);
    try {
      const res = await webApi.requestOtp(email.trim());
      if (res.delivery === "local_dev" && res.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      setDigits(["", "", "", "", "", ""]);
      setStep("otp");
      setResendIn(45);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 80);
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
    <div className="min-h-screen w-full bg-[#090B0C] text-[#F4F5F2] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#303735] bg-[#111416] p-7 space-y-6 animate-view-enter">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CampusCloudLogoMark className="w-10 h-7 cc-orbit-float" />
            <div>
              <div className="font-display text-sm font-bold tracking-[0.06em] text-[#F4F5F2]">
                CAMPUS CLOUD
              </div>
              <div className="font-mono text-[10px] text-[#80DDB7] uppercase tracking-widest">
                ONLINE ECOSYSTEM
              </div>
            </div>
          </div>
          <span className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#162922] border border-[#80DDB7]/30 text-[#B9F4D5] inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Cloud Auth
          </span>
        </div>

        {step === "verified" ? (
          <div className="py-10 text-center space-y-3 animate-view-enter">
            <div className="w-14 h-14 rounded-2xl bg-[#162922] border border-[#80DDB7]/50 flex items-center justify-center mx-auto cc-otp-filled">
              <CheckCircle2 className="w-7 h-7 text-[#B9F4D5]" />
            </div>
            <div className="font-display text-lg font-bold text-[#F4F5F2]">
              Identity Verified
            </div>
            <p className="text-xs text-[#A4AAA7]">
              Restoring your Cloud Studio workspaces &amp; integrations...
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1.5 pb-4 border-b border-[#303735]/80">
              <h1 className="font-display text-xl font-bold text-[#F4F5F2]">
                Sign in to Cloud Studio
              </h1>
              <p className="text-xs text-[#A4AAA7] leading-relaxed">
                Your workspaces, code files, GitHub &amp; Vercel tokens, and deployments are saved to your account across sessions.
              </p>
            </div>

            {/* One-Click Google Sign-In */}
            <div className="space-y-2.5">
              {googleClientId ? (
                <div className="flex flex-col items-center">
                  <div ref={googleBtnRef} className="min-h-[40px] flex items-center justify-center" />
                  {!googleReady && (
                    <div className="text-[11px] font-mono text-[#727B77] mt-1">
                      Loading Google Sign-In...
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setGoogleHint(
                      "Google One-Click requires CAMPUSCLOUD_GOOGLE_CLIENT_ID to be set on the server. Use Email OTP below to sign in right now."
                    )
                  }
                  className="w-full h-10 px-4 rounded-xl border border-[#303735] bg-[#191D20] hover:border-[#B9F4D5] transition-colors flex items-center justify-center gap-2.5 text-xs font-medium text-[#F4F5F2] cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  Continue with Google
                </button>
              )}
              {googleHint && (
                <div className="p-2.5 rounded-lg bg-[#191D20] border border-[#303735] text-[11px] text-[#A4AAA7] leading-relaxed">
                  {googleHint}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono text-[#727B77]">
              <div className="flex-1 h-px bg-[#303735]" />
              <span>OR VIA EMAIL OTP</span>
              <div className="flex-1 h-px bg-[#303735]" />
            </div>

            {/* Email OTP Form */}
            {step === "email" ? (
              <form key="step-email" onSubmit={handleRequestOtp} className="space-y-3.5 animate-view-enter">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A4AAA7] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#727B77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#090B0C] border border-[#303735] text-xs text-[#F4F5F2] placeholder:text-[#727B77] focus:outline-none focus:border-[#B9F4D5] transition-colors"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !email.trim()}
                  className="w-full h-10 px-4 rounded-xl bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  {busy ? "Dispatching OTP..." : "Send 6-Digit OTP"}
                </button>
              </form>
            ) : (
              <form key="step-otp" onSubmit={handleVerifyOtp} className="space-y-4 animate-view-enter">
                <div className="flex items-center justify-between text-xs text-[#A4AAA7]">
                  <span className="truncate">
                    Code sent to <span className="font-mono text-[#B9F4D5]">{email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("email");
                      setDigits(["", "", "", "", "", ""]);
                      setDevOtp(null);
                      setError(null);
                    }}
                    className="text-[#80DDB7] hover:underline shrink-0 ml-2 cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                {devOtp && (
                  <div className="p-3 rounded-xl bg-[#162922] border border-[#80DDB7]/35 text-xs text-[#B9F4D5] flex items-center justify-between">
                    <span>Local Dev OTP:</span>
                    <span className="font-mono font-bold tracking-widest text-[#F4F5F2]">{devOtp}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#A4AAA7] mb-2">
                    Enter 6-Digit Verification Code
                  </label>
                  <div
                    className={`grid grid-cols-6 gap-2 ${shakeOtp ? "cc-otp-shake" : ""}`}
                  >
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
                        className={`h-12 w-full rounded-xl border text-center font-mono text-lg font-bold transition-all focus:outline-none ${
                          d
                            ? "bg-[#162922] border-[#80DDB7] text-[#B9F4D5] cc-otp-filled"
                            : "bg-[#090B0C] border-[#303735] text-[#F4F5F2] focus:border-[#B9F4D5] focus:bg-[#111416]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className="w-full h-10 px-4 rounded-xl bg-[#B9F4D5] text-[#090B0C] text-xs font-semibold hover:bg-[#80DDB7] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  {busy ? "Verifying..." : "Verify & Continue"}
                </button>

                <div className="flex items-center justify-between text-[11px] font-mono text-[#727B77]">
                  <span>Expires in 10 minutes</span>
                  <button
                    type="button"
                    disabled={resendIn > 0 || busy}
                    onClick={requestOtpCode}
                    className="inline-flex items-center gap-1 text-[#80DDB7] hover:text-[#B9F4D5] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
                    {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
