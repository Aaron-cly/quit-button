import { type ReactNode, createContext, useContext, useEffect, useMemo } from 'react';
import {
  getCanonicalLocaleUrl,
  getLocaleMeta,
  getMessages,
  getNextLocale,
  getOgImageUrl,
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
    const ogImageUrl = getOgImageUrl(locale);
    document.documentElement.lang = meta.htmlLang;
    document.title = t.seo.title;

    const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalLink) {
      canonicalLink.setAttribute('href', canonicalUrl);
    }

    const setMetaContent = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };

    setMetaContent('meta[name="description"]', t.seo.description);
    setMetaContent('meta[property="og:url"]', canonicalUrl);
    setMetaContent('meta[property="og:title"]', t.seo.ogTitle);
    setMetaContent('meta[property="og:description"]', t.seo.ogDescription);
    setMetaContent('meta[property="og:site_name"]', t.seo.ogSiteName);
    setMetaContent('meta[property="og:image"]', ogImageUrl);
    setMetaContent('meta[property="og:image:alt"]', t.seo.ogImageAlt);
    setMetaContent('meta[name="twitter:url"]', canonicalUrl);
    setMetaContent('meta[name="twitter:title"]', t.seo.twitterTitle);
    setMetaContent('meta[name="twitter:description"]', t.seo.twitterDescription);
    setMetaContent('meta[name="twitter:image"]', ogImageUrl);
    setMetaContent('meta[name="twitter:image:alt"]', t.seo.ogImageAlt);
  }, [locale, t.seo]);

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
