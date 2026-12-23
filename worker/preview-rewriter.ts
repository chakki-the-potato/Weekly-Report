import { challengePreview } from './challenge-preview';
import type { LinkPreview } from './link-preview';
import { roomPreview } from './room-preview';

const HTML_CONTENT_TYPE = 'text/html';
const STATUS_OK = 200;

function previewAttributes(preview: LinkPreview): ReadonlyArray<readonly [string, string]> {
  return [
    ['meta[property="og:title"]', preview.title],
    ['meta[property="og:description"]', preview.description],
    ['meta[name="description"]', preview.description],
    ['meta[property="og:image"]', preview.image],
    ['meta[property="og:url"]', preview.url],
  ];
}

function isHtmlPage(response: Response): boolean {
  return response.status === STATUS_OK && (response.headers.get('content-type') ?? '').includes(HTML_CONTENT_TYPE);
}

/** Rewrites the page head so a shared challenge or room link shows its own card in chat apps. */
export function withLinkPreview(page: Response, search: string): Response {
  const preview = challengePreview(search) ?? roomPreview(search);
  if (preview === null || !isHtmlPage(page)) {
    return page;
  }
  const rewriter = new HTMLRewriter();
  for (const [selector, content] of previewAttributes(preview)) {
    rewriter.on(selector, {
      element(element: HTMLRewriterElement): void {
        element.setAttribute('content', content);
      },
    });
  }
  return rewriter.transform(page);
}
