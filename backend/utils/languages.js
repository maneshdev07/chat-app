// Supported translation languages: code → display name
const LANGUAGES = {
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian',
  pt: 'Portuguese', nl: 'Dutch', pl: 'Polish', uk: 'Ukrainian', ru: 'Russian',
  sv: 'Swedish', no: 'Norwegian', da: 'Danish', fi: 'Finnish', tr: 'Turkish',
  el: 'Greek', he: 'Hebrew', ar: 'Arabic', hi: 'Hindi', te: 'Telugu',
  ta: 'Tamil', bn: 'Bengali', mr: 'Marathi', ur: 'Urdu', gu: 'Gujarati',
  kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', zh: 'Chinese', ja: 'Japanese',
  ko: 'Korean', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', ms: 'Malay',
  tl: 'Filipino', sw: 'Swahili', am: 'Amharic', ne: 'Nepali', si: 'Sinhala'
};

const LANGUAGE_CODES = Object.keys(LANGUAGES);

module.exports = { LANGUAGES, LANGUAGE_CODES };
