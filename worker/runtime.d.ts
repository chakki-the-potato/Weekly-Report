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
}
