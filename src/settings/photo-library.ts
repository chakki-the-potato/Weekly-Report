import { t } from '../i18n/i18n';
import type { PhotoEntry } from './photo-entry';
import {
  MAX_POOL_PHOTOS,
  POOL_SET_ID,
  poolFromSets,
  removedImages,
  withNewPhotos,
  withPhotoReplaced,
  withoutImages,
} from './photo-pool';
import { planInitialSets } from './photo-set-migration';
import {
  createSetId,
  deletePhotoSet,
  loadStoredPhotoSets,
  savePhotoSet,
  type PhotoSet,
  type StoredPhotoSet,
} from './photo-set-store';
import { MAX_PHOTOS, takeLegacyPhotos } from './settings-store';

const POOL_ORDER = -1;

export interface ActiveSetAccess {
  activeSetId(): string | null;
  setActiveSetId(id: string): void;
}

export class PhotoLibrary {
  private entries: StoredPhotoSet[] = [];
  private poolPhotos: readonly PhotoEntry[] = [];

  constructor(private readonly access: ActiveSetAccess) {}

  async load(): Promise<void> {
    const legacyPhotos = takeLegacyPhotos();
    const stored = await loadStoredPhotoSets();
    const storedPool = stored.find((entry: StoredPhotoSet) => entry.set.id === POOL_SET_ID);
    const regular = stored.filter((entry: StoredPhotoSet) => entry.set.id !== POOL_SET_ID);
    const initial = planInitialSets(
      regular.map((entry: StoredPhotoSet) => entry.set),
      legacyPhotos,
      t('defaultSetName'),
      createSetId,
    );
    if (initial === null) {
      this.entries = regular;
    } else {
      this.entries = initial.map((set: PhotoSet, index: number) => ({ set, order: index }));
      await Promise.all(this.entries.map((entry: StoredPhotoSet) => savePhotoSet(entry.set, entry.order)));
    }
    if (storedPool === undefined) {
      await this.savePool(poolFromSets(this.entries.map((entry: StoredPhotoSet) => entry.set)));
    } else {
      this.poolPhotos = storedPool.set.photos;
    }
    const activeId = this.active()?.id ?? null;
    if (activeId !== null && activeId !== this.access.activeSetId()) {
      this.access.setActiveSetId(activeId);
    }
  }

  pool(): PhotoSet {
    return { id: POOL_SET_ID, name: t('allSetName'), photos: this.poolPhotos };
  }

  isPool(id: string): boolean {
    return id === POOL_SET_ID;
  }

  sets(): readonly PhotoSet[] {
    return [this.pool(), ...this.entries.map((entry: StoredPhotoSet) => entry.set)];
  }

  active(): PhotoSet | null {
    const activeId = this.access.activeSetId();
    const sets = this.sets();
    return sets.find((set: PhotoSet) => set.id === activeId) ?? sets[1] ?? sets[0] ?? null;
  }

  activePhotos(): readonly PhotoEntry[] {
    return this.active()?.photos ?? [];
  }

  maxPhotos(id: string): number {
    return this.isPool(id) ? MAX_POOL_PHOTOS : MAX_PHOTOS;
  }

  uploadRoom(id: string): number {
    const set = this.sets().find((candidate: PhotoSet) => candidate.id === id);
    const setRoom = this.maxPhotos(id) - (set?.photos.length ?? 0);
    return Math.max(0, Math.min(setRoom, MAX_POOL_PHOTOS - this.poolPhotos.length));
  }

  select(id: string): void {
    if (this.sets().some((set: PhotoSet) => set.id === id)) {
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
    if (this.isPool(id)) {
      if (change.photos !== undefined) {
        await this.updatePool(change.photos);
      }
      return;
    }
    const current = this.entries.find((entry: StoredPhotoSet) => entry.set.id === id);
    if (current === undefined) {
      return;
    }
    await this.saveEntry({ set: { ...current.set, ...change }, order: current.order });
    if (change.photos !== undefined) {
      const pool = withNewPhotos(this.poolPhotos, change.photos);
      if (pool.length !== this.poolPhotos.length) {
        await this.savePool(pool);
      }
    }
  }

  async replacePhoto(image: string, next: PhotoEntry): Promise<void> {
    const changed = this.entries.filter((entry: StoredPhotoSet) =>
      entry.set.photos.some((photo: PhotoEntry) => photo.image === image),
    );
    for (const entry of changed) {
      await this.saveEntry({
        set: { ...entry.set, photos: withPhotoReplaced(entry.set.photos, image, next) },
        order: entry.order,
      });
    }
    await this.savePool(withNewPhotos(withPhotoReplaced(this.poolPhotos, image, next), [next]));
  }

  async remove(id: string): Promise<void> {
    if (this.isPool(id) || this.entries.length <= 1) {
      return;
    }
    await deletePhotoSet(id);
    this.entries = this.entries.filter((entry: StoredPhotoSet) => entry.set.id !== id);
    if (this.access.activeSetId() === id) {
      this.access.setActiveSetId(this.entries[0].set.id);
    }
  }

  private async updatePool(photos: readonly PhotoEntry[]): Promise<void> {
    const gone = removedImages(this.poolPhotos, photos);
    for (const entry of this.entries) {
      const kept = withoutImages(entry.set.photos, gone);
      if (kept.length !== entry.set.photos.length) {
        await this.saveEntry({ set: { ...entry.set, photos: kept }, order: entry.order });
      }
    }
    await this.savePool(photos);
  }

  private async saveEntry(next: StoredPhotoSet): Promise<void> {
    await savePhotoSet(next.set, next.order);
    this.entries = this.entries.map((entry: StoredPhotoSet) => (entry.set.id === next.set.id ? next : entry));
  }

  private async savePool(photos: readonly PhotoEntry[]): Promise<void> {
    await savePhotoSet({ id: POOL_SET_ID, name: POOL_SET_ID, photos }, POOL_ORDER);
    this.poolPhotos = photos;
  }
}
