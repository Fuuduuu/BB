// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useSessionStore } from '@pcbk/ui';
import { Library } from './Library';
import { usePlaceStore } from './place-store';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  usePlaceStore.getState().reset();
  useSessionStore.getState().reset('');
});

function row(name: string) {
  return screen.getByRole('button', { name });
}

function icon(name: string) {
  return row(name).querySelector('svg[data-silhouette]')!;
}

function preview(name: string) {
  fireEvent.click(row(name));
  return screen.getByRole('img');
}

test('library_icon_uses_v2_pad_and_body_style', () => {
  render(<Library />);
  const smd = icon('Takisti SMD');
  const pad = smd.querySelector('[data-pad="1"]')!;
  const body = smd.querySelector('rect:not([data-pad])')!;
  expect.soft(smd.getAttribute('width')).toBe('44');
  expect.soft(smd.getAttribute('height')).toBe('30');
  const [, , width, height] = smd.getAttribute('viewBox')!.split(' ').map(Number);
  expect.soft(width).toBeGreaterThanOrEqual(2.6);
  expect.soft(height).toBeGreaterThanOrEqual(2.6);
  expect.soft(pad.getAttribute('fill')).toBe('var(--pad)');
  expect.soft(pad.getAttribute('stroke')).toBe('var(--pad-edge)');
  expect.soft(pad.getAttribute('stroke-width')).toBe('0.8');
  // The generated 0805 pad measures 1 × 1.35 mm.
  expect.soft(pad.getAttribute('rx')).toBe('0.25');
  expect.soft(body.getAttribute('fill')).toBe('var(--body)');
  expect.soft(body.getAttribute('fill-opacity')).toBe('0.07');
  expect.soft(body.getAttribute('stroke')).toBe('var(--body)');
  expect.soft(body.getAttribute('stroke-width')).toBe('1.3');
  expect.soft(pad.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect.soft(pad.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  expect.soft(body.getAttribute('vector-effect')).toBe('non-scaling-stroke');

  const tht = icon('Takisti THT');
  const first = tht.querySelector('[data-pad="1"]')!;
  const next = tht.querySelector('[data-pad="2"]')!;
  const hole = tht.querySelector('[data-drill="2"]');
  expect.soft(first.tagName).toBe('rect');
  expect.soft(Number(first.getAttribute('width'))).toBe(Number(first.getAttribute('height')));
  expect
    .soft(Number(first.getAttribute('rx')))
    .toBeCloseTo(Number(first.getAttribute('width')) * 0.06);
  expect.soft(next.tagName).toBe('circle');
  expect.soft(hole?.getAttribute('fill')).toBe('var(--drill)');
  expect.soft(Number(hole?.getAttribute('r'))).toBeCloseTo(Number(next.getAttribute('r')) * 0.4);
});

function expectAnodeOutside(svg: Element) {
  const mark = svg.querySelector('[data-mark="plus"]')!;
  const coordinates = mark
    .getAttribute('d')!
    .match(/-?\d+(?:\.\d+)?/g)!
    .map(Number);
  const xs = coordinates.filter((_, index) => index % 2 === 0);
  // The 6.3 mm radial capacitor's anode is on the negative-x side.
  expect.soft(Math.max(...xs)).toBeLessThan(-3.15);
}

test('library_preview_marks_pin1_polarity_and_type', () => {
  render(<Library />);
  const soic = preview('SOIC');
  expect.soft(soic.querySelector('[data-pin1]')?.getAttribute('fill')).toBe('var(--body)');
  const chamfer = soic.querySelector('[data-body]');
  // The chamfer replaces a rectangular corner with two vertices.
  expect.soft(chamfer?.getAttribute('points')?.trim().split(' ') ?? []).toHaveLength(5);

  const radial = preview('Elektrolüüt THT');
  expectAnodeOutside(radial);
  const radialIcon = icon('Elektrolüüt THT');
  expect.soft(radialIcon.querySelector('[data-mark="plus"]')).not.toBeNull();
  if (radialIcon.querySelector('[data-mark="plus"]')) expectAnodeOutside(radialIcon);
  const diodeBand = preview('Diood THT').querySelector('[data-mark="band"]');
  expect.soft(diodeBand?.getAttribute('fill')).toBe('var(--body)');
  expect.soft(diodeBand?.getAttribute('fill-opacity')).toBe('0.35');

  expect.soft(icon('Takisti SMD').querySelector('[data-library-mark]')?.textContent).toBe('103');
  expect
    .soft(icon('Keraamiline kondensaator SMD').querySelectorAll('[data-library-mark] line'))
    .toHaveLength(2);
  expect.soft(icon('Induktiivsus SMD').querySelector('[data-library-mark] path')).not.toBeNull();
  expect.soft(icon('Kaitse SMD').querySelector('[data-library-mark] path')).not.toBeNull();
});

function previewWidth(width: number) {
  const otherwise = HTMLDivElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLDivElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLDivElement,
  ) {
    return this.matches('.pcbk-library__preview')
      ? new DOMRect(0, 0, width, (width * 3) / 5)
      : otherwise.call(this);
  });
}

test('library_preview_numbers_pads_when_large_enough', () => {
  previewWidth(240);
  render(<Library />);
  const soic = preview('SOIC');
  const numbers = Array.from(soic.querySelectorAll('[data-pad-number]'));
  expect
    .soft(numbers.map((number) => number.textContent))
    .toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  for (const number of numbers) {
    const pad = soic.querySelector('[data-pad="' + number.textContent + '"]')!;
    expect(Number(number.getAttribute('x'))).toBeCloseTo(
      Number(pad.getAttribute('x')) + Number(pad.getAttribute('width')) / 2,
    );
    expect(Number(number.getAttribute('y'))).toBeCloseTo(
      Number(pad.getAttribute('y')) + Number(pad.getAttribute('height')) / 2,
    );
  }

  const header = preview('Pinnirida 1×N');
  const first = header.querySelector('[data-pad="1"]')!;
  const firstNumber = header.querySelector('[data-pad-number="1"]');
  expect.soft(firstNumber?.textContent).toBe('1');
  expect
    .soft(Number(firstNumber?.getAttribute('y')))
    .toBeGreaterThan(Number(first.getAttribute('y')) + Number(first.getAttribute('height')));

  const qfp = preview('QFP');
  expect(qfp.querySelectorAll('[data-pad]')).toHaveLength(44);
  expect(qfp.querySelectorAll('[data-pad-number]')).toHaveLength(0);

  const chip = preview('Takisti SMD');
  fireEvent.change(screen.getByRole('combobox', { name: 'Korpus' }), {
    target: { value: '0402' },
  });
  expect(
    Array.from(chip.querySelectorAll('[data-pad-number]'), (number) => number.textContent),
  ).toEqual(['1', '2']);
});

test('library_row_shows_dimension_text', () => {
  render(<Library />);
  const rows = [
    ['Takisti SMD', '0805 · 2,0×1,25'],
    ['Elektrolüüt THT', 'Ø6,3 · samm 2,5'],
    ['Takisti THT', 'samm 10,16'],
    ['SOIC', 'keha 3,9 · 8 jalga'],
    ['USB-C', '16 jalga'],
  ] as const;
  for (const [name, dimensions] of rows) {
    expect.soft(within(row(name)).queryByText(dimensions, { exact: true }), name).not.toBeNull();
  }
});
