/**
 * Login page — Premium authentication experience
 */

import { useState, FormEvent } from "react";
import { useAuth } from "../stores/authStore";
import {
  Shield,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  X,
  CheckCircle2,
} from "lucide-react";

interface LoginPageProps {
  onSwitchToRegister: () => void;
}

export function LoginPage({ onSwitchToRegister }: LoginPageProps) {
  const { login, isLoading, error, clearError } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--color-bg-main)" }}
    >
      {/* Background */}
      <div
        className="fixed inset-0 -z-10 hidden md:block"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, rgba(99, 102, 241, 0.08) 0%, transparent 50%)",
        }}
      />

      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div
            className="w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
              boxShadow: "0 10px 40px rgba(99, 102, 241, 0.35)",
            }}
          >
            <Shield className="w-10 h-10 text-white" />
          </div>

          <h1
            className="text-3xl font-bold mb-2"
            style={{ color: "var(--color-text-primary)" }}
          >
            Mission Control
          </h1>
          <p style={{ color: "var(--color-text-secondary)" }}>
            AI Agent Team Coordination
          </p>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl p-8"
          style={{
            backgroundColor: "var(--color-bg-card)",
            border: "1px solid var(--color-border)",
            boxShadow: "0 20px 40px -12px rgba(0, 0, 0, 0.4)",
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Error */}
            {error && (
              <div
                className="px-4 py-3 rounded-xl text-sm flex items-center gap-3"
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.2)",
                  color: "#ef4444",
                }}
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{error}</span>
                <button type="button" onClick={clearError} className="p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Email */}
            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider mb-2"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none"
                  style={{ color: "var(--color-text-muted)" }}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@mission.control"
                  style={{
                    backgroundColor: "var(--color-bg-main)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-text-primary)",
                  }}
                  className="w-full pl-12 pr-10 py-3.5 rounded-xl text-base outline-none focus:border-[--color-accent-primary]"
                />
                {email && (
                  <CheckCircle2
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                    style={{ color: "var(--color-accent-success)" }}
                  />
                )}
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider mb-2"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none"
                  style={{ color: "var(--color-text-muted)" }}
                />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  style={{
                    backgroundColor: "var(--color-bg-main)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-text-primary)",
                  }}
                  className="w-full pl-12 pr-12 py-3.5 rounded-xl text-base outline-none focus:border-[--color-accent-primary]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
                  style={{ color: "var(--color-text-muted)" }}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 rounded-xl font-bold text-white flex items-center justify-center gap-2"
              style={{
                background: "linear-gradient(135deg, #6366f1 0%, #a855f7 100%)",
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin h-5 w-5" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div
                className="w-full border-t"
                style={{ borderColor: "var(--color-border)" }}
              />
            </div>
            <div className="relative flex justify-center">
              <span
                className="px-3 text-xs font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: "var(--color-bg-card)",
                  color: "var(--color-text-muted)",
                }}
              >
                Or
              </span>
            </div>
          </div>

          {/* Register */}
          <p
            className="text-center text-sm"
            style={{ color: "var(--color-text-secondary)" }}
          >
            New operator?{" "}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-bold inline-flex items-center gap-1"
              style={{ color: "var(--color-accent-primary)" }}
            >
              Request Access
              <ArrowRight className="w-4 h-4" />
            </button>
          </p>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <div className="flex items-center justify-center gap-2">
            <div
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: "var(--color-accent-success)" }}
            />
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--color-accent-success)" }}
            >
              All Systems Operational
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
