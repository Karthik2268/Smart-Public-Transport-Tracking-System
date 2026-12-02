"use client"

import React, { createContext, useState, useContext, ReactNode, useCallback } from 'react';
import { translations, TranslationKey, Language } from '@/lib/translations';

type I18nContextType = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey | string) => string;
};

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>('en');

  const t = useCallback((key: string): string => {
    // Check if key exists in current language
    const langObj = translations[language] as any;
    if (langObj && langObj[key] !== undefined) {
      return langObj[key];
    }
    // Fallback to English
    const enObj = translations['en'] as any;
    if (enObj && enObj[key] !== undefined) {
      return enObj[key];
    }
    // Final fallback: the key itself
    return key;
  }, [language]);

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (context === undefined) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
};
