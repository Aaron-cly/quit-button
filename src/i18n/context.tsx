import { type ReactNode, createContext, useContext, useEffect, useMemo } from 'react';
import {
  getCanonicalLocaleUrl,
  getLocaleMeta,
  getMessages,
  getNextLocale,
} from './index';
import type { Locale, Messages } from './types';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: Messages;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  toggleLocale: () => {},
  t: getMessages('en'),
});

interface I18nProviderProps {
  locale: Locale;
  onChangeLocale: (next: Locale) => void;
  children: ReactNode;
}

export function I18nProvider({ locale, onChangeLocale, children }: I18nProviderProps) {
  const t = useMemo(() => getMessages(locale), [locale]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = getLocaleMeta(locale);
    const canonicalUrl = getCanonicalLocaleUrl(locale);
    document.documentElement.lang = meta.htmlLang;
    document.title = t.seo.title;

    const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.setAttribute('href', canonicalUrl);
    }

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.setAttribute('content', canonicalUrl);
    }
  }, [locale, t.seo.title]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale: onChangeLocale,
      toggleLocale: () => onChangeLocale(getNextLocale(locale)),
      t,
    }),
    [locale, onChangeLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
