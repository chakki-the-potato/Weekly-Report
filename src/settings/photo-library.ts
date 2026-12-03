import { t } from '../i18n/i18n';
import type { PhotoEntry } from './photo-entry';
import { planInitialSets } from './photo-set-migration';
import {
  createSetId,
  deletePhotoSet,
  loadStoredPhotoSets,
  savePhotoSet,
  type PhotoSet,
  type StoredPhotoSet,
} from './photo-set-store';
import { takeLegacyPhotos } from './settings-store';

export interface ActiveSetAccess {
  activeSetId(): string | null;
  setActiveSetId(id: string): void;
}

export class PhotoLibrary {
  private entries: StoredPhotoSet[] = [];

  constructor(private readonly access: ActiveSetAccess) {}

  async load(): Promise<void> {
    const legacyPhotos = takeLegacyPhotos();
    const stored = await loadStoredPhotoSets();
    const initial = planInitialSets(
      stored.map((entry: StoredPhotoSet) => entry.set),
      legacyPhotos,
      t('defaultSetName'),
      createSetId,
    );
    if (initial === null) {
      this.entries = stored;
    } else {
      this.entries = initial.map((set: PhotoSet, index: number) => ({ set, order: index }));
      await Promise.all(this.entries.map((entry: StoredPhotoSet) => savePhotoSet(entry.set, entry.order)));
    }
    const activeId = this.active()?.id ?? null;
    if (activeId !== null && activeId !== this.access.activeSetId()) {
      this.access.setActiveSetId(activeId);
    }
  }

  sets(): readonly PhotoSet[] {
    return this.entries.map((entry: StoredPhotoSet) => entry.set);
  }

  active(): PhotoSet | null {
    const activeId = this.access.activeSetId();
    const match = this.entries.find((entry: StoredPhotoSet) => entry.set.id === activeId);
    return (match ?? this.entries[0])?.set ?? null;
  }

  activePhotos(): readonly PhotoEntry[] {
    return this.active()?.photos ?? [];
  }

  select(id: string): void {
    if (this.entries.some((entry: StoredPhotoSet) => entry.set.id === id)) {
      this.access.setActiveSetId(id);
    }
  }

  async create(name: string): Promise<PhotoSet> {
    const lastOrder = this.entries[this.entries.length - 1]?.order ?? -1;
    const entry: StoredPhotoSet = { set: { id: createSetId(), name, photos: [] }, order: lastOrder + 1 };
    await savePhotoSet(entry.set, entry.order);
    this.entries = [...this.entries, entry];
    this.access.setActiveSetId(entry.set.id);
    return entry.set;
  }

  async update(id: string, change: Partial<Pick<PhotoSet, 'name' | 'photos'>>): Promise<void> {
    const current = this.entries.find((entry: StoredPhotoSet) => entry.set.id === id);
    if (current === undefined) {
      return;
    }
    const next: StoredPhotoSet = { set: { ...current.set, ...change }, order: current.order };
    await savePhotoSet(next.set, next.order);
    this.entries = this.entries.map((entry: StoredPhotoSet) => (entry.set.id === id ? next : entry));
  }

  async remove(id: string): Promise<void> {
    if (this.entries.length <= 1) {
      return;
    }
    await deletePhotoSet(id);
    this.entries = this.entries.filter((entry: StoredPhotoSet) => entry.set.id !== id);
    if (this.access.activeSetId() === id) {
      this.access.setActiveSetId(this.entries[0].set.id);
    }
  }
}
