import { useState, type FormEvent } from "react";
import { Cpu, Lock, ShieldCheck } from "lucide-react";
import { MagneticButton, StatusBadge, SurfacePanel } from "../design-system/primitives";
import { ApiError, api, setStoredToken } from "../lib/api";

interface AuthGateProps {
  initialized: boolean;
  onAuthenticated: (username: string) => void;
}

export function AuthGate({ initialized, onAuthenticated }: AuthGateProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = initialized
        ? await api.login(username.trim(), password)
        : await api.setupOwner(username.trim(), password);
      setStoredToken(res.token);
      onAuthenticated(res.username);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to reach the local Core Agent on 127.0.0.1:4310."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full cc-os-canvas text-[#F5F3EE] flex items-center justify-center p-6 overflow-y-auto">
      <SurfacePanel className="w-full max-w-md p-8 animate-view-enter">
        <div className="flex items-center justify-between mb-7">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#16161E] border border-[#34D399]/30 flex items-center justify-center">
              <Cpu className="w-5 h-5 text-[#34D399]" />
            </div>
            <div>
              <h1 className="font-display text-base font-semibold tracking-tight text-[#F5F3EE]">
                CAMPUS CLOUD
              </h1>
              <p className="text-[11px] font-mono text-[#71717A]">DESKTOP WORKSTATION</p>
            </div>
          </div>
          <StatusBadge tone="mint" label="Local" />
        </div>

        <div className="mb-6 pb-5 border-b border-white/[0.08]">
          <h2 className="font-display text-xl font-semibold text-[#F5F3EE]">
            {initialized ? "Unlock Your Cloud" : "Initialize Local Owner"}
          </h2>
          <p className="text-xs text-[#B8B2A6] mt-1.5 leading-relaxed">
            {initialized
              ? "Authenticate with your local Core Agent session to control Studio, containers, databases, and tunnels."
              : "Create your local owner account. Credentials are hashed with Argon2id and never leave this machine."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#B8B2A6] mb-1.5" htmlFor="username">
              Owner Username
            </label>
            <input
              id="username"
              type="text"
              required
              minLength={2}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-[#070709] border border-white/10 text-sm text-[#F5F3EE] placeholder-[#71717A] focus:outline-none focus:border-[#34D399]/60 transition-colors"
              placeholder="admin"
              autoComplete="username"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#B8B2A6] mb-1.5" htmlFor="password">
              Passphrase
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-[#070709] border border-white/10 text-sm text-[#F5F3EE] placeholder-[#71717A] focus:outline-none focus:border-[#34D399]/60 transition-colors"
              placeholder="Minimum 6 characters"
              autoComplete={initialized ? "current-password" : "new-password"}
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#1F1215] border border-[#5B212A] text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          <MagneticButton
            type="submit"
            disabled={submitting}
            variant="primary"
            className="w-full h-10 rounded-xl text-sm flex items-center justify-center gap-2"
          >
            {initialized ? <Lock className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            {submitting
              ? "Authenticating..."
              : initialized
              ? "Enter Developer OS"
              : "Initialize CAMPUS CLOUD"}
          </MagneticButton>
        </form>
      </SurfacePanel>
    </div>
  );
}
