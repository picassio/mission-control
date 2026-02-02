/**
 * Authentication wrapper component.
 * Shows login/register pages for unauthenticated users.
 */

import { useState, ReactNode } from "react";
import { useAuthStore } from "../stores/authStore";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";

interface AuthWrapperProps {
  children: ReactNode;
}

export function AuthWrapper({ children }: AuthWrapperProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [showRegister, setShowRegister] = useState(false);
  
  if (!isAuthenticated) {
    if (showRegister) {
      return (
        <RegisterPage onSwitchToLogin={() => setShowRegister(false)} />
      );
    }
    return (
      <LoginPage onSwitchToRegister={() => setShowRegister(true)} />
    );
  }
  
  return <>{children}</>;
}

export default AuthWrapper;
