import type { Snapshot } from '@pcbk/contracts';

export const PRACTICE_PHOTO_SHA256 =
  '927604ef290e36791bcbf35021bcdc04d38323c5ec7422ef62dc645275a1cb24';

export function activePhoto(snapshot: Snapshot) {
  return snapshot.doc.photos.find(({ id }) => id === snapshot.doc.activePhotoId);
}

export function practicePhotoId(snapshot: Snapshot) {
  const photo = activePhoto(snapshot);
  return photo?.widthPx === 1200 && photo.heightPx === 760 ? photo.id : undefined;
}

export function isPracticeBoard(snapshot: Snapshot, digests: ReadonlyMap<string, string | null>) {
  const id = practicePhotoId(snapshot);
  return id !== undefined && digests.get(id) === PRACTICE_PHOTO_SHA256;
}

export const practiceBoard = {
  photoName: 'led-board.png',
  story: 'LED ei põle, uurime miks',
  question: 'Kust plaat toite saab?',
  answer: 'Pistikust J1',
  next: 'Kontrolli, kas J1 + ja − vahel piiksub.',
  component: 'J1',
  measurementHints: [
    { lessonId: 'measurements.connect', ref: 'D1', name: 'K' },
    { lessonId: 'nets.power', ref: 'R1', near: { x: 433, y: 312 } },
    { lessonId: 'measurements.keypoints', ref: 'D1', name: 'A' },
  ],
} as const;

export async function practicePhoto(): Promise<File> {
  const response = await fetch(new URL('./practice/led-board.png', import.meta.url));
  if (!response.ok) throw new Error('Harjutusplaadi foto laadimine ebaõnnestus.');
  return new File([await response.blob()], practiceBoard.photoName, { type: 'image/png' });
}
