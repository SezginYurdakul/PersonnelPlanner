import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import i18n, { isSupportedLocale } from '../../lib/i18n';
import { fetchCurrentUser, login as loginRequest, logout as logoutRequest, updateLocale } from './api';
import type { AuthUser, Locale, LoginPayload } from '../../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  // Switches the UI at once and, when logged in, saves it as the account's language.
  changeLocale: (locale: Locale) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  // Once logged in, the UI speaks the account's own language (users.locale) - unless it has
  // none stored, as one old account does, and the current language stays.
  useEffect(() => {
    if (user && isSupportedLocale(user.locale) && user.locale !== i18n.language) {
      void i18n.changeLanguage(user.locale);
    }
  }, [user]);

  // The PWA install prompt is an employee (`/me`) feature only - an admin-only account
  // has no `/me` surface to install into, so the browser's own install banner is
  // suppressed for them here. A `user`-role account is left alone so a future
  // InstallPrompt component (Phase 8g) can capture and replay this event.
  useEffect(() => {
    if (!user || user.roles.includes('user')) {
      return;
    }

    function suppressInstallPrompt(event: Event) {
      event.preventDefault();
    }

    window.addEventListener('beforeinstallprompt', suppressInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', suppressInstallPrompt);
  }, [user]);

  async function login(payload: LoginPayload) {
    const authenticatedUser = await loginRequest(payload);
    setUser(authenticatedUser);
  }

  async function logout() {
    await logoutRequest();
    setUser(null);
  }

  async function changeLocale(locale: Locale) {
    await i18n.changeLanguage(locale);
    if (user) {
      setUser(await updateLocale(locale));
    }
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, changeLocale }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
