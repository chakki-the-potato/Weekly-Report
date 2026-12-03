import { requireElement } from './dom';

/** Shows a drop target over the document window while a file is dragged onto it, and hands over the dropped file. */
export class DocumentDrop {
  private readonly overlay: HTMLDivElement = requireElement('document-drop', HTMLDivElement);
  private depth = 0;

  constructor(
    target: HTMLElement,
    private readonly dropped: (file: File) => void,
  ) {
    target.addEventListener('dragenter', this.onEnter);
    target.addEventListener('dragover', this.onOver);
    target.addEventListener('dragleave', this.onLeave);
    target.addEventListener('drop', this.onDrop);
  }

  private hasFiles(event: DragEvent): boolean {
    return event.dataTransfer?.types.includes('Files') ?? false;
  }

  private readonly onEnter = (event: DragEvent): void => {
    if (!this.hasFiles(event)) {
      return;
    }
    event.preventDefault();
    this.depth += 1;
    this.overlay.hidden = false;
  };

  private readonly onOver = (event: DragEvent): void => {
    if (this.hasFiles(event)) {
      event.preventDefault();
    }
  };

  private readonly onLeave = (): void => {
    this.depth = Math.max(0, this.depth - 1);
    if (this.depth === 0) {
      this.overlay.hidden = true;
    }
  };

  private readonly onDrop = (event: DragEvent): void => {
    if (!this.hasFiles(event)) {
      return;
    }
    event.preventDefault();
    this.depth = 0;
    this.overlay.hidden = true;
    const file = event.dataTransfer?.files.item(0) ?? null;
    if (file !== null) {
      this.dropped(file);
    }
  };
}
