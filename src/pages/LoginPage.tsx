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
  Activity,
  Command,
  CheckCircle2
} from "lucide-react";

interface LoginPageProps {
  onSwitchToRegister: () => void;
}

export function LoginPage({ onSwitchToRegister }: LoginPageProps) {
  const { login, isLoading, error, clearError } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div className="min-h-screen bg-[--color-bg-main] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated Background */}
      <div className="absolute inset-0">
        {/* Gradient orbs */}
        <div 
          className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full opacity-20 blur-3xl animate-pulse"
          style={{
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.4) 0%, transparent 70%)',
            animationDuration: '4s'
          }}
        />
        <div 
          className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full opacity-15 blur-3xl animate-pulse"
          style={{
            background: 'radial-gradient(circle, rgba(168, 85, 247, 0.4) 0%, transparent 70%)',
            animationDuration: '5s',
            animationDelay: '1s'
          }}
        />
        
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(99, 102, 241, 0.5) 1px, transparent 1px),
              linear-gradient(90deg, rgba(99, 102, 241, 0.5) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px'
          }}
        />
      </div>

      {/* Main Content */}
      <div className="w-full max-w-md relative z-10">
        {/* Logo & Header */}
        <div className="text-center mb-8 animate-fade-in">
          {/* Animated Logo */}
          <div className="relative inline-block mb-6">
            <div 
              className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center relative"
              style={{
                background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
                boxShadow: '0 20px 60px rgba(99, 102, 241, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1) inset'
              }}
            >
              <Shield className="w-10 h-10 text-white" />
              
              {/* Glow effect */}
              <div 
                className="absolute -inset-4 rounded-3xl -z-10 opacity-50 blur-2xl animate-pulse"
                style={{ 
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.5), rgba(168, 85, 247, 0.3))',
                  animationDuration: '3s'
                }}
              />
            </div>
            
            {/* Orbiting dots */}
            <div className="absolute inset-0 -m-4">
              <div className="absolute top-0 left-1/2 w-2 h-2 bg-[--color-accent-primary] rounded-full animate-spin" style={{ transformOrigin: '50% 40px', animationDuration: '8s' }} />
              <div className="absolute top-0 left-1/2 w-1.5 h-1.5 bg-[--color-accent-secondary] rounded-full animate-spin" style={{ transformOrigin: '50% 48px', animationDuration: '12s', animationDirection: 'reverse' }} />
            </div>
          </div>

          <h1 className="text-3xl font-bold text-[--color-text-primary] mb-2 tracking-tight">
            Mission Control
          </h1>
          <p className="text-[--color-text-secondary] text-sm flex items-center justify-center gap-2">
            <Command className="w-4 h-4" />
            AI Agent Team Coordination System
          </p>
        </div>

        {/* Login Card */}
        <div 
          className="rounded-2xl p-8 animate-slide-up"
          style={{
            background: 'rgba(17, 19, 24, 0.8)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05) inset'
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Error Message */}
            {error && (
              <div 
                className="px-4 py-3 rounded-xl text-sm flex items-center gap-3 animate-fade-in"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  color: '#ef4444'
                }}
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  onClick={clearError}
                  className="hover:opacity-70 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Email Field */}
            <div className="relative">
              <label
                htmlFor="email"
                className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-2"
              >
                Email Address
              </label>
              <div className="relative group">
                <div 
                  className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                    focusedField === 'email' ? 'text-[--color-accent-primary]' : 'text-[--color-text-muted]'
                  }`}
                >
                  <Mail className="w-5 h-5" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="operator@mission.control"
                  required
                  autoComplete="email"
                  className="w-full pl-12 pr-4 py-3.5 bg-[--color-bg-main] border border-[--color-border] rounded-xl text-[--color-text-primary] placeholder:text-[--color-text-muted] transition-all duration-200 focus:outline-none focus:border-[--color-accent-primary] focus:ring-2 focus:ring-[--color-accent-primary]/20"
                />
                {email && (
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[--color-accent-success]">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                )}
              </div>
            </div>

            {/* Password Field */}
            <div className="relative">
              <label
                htmlFor="password"
                className="block text-xs font-bold text-[--color-text-secondary] uppercase tracking-wider mb-2"
              >
                Password
              </label>
              <div className="relative group">
                <div 
                  className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                    focusedField === 'password' ? 'text-[--color-accent-primary]' : 'text-[--color-text-muted]'
                  }`}
                >
                  <Lock className="w-5 h-5" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="••••••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full pl-12 pr-12 py-3.5 bg-[--color-bg-main] border border-[--color-border] rounded-xl text-[--color-text-primary] placeholder:text-[--color-text-muted] transition-all duration-200 focus:outline-none focus:border-[--color-accent-primary] focus:ring-2 focus:ring-[--color-accent-primary]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[--color-text-muted] hover:text-[--color-accent-primary] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 px-4 rounded-xl font-bold text-white transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2 group"
              style={{
                background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
                boxShadow: '0 10px 30px rgba(99, 102, 241, 0.4)'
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
                  <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[--color-border]" />
            </div>
            <div className="relative flex justify-center">
              <span 
                className="px-3 text-[11px] font-bold uppercase tracking-wider"
                style={{ 
                  backgroundColor: 'rgba(17, 19, 24, 0.8)',
                  color: 'var(--color-text-muted)'
                }}
              >
                Or
              </span>
            </div>
          </div>

          {/* Register Link */}
          <p className="text-center text-sm">
            <span className="text-[--color-text-secondary]">New operator? </span>
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-bold text-[--color-accent-primary] hover:text-[--color-accent-primary-hover] transition-colors inline-flex items-center gap-1"
            >
              Request Access
              <ArrowRight className="w-4 h-4" />
            </button>
          </p>
        </div>

        {/* Footer */}
        <div className="text-center mt-8">
          <div className="flex items-center justify-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[--color-accent-success] animate-pulse" />
            <span className="text-xs font-bold text-[--color-accent-success] uppercase tracking-wider">
              All Systems Operational
            </span>
          </div>
          <p className="text-[10px] text-[--color-text-muted] mt-3 uppercase tracking-widest flex items-center justify-center gap-2">
            <Activity className="w-3 h-3" />
            Secure Connection · v2.0.0
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
