import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry,
  LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Object3D, Quaternion, Shape, SphereGeometry,
  TubeGeometry, Vector2, Vector3, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/* Two materials carry the whole collection: plaster for the setting, signal
   red for what the theorem asserts. `dark` appears once, for Black's king. */
export const plaster = new MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
export const plasterShell = new MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.9, side: 2 });
export const signal = new MeshStandardMaterial({ color: 0xff3d14, roughness: 0.42 });
export const dark = new MeshStandardMaterial({ color: 0x2b2833, roughness: 0.5 });
const incision = new LineBasicMaterial({ color: 0x8b8274, transparent: true, opacity: 0.45 });

type P3 = [number, number, number];
export const v3 = (p: P3) => new Vector3(...p);

export function mesh(geo: BufferGeometry, mat: Material, pos: P3 = [0, 0, 0]): Mesh {
  const m = new Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  m.position.set(...pos);
  return m;
}

/** Bevelled block resting on y = `y`, centred on (x, z). */
export function block(w: number, h: number, d: number, mat: Material, [x, y, z]: P3, r = 0.02): Mesh {
  const rad = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  return mesh(new RoundedBoxGeometry(w, h, d, 2, rad), mat, [x, y + h / 2, z]);
}

export const ball = (p: P3, r: number, mat: Material) => mesh(new SphereGeometry(r, 32, 20), mat, p);

export function cylinder(r: number, h: number, mat: Material, [x, y, z]: P3, r2 = r): Mesh {
  return mesh(new CylinderGeometry(r2, r, h, 40), mat, [x, y + h / 2, z]);
}

const UP = new Vector3(0, 1, 0);
export function rod(a: P3, b: P3, r: number, mat: Material): Mesh {
  const A = v3(a), B = v3(b);
  const dir = B.clone().sub(A);
  const m = mesh(new CylinderGeometry(r, r, Math.max(dir.length(), 1e-4), 12), mat);
  m.position.copy(A).addScaledVector(dir, 0.5);
  m.quaternion.copy(new Quaternion().setFromUnitVectors(UP, dir.normalize()));
  return m;
}

/** Smooth tube through points, with rounded ends. */
export function tube(pts: P3[], r: number, mat: Material): Group {
  const g = new Group();
  if (pts.length < 2) return g;
  const curve = new CatmullRomCurve3(pts.map(v3), false, 'centripetal');
  g.add(mesh(new TubeGeometry(curve, Math.max(pts.length * 3, 24), r, 12), mat), ball(pts[0], r, mat), ball(pts[pts.length - 1], r, mat));
  return g;
}

/** Straight-segment path: rods with a ball at every joint. */
export function path(pts: P3[], r: number, mat: Material, joint = r): Group {
  const g = new Group();
  pts.forEach((p, i) => {
    g.add(ball(p, joint, mat));
    if (i) g.add(rod(pts[i - 1], p, r, mat));
  });
  return g;
}

export function lathe(profile: [number, number][], mat: Material, pos: P3 = [0, 0, 0], start = 0, length = Math.PI * 2): Mesh {
  return mesh(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 64, start, length), mat, pos);
}

/** Extrudes a closed 2-D outline along z, centred on `z`. */
export function slab(outline: [number, number][], depth: number, mat: Material, z: number): Mesh {
  const s = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  return mesh(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }), mat, [0, 0, z - depth / 2]);
}

/**
 * A cast block whose top is the graph of `f`, like the plaster surface models
 * universities bought in the 1880s: smooth top, sheer sides, fine incised grid.
 * `place` maps the unit square to the floor plan, so the plan need not be square.
 */
export function cast(
  f: (u: number, v: number) => number,
  { w = 2, d = 2, n = 64, lines = 8, place }: { w?: number; d?: number; n?: number; lines?: number; place?: (u: number, v: number) => [number, number] } = {},
): Group {
  const at = place ?? ((u: number, v: number): [number, number] => [(u - 0.5) * w, (v - 0.5) * d]);
  const g = new Group();
  const N = n + 1;

  const pos = new Float32Array(N * N * 3);
  const idx: number[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = i / n, v = j / n;
      const [x, z] = at(u, v);
      pos.set([x, Math.max(f(u, v), 0.02), z], (j * N + i) * 3);
      if (i < n && j < n) {
        const a = j * N + i;
        idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
      }
    }
  const top = new BufferGeometry();
  top.setAttribute('position', new BufferAttribute(pos, 3));
  top.setIndex(idx);
  top.computeVertexNormals();
  g.add(mesh(top, plaster));

  // Sheer sides, unshared vertices so the rim stays crisp.
  const side: number[] = [];
  const edge = (a: number, b: number) => {
    const A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], B = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]];
    side.push(...A, A[0], 0, A[2], ...B, ...B, A[0], 0, A[2], B[0], 0, B[2]);
  };
  for (let i = 0; i < n; i++) {
    edge(n * N + i, n * N + i + 1); // front
    edge(i + 1, i); // back
    edge(i * N, (i + 1) * N); // left
    edge((i + 1) * N + n, i * N + n); // right
  }
  const sides = new BufferGeometry();
  sides.setAttribute('position', new BufferAttribute(new Float32Array(side), 3));
  sides.computeVertexNormals();
  g.add(mesh(sides, plaster));

  if (lines) {
    const seg: number[] = [];
    const y = (u: number, v: number) => Math.max(f(u, v), 0.02) + 0.003;
    for (let k = 0; k <= lines; k++)
      for (let i = 0; i < n; i++) {
        const c = k / lines, s = i / n, e = (i + 1) / n;
        const [x1, z1] = at(c, s), [x2, z2] = at(c, e), [x3, z3] = at(s, c), [x4, z4] = at(e, c);
        seg.push(x1, y(c, s), z1, x2, y(c, e), z2, x3, y(s, c), z3, x4, y(e, c), z4);
      }
    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(seg), 3));
    g.add(new LineSegments(lg, incision));
  }
  return g;
}

export function disposeGroup(o: Object3D) {
  o.traverse((c) => {
    const geo = (c as Mesh).geometry as BufferGeometry | undefined;
    geo?.dispose();
  });
}
