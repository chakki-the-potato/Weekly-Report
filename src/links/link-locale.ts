import { isLocale, type Locale } from '../i18n/locale';

export const LINK_LOCALE_PARAM = 'l';

const DEFAULT_LOCALE: Locale = 'ko';

/** The language a shared link was made in, so its chat preview matches the sender's language. */
export function readLinkLocale(search: string): Locale {
  const raw = new URLSearchParams(search).get(LINK_LOCALE_PARAM);
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
}
