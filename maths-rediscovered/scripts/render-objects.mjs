#!/usr/bin/env node
// Renders every 3D object to public/objects/<key>.webp. Those pictures show
// while WebGL loads, and stay if a browser has none. Run after changing
// src/three/models.ts or src/content/objects.ts:
//
//   npm run objects        (needs Playwright with Chromium available)

import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const out = resolve(root, 'public/objects');
await mkdir(out, { recursive: true });

const server = await createServer({ root, logLevel: 'error', server: { port: 5198 } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  await page.goto('http://localhost:5198/favicon.svg');
  await page.goto('http://localhost:5198/');
  const shots = await page.evaluate(async () => {
    const [{ drawObject }, { OBJECTS }, { roomOf }] = await Promise.all([
      import('/src/three/engine.ts'),
      import('/src/content/objects.ts'),
      import('/src/content/rooms.ts'),
    ]);
    return Object.entries(OBJECTS).map(([viz, o]) => {
      const c = document.createElement('canvas');
      c.width = c.height = 560;
      drawObject(c, { viz, dial: o.dial.rest, yaw: o.yaw, pitch: o.pitch, wall: roomOf({ viz }).wall });
      // Fade the floor shadow out before the edge of the picture.
      const g = c.getContext('2d');
      g.globalCompositeOperation = 'destination-in';
      for (const [x, y] of [[560, 0], [0, 560]]) {
        const fade = g.createLinearGradient(0, 0, x, y);
        fade.addColorStop(0, y ? '#000' : '#0000');
        fade.addColorStop(0.09, '#000');
        fade.addColorStop(0.91, '#000');
        fade.addColorStop(1, '#0000');
        g.fillStyle = fade;
        g.fillRect(0, 0, 560, 560);
      }
      return [viz, c.toDataURL('image/webp', 0.86).split(',')[1]];
    });
  });
  for (const [viz, data] of shots) await writeFile(resolve(out, `${viz}.webp`), Buffer.from(data, 'base64'));
  console.log(`Rendered ${shots.length} objects to public/objects/`);
} finally {
  await browser.close();
  await server.close();
}
