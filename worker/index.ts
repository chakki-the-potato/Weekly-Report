import { challengePreview, type ChallengePreview } from './challenge-preview';
import { handleApi } from './score-submit';
import { handleVersus, isVersusPath } from './versus-route';

export { VersusRoom } from './versus-room';

const HTML_CONTENT_TYPE = 'text/html';
const API_PATH_PREFIX = '/api/';

function previewAttributes(preview: ChallengePreview): ReadonlyArray<readonly [string, string]> {
  return [
    ['meta[property="og:title"]', preview.title],
    ['meta[property="og:description"]', preview.description],
    ['meta[name="description"]', preview.description],
    ['meta[property="og:image"]', preview.image],
    ['meta[property="og:url"]', preview.url],
  ];
}

function isHtmlPage(response: Response): boolean {
  return response.status === 200 && (response.headers.get('content-type') ?? '').includes(HTML_CONTENT_TYPE);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    if (isVersusPath(pathname)) {
      return handleVersus(request, env);
    }
    if (pathname.startsWith(API_PATH_PREFIX)) {
      return handleApi(request, env, Date.now());
    }
    const asset = await env.ASSETS.fetch(request);
    const preview = request.method === 'GET' ? challengePreview(new URL(request.url).search) : null;
    if (preview === null || !isHtmlPage(asset)) {
      return asset;
    }
    const rewriter = new HTMLRewriter();
    for (const [selector, content] of previewAttributes(preview)) {
      rewriter.on(selector, {
        element(element: HTMLRewriterElement): void {
          element.setAttribute('content', content);
        },
      });
    }
    return rewriter.transform(asset);
  },
};
