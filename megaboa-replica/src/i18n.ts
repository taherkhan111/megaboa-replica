import i18n from "i18next";
import { initReactI18next } from "react-i18next";

/**
 * i18n bootstrap — every JSON file under src/locales/{en,es}/ becomes a
 * translation namespace of the single `translation` resource, discovered
 * automatically by import.meta.glob (no import list to maintain: adding a
 * locale file is enough). Components call useTranslation() and address
 * keys as "<file>.<key>" (e.g. t("nav.home"), t("home.welcome"),
 * t("common.save")). Missing keys fall back to English, then to the key.
 *
 * The UI language is persisted in localStorage so it survives reloads and
 * works before a session exists (login screen). Settings → Account's
 * Language selector switches it via setLanguage().
 */

/** Languages the UI can render (label = endonym shown in selectors). */
export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

const STORAGE_KEY = "megaboa.language";

const CODE_TO_LABEL: Record<LanguageCode, string> = { en: "English", es: "Spanish" };

/** Server account label for a locale code (what apiSaveAccount stores). */
export function labelForCode(code: LanguageCode): string {
  return CODE_TO_LABEL[code];
}

/** Persisted locale code; anything but "es" means English. */
export function storedLanguage(): LanguageCode {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "es" ? "es" : "en";
  } catch {
    return "en"; // storage blocked (private mode) → in-memory only
  }
}

/** src/locales/en/home.json → { home: {...} } (file name = namespace). */
function loadLocaleDir(modules: Record<string, unknown>): Record<string, object> {
  const out: Record<string, object> = {};
  for (const [path, mod] of Object.entries(modules)) {
    const file = path.split("/").pop() ?? "";
    out[file.replace(/\.json$/, "")] = (mod ?? {}) as object;
  }
  return out;
}

const en = loadLocaleDir(import.meta.glob("./locales/en/*.json", { eager: true, import: "default" }));
const es = loadLocaleDir(import.meta.glob("./locales/es/*.json", { eager: true, import: "default" }));

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: storedLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

/** Switch the UI language and persist the choice across reloads. */
export async function setLanguage(code: LanguageCode): Promise<void> {
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* storage blocked → still switches for this session */
  }
  await i18n.changeLanguage(code);
}

/** Current UI language narrowed to a supported code (defaults en). */
export function currentLanguage(): LanguageCode {
  return i18n.language === "es" ? "es" : "en";
}

export default i18n;
