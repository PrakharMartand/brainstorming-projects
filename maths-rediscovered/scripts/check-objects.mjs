#!/usr/bin/env node
// Builds every 3D object at several dial settings and checks the geometry:
// no NaNs, stands on its plinth inside the framing sphere, and always has a
// red part (what the theorem asserts). Kept out of `npm test` because the
// daily feed job runs that without installing dependencies.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, ws: false }, appType: 'custom' });
const problems = [];
let built = 0;
try {
  const [{ MODELS, BOUND }, { signal }, { OBJECTS }, three] = await Promise.all([
    server.ssrLoadModule('/src/three/models.ts'),
    server.ssrLoadModule('/src/three/kit.ts'),
    server.ssrLoadModule('/src/content/objects.ts'),
    server.ssrLoadModule('three'),
  ]);
  for (const [key, make] of Object.entries(MODELS)) {
    const { min, max, step, rest, read } = OBJECTS[key].dial;
    const snap = (x) => Math.min(max, min + Math.round((x - min) / step) * step);
    for (const dial of new Set([min, rest, max, snap(min + (max - min) * 0.33), snap(min + (max - min) * 0.7)])) {
      const say = (msg) => problems.push(`${key} at ${dial}: ${msg}`);
      const g = make(dial);
      built++;
      let red = false;
      g.traverse((o) => {
        if (o.material === signal) red = true;
        const p = o.geometry?.attributes.position;
        if (p && p.array.some((v) => !Number.isFinite(v))) say('geometry contains NaN');
      });
      if (!red) say('nothing is red');
      const box = new three.Box3().setFromObject(g);
      if (box.min.y < -0.02) say(`sinks below its plinth (${box.min.y.toFixed(2)})`);
      const v = new three.Vector3();
      let far = 0;
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        const p = o.geometry?.attributes.position;
        if (!p || o.isInstancedMesh) return;
        for (let i = 0; i < p.count; i += 3) far = Math.max(far, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceTo(BOUND.center));
      });
      if (far > BOUND.radius + 0.12) say(`reaches ${far.toFixed(2)}, outside the frame (${BOUND.radius})`);
      if (/NaN|undefined|Infinity/.test(read(dial))) say(`dial reads "${read(dial)}"`);
    }
  }
} finally {
  await server.close();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${built} objects built, all sound.`);
