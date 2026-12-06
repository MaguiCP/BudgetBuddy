import { render } from '@testing-library/react';
import { LanguageProvider } from '../context/LanguageContext';

export const renderWithLanguage = (ui, language = 'en') => {
  window.localStorage.setItem('language', language);
  return render(<LanguageProvider>{ui}</LanguageProvider>);
};

// Same formatting the pages use, with whitespace normalised the way Testing Library reads text.
export const eur = (value) => new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  currencyDisplay: 'symbol',
}).format(value).replace(/\s+/g, ' ');
