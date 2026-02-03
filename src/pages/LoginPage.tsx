/**
 * Login page — Premium authentication experience
 * Uses TimeFlow-inspired design system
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
    <div className="min-h-screen bg-base-950 flex items-center justify-center p-4">
      {/* Background gradient */}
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
            className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-accent-500 flex items-center justify-center shadow-lg shadow-accent-500/30"
          >
            <Shield className="w-10 h-10 text-base-950" />
          </div>

          <h1 className="text-3xl font-bold text-base-100 mb-2">
            Mission Control
          </h1>
          <p className="text-base-400">
            AI Agent Team Coordination
          </p>
        </div>

        {/* Card */}
        <div className="bg-base-900 rounded-2xl p-8 border border-base-800 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Error */}
            {error && (
              <div className="px-4 py-3 rounded-xl text-sm flex items-center gap-3 bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{error}</span>
                <button type="button" onClick={clearError} className="p-1 hover:text-rose-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-base-400">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none text-base-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@mission.control"
                  className="w-full pl-12 pr-10 py-3.5 rounded-xl text-base bg-base-800 border border-base-700 text-base-100 placeholder:text-base-500 outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-colors"
                />
                {email && (
                  <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-emerald-400" />
                )}
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-base-400">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none text-base-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-12 pr-12 py-3.5 rounded-xl text-base bg-base-800 border border-base-700 text-base-100 placeholder:text-base-500 outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-base-500 hover:text-base-300 transition-colors"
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
              className="w-full py-4 rounded-xl font-bold text-base-950 bg-accent-500 hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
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
              <div className="w-full border-t border-base-800" />
            </div>
            <div className="relative flex justify-center">
              <span className="px-3 text-xs font-bold uppercase tracking-wider bg-base-900 text-base-500">
                Or
              </span>
            </div>
          </div>

          {/* Register */}
          <p className="text-center text-sm text-base-400">
            New operator?{" "}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-bold text-accent-500 hover:text-accent-400 inline-flex items-center gap-1 transition-colors"
            >
              Request Access
              <ArrowRight className="w-4 h-4" />
            </button>
          </p>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <div className="flex items-center justify-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              All Systems Operational
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
