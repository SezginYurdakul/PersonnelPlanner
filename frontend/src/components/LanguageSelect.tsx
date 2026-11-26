import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/AuthContext';
import { LOCALE_NAMES, SUPPORTED_LOCALES, isSupportedLocale } from '../lib/i18n';

interface LanguageSelectProps {
  // `dark` on the brown sidebar and top bar, `light` on white.
  tone?: 'dark' | 'light';
  fullWidth?: boolean;
  className?: string;
}

/**
 * The language menu - in the admin sidebar and mobile header, and the employee app's top
 * bar. Switches the UI at once and saves the choice to the account, so the API's messages
 * and the email and push notifications follow it too.
 */
export function LanguageSelect({ tone = 'dark', fullWidth = false, className = '' }: LanguageSelectProps) {
  const { t, i18n } = useTranslation();
  const { changeLocale } = useAuth();
  const current = isSupportedLocale(i18n.language) ? i18n.language : 'en';
  const dark = tone === 'dark';

  return (
    <label className={`relative inline-flex items-center ${fullWidth ? 'w-full' : ''} ${className}`} title={t('common.language')}>
      <span className="sr-only">{t('common.language')}</span>
      <i
        className={`fa-solid fa-globe pointer-events-none absolute left-2.5 text-sm ${dark ? 'text-amber-300/80' : 'text-x-brown'}`}
      />
      <select
        value={current}
        onChange={(event) => {
          if (isSupportedLocale(event.target.value)) {
            void changeLocale(event.target.value);
          }
        }}
        className={`${fullWidth ? 'w-full' : ''} cursor-pointer appearance-none rounded-lg border py-1.5 pl-8 pr-7 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-x-gold ${
          dark
            ? 'border-x-brown-mid bg-x-brown-mid text-white hover:border-amber-500/40'
            : 'border-x-border bg-white text-x-brown hover:border-x-gold'
        }`}
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale} value={locale} className="bg-white text-slate-900">
            {LOCALE_NAMES[locale]}
          </option>
        ))}
      </select>
      <i
        className={`fa-solid fa-chevron-down pointer-events-none absolute right-2.5 text-[10px] ${
          dark ? 'text-amber-200/70' : 'text-slate-400'
        }`}
      />
    </label>
  );
}
