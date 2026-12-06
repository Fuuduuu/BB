import { expect, test, type Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { boardPin, clickBoardPin } from './full-flow-drawing';
import { geometrySeed } from './m2-4-10-geometry-seed';
import { bounds, canvas, center, createBoard, dropPhoto, photo } from './photo-flow-helpers';

const projectName = 'Helipult A4';
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });
const meter = (page: Page) => page.getByRole('region', { name: 'Mõõda', exact: true });
const voltage = (page: Page) => meter(page).getByRole('textbox', { name: 'Pinge', exact: true });

function audioBoard(): Pick<
  BoardDoc,
  'components' | 'scale' | 'netLabels' | 'connections' | 'measurements'
> {
  const sources = geometrySeed().components;
  function placed(ref: string, value: string, x: number, y: number) {
    const source = sources.find((c) => c.ref === (ref === 'C2' ? 'C1' : ref))!;
    const part: Component = {
      ...source,
      id: 'cmp_' + ref.toLowerCase(),
      ref,
      value,
      identified: ref !== 'C1',
      dnp: ref === 'C2',
      pins: source.pins.map((p, index) => ({
        ...p,
        uid: 'pin_' + ref + '_' + p.id,
        name:
          ref === 'U1'
            ? ['OUT1', 'IN1−', 'IN1+', 'GND', 'IN2+', 'IN2−', 'OUT2', 'VCC'][index]!
            : p.id,
      })),
      board: {
        footprint: ref === 'U1' ? 'soic' : 'chip',
        center: { x, y },
        rotationDeg: 0,
        scaleX: 1,
        scaleY: 1,
        side: ref === 'R2' ? 'bottom' : 'top',
        customPads: {},
        params:
          ref === 'U1' ? { pins: 8, body: 3.9 } : { size: ref.startsWith('C') ? '1206' : '0805' },
      },
    };
    return part;
  }
  const u1 = placed('U1', 'LM358', 380, 300),
    r1 = placed('R1', '10 kΩ', 200, 240),
    r2 = placed('R2', '4,7 kΩ', 240, 415),
    c1 = placed('C1', '100 nF', 590, 245),
    c2 = placed('C2', '10 µF', 590, 395);
  const contact = (c: Component, n: number) => ({ c: c.id, p: String(n), uid: c.pins[n - 1]!.uid });
  const end = (c: Component, n: number) => ({ pin: { c: c.id, p: String(n) } });
  function trace(
    id: string,
    a: Component,
    ap: number,
    b: Component,
    bp: number,
    waypoints: Vec2[],
  ): BoardDoc['connections'][number] {
    return {
      id,
      a: end(a, ap),
      b: end(b, bp),
      basis: 'assumed',
      board: { kind: 'trace', layer: 'top', widthMm: 0.23, waypoints },
    };
  }
  return {
    components: [u1, r1, r2, c1, c2],
    scale: { pxPerMm: 12, calibrated: true },
    connections: [
      trace('con_input', r1, 2, u1, 2, [
        { x: 261, y: 240 },
        { x: 313, y: 292.38 },
      ]),
      trace('con_gnd', u1, 4, r2, 2, [
        { x: 316, y: 322.86 },
        { x: 269, y: 369.86 },
        { x: 269, y: 415 },
      ]),
      trace('con_vcc', u1, 8, c1, 1, [
        { x: 480, y: 277.14 },
        { x: 512.14, y: 245 },
      ]),
      trace('con_out', u1, 7, c2, 1, [
        { x: 452, y: 292.38 },
        { x: 554.62, y: 395 },
      ]),
    ],
    netLabels: [
      { id: 'lbl_gnd', anchor: end(u1, 4), roleId: 'rol_gnd', source: 'user', name: 'GND' },
      { id: 'lbl_vcc', anchor: end(u1, 8), roleId: 'rol_5v', source: 'user', name: '+5V' },
    ],
    measurements: (
      [
        [r1, 2, 2.48],
        [c1, 1, 4.99],
        [u1, 8, 4.98],
      ] as const
    ).map(([c, n, value], i) => ({
      id: 'msr_a4_' + i,
      mode: 'voltage',
      at: contact(c, n),
      ref: contact(u1, 4),
      value,
      atLabel: c.ref + '.' + n,
      refLabel: 'U1.4',
      power: 'on',
      source: 'manual',
      takenAt: '2026-12-05T13:2' + i + ':00Z',
    })),
  };
}

async function seed(page: Page) {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption('dark');
  await createBoard(page, projectName);
  const bytes = await page.evaluate(async () => {
    const image = new OffscreenCanvas(800, 600);
    const ctx = image.getContext('2d')!;
    const enamel = ctx.createLinearGradient(0, 0, 800, 600);
    enamel.addColorStop(0, '#2d5a48');
    enamel.addColorStop(1, '#153f35');
    ctx.fillStyle = enamel;
    ctx.fillRect(0, 0, 800, 600);
    ctx.strokeStyle = '#829383';
    ctx.strokeRect(2, 2, 796, 596);
    for (const x of [25, 775])
      for (const y of [25, 575]) {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#153c32';
        ctx.fill();
        ctx.strokeStyle = '#c7af78';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    for (const [x, y, dx, dy] of [
      [35, 75, 1, 1],
      [745, 105, -1, 1],
      [40, 491, 1, -1],
      [750, 523, -1, -1],
    ] as const) {
      for (let offset = 0; offset < 40; offset += 5) {
        ctx.beginPath();
        ctx.moveTo(x, y + dy * offset);
        ctx.lineTo(x + dx * (60 + offset), y + dy * offset);
        ctx.lineTo(x + dx * (130 + offset), y + dy * (70 + offset));
        ctx.lineTo(x + dx * (235 + offset), y + dy * (70 + offset));
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#6b8262';
        ctx.stroke();
      }
    }
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#c0bfa4';
    ctx.fillText('AUDIO I/O', 72, 88);
    ctx.fillText('A4  /  CONTROL BOARD', 315, 536);
    return Array.from(
      new Uint8Array(await (await image.convertToBlob({ type: 'image/png' })).arrayBuffer()),
    );
  });
  await dropPhoto(page, canvas(page), {
    name: 'Sisendaste-pealt.png',
    mimeType: 'image/png',
    buffer: Buffer.from(bytes),
  });
  await expect(photo(page)).toBeVisible();
  await page.getByRole('button', { name: 'Tagasi avalehele' }).click();
  await page.evaluate(
    async ({ board, name }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('bb-projects', 2);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('projects', 'readwrite');
          const req = tx.objectStore('projects').openCursor();
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return tx.abort();
            if (cursor.value.doc.name !== name) return cursor.continue();
            cursor.update({
              ...cursor.value,
              doc: { ...cursor.value.doc, ...board },
              view: { ...cursor.value.view, navigatorTab: 'components', navigatorWidth: 320 },
            });
          };
          tx.oncomplete = () => resolve();
          tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Audio board missing'));
        });
      } finally {
        db.close();
      }
    },
    { board: audioBoard(), name: projectName },
  );
  await page.getByRole('button', { name: 'Ava ' + projectName, exact: true }).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(photo(page)).toBeVisible();
}

async function shot(page: Page, file: string) {
  await page.mouse.move(8, 3);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.pcbk-save-status')).toContainText('Salvestatud');
  const panel = await bounds(page.getByRole('complementary', { name: 'Navigaator', exact: true }));
  const main = await bounds(page.getByRole('main', { name: 'Plaat', exact: true }));
  const grip = await bounds(page.getByRole('separator', { name: 'Navigaatori laius' }));
  expect(panel.width).toBe(320);
  expect(main.x).toBe(panel.width + grip.width);
  expect(main.x + main.width).toBe(1500);
  expect(await page.getByRole('separator').count()).toBe(1);
  console.log(file, { panel: panel.width, canvas: main.width });
  await page.screenshot({ path: 'output/playwright/k-2/' + file + '.png', animations: 'disabled' });
}

test.use({ viewport: { width: 1500, height: 930 } });

test('single_left_panel_tabs_keep_canvas_selection', async ({ page }) => {
  await seed(page);
  await tab(page, 'Teek').click();
  await expect(page.getByRole('searchbox', { name: 'Otsi korpust' })).toBeVisible();
  await tab(page, 'Plaat').click();
  const lists = page.getByRole('tablist', { name: 'Plaadi loendid' });
  await expect(lists.getByRole('tab')).toHaveText(['Komponendid', 'Võrgud', 'Mõõtmised', 'Logi']);
  await expect(tab(page, 'Komponendid')).toHaveAttribute('aria-selected', 'true');
  await clickBoardPin(page, 'cmp_u1', '8');
  await expect(boardPin(page, 'cmp_u1', '8').locator('[stroke="var(--sel)"]')).toBeVisible();
  await expect(tab(page, 'Valitud')).toHaveAccessibleDescription('Uus valik');
  await expect(tab(page, 'Komponendid')).toHaveAttribute('aria-selected', 'true');
  await shot(page, '02-plaat');
  await page.keyboard.press('n');
  await clickBoardPin(page, 'cmp_u1', '4');
  await expect(page.getByRole('complementary', { name: 'Navigaator' })).toHaveCount(0);
  await page.keyboard.press('n');
  await expect(tab(page, 'Valitud')).toHaveAccessibleDescription('Uus valik');
  await tab(page, 'Valitud').click();
  await expect(tab(page, 'Valitud')).not.toHaveAccessibleDescription('Uus valik');
  const blackHistory = page.getByRole('region', { name: 'Mõõtmised (3)', exact: true });
  await expect(blackHistory.getByRole('listitem')).toHaveCount(3);
  await expect(blackHistory.getByText('4,98 V · U1.8 → U1.4')).toBeVisible();
  await page.getByRole('button', { name: 'Tagasi avalehele' }).click();
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption('light');
  await page.getByRole('button', { name: 'Ava ' + projectName, exact: true }).click();
  await expect(tab(page, 'Plaat')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Mõõtmised').click();
  const cap = await center(
    canvas(page).locator('[data-layer="components.bodies"] [data-component="cmp_c1"]'),
  );
  await page.mouse.click(cap.x, cap.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Märgi remont…', exact: true }).click();
  const repair = page.getByRole('dialog', { name: 'Märgi remont' });
  await repair.getByRole('textbox').fill('C1 vahetatud. Kontrolli toitepinget uuesti.');
  await expect(repair.getByText('Märgib 2 mõõtmist „enne remonti“.')).toBeVisible();
  await repair.getByRole('combobox', { name: 'Mõju' }).press('Tab');
  await expect(repair.getByRole('button', { name: 'Loobu' })).toBeFocused();
  await shot(page, '05-remont');
});

test('single_panel_m_focuses_pin_reading_and_keeps_draft', async ({ page }) => {
  await seed(page);
  await clickBoardPin(page, 'cmp_u1', '8');
  await page.keyboard.press('n');
  await expect(tab(page, 'Valitud')).toHaveCount(0);
  await page.keyboard.press('m');
  await expect(tab(page, 'Valitud')).toHaveAttribute('aria-selected', 'true');
  await expect(voltage(page)).toBeFocused();
  await meter(page).getByRole('button', { name: 'Vali musta sondi jalg' }).click();
  await clickBoardPin(page, 'cmp_u1', '4');
  await meter(page).getByRole('combobox', { name: 'Toide' }).selectOption('on');
  await voltage(page).fill('4,98');
  await expect(meter(page).getByText('U1.8', { exact: true })).toBeVisible();
  await expect(meter(page).getByText('U1.4', { exact: true })).toBeVisible();
  const history = page.getByRole('region', { name: 'Mõõtmised (1)', exact: true });
  await expect(history.getByText('4,98 V · U1.8 → U1.4')).toBeVisible();
  const belowMeter = await history.evaluate((section) => {
    const block = section.closest('aside')?.querySelector('.pcbk-measure-block');
    return !!block && !!(block.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(belowMeter).toBe(true);
  await history.evaluate((section) => section.scrollIntoView({ block: 'nearest' }));
  await expect(history.getByRole('listitem')).toBeInViewport();
  await expect(voltage(page)).toBeInViewport();
  await expect(voltage(page)).toBeFocused();
  await shot(page, '03-mootmine');
  await tab(page, 'Plaat').click();
  await tab(page, 'Mõõtmised').click();
  await expect(page.getByRole('listitem').filter({ hasText: /U1\.8\s*→ U1\.4/ })).toHaveCount(1);
  await tab(page, 'Valitud').click();
  await expect(voltage(page)).toHaveValue('4,98');
  await expect(meter(page).getByText('U1.4', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 700 });
  await tab(page, 'Valitud').focus();
  await page.keyboard.press('Home');
  await expect(tab(page, 'Teek')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'Plaat')).toBeFocused();
  await expect(tab(page, 'Mõõtmised')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'Valitud')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel', { name: 'Valitud' }).locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(canvas(page)).toBeFocused();
  await page.keyboard.press('m');
  await expect(voltage(page)).toBeFocused();
  await voltage(page).press('End');
  await page.keyboard.type('1');
  await expect(voltage(page)).toHaveValue('4,981');
  await expect(voltage(page)).toBeInViewport();
});
