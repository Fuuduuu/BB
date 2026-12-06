export const practiceBoard = {
  photoName: 'led-board.png',
  story: 'LED ei põle, uurime miks',
  question: 'Kust plaat toite saab?',
  answer: 'Pistikust J1',
  next: 'Leia J1 + jalg, sealt algab mõõtmine',
  component: 'J1',
  pin: '1',
} as const;

export async function practicePhoto(): Promise<File> {
  const response = await fetch(new URL('./practice/led-board.png', import.meta.url));
  if (!response.ok) throw new Error('Harjutusplaadi foto laadimine ebaõnnestus.');
  return new File([await response.blob()], practiceBoard.photoName, { type: 'image/png' });
}
