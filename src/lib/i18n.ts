/*
 * The English text is the key. To add German or Tamil, add a dictionary
 * { 'English text': 'translation' } below and list the language in LANGUAGES.
 */
const dictionaries: Record<string, Record<string, string>> = { en: {} };
export const LANGUAGES: [string, string][] = [['en', 'English']];

let lang = 'en';
export const setLanguage = (l: string) => { lang = l in dictionaries ? l : 'en'; document.documentElement.lang = lang; };
export const t = (text: string, vars: Record<string, string | number> = {}) =>
  (dictionaries[lang]?.[text] ?? text).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
