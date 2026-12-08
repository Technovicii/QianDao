export type Photo = { bytes: Buffer; mime: string };
export type StoredPhoto = Photo & { id: string };
export type UploadRelease = () => void;

/**
 * Bounded in-memory image evidence storage.
 *
 * `reserve` accounts for transient upload buffering and must be released exactly
 * once, including on failed uploads. `retain` commits a validated batch against
 * the retained-byte budget. Ownership checks stay in StudyService: callers must
 * authorize the reader before calling `find`.
 */
export interface ImageStorage {
  reserve(bytes: number): UploadRelease;
  retain(photos: Photo[]): StoredPhoto[];
  find(id: string): StoredPhoto | undefined;
}
