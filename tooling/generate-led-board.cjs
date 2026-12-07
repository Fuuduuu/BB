const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { chromium } = require('@playwright/test');

async function generateBoard(directoryArg) {
  const size = { width: 1200, height: 760 };
  const directory = directoryArg
    ? resolve(directoryArg)
    : await mkdtemp(join(tmpdir(), 'bb-led-board-'));
  if (directoryArg) await mkdir(directory, { recursive: true });
  const output = join(directory, 'led-board.png');

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: size });
    await page.setContent(
      '<canvas width="1200" height="760"></canvas><style>body{margin:0}</style>',
    );
    await page.locator('canvas').evaluate((canvas) => {
      const c = canvas.getContext('2d');
      const rounded = (x, y, w, h, r, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      };
      c.fillStyle = '#303834';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.save();
      c.shadowColor = '#111a13';
      c.shadowBlur = 20;
      c.shadowOffsetY = 12;
      rounded(67, 60, 1066, 630, 29, '#213e2f');
      c.restore();
      const boardColor = c.createLinearGradient(0, 72, 920, 690);
      boardColor.addColorStop(0, '#307453');
      boardColor.addColorStop(1, '#164f35');
      rounded(67, 55, 1066, 630, 29, boardColor);
      let random = 127;
      const rand = () => {
        random = (Math.imul(1664525, random) + 1013904223) >>> 0;
        return random / 4294967296;
      };
      for (let i = 0; i < 16000; i++) {
        const x = 89 + rand() * 1022,
          y = 76 + rand() * 586;
        c.fillStyle = i % 2 ? '#f2f6d711' : '#0a211721';
        c.fillRect(x, y, 1 + rand() * 2, 1);
      }
      const trace = (points, width = 17) => {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.strokeStyle = '#104830';
        c.lineWidth = width + 10;
        c.stroke();
        c.strokeStyle = '#75a85e';
        c.lineWidth = width;
        c.stroke();
      };
      const disk = (x, y, radius, color) => {
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fillStyle = color;
        c.fill();
      };
      const gold = (x, y, scale = 1) => {
        disk(x, y, 26 * scale, '#122c24');
        disk(x, y, 23 * scale, '#b58c40');
        disk(x, y, 20 * scale, '#e1be6c');
        disk(x, y, 10 * scale, '#293a34');
        disk(x + 2 * scale, y + 2 * scale, 6 * scale, '#142522');
      };
      const silk = (text, x, y, size = 27) => {
        c.fillStyle = '#edf0dc';
        c.font = 'bold ' + size + 'px Consolas, monospace';
        c.fillText(text, x, y);
      };
      const outline = (x, y, w, h) => {
        c.strokeStyle = '#edf0dcb0';
        c.lineWidth = 2;
        c.strokeRect(x, y, w, h);
      };
      for (const [x, y] of [
        [121, 106],
        [1079, 106],
        [121, 634],
        [1079, 634],
      ]) {
        disk(x, y, 20, '#a49866');
        disk(x, y, 13, '#303834');
      }
      const j1 = { x: 236, upper: 312, lower: 337.4 };
      trace(
        [
          [j1.x, j1.upper],
          [301, j1.upper],
          [350, 312],
        ],
        8,
      );
      trace([
        [350, 312],
        [433, 312],
      ]);
      trace([
        [566, 312],
        [724, 312],
      ]);
      trace([
        [858, 312],
        [960, 312],
        [960, 518],
        [j1.x, 518],
        [j1.x, 425],
      ]);
      trace(
        [
          [j1.x, 425],
          [j1.x, j1.lower],
        ],
        8,
      );
      outline(j1.x - 12.7, j1.upper - 12.7, 25.4, 50.8);
      rounded(j1.x - 9, j1.upper - 9, 18, 18, 2, '#e1be6c');
      disk(j1.x, j1.upper, 4, '#293a34');
      gold(j1.x, j1.lower, 0.4);
      silk('J1', 201, 269, 38);
      silk('1  +5 V', 268, 291, 26);
      silk('2  GND', 268, 362, 26);
      outline(410, 258, 178, 108);
      gold(433, 312);
      gold(566, 312);
      rounded(447, 288, 104, 48, 14, '#e3b478');
      for (const [x, color] of [
        [463, '#97602a'],
        [478, '#2a211a'],
        [491, '#a23425'],
        [535, '#b98a31'],
      ]) {
        c.fillStyle = color;
        c.fillRect(x, 289, 8, 46);
      }
      silk('R1', 471, 233, 38);
      outline(702, 253, 178, 118);
      gold(724, 312);
      gold(858, 312);
      rounded(746, 276, 96, 72, 26, '#633a37');
      disk(791, 309, 31, '#8d362f');
      disk(783, 300, 21, '#ae5350');
      disk(776, 292, 8, '#da8b7b');
      c.fillStyle = '#c9dcc7';
      c.fillRect(826, 280, 5, 65);
      silk('D1', 755, 223, 38);
      silk('5 V', 956, 598, 26);
    });
    const png = await page.locator('canvas').screenshot({ type: 'png' });
    // The destination may be the directory containing the bundled practice photo.
    await writeFile(output, png, { flag: 'wx' });
    console.log(output);
  } finally {
    await browser.close();
  }
}

generateBoard(process.argv[2]).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
