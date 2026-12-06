import { expect, test, type Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { boardPin, clickBoardPin, schematicCanvas, symbol, view } from './full-flow-drawing';
import { bounds, canvas, center, dropPhoto, photo } from './photo-flow-helpers';

const name = 'Helipult A4';
const point = (x: number, y: number): Vec2 => ({ x, y });
const grid = (x: number, y: number) => point(2.54 * x, 2.54 * y);

function part(ref: string, value: string, center: Vec2, at: Vec2): Component {
  const chip = ref === 'U1';
  const kind = chip ? 'ic' : ref.startsWith('R') ? 'resistor' : 'capacitor';
  const names = chip ? ['OUT1', 'IN1−', 'IN1+', 'GND', 'IN2+', 'IN2−', 'OUT2', 'VCC'] : ['1', '2'];
  return {
    id: 'cmp_' + ref.toLowerCase(),
    ref,
    kind,
    value,
    marking: chip ? '358' : '',
    identified: ref !== 'C1',
    dnp: ref === 'C2',
    note: '',
    pins: names.map((name, i) => ({
      id: String(i + 1),
      name,
      uid: 'pin_' + ref + '_' + (i + 1),
      nc: false,
    })),
    board: {
      footprint: chip ? 'soic' : 'chip',
      center,
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      side: ref === 'R2' ? 'bottom' : 'top',
      customPads: {},
      params: chip ? { pins: 8, body: 3.9 } : { size: kind === 'resistor' ? '0805' : '1206' },
    },
    schematic: { symbol: chip ? 'box' : kind, at, rot: 0, mirror: false },
  };
}

function audioBoard(): Pick<
  BoardDoc,
  'components' | 'scale' | 'measurements' | 'netLabels' | 'connections'
> {
  const u1 = part('U1', 'LM358', point(380, 300), grid(60, 44));
  const r1 = part('R1', '10 kΩ', point(200, 240), grid(47, 44));
  const r2 = part('R2', '4,7 kΩ', point(240, 415), grid(47, 50));
  const c1 = part('C1', '100 nF', point(590, 245), grid(73, 43));
  const c2 = part('C2', '10 µF', point(590, 395), grid(73, 51));
  const pin = (part: Component, n: number) => ({
    c: part.id,
    p: String(n),
    uid: part.pins[n - 1]!.uid,
  });
  const end = (part: Component, n: number) => ({ pin: { c: part.id, p: String(n) } });
  const wire = (
    id: string,
    from: Component,
    a: number,
    to: Component,
    b: number,
    path: Vec2[],
    onPaper: Vec2[],
  ): BoardDoc['connections'][number] => ({
    id: 'con_' + id,
    a: end(from, a),
    b: end(to, b),
    basis: 'assumed',
    board: { kind: 'trace', layer: 'top', widthMm: 0.23, waypoints: path },
    schematic: { waypoints: onPaper },
  });
  const samples = [
    [r1, 2, 2.48],
    [c1, 1, 4.99],
    [u1, 8, 4.98],
  ] as const;
  return {
    components: [u1, r1, r2, c1, c2],
    scale: { pxPerMm: 12, calibrated: true },
    connections: [
      wire('input', r1, 2, u1, 2, [point(261, 240), point(313, 292.38)], []),
      wire(
        'gnd',
        u1,
        4,
        r2,
        2,
        [point(316, 322.86), point(269, 369.86), point(269, 415)],
        [grid(54, 46), grid(54, 50)],
      ),
      wire(
        'vcc',
        u1,
        8,
        c1,
        1,
        [point(480, 277.14), point(512.14, 245)],
        [grid(68, 46), grid(68, 43)],
      ),
      wire(
        'out',
        u1,
        7,
        c2,
        1,
        [point(452, 292.38), point(554.62, 395)],
        [grid(66, 45), grid(66, 51)],
      ),
    ],
    netLabels: [
      { id: 'lbl_gnd', anchor: end(u1, 4), roleId: 'rol_gnd', name: 'GND', source: 'user' },
      { id: 'lbl_5v', anchor: end(u1, 8), roleId: 'rol_5v', name: '+5V', source: 'user' },
    ],
    measurements: samples.map(([part, p, value], i) => ({
      id: 'msr_a4_' + i,
      mode: 'voltage',
      at: pin(part, p),
      ref: pin(u1, 4),
      value,
      atLabel: part.ref + '.' + p,
      refLabel: 'U1.4',
      power: 'on',
      source: 'manual',
      takenAt: `2026-12-05T13:2${i}:00Z`,
    })),
  };
}

// Generate a synthetic circuit-board photo in the isolated browser. No binary fixture is required.
async function boardPhoto(page: Page) {
  const bytes = await page.evaluate(async () => {
    const surface = new OffscreenCanvas(800, 600);
    const ctx = surface.getContext('2d')!;
    const mask = ctx.createLinearGradient(0, 0, 800, 600);
    mask.addColorStop(0, '#2d5a48');
    mask.addColorStop(1, '#153f35');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 800, 600);
    ctx.strokeStyle = '#829383';
    ctx.strokeRect(2, 2, 796, 596);
    function ring(x: number, y: number, r: number, edge: string) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#153c32';
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = r > 5 ? 3 : 1;
      ctx.stroke();
    }
    for (const x of [25, 775]) for (const y of [25, 575]) ring(x, y, 10, '#c7af78');
    for (const [x, y, dx, dy] of [
      [35, 75, 1, 1],
      [745, 105, -1, 1],
      [40, 491, 1, -1],
      [750, 523, -1, -1],
    ] as const) {
      for (let i = 0; i < 8; i++) {
        const offset = i * 5;
        ctx.beginPath();
        ctx.moveTo(x, y + dy * offset);
        ctx.lineTo(x + dx * (60 + offset), y + dy * offset);
        ctx.lineTo(x + dx * (130 + offset), y + dy * (70 + offset));
        ctx.lineTo(x + dx * (235 + offset), y + dy * (70 + offset));
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#6b8262';
        ctx.stroke();
        ring(x + dx * (235 + offset), y + dy * (70 + offset), 2, '#9b9668');
      }
    }
    for (const [x, y, count] of [
      [76, 48, 7],
      [78, 520, 5],
      [650, 294, 4],
      [166, 352, 3],
    ] as const) {
      ctx.fillStyle = '#202e26';
      ctx.fillRect(x, y, 14 * count + 12, 24);
      ctx.strokeStyle = '#a2a795';
      ctx.strokeRect(x, y, 14 * count + 12, 24);
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#b9a375';
        ctx.fillRect(x + 8 + i * 14, y + 8, 6, 8);
      }
    }
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#c0bfa4';
    ctx.fillText('AUDIO I/O', 72, 88);
    ctx.fillText('J3', 78, 561);
    ctx.fillText('A4  /  CONTROL BOARD', 315, 536);
    ctx.font = '9px monospace';
    ctx.fillText('REV B   •   ANALOG', 315, 551);
    const png = await surface.convertToBlob({ type: 'image/png' });
    return Array.from(new Uint8Array(await png.arrayBuffer()));
  });
  return { name: 'Sisendaste-pealt.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
}

async function seed(page: Page) {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption('dark');
  for (const [title, device] of [
    ['Kassetideki juhtplaat', 'Transpordimoodul'],
    ['Toitemoodul P12', '12 V toiteplokk'],
    [name, 'Sisendastme juhtplaat'],
  ] as const) {
    await page.getByRole('button', { name: 'Uus plaat', exact: true }).click();
    await page.getByRole('textbox', { name: 'Nimi', exact: true }).fill(title);
    await page.getByRole('textbox', { name: 'Seade / mudel' }).fill(device);
    await page.getByRole('button', { name: 'Alusta', exact: true }).click();
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    if (title === name) {
      await dropPhoto(page, canvas(page), await boardPhoto(page));
      await expect(photo(page)).toBeVisible();
    }
    await page.getByRole('button', { name: 'Tagasi avalehele' }).click();
  }
  await page.evaluate(
    async ({ name, board }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('projects', 'readwrite');
          const cursor = tx.objectStore('projects').openCursor();
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return tx.abort();
            if (entry.value.doc.name !== name) return entry.continue();
            Object.assign(entry.value.doc, board);
            entry.update({
              ...entry.value,
              view: {
                ...entry.value.view,
                navigatorTab: 'components',
                navigatorWidth: 265,
                contextWidth: 320,
              },
            });
          };
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Missing audio board'));
        });
      } finally {
        db.close();
      }
    },
    { name, board: audioBoard() },
  );
}

test.use({ viewport: { width: 1500, height: 930 } });

test('helipult_a4_graphite_theme_five_views', async ({ page }) => {
  await seed(page);
  const shot = async (file: string) => {
    await page.mouse.move(8, 3);
    await page.evaluate(() => document.fonts.ready);
    const status = page.locator('.pcbk-save-status');
    if (await status.count()) await expect(status).toContainText('Salvestatud');
    await page.screenshot({
      path: 'output/playwright/k-1/' + file + '.png',
      animations: 'disabled',
    });
  };
  const open = page.getByRole('button', { name: 'Ava ' + name, exact: true });
  await expect(page.getByText('Lohista plaadi foto siia või kleebi Ctrl+V')).toBeVisible();
  await expect(open).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ava Kassetideki juhtplaat' })).toBeVisible();
  await shot('01-avaleht');

  await open.click();
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(photo(page)).toBeVisible();
  await expect(canvas(page).locator('[data-reading-pill]')).toHaveCount(3);
  await expect(canvas(page).getByText('LM358', { exact: true })).toBeVisible();
  await shot('02-plaat');

  await clickBoardPin(page, 'cmp_u1', '8');
  await page.keyboard.press('m');
  const meter = page.getByRole('region', { name: 'Mõõda', exact: true });
  await meter.getByRole('button', { name: 'Vali musta sondi jalg' }).click();
  await clickBoardPin(page, 'cmp_u1', '4');
  await meter.getByRole('combobox', { name: 'Toide' }).selectOption('on');
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
  await meter.getByRole('textbox', { name: 'Pinge', exact: true }).fill('4,98');
  await expect(meter.getByText('U1.8', { exact: true })).toBeVisible();
  await expect(meter.getByText('U1.4', { exact: true })).toBeVisible();
  await expect(boardPin(page, 'cmp_u1', '8').locator('[stroke="var(--sel)"]')).toBeVisible();
  await shot('03-mootmine');

  await page.getByRole('button', { name: 'Tagasi avalehele' }).click();
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption('light');
  await open.click();
  await view(page, 'Skeem');
  await page.getByRole('tab', { name: 'Võrgud', exact: true }).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  const chip = await center(symbol(page, 'cmp_u1'));
  const viewport = await bounds(schematicCanvas(page).locator('..'));
  const magnification = 5.1;
  const target = point(viewport.x + viewport.width * 0.51, viewport.y + viewport.height * 0.47);
  // Keep the five symbols centred together as the wheel zooms around the cursor.
  await page.mouse.move(
    (magnification * chip.x - target.x) / (magnification - 1),
    (magnification * chip.y - target.y) / (magnification - 1),
  );
  await page.mouse.wheel(0, -Math.log(magnification) / 0.002);
  await expect
    .poll(async () =>
      Number.parseInt(
        await page
          .locator('.pcbk-view-controls')
          .getByText(/^\d+ %$/)
          .innerText(),
        10,
      ),
    )
    .toBeGreaterThan(250);
  await expect(schematicCanvas(page).getByText('IN1−', { exact: true })).toBeVisible();
  await expect(schematicCanvas(page)).toHaveCSS('transform', 'none');
  for (const id of ['cmp_r1', 'cmp_r2', 'cmp_u1', 'cmp_c1', 'cmp_c2']) {
    const box = await bounds(symbol(page, id));
    expect(box.x).toBeGreaterThan(viewport.x);
    expect(box.x + box.width).toBeLessThan(viewport.x + viewport.width);
  }
  await shot('04-skeem');

  await view(page, 'Plaat');
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  const cap = await center(
    canvas(page).locator('[data-layer="components.bodies"] [data-component="cmp_c1"]'),
  );
  await page.mouse.click(cap.x, cap.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Märgi remont…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Märgi remont' });
  await expect(dialog).toHaveCSS('background-color', 'rgb(244, 243, 237)');
  await dialog.getByRole('textbox').fill('C1 vahetatud. Kontrolli toitepinget uuesti.');
  await expect(dialog.getByText('Märgib 2 mõõtmist „enne remonti“.')).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Mõju' }).focus();
  await page.keyboard.press('Tab');
  const cancel = dialog.getByRole('button', { name: 'Loobu' });
  const save = dialog.getByRole('button', { name: 'Salvesta' });
  await expect(cancel).toBeFocused();
  await expect(cancel).toHaveCSS('outline-width', '2px');
  await expect(save).toBeEnabled();
  for (const button of [cancel, save]) {
    const contrast = await button.evaluate((el) => {
      const style = getComputedStyle(el);
      const lum = (rgb: string) => {
        const [r, g, b] = rgb
          .match(/\d+/g)!
          .map(Number)
          .map((c) => c / 255)
          .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const text = lum(style.color),
        bg = lum(style.backgroundColor);
      return (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  }
  await shot('05-remont');
});
