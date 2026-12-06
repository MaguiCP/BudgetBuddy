import { useLanguage } from '../context/LanguageContext';

const LANGUAGES = [
  { code: 'pt', label: 'PT', name: 'Português', flag: '/flags/pt.svg' },
  { code: 'en', label: 'EN', name: 'English', flag: '/flags/gb.svg' },
];

// Flags are served from /public so the app makes no request to a third-party site.
function LanguagePicker({ className = '', showLabel = true }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className={`language-picker ${className}`.trim()}>
      {showLabel && <span>{t('language')}</span>}
      {LANGUAGES.map((option) => (
        <button
          key={option.code}
          type="button"
          className={language === option.code ? 'selected' : ''}
          onClick={() => setLanguage(option.code)}
          aria-label={option.name}
          aria-pressed={language === option.code}
        >
          <img src={option.flag} alt="" width="20" height="14" />
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default LanguagePicker;
