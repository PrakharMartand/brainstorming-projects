import {
  AmbientLight, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { VizKey } from '../types';
import { disposeGroup } from './kit';
import { BOUND, MODELS } from './models';

/**
 * One WebGL context serves every object on the page. Each draw renders into a
 * hidden canvas and is copied into the caller's 2-D canvas, so pages can show
 * many objects without hitting the browser's context limit, and nothing is
 * drawn unless a view asks for it.
 */
let renderer: WebGLRenderer | null = null;

function gl(w: number, h: number): WebGLRenderer {
  if (!renderer) {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
  }
  const c = renderer.domElement;
  if (c.width < w || c.height < h) renderer.setSize(Math.max(c.width, w), Math.max(c.height, h), false);
  return renderer;
}

function blit(ctx: CanvasRenderingContext2D, scene: Scene, cam: PerspectiveCamera, w: number, h: number) {
  const r = gl(w, h);
  const H = r.domElement.height;
  r.setViewport(0, 0, w, h);
  r.setScissor(0, 0, w, h);
  r.setScissorTest(true);
  r.render(scene, cam);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(r.domElement, 0, H - h, w, h, 0, 0, w, h);
}

function lights(scene: Scene, reach: number, map: number) {
  const key = new DirectionalLight(0xfff8ec, 2.05);
  key.position.set(-4.2, 7.5, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(map, map);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.018;
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 24 });
  // Bounce light takes the wall's colour, which is what seats the plaster in its room.
  const bounce = new HemisphereLight(0xffffff, 0x888888, 1.05);
  const rim = new DirectionalLight(0xffffff, 0.35);
  rim.position.set(5, 3, -4);
  scene.add(key, bounce, rim, new AmbientLight(0xffffff, 0.18));
  return bounce;
}

let contactTex: CanvasTexture | null = null;
function contactTexture() {
  if (contactTex) return contactTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,.36)');
  grad.addColorStop(0.62, 'rgba(0,0,0,.16)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return (contactTex = new CanvasTexture(c));
}
function contact(size: number) {
  const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

/* ------------------------------------------------------------ single object */

let solo: { scene: Scene; cam: PerspectiveCamera; bounce: HemisphereLight; turn: Group; shadow: ShadowMaterial } | null = null;
function soloStage() {
  if (solo) return solo;
  const scene = new Scene();
  const bounce = lights(scene, 2.6, 1024);
  const cam = new PerspectiveCamera(24, 1, 0.1, 60);
  const turn = new Group();
  const shadow = new ShadowMaterial({ opacity: 0.3 });
  const floor = new Mesh(new CircleGeometry(6, 48), shadow);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(turn, floor, contact(3.3));
  return (solo = { scene, cam, bounce, turn, shadow });
}

const cache = new Map<string, Group>();
function model(viz: VizKey, dial: number): Group {
  const key = `${viz}|${dial}`;
  let g = cache.get(key);
  if (g) cache.delete(key);
  else g = MODELS[viz](dial);
  cache.set(key, g); // most recently used last
  if (cache.size > 48) {
    const [old, og] = cache.entries().next().value!;
    cache.delete(old);
    disposeGroup(og);
  }
  return g;
}

export interface ObjectShot {
  viz: VizKey;
  dial: number;
  /** Degrees. */
  yaw: number;
  pitch: number;
  wall: string;
  zoom?: number;
}

const tint = new Color();
export function drawObject(canvas: HTMLCanvasElement, s: ObjectShot) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  if (!ctx || !w || !h) return;
  const st = soloStage();
  st.turn.clear();
  st.turn.add(model(s.viz, s.dial));
  st.turn.rotation.y = (s.yaw * Math.PI) / 180;
  tint.set(s.wall);
  st.bounce.groundColor.copy(tint);
  st.shadow.color.copy(tint).multiplyScalar(0.12);

  const aspect = w / h, fov = (st.cam.fov * Math.PI) / 180;
  const half = Math.min(Math.tan(fov / 2), Math.tan(fov / 2) * aspect);
  const dist = (BOUND.radius / Math.sin(Math.atan(half))) * (1 / (s.zoom ?? 1));
  const p = (s.pitch * Math.PI) / 180;
  st.cam.aspect = aspect;
  st.cam.position.set(0, BOUND.center.y + Math.sin(p) * dist, Math.cos(p) * dist);
  st.cam.lookAt(0, BOUND.center.y - 0.06, 0);
  st.cam.updateProjectionMatrix();
  blit(ctx, st.scene, st.cam, w, h);
}

/* ------------------------------------------------------------ the procession */

export interface Exhibit { viz: VizKey; dial: number; yaw: number; wall: string }

/** All objects on plinths in a curved line; `at` (fractional) is the one in front. */
export class Procession {
  private scene = new Scene();
  private cam = new PerspectiveCamera(26, 1, 0.1, 80);
  private bounce: HemisphereLight;
  private wall = new Color();
  private set = new MeshStandardMaterial({ roughness: 0.95 });
  private floorMat = new MeshStandardMaterial({ roughness: 1 });
  private stands: { root: Group; turn: Group; built: boolean; height: number }[];
  private ray = new Raycaster();

  constructor(private items: Exhibit[]) {
    this.bounce = lights(this.scene, 6.2, 2048);
    this.scene.fog = new Fog(0xffffff, 13, 27);
    const floor = new Mesh(new PlaneGeometry(120, 80), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.stands = items.map((_, i) => {
      const root = new Group(), turn = new Group();
      const height = [0.62, 1.0, 0.42, 0.82][i % 4];
      const round = i % 3 === 1;
      const plinth = new Mesh(round ? new CylinderGeometry(1.42, 1.42, height, 72) : new BoxGeometry(2.5, height, 2.5), this.set);
      plinth.position.y = height / 2;
      plinth.castShadow = plinth.receiveShadow = true;
      turn.position.y = height;
      root.add(plinth, turn, contact(5.4));
      this.scene.add(root);
      return { root, turn, built: false, height };
    });
  }

  /** Where slot `s` (0 = front and centre) stands. */
  private static slot(s: number): [number, number] {
    const a = Math.abs(s);
    return [Math.sign(s) * (3.3 * a) / (1 + 0.035 * a), -1.55 * a ** 1.12 * (a < 1 ? a ** 0.6 : 1)];
  }

  draw(canvas: HTMLCanvasElement, at: number, sway: number) {
    const ctx = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    if (!ctx || !w || !h) return;
    const n = this.items.length, i0 = Math.floor(at), f = at - i0;
    const colour = (i: number) => new Color(this.items[((i % n) + n) % n].wall);
    this.wall.copy(colour(i0)).lerp(colour(i0 + 1), f * f * (3 - 2 * f));
    this.scene.background = this.wall;
    this.scene.fog!.color.copy(this.wall);
    this.bounce.groundColor.copy(this.wall);
    this.set.color.copy(this.wall).multiplyScalar(1.02);
    this.floorMat.color.copy(this.wall).multiplyScalar(0.92);

    this.stands.forEach((st, i) => {
      let s = i - at;
      s -= Math.round(s / n) * n; // the line is a loop
      const a = Math.abs(s);
      st.root.visible = a < 5.6;
      if (!st.root.visible) return;
      if (!st.built) {
        const ex = this.items[i];
        st.turn.add(MODELS[ex.viz](ex.dial));
        st.built = true;
      }
      const [x, z] = Procession.slot(s);
      st.root.position.set(x, 0, z);
      st.root.rotation.y = -s * 0.1;
      st.turn.rotation.y = ((this.items[i].yaw + s * 26 + sway * Math.max(0, 1 - a)) * Math.PI) / 180;
    });

    const aspect = w / h;
    this.cam.aspect = aspect;
    // Narrow screens step closer to the front object instead of shrinking it.
    const back = aspect > 1.5 ? 12.9 : aspect > 1 ? 12 : 11.4;
    this.cam.position.set(0, 4.3, back);
    this.cam.lookAt(0, aspect > 1.2 ? 1.06 : 0.86, 0);
    this.cam.updateProjectionMatrix();
    blit(ctx, this.scene, this.cam, w, h);
  }

  dispose() {
    this.stands.forEach((st) => disposeGroup(st.root));
    disposeGroup(this.scene as unknown as Group);
  }

  wallCss() {
    return `#${this.wall.getHexString()}`;
  }

  /** Index of the object under a point given in −1…1 coordinates, or −1. */
  pick(x: number, y: number): number {
    this.ray.setFromCamera(new Vector2(x, y), this.cam);
    const c = new Vector3();
    let best = -1, near = Infinity;
    this.stands.forEach((st, i) => {
      if (!st.root.visible) return;
      c.copy(st.root.position).setY(st.height + 0.85);
      const along = c.clone().sub(this.ray.ray.origin).dot(this.ray.ray.direction);
      if (this.ray.ray.distanceToPoint(c) < 1.35 && along < near) { near = along; best = i; }
    });
    return best;
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}
