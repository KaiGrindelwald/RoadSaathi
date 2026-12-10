// One language registry for server and browser. Core languages have full interface translations,
// local OCR and reviewed rule-based wording. Extra languages are offered for speech and text in and out
// only when the server has live translation (both directions) and speech synthesis configured for them;
// their interface wording falls back to English.
export const CORE_LANGUAGES=['en','hi','te'];
export const LANGUAGES=Object.freeze({
  en:{name:'English',native:'English',script:'Latin'},
  hi:{name:'Hindi',native:'हिन्दी',script:'Devanagari'},
  te:{name:'Telugu',native:'తెలుగు',script:'Telugu'},
  ta:{name:'Tamil',native:'தமிழ்',script:'Tamil'},
  kn:{name:'Kannada',native:'ಕನ್ನಡ',script:'Kannada'},
  ml:{name:'Malayalam',native:'മലയാളം',script:'Malayalam'},
  mr:{name:'Marathi',native:'मराठी',script:'Devanagari'},
  bn:{name:'Bengali',native:'বাংলা',script:'Bengali'},
  gu:{name:'Gujarati',native:'ગુજરાતી',script:'Gujarati'},
  pa:{name:'Punjabi',native:'ਪੰਜਾਬੀ',script:'Gurmukhi'},
  or:{name:'Odia',native:'ଓଡ଼ିଆ',script:'Oriya'}
});
export const isLanguage=code=>Object.hasOwn(LANGUAGES,code);
export const locale=code=>`${code}-IN`;
