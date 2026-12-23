import { SITE_URL } from '../src/ui/challenge-link';

const SITE = new URL(SITE_URL);
const SITE_HOST = SITE.hostname;
const WWW_HOST = `www.${SITE_HOST}`;
const VISITOR_HEADER = 'cf-visitor';
const PLAIN_HTTP = '"http"';
const MOVED_PERMANENTLY = 301;

function cameOverPlainHttp(request: Request): boolean {
  return (request.headers.get(VISITOR_HEADER) ?? '').includes(PLAIN_HTTP);
}

/** Sends the www address and plain http to the one address search engines and saved scores should know. */
export function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  const isPlainHttp = url.hostname === SITE_HOST && cameOverPlainHttp(request);
  if (url.hostname !== WWW_HOST && !isPlainHttp) {
    return null;
  }
  url.protocol = SITE.protocol;
  url.hostname = SITE_HOST;
  url.port = SITE.port;
  return Response.redirect(url.toString(), MOVED_PERMANENTLY);
}
