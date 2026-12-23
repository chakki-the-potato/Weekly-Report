import { translate } from '../src/i18n/messages';
import { readLinkLocale } from '../src/links/link-locale';
import { SITE_URL } from '../src/ui/challenge-link';
import { isRoomCode } from '../src/versus/protocol';
import { readRoomCode, roomUrl } from '../src/versus/room-link';
import type { LinkPreview } from './link-preview';

const IMAGE_URL = `${SITE_URL}og.png`;

export function roomPreview(search: string): LinkPreview | null {
  const code = readRoomCode(search);
  if (code === null || !isRoomCode(code)) {
    return null;
  }
  const locale = readLinkLocale(search);
  return {
    title: translate(locale, 'versusPreviewTitle'),
    description: translate(locale, 'versusPreviewDescription', { code }),
    image: IMAGE_URL,
    url: roomUrl(SITE_URL, code, locale),
  };
}
