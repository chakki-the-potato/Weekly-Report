import { applyDocumentText } from '../i18n/document-text';
import { currentLocale, formatNumber, setLocale, t } from '../i18n/i18n';
import { loadLocale, saveLocale, type Locale } from '../i18n/locale';
import { rankNameKey, rankOf } from '../game/rank';
import { normalizeNickname } from '../leaderboard/score-api';
import { paintEvolutionStrip, stripValues } from '../render/evolution-strip';
import { paintStartPreview } from '../render/start-preview';
import { loadImages } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import { PhotoLibrary } from '../settings/photo-library';
import { DEFAULT_NAME, loadSettings, saveSettings, type Settings } from '../settings/settings-store';
import { readChallengeScore } from './challenge-link';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';
import { DocumentController } from './document-controller';
import { renderReport } from './report-document';
import { GameScreen } from './game-screen';
import { HideMode } from './hide-mode';
import { LeaderboardDialog } from './leaderboard-dialog';
import { PhotoCropper } from './photo-cropper';
import { PoolPicker } from './pool-picker';
import { SettingsScreen } from './settings-screen';
import { ShareDialog } from './share-dialog';
import { VersusScreen } from './versus-screen';

const MIN_PREVIEW_HEIGHT = 60;
const EMPTY_PREVIEW_CLASS = 'start__preview--empty';

type ScreenName = 'start' | 'game' | 'settings' | 'cover' | 'versus';

export class App {
  private settings: Settings = loadSettings();
  private current: ScreenName = 'start';
  private beforeCover: ScreenName = 'start';
  private readonly screens: Record<ScreenName, HTMLElement> = {
    start: requireElement('screen-start', HTMLElement),
    game: requireElement('screen-game', HTMLElement),
    settings: requireElement('screen-settings', HTMLElement),
    cover: requireElement('screen-cover', HTMLElement),
    versus: requireElement('screen-versus', HTMLElement),
  };
  private readonly title: HTMLHeadingElement = requireElement('start-title', HTMLHeadingElement);
  private readonly appTitle: HTMLSpanElement = requireElement('app-title', HTMLSpanElement);
  private readonly best: HTMLParagraphElement = requireElement('start-best', HTMLParagraphElement);
  private readonly startStrip: HTMLCanvasElement = requireElement('start-strip', HTMLCanvasElement);
  private readonly startPreview: HTMLCanvasElement = requireElement('start-preview', HTMLCanvasElement);
  private readonly startChallenge: HTMLParagraphElement = requireElement('start-challenge', HTMLParagraphElement);
  private readonly challenge: number | null = readChallengeScore(window.location.search);
  private readonly nicknameInput: HTMLInputElement = requireElement('start-nickname', HTMLInputElement);
  private readonly leaderboardDialog: LeaderboardDialog = new LeaderboardDialog();
  private readonly library: PhotoLibrary = new PhotoLibrary({
    activeSetId: () => this.settings.activeSetId,
    setActiveSetId: (id: string) => this.commit({ ...this.settings, activeSetId: id }),
  });
  private libraryLoaded: Promise<void> = Promise.resolve();
  private readonly shareDialog: ShareDialog = new ShareDialog(
    () => this.settings.best,
    () => this.activeImages(),
  );
  private readonly gameScreen: GameScreen = new GameScreen({
    best: () => this.settings.best,
    exit: () => this.show('start'),
    finished: (score: number) => this.recordScore(score),
    share: (score: number) => this.shareDialog.open(score),
    challenge: () => this.challenge,
    nickname: () => this.settings.nickname,
    ranking: (highlightId: number | null) => this.leaderboardDialog.open(highlightId),
  });
  private readonly documents: DocumentController = new DocumentController(() =>
    renderReport(currentLocale(), this.displayName(), new Date()),
  );
  private readonly cropper: PhotoCropper = new PhotoCropper();
  private readonly poolPicker: PoolPicker = new PoolPicker();
  private readonly settingsScreen: SettingsScreen = new SettingsScreen({
    library: this.library,
    cropper: this.cropper,
    poolPicker: this.poolPicker,
    current: () => this.settings,
    commit: (next: Settings) => this.commit(next),
    changeLocale: (locale: Locale) => this.changeLocale(locale),
    back: () => this.show('start'),
  });
  private readonly versusScreen: VersusScreen = new VersusScreen({
    library: this.library,
    cropper: this.cropper,
    poolPicker: this.poolPicker,
    libraryReady: () => this.libraryLoaded,
    playerName: () => this.settings.nickname || this.settings.name,
    show: () => this.show('versus'),
    exit: () => this.show('start'),
  });

  constructor() {
    requireElement('start-play', HTMLButtonElement).addEventListener('click', () => {
      void this.play();
    });
    requireElement('start-versus', HTMLButtonElement).addEventListener('click', () => {
      this.versusScreen.openHome();
      this.show('versus');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.versusScreen.away('hidden');
      } else {
        this.versusScreen.back('hidden');
      }
    });
    requireElement('start-setting', HTMLButtonElement).addEventListener('click', () => {
      this.settingsScreen.refresh();
      this.show('settings');
    });
    requireElement('start-ranking', HTMLButtonElement).addEventListener('click', () =>
      this.leaderboardDialog.open(this.gameScreen.lastSubmittedId()),
    );
    this.nicknameInput.value = this.settings.nickname;
    this.nicknameInput.addEventListener('input', () => {
      this.commit({ ...this.settings, nickname: normalizeNickname(this.nicknameInput.value) });
    });
    const startResize = new ResizeObserver(() => this.paintStartStrip());
    startResize.observe(this.startStrip);
    startResize.observe(this.startPreview);
    new HideMode(
      { hide: () => this.cover(), reveal: () => this.uncover() },
      requireElement('appbar', HTMLElement),
    );
    setLocale(loadLocale());
    this.applyLocale();
    this.libraryLoaded = this.library.load().then(() => this.settingsScreen.refresh());
    this.show('start');
    this.versusScreen.restore();
    if (this.challenge !== null) {
      trackEvent('challenge_visit');
    }
  }

  private cover(): void {
    this.beforeCover = this.current;
    const rootStyle = document.documentElement.style;
    if (this.current === 'versus') {
      rootStyle.removeProperty('--cover-height');
    } else {
      rootStyle.setProperty('--cover-height', `${this.screens[this.current].offsetHeight}px`);
    }
    this.gameScreen.pause();
    if (this.beforeCover === 'versus') {
      this.versusScreen.away('cover');
    }
    this.show('cover');
  }

  private uncover(): void {
    this.show(this.beforeCover);
    if (this.beforeCover === 'game') {
      this.gameScreen.resume();
    }
    if (this.beforeCover === 'versus') {
      this.versusScreen.back('cover');
    }
  }

  private show(name: ScreenName): void {
    this.current = name;
    for (const [key, element] of Object.entries(this.screens)) {
      element.hidden = key !== name;
    }
    if (name === 'start') {
      this.paintStartStrip();
    }
  }

  private paintStartStrip(): void {
    if (this.screens.start.hidden || this.startStrip.clientWidth === 0) {
      return;
    }
    paintEvolutionStrip(this.startStrip, () => null);
    const fits = this.startPreview.clientHeight >= MIN_PREVIEW_HEIGHT;
    this.startPreview.classList.toggle(EMPTY_PREVIEW_CLASS, !fits);
    if (fits) {
      paintStartPreview(this.startPreview);
    }
  }

  private async play(): Promise<void> {
    const images = await this.activeImages();
    this.show('game');
    this.gameScreen.start(images);
  }

  private async activeImages(): Promise<readonly HTMLImageElement[]> {
    await this.libraryLoaded;
    return loadImages(this.library.activePhotos().map((photo: PhotoEntry) => photo.image));
  }

  private commit(next: Settings): void {
    saveSettings(next);
    this.settings = next;
    this.applySettings();
  }

  private recordScore(score: number): void {
    if (score > this.settings.best) {
      this.commit({ ...this.settings, best: score });
    }
  }

  private changeLocale(locale: Locale): void {
    saveLocale(locale);
    setLocale(locale);
    this.applyLocale();
  }

  private applyLocale(): void {
    applyDocumentText();
    this.startStrip.setAttribute('aria-label', t('mergeOrderAria', { values: stripValues() }));
    this.showChallenge();
    this.applySettings();
  }

  private showChallenge(): void {
    this.startChallenge.hidden = this.challenge === null;
    if (this.challenge !== null) {
      this.startChallenge.textContent = t('challengeReceived', {
        score: formatNumber(this.challenge),
        rank: t(rankNameKey(rankOf(this.challenge))),
      });
    }
  }

  private applySettings(): void {
    const name = this.displayName();
    document.title = name;
    this.title.textContent = name;
    this.appTitle.textContent = name;
    this.documents.render();
    this.best.hidden = this.settings.best === 0;
    this.best.textContent = t('bestScore', { score: formatNumber(this.settings.best) });
    document.body.style.backgroundImage =
      this.settings.background === null ? '' : `url("${this.settings.background}")`;
  }

  private displayName(): string {
    return this.settings.name === DEFAULT_NAME ? t('defaultName') : this.settings.name;
  }
}
