import { resolveProblemErrorKey } from '../../errors/utils/problem-details';
import { readStorage, writeStorage } from '../../storage/utils/safe-storage';
import type { SupportedLocale } from '../models/locale';
import { EN_MESSAGES, type TranslationKey } from '../models/messages-en';
import { RU_MESSAGES } from '../models/messages-ru';

const LOCALE_STORAGE_KEY = 'fl_locale';

const DICTIONARIES: Record<SupportedLocale, Record<TranslationKey, string>> = {
  en: EN_MESSAGES,
  ru: RU_MESSAGES,
};

export type TranslateParams = Readonly<Record<string, string | number>>;

/**
 * Typed EN/RU dictionary lookup. `locale` is reactive state, so any template or `$derived` that
 * calls `t()` re-renders when the language changes — no pipe or subscription needed.
 */
export class I18nService {
  locale = $state<SupportedLocale>(detectInitialLocale());

  constructor() {
    syncDocumentLang(this.locale);
  }

  setLocale(locale: SupportedLocale): void {
    this.locale = locale;
    writeStorage('local', LOCALE_STORAGE_KEY, locale);
    syncDocumentLang(locale);
  }

  t = (key: TranslationKey, params?: TranslateParams): string => {
    const template = DICTIONARIES[this.locale][key];
    if (!params) {
      return template;
    }
    return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
      Object.hasOwn(params, name) ? String(params[name]) : match,
    );
  };

  translateError = (error: unknown): string => this.t(resolveProblemErrorKey(error));
}

function detectInitialLocale(): SupportedLocale {
  const stored = readStorage('local', LOCALE_STORAGE_KEY);
  if (stored === 'en' || stored === 'ru') {
    return stored;
  }
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ru')) {
    return 'ru';
  }
  return 'en';
}

function syncDocumentLang(locale: SupportedLocale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

export const i18n = new I18nService();
