import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import dayjs from 'dayjs';
import 'dayjs/locale/tr';
import 'dayjs/locale/nl';
import 'dayjs/locale/es';
import 'dayjs/locale/ro';
import 'dayjs/locale/uk';

import en from '../locales/en/common.json';
import tr from '../locales/tr/common.json';
import nl from '../locales/nl/common.json';
import es from '../locales/es/common.json';
import ro from '../locales/ro/common.json';
import uk from '../locales/uk/common.json';

export const SUPPORTED_LOCALES = ['en', 'tr', 'nl', 'es', 'ro', 'uk'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

// Each language under its own name, as the language menu lists them.
export const LOCALE_NAMES: Record<SupportedLocale, string> = {
  en: 'English',
  tr: 'Türkçe',
  nl: 'Nederlands',
  es: 'Español',
  ro: 'Română',
  uk: 'Українська',
};

const STORAGE_KEY = 'locale';

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Before login: the language last picked on this device, else the browser's, else English.
 * Once logged in, the account's own language takes over (AuthContext).
 */
function initialLocale(): SupportedLocale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isSupportedLocale(stored)) return stored;
  } catch {
    // Storage blocked (private mode): fall through to the browser's language.
  }

  const browserLocale = navigator.languages
    .map((language) => language.slice(0, 2).toLowerCase())
    .find(isSupportedLocale);

  return browserLocale ?? 'en';
}

// Dates (dayjs) and the page's lang attribute follow the UI language, and the choice is
// remembered on this device for the login page.
i18n.on('languageChanged', (language) => {
  dayjs.locale(language);
  document.documentElement.lang = language;
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not remembered; the account's language still applies after login.
  }
});

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: en },
      tr: { common: tr },
      nl: { common: nl },
      es: { common: es },
      ro: { common: ro },
      uk: { common: uk },
    },
    lng: initialLocale(),
    fallbackLng: 'en',
    defaultNS: 'common',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
