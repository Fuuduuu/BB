import type { Locator, Page } from '@playwright/test';
import type { BoardDoc, EndRef, Vec2 } from '@pcbk/domain';
import { canvas, center } from './photo-flow-helpers';

export type Fixture = Awaited<ReturnType<typeof fixture>>;

export async function fixture(page: Page, name: string) {
  async function saved(): Promise<BoardDoc> {
    return page.evaluate(async (name) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<BoardDoc>((resolve, reject) => {
          const request = db.transaction('projects').objectStore('projects').getAll();
          request.onsuccess = () => {
            const project = (request.result as { doc: BoardDoc }[]).find(
              ({ doc }) => doc.name === name,
            );
            if (project) resolve(project.doc);
            else reject(new Error('The synthetic photo project is missing'));
          };
          request.onerror = () => reject(request.error);
        });
      } finally {
        db.close();
      }
    }, name);
  }
  const doc = await saved();
  const id = (ref: string) => doc.components.find((part) => part.ref === ref)!.id;
  const pin = (ref: string, p: string): EndRef => ({ pin: { c: id(ref), p } });
  const uid = (ref: string, p: string) =>
    doc.components.find((part) => part.ref === ref)!.pins.find((item) => item.id === p)!.uid;
  return { saved, id, pin, uid };
}

export const schematicCanvas = (page: Page) => page.locator('.pcbk-schematic-canvas svg[tabindex]');
export const airLines = (page: Page) => page.locator('[data-layer="connections.airLines"] line');
export const traces = (page: Page) => page.locator('[data-layer="connections.traces"] polyline');
export const jumpers = (page: Page) => page.locator('[data-layer="connections.traces"] path');
export const wires = (page: Page) =>
  page.locator('[data-layer="connections.schematic"] [data-drawing="wire"]');
export const properties = (page: Page) =>
  page.getByRole('complementary', { name: 'Omadused', exact: true });

export const row = (page: Page, ref: string) =>
  page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: `Vali ${ref}`, exact: true }),
  });
export const symbol = (page: Page, id: string) =>
  schematicCanvas(page).locator(`[data-symbol][data-component="${id}"]`);

export async function view(page: Page, name: 'Plaat' | 'Skeem') {
  await page
    .getByRole('group', { name: 'Vaade', exact: true })
    .getByRole('button', { name, exact: true })
    .click();
}

export async function press(page: Page, key: string, svg = canvas(page)) {
  await svg.focus();
  await page.keyboard.press(key);
}

export async function clickMarker(page: Page, locator: Locator) {
  const { x, y } = await center(locator);
  await page.mouse.click(x, y);
}

export const boardPin = (page: Page, id: string, pin: string) =>
  page.locator(`[data-layer="components.pins"] [data-component="${id}"] [data-pin="${pin}"]`);

export async function clickBoardPin(page: Page, id: string, pin: string) {
  await clickMarker(page, boardPin(page, id, pin));
}

async function schematicPoint(page: Page, at: Vec2) {
  return schematicCanvas(page)
    .locator('[data-scene]')
    .evaluate((element, point) => {
      const matrix = (element as SVGGraphicsElement).getScreenCTM()!;
      const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      return { x, y };
    }, at);
}

export async function clickScene(page: Page, at: Vec2) {
  const { x, y } = await schematicPoint(page, at);
  await page.mouse.click(x, y);
}

export async function clickSchematicPin(page: Page, id: string, pin: string) {
  const { x, y } = await symbol(page, id)
    .locator(`line[data-pin="${pin}"]`)
    .evaluate((element) => {
      const line = element as SVGLineElement;
      const { x, y } = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(
        line.getScreenCTM()!,
      );
      return { x, y };
    });
  await page.mouse.click(x, y);
}

export async function placeSymbols(page: Page, refs: readonly [string, Vec2][]) {
  await view(page, 'Skeem');
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  await page.getByRole('radio', { name: /^Paigutamata \(/ }).click();
  for (const [ref, at] of refs) {
    await row(page, ref).getByRole('button', { name: 'Paiguta skeemile', exact: true }).click();
    await clickScene(page, at);
  }
}

export const positions = {
  u1: { x: 226.06, y: 121.92 },
  u2: { x: 269.24, y: 154.94 },
  r5: { x: 193.04, y: 149.86 },
  c1: { x: 144.78, y: 172.72 },
  j2: { x: 231.14, y: 185.42 },
};
