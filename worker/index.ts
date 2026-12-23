import { canonicalRedirect } from './canonical-redirect';
import { keepLeaderboardAwake } from './leaderboard-keepalive';
import { withLinkPreview } from './preview-rewriter';
import { handleApi } from './score-submit';
import { handleVersus, isVersusPath } from './versus-route';

export { VersusRoom } from './versus-room';

const API_PATH_PREFIX = '/api/';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (isVersusPath(pathname)) {
      return handleVersus(request, env);
    }
    if (pathname.startsWith(API_PATH_PREFIX)) {
      return handleApi(request, env, Date.now());
    }
    const redirect = canonicalRedirect(request);
    if (redirect !== null) {
      return redirect;
    }
    const page = await env.ASSETS.fetch(request);
    return request.method === 'GET' ? withLinkPreview(page, search) : page;
  },

  async scheduled(): Promise<void> {
    await keepLeaderboardAwake();
  },
};
