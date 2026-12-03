interface HTMLRewriterElement {
  setAttribute(name: string, value: string): HTMLRewriterElement;
}

interface HTMLRewriterElementHandlers {
  element?(element: HTMLRewriterElement): void | Promise<void>;
}

declare class HTMLRewriter {
  on(selector: string, handlers: HTMLRewriterElementHandlers): HTMLRewriter;
  transform(response: Response): Response;
}

interface Env {
  readonly ASSETS: { fetch(request: Request): Promise<Response> };
  readonly SCORE_SIGNING_SECRET: string;
  readonly SUPABASE_SECRET_KEY: string;
  readonly SCORE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
}
