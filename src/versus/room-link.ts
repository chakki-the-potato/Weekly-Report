import type { Locale } from '../i18n/locale';
import { LINK_LOCALE_PARAM } from '../links/link-locale';
import { withoutParams } from '../links/search-params';
import { normalizeRoomCode } from './protocol';

const ROOM_PARAM = 'room';

export function roomUrl(origin: string, code: string, locale: Locale): string {
  const url = new URL('/', origin);
  url.searchParams.set(ROOM_PARAM, code);
  url.searchParams.set(LINK_LOCALE_PARAM, locale);
  return url.toString();
}

/** The code a room link carries, not yet checked, or null when the link is not a room link. */
export function readRoomCode(search: string): string | null {
  const raw = new URLSearchParams(search).get(ROOM_PARAM);
  return raw === null ? null : normalizeRoomCode(raw);
}

export function withoutRoom(search: string): string {
  return withoutParams(search, [ROOM_PARAM, LINK_LOCALE_PARAM]);
}
