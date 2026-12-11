import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

test.use({ viewport: { width: 930, height: 920 }, colorScheme: 'dark' });

const button = (page: Page | Locator, name: string) =>
  page.getByRole('button', { name, exact: true });
const navigationTabs = (page: Page) =>
  page.getByRole('tablist', { name: 'Navigaator', exact: true });
const tab = (page: Page, name: string) =>
  navigationTabs(page).getByRole('tab', { name, exact: true });
const lesson = (page: Page) => page.getByRole('region', { name: 'Järgmine samm', exact: true });
const safetyLesson = (page: Page) => page.getByRole('region', { name: 'Ohutustõend', exact: true });

async function openTeacher(page: Page, title: string, initialTab = 'Teek') {
  await page.goto('/');
  await page
    .getByRole('combobox', { name: 'Välimus', exact: true })
    .selectOption({ label: 'Tume' });
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(title);
  await button(page, 'Alusta').click();
  await tab(page, initialTab).click();
  await page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ }).click();
}

async function prepareLesson(page: Page) {
  await button(lesson(page), 'Salvesta tööriistade valik').click();
  await expect(
    lesson(page).getByRole('heading', { name: 'Valmista plaat ette.', exact: true }),
  ).toBeVisible();
}

async function capture(page: Page, testInfo: TestInfo, file: string) {
  const directory = resolve(dirname(testInfo.file), '../../../output/playwright/m4-5d');
  await mkdir(directory, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(directory, file), animations: 'disabled' });
}

async function scrollSize(body: Locator) {
  return body.evaluate(({ clientHeight, scrollHeight }) => ({ clientHeight, scrollHeight }));
}

async function boxHeight(panel: Locator) {
  return panel.evaluate((node) => node.getBoundingClientRect().height);
}

async function visibleTabContentHeight(page: Page, name: string) {
  return page.getByRole('tabpanel', { name, exact: true }).evaluate((node) => {
    const { top, bottom } = node.getBoundingClientRect();
    return Math.max(0, Math.round(Math.min(bottom, window.innerHeight) - Math.max(top, 0)));
  });
}

async function expectVisibleTabRow(page: Page) {
  const tabs = navigationTabs(page);
  await expect(tabs).toBeVisible();
  expect(
    await tabs.evaluate((node) => {
      const { top, bottom } = node.getBoundingClientRect();
      return top >= 0 && bottom <= window.innerHeight;
    }),
    'Vahekaardirida peab jääma täies kõrguses nähtavale',
  ).toBe(true);
}

async function verticalScrollAreas(panel: Locator) {
  return panel.evaluate((node) =>
    [node, ...node.querySelectorAll('*')]
      .filter(
        (element) =>
          element.scrollHeight > element.clientHeight &&
          ['auto', 'scroll'].includes(getComputedStyle(element).overflowY),
      )
      .map((element) => element.className),
  );
}

test('guide_box_fits_lesson_beside_long_library', async ({ page }, testInfo) => {
  await openTeacher(page, 'Õpetaja paigutus');
  const panel = lesson(page);
  const body = panel.locator('.pcbk-guide__body');
  const tools = panel.getByRole('group', { name: 'Millised tööriistad sul on?', exact: true });
  await expect(tools).toBeVisible();
  await expect(tab(page, 'Teek')).toHaveAttribute('aria-selected', 'true');

  const expectFullHeight = async (label: string) => {
    const { clientHeight, scrollHeight } = await scrollSize(body);
    expect
      .soft(scrollHeight, label + ': kogu tunni sisu peab mahtuma nähtavale')
      .toBeLessThanOrEqual(clientHeight);
    const libraryHeight = await boxHeight(panel);
    await tab(page, 'Plaat').click();
    expect
      .soft(await boxHeight(panel), label + ': Plaadil peab olema sama kõrgus')
      .toBe(libraryHeight);
    await tab(page, 'Teek').click();
    expect
      .soft(await boxHeight(panel), label + ': Teeki naastes peab kõrgus säilima')
      .toBe(libraryHeight);
    await expectVisibleTabRow(page);
  };

  await expectFullHeight('Tööriistade valik');
  if (testInfo.errors.length === 0) await capture(page, testInfo, '01-tooriistade-kusimus.png');

  await prepareLesson(page);
  await expectFullHeight('Valmista plaat ette');
  if (testInfo.errors.length === 0) await capture(page, testInfo, '02-valmista-plaat-ette.png');
});

test('guide_box_caps_height_and_keeps_tabs_visible', async ({ page }) => {
  await page.setViewportSize({ width: 930, height: 420 });
  await openTeacher(page, 'Õpetaja madalas aknas', 'Plaat');
  await prepareLesson(page);
  const panel = lesson(page);
  const body = panel.locator('.pcbk-guide__body');
  await expectVisibleTabRow(page);
  expect
    .soft(
      await visibleTabContentHeight(page, 'Plaat'),
      'Vahekaart vajab vähemalt 120 px nähtavat sisu',
    )
    .toBeGreaterThanOrEqual(120);
  const { clientHeight, scrollHeight } = await scrollSize(body);
  expect
    .soft(scrollHeight, 'Madalas aknas ületab tund kõrguse piiri')
    .toBeGreaterThan(clientHeight);
  expect(await verticalScrollAreas(panel)).toEqual(['pcbk-guide__body']);
  const cappedHeight = await boxHeight(panel);
  await tab(page, 'Teek').click();
  expect(await boxHeight(panel)).toBe(cappedHeight);
  expect(await visibleTabContentHeight(page, 'Teek')).toBeGreaterThanOrEqual(120);
});

test('guide_safety_box_has_single_scroll_area', async ({ page }, testInfo) => {
  await openTeacher(page, 'Ohutustõendi paigutus');
  await prepareLesson(page);
  const panel = lesson(page);
  await button(panel, 'Kinnitan').click();
  const next = button(panel, 'Järgmine samm');
  await next.press('Enter');
  for (let step = 0; step < 8; step += 1) {
    await button(panel, 'Jäta vahele').click();
    await next.press('Enter');
  }

  const safety = safetyLesson(page);
  await expect(safety.getByRole('heading', { name: 'Ohutustõend', exact: true })).toBeVisible();
  const contentId = await button(safety, 'Ohutustõend').getAttribute('aria-controls');
  const body = safety.locator('[id="' + contentId + '"]');
  expect
    .soft(
      await body.evaluate((node) => getComputedStyle(node).maxHeight),
      'Ohutustõendi kehal ei ole iseseisvat kõrgusepiiri',
    )
    .toBe('none');
  expect((await verticalScrollAreas(safety)).length).toBeLessThanOrEqual(1);
  const libraryHeight = await boxHeight(safety);
  await tab(page, 'Plaat').click();
  expect(await boxHeight(safety)).toBe(libraryHeight);
  await tab(page, 'Teek').click();
  expect(await boxHeight(safety)).toBe(libraryHeight);
  expect(await visibleTabContentHeight(page, 'Teek')).toBeGreaterThanOrEqual(120);
  await expectVisibleTabRow(page);
  if (testInfo.errors.length === 0) await capture(page, testInfo, '03-ohutustund.png');
});
