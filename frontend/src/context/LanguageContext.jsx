import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import translations from '../i18n/translations';
import { getApiErrorMessage } from '../services/api';

const LOCALES = { pt: 'pt-PT', en: 'en-GB' };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(localStorage.getItem('language') || 'pt');

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo(() => {
    const locale = LOCALES[language] || LOCALES.pt;
    const currencyFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
    const t = (key) => translations[language]?.[key] || translations.en[key] || key;

    return {
      language,
      setLanguage,
      t,
      formatCurrency: (amount) => currencyFormat.format(amount || 0),
      formatDate: (date) => new Date(date).toLocaleDateString(locale),
      // Message for a failed request, in the current language. The API's own
      // message wins; fallbackKey is used when it sends none.
      errorMessage: (error, fallbackKey = 'errorGeneric') => getApiErrorMessage(error, t(fallbackKey), {
        network: t('errorNetwork'),
        conflict: t('errorConflict'),
      }),
    };
  }, [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside a LanguageProvider');
  return context;
};
