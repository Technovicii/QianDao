import { randomUUID } from 'node:crypto';
import { requireRule } from '../domain/errors.ts';
import type { ImageStorage, Photo, StoredPhoto, UploadRelease } from './image-storage.ts';

const maxConcurrentUploads = 4;

export class InMemoryImageStorage implements ImageStorage {
  private readonly images = new Map<string, StoredPhoto>();
  private retainedBytes = 0;
  private reservedBytes = 0;
  private activeUploads = 0;

  constructor(private readonly budget: number) {}

  reserve(bytes: number): UploadRelease {
    requireRule(
      this.activeUploads < maxConcurrentUploads,
      429,
      'UPLOAD_BUSY',
      'Too many concurrent uploads',
    );
    requireRule(
      this.retainedBytes + this.reservedBytes + bytes <= this.budget,
      413,
      'IMAGE_BUDGET',
      'Image memory budget exhausted',
    );
    this.reservedBytes += bytes;
    this.activeUploads++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        this.reservedBytes -= bytes;
        this.activeUploads--;
      }
    };
  }

  retain(photos: Photo[]): StoredPhoto[] {
    const size = photos.reduce((sum, photo) => sum + photo.bytes.length, 0);
    requireRule(
      this.retainedBytes + size <= this.budget,
      413,
      'IMAGE_BUDGET',
      'Image memory budget exhausted',
    );
    const stored = photos.map((photo) => ({ ...photo, id: randomUUID() }));
    for (const image of stored) this.images.set(image.id, image);
    this.retainedBytes += size;
    return stored.map((image) => this.copy(image));
  }

  find(id: string) {
    const image = this.images.get(id);
    return image && this.copy(image);
  }

  /** Keeps the retained buffer shared while hiding the stored record object. */
  private copy(image: StoredPhoto): StoredPhoto {
    return { id: image.id, bytes: image.bytes, mime: image.mime };
  }
}
