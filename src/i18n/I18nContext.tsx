import { useState, type ReactNode } from 'react';
import type { SupportedLocale } from '../types/i18n';
import { TRANSLATIONS } from './translations';
import { I18nContext } from './useI18n';

const STORAGE_KEY = 'resq_sync_locale';

function readInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') {
    return 'en';
  }
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (
    saved === 'en' ||
    saved === 'kn' ||
    saved === 'hi' ||
    saved === 'ta' ||
    saved === 'te' ||
    saved === 'ml'
  ) {
    return saved;
  }
  return 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(readInitialLocale);

  const setLocale = (next: SupportedLocale) => {
    setLocaleState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: TRANSLATIONS[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}
