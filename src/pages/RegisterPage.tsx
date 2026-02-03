/**
 * Registration page with email/password.
 * Uses TimeFlow-inspired design system
 */

import { useState, FormEvent } from "react";
import { useAuth } from "../stores/authStore";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  X,
  UserPlus,
} from "lucide-react";

interface RegisterPageProps {
  onSwitchToLogin: () => void;
}

export function RegisterPage({ onSwitchToLogin }: RegisterPageProps) {
  const { register, isLoading, error, clearError } = useAuth();
  
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    
    // Validate passwords match
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match");
      return;
    }
    
    // Validate password strength
    if (password.length < 8) {
      setLocalError("Password must be at least 8 characters");
      return;
    }
    
    await register(email, password, name || undefined);
  };
  
  const displayError = localError || error;
  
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
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-accent-500 flex items-center justify-center shadow-lg shadow-accent-500/30">
            <UserPlus className="w-10 h-10 text-base-950" />
          </div>

          <h1 className="text-3xl font-bold text-base-100 mb-2">
            Mission Control
          </h1>
          <p className="text-base-400">
            Create your account
          </p>
        </div>
        
        {/* Register Card */}
        <div className="bg-base-900 rounded-2xl p-8 border border-base-800 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Error Message */}
            {displayError && (
              <div className="px-4 py-3 rounded-xl text-sm flex items-center gap-3 bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{displayError}</span>
                <button 
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    clearError();
                  }}
                  className="p-1 hover:text-rose-300 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            
            {/* Name Field */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-base-400">
                Name <span className="text-base-500 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none text-base-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl text-base bg-base-800 border border-base-700 text-base-100 placeholder:text-base-500 outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-colors"
                />
              </div>
            </div>
            
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-base-400">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none text-base-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl text-base bg-base-800 border border-base-700 text-base-100 placeholder:text-base-500 outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-colors"
                />
              </div>
            </div>
            
            {/* Password Field */}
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
                  placeholder="••••••••"
                  required
                  minLength={8}
                  autoComplete="new-password"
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
              <p className="mt-1.5 text-xs text-base-500">
                Minimum 8 characters
              </p>
            </div>
            
            {/* Confirm Password Field */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-base-400">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 pointer-events-none text-base-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="new-password"
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl text-base bg-base-800 border border-base-700 text-base-100 placeholder:text-base-500 outline-none focus:border-accent-500 focus:ring-1 focus:ring-accent-500 transition-colors"
                />
              </div>
            </div>
            
            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 rounded-xl font-bold text-base-950 bg-accent-500 hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin h-5 w-5" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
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
          
          {/* Login Link */}
          <p className="text-center text-sm text-base-400">
            Already have an account?{" "}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-bold text-accent-500 hover:text-accent-400 inline-flex items-center gap-1 transition-colors"
            >
              Sign in
              <ArrowRight className="w-4 h-4" />
            </button>
          </p>
        </div>
        
        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-xs text-base-500">
            AI Agent Team Coordination System
          </p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage;
