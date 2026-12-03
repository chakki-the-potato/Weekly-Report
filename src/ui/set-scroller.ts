const SCROLL_STEP_RATIO = 0.7;
const ACTIVE_CHIP_MARGIN_PX = 40;
const EDGE_TOLERANCE_PX = 1;
const ACTIVE_SELECTOR = '.is-active';

function requireChild<T extends HTMLElement>(root: HTMLElement, selector: string, type: new () => T): T {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) {
    throw new Error(`Set scroller needs a "${selector}" element inside its root. Check the markup.`);
  }
  return element;
}

export function attachSetScroller(root: HTMLElement): () => void {
  const track = requireChild(root, '.sets', HTMLElement);
  const prev = requireChild(root, '.sets-nav--prev', HTMLButtonElement);
  const next = requireChild(root, '.sets-nav--next', HTMLButtonElement);

  const sync = (): void => {
    const hasPrev = track.scrollLeft > EDGE_TOLERANCE_PX;
    const hasNext = track.scrollLeft + track.clientWidth < track.scrollWidth - EDGE_TOLERANCE_PX;
    prev.classList.toggle('is-on', hasPrev);
    next.classList.toggle('is-on', hasNext);
    prev.tabIndex = hasPrev ? 0 : -1;
    next.tabIndex = hasNext ? 0 : -1;
    track.classList.toggle('has-prev', hasPrev);
    track.classList.toggle('has-next', hasNext);
  };

  const revealActive = (): void => {
    const chip = track.querySelector(ACTIVE_SELECTOR);
    if (!(chip instanceof HTMLElement)) {
      return;
    }
    const left = chip.offsetLeft - track.offsetLeft;
    if (left < track.scrollLeft || left + chip.offsetWidth > track.scrollLeft + track.clientWidth) {
      track.scrollLeft = left - ACTIVE_CHIP_MARGIN_PX;
    }
  };

  const scrollPrev = (): void => track.scrollBy({ left: -track.clientWidth * SCROLL_STEP_RATIO, behavior: 'smooth' });
  const scrollNext = (): void => track.scrollBy({ left: track.clientWidth * SCROLL_STEP_RATIO, behavior: 'smooth' });

  const resize = new ResizeObserver(sync);
  resize.observe(track);
  const children = new MutationObserver(() => {
    revealActive();
    sync();
  });
  children.observe(track, { childList: true });
  track.addEventListener('scroll', sync, { passive: true });
  prev.addEventListener('click', scrollPrev);
  next.addEventListener('click', scrollNext);
  revealActive();
  sync();

  return (): void => {
    resize.disconnect();
    children.disconnect();
    track.removeEventListener('scroll', sync);
    prev.removeEventListener('click', scrollPrev);
    next.removeEventListener('click', scrollNext);
  };
}
