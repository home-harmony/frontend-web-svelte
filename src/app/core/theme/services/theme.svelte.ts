import { readStorage, writeStorage } from '../../storage/utils/safe-storage';
import {
  COLOR_MODES,
  DEFAULT_COLOR_MODE,
  DEFAULT_THEME,
  THEME_IDS,
  type ColorMode,
  type ThemeId,
} from '../models/theme';

const THEME_STORAGE_KEY = 'fl_theme';
const COLOR_MODE_STORAGE_KEY = 'fl_color_mode';
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/** Applies the 4 locked OKLCH palettes via `:root[data-theme]` and System/Light/Dark via `.dark`. */
export class ThemeService {
  readonly #mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(DARK_MEDIA_QUERY)
      : null;

  #systemPrefersDark = $state(this.#mediaQuery?.matches ?? false);

  theme = $state<ThemeId>(readEnum(THEME_STORAGE_KEY, THEME_IDS, DEFAULT_THEME));
  colorMode = $state<ColorMode>(readEnum(COLOR_MODE_STORAGE_KEY, COLOR_MODES, DEFAULT_COLOR_MODE));
  resolvedMode = $derived<'light' | 'dark'>(
    this.colorMode === 'system' ? (this.#systemPrefersDark ? 'dark' : 'light') : this.colorMode,
  );

  constructor() {
    this.#syncDocument();
    this.#mediaQuery?.addEventListener('change', (event) => {
      this.#systemPrefersDark = event.matches;
      this.#syncDocument();
    });
  }

  setTheme(theme: ThemeId): void {
    this.theme = theme;
    writeStorage('local', THEME_STORAGE_KEY, theme);
    this.#syncDocument();
  }

  setColorMode(mode: ColorMode): void {
    this.colorMode = mode;
    writeStorage('local', COLOR_MODE_STORAGE_KEY, mode);
    this.#syncDocument();
  }

  #syncDocument(): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.dataset['theme'] = this.theme;
    document.documentElement.classList.toggle('dark', this.resolvedMode === 'dark');
  }
}

function readEnum<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const raw = readStorage('local', key);
  return allowed.find((value) => value === raw) ?? fallback;
}

export const theme = new ThemeService();
