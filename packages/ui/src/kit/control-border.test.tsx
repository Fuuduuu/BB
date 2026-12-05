// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Button, Field } from './index';

const tokens = readFileSync('packages/ui/src/kit/tokens.css', 'utf8');
const kit = readFileSync('packages/ui/src/kit/kit.css', 'utf8');
const shell = readFileSync('packages/ui/src/shell/shell.css', 'utf8');
const measure = readFileSync('packages/features/measurements/ui/measure-block.css', 'utf8');
const styles: HTMLStyleElement[] = [];

afterEach(() => {
  cleanup();
  styles.splice(0).forEach((style) => style.remove());
});

function stylesheet(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  styles.push(style);
  return style.sheet!;
}

function themeTokens() {
  const rules = stylesheet(tokens).cssRules;
  return [
    (rules[0] as CSSStyleRule).style,
    ((rules[1] as CSSMediaRule).cssRules[0] as CSSStyleRule).style,
    (rules[2] as CSSStyleRule).style,
  ];
}

function luminance(color: string) {
  const channels = color
    .match(/^rgb\((\d+), (\d+), (\d+)\)$/)
    ?.slice(1)
    .map(Number);
  expect(channels, color).toBeDefined();
  const [red, green, blue] = channels!.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function rgb(css: string) {
  const reference = document.createElement('span');
  reference.style.color = css;
  return reference.style.color;
}

function contrast(foreground: string, background: string) {
  const fg = luminance(foreground);
  const bg = luminance(background);
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

function applyTheme(theme: CSSStyleDeclaration, css: string) {
  // jsdom does not resolve custom properties; keep selectors and cascade intact.
  return stylesheet(
    css.replace(/var\((--[\w-]+)\)/g, (_, name: string) => theme.getPropertyValue(name)),
  );
}

test('input_border_contrast_at_least_3_to_1_in_both_themes', () => {
  render(
    <section className="bb-panel" aria-label="Paneel">
      <Field label="Tähis" />
      <Button>Muuda</Button>
    </section>,
  );
  const panel = screen.getByRole('region');
  const input = screen.getByRole('textbox');
  const secondary = screen.getByRole('button');
  for (const theme of themeTokens()) {
    applyTheme(theme, kit);
    input.blur();
    const background = getComputedStyle(panel).backgroundColor;
    for (const control of [input, secondary]) {
      expect(contrast(getComputedStyle(control).borderTopColor, background)).toBeGreaterThanOrEqual(
        3,
      );
    }
    input.focus();
    const focused = getComputedStyle(input);
    const focus = rgb(theme.getPropertyValue('--focus').trim());
    expect(focused.outline).toBe(`2px solid ${focus}`);
    expect(focused.borderTopColor).toBe(focus);
    expect(contrast(focus, rgb(theme.getPropertyValue('--frame')))).toBeGreaterThanOrEqual(3);
    expect(
      contrast(
        rgb(theme.getPropertyValue('--frame-border')),
        rgb(theme.getPropertyValue('--frame')),
      ),
    ).toBeGreaterThanOrEqual(3);
    expect(contrast(focused.borderTopColor, background)).toBeGreaterThanOrEqual(3);
  }
});

function customProperties(theme: CSSStyleDeclaration) {
  const names = Array.from(theme).filter((name) => name.startsWith('--'));
  return Object.fromEntries(names.map((name) => [name, theme.getPropertyValue(name).trim()]));
}

test('dark_theme_uses_gold_black_palette', () => {
  const themes = themeTokens();
  const dark = customProperties(themes[2]!);
  expect(customProperties(themes[1]!)).toEqual(dark);
  expect(dark).toMatchObject({
    '--bg': '#191c19',
    '--panel': '#222622',
    '--well': '#2a2e28',
    '--line': '#383e35',
    '--line-2': '#485044',
    '--control-border': '#7f887a',
    '--ink': '#f0f0e7',
    '--ink-2': '#c0c6b8',
    '--ink-3': '#a1aa9c',
    '--accent': '#ecc17a',
    '--accent-hi': '#f7d99d',
    '--accent-ink': '#262619',
    '--accent-soft': '#403827',
    '--focus': '#99bcff',
    '--canvas': '#1b332d',
    '--grid': 'rgba(159, 188, 165, 0.12)',
    '--ok': '#87cda2',
    '--danger': '#ee9f91',
    '--sel': '#70e1d4',
  });
  expect(customProperties(themes[0]!)).toMatchObject({
    '--bg': '#e6e5de',
    '--accent': '#8b581e',
    '--focus': '#397bc0',
    '--canvas': '#e4e6dc',
  });
});

test('graphite_theme_text_contrast_meets_4_5_in_both_themes', () => {
  const themes = themeTokens();
  expect(customProperties(themes[1]!)).toEqual(customProperties(themes[2]!));
  render(
    <section className="pcbk-app">
      <div role="region" aria-label="Paneel" className="bb-panel">
        <p className="bb-field__hint">Abitekst</p>
        <div className="pcbk-tabs">
          <button type="button" aria-selected="true">
            Teek
          </button>
        </div>
        <Button variant="primary">Salvesta</Button>
        <div className="pcbk-measure-block">
          <input aria-label="Näidu väärtus" className="bb-input pcbk-measure-value" />
        </div>
      </div>
    </section>,
  );
  const panel = screen.getByRole('region');
  for (const theme of themes) {
    applyTheme(theme, [measure, kit, shell].join('\n'));
    const panelStyle = getComputedStyle(panel);
    expect(contrast(panelStyle.color, panelStyle.backgroundColor)).toBeGreaterThanOrEqual(7);
    expect(
      contrast(rgb(theme.getPropertyValue('--ink-3')), panelStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        rgb(theme.getPropertyValue('--frame-active-ink')),
        rgb(theme.getPropertyValue('--frame-active')),
      ),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(getComputedStyle(screen.getByText('Abitekst')).color, panelStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(4.5);
    const reading = screen.getByRole('textbox');
    expect(getComputedStyle(reading).backgroundColor).toBe(rgb(theme.getPropertyValue('--lcd')));
    expect(getComputedStyle(reading).color).toBe(rgb(theme.getPropertyValue('--lcd-ink')));
    for (const control of [screen.getByText('Teek'), screen.getByText('Salvesta'), reading]) {
      const style = getComputedStyle(control);
      expect(contrast(style.color, style.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test.each([
  [0, 'rgb(120, 128, 118)'],
  [1, 'rgb(127, 136, 122)'],
  [2, 'rgb(127, 136, 122)'],
] as const)('controls use the contrasting border in theme branch %s', (branch, border) => {
  const theme = themeTokens()[branch]!;
  applyTheme(theme, kit);
  render(
    <>
      <Field label="Tähis" />
      <select className="bb-input" aria-label="Toide">
        <option>Teadmata</option>
      </select>
      <textarea className="bb-input" aria-label="Märkus" />
      <Button>Muuda</Button>
      <Button variant="primary">Salvesta</Button>
      <Field label="Vigane" error="Vigane väärtus" />
      <div className="bb-dialog" role="dialog" aria-label="Näidis" />
    </>,
  );
  for (const control of [
    screen.getByRole('textbox', { name: 'Tähis' }),
    screen.getByRole('combobox', { name: 'Toide' }),
    screen.getByRole('textbox', { name: 'Märkus' }),
    screen.getByRole('button', { name: 'Muuda' }),
  ]) {
    expect(getComputedStyle(control).borderTopColor).toBe(border);
  }
  const primary = screen.getByRole('button', { name: 'Salvesta' });
  const reference = document.createElement('span');
  reference.style.color = theme.getPropertyValue('--line-2');
  expect(getComputedStyle(screen.getByRole('dialog', { name: 'Näidis' })).borderTopColor).toBe(
    reference.style.color,
  );
  reference.style.color = theme.getPropertyValue('--accent');
  expect(getComputedStyle(primary).borderTopColor).toBe(reference.style.color);
  expect(getComputedStyle(primary).backgroundColor).toBe(reference.style.color);
  reference.style.color = theme.getPropertyValue('--danger');
  expect(getComputedStyle(screen.getByRole('textbox', { name: 'Vigane' })).borderTopColor).toBe(
    reference.style.color,
  );
  const input = screen.getByRole('textbox', { name: 'Tähis' });
  input.focus();
  reference.style.color = theme.getPropertyValue('--focus');
  expect(input.matches(':focus-visible')).toBe(true);
  expect(getComputedStyle(input).borderTopColor).toBe(reference.style.color);
});
