import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Scene units per millimetre. A regulation board is 451 mm across. */
const MM = 2.8 / 225.5;
const RADIUS = { bull: 6.35, outerBull: 15.9, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170, numbers: 196, edge: 225.5 };
const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const SISAL = { dark: "#1b1a17", light: "#cfc09c", red: "#b8241b", green: "#17613f" };
const DEPTH = 0.42;

/** Radii worth aiming a replayed throw at: treble bed, then the middle of the outer single. */
export const AIM = { treble: 103 * MM, single: 134.5 * MM };

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Pressed sisal seen end-on: short, soft fibre tips. One tile serves both colour and bump. */
function fibreTile() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const next = random(731);
  const coarse = Array.from({ length: 64 * 64 }, next);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const clump = coarse[((y >> 2) % 64) * 64 + (((x + (y >> 3)) >> 2) % 64)];
    const value = 128 + (next() - 0.5) * 120 + (clump - 0.5) * 90;
    image.data.set([value, value, value, 255], (y * size + x) * 4);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function paintFace(size: number, fibres: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const scale = size / 2 / RADIUS.edge;
  ctx.translate(size / 2, size / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = SISAL.dark;
  ctx.fillRect(-226, -226, 452, 452);
  const wedge = Math.PI / 10;
  const field = (inner: number, outer: number, from: number, to: number, colour: string) => {
    ctx.beginPath();
    ctx.arc(0, 0, outer, from, to);
    ctx.arc(0, 0, inner, to, from, true);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (let i = 0; i < 20; i++) {
    const from = -Math.PI / 2 - wedge / 2 + i * wedge, to = from + wedge;
    const single = i % 2 ? SISAL.light : SISAL.dark, ring = i % 2 ? SISAL.green : SISAL.red;
    field(RADIUS.outerBull, RADIUS.doubleOut, from, to, single);
    field(RADIUS.trebleIn, RADIUS.trebleOut, from, to, ring);
    field(RADIUS.doubleIn, RADIUS.doubleOut, from, to, ring);
  }
  field(0, RADIUS.outerBull, 0, Math.PI * 2, SISAL.green);
  field(0, RADIUS.bull, 0, Math.PI * 2, SISAL.red);

  // Used, not new: closed-up holes gather around treble 20, treble 19 and the bull.
  const next = random(97);
  for (const [x, y, spread, count] of [[0, -103, 34, 150], [-32, 98, 30, 90], [0, 0, 26, 90], [0, -40, 120, 160]]) {
    for (let i = 0; i < count; i++) {
      const angle = next() * Math.PI * 2, reach = spread * next() ** 0.7;
      const hx = x + Math.cos(angle) * reach, hy = y + Math.sin(angle) * reach;
      ctx.fillStyle = "#0000004d";
      ctx.fillRect(hx, hy, 0.9, 0.9);
      ctx.fillStyle = "#ffffff1f";
      ctx.fillRect(hx - 0.7, hy + 0.7, 1.1, 0.7);
    }
  }
  // Wires press into the sisal: a soft dark line on the side away from the light.
  ctx.save();
  ctx.translate(0.9, 1.1);
  ctx.strokeStyle = "#0000006b";
  ctx.lineWidth = 1.7;
  for (const radius of [RADIUS.bull, RADIUS.outerBull, RADIUS.trebleIn, RADIUS.trebleOut, RADIUS.doubleIn, RADIUS.doubleOut]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const angle = (i + 0.5) * wedge;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * RADIUS.outerBull, Math.sin(angle) * RADIUS.outerBull);
    ctx.lineTo(Math.cos(angle) * RADIUS.doubleOut, Math.sin(angle) * RADIUS.doubleOut);
    ctx.stroke();
  }
  ctx.restore();

  ctx.setTransform(size / 1024, 0, 0, size / 1024, 0, 0);
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = ctx.createPattern(fibres, "repeat")!;
  ctx.fillRect(0, 0, 1024, 1024);
  return canvas;
}

type Point = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point[] =>
  Array.from({ length: 13 }, (_, i) => {
    const angle = THREE.MathUtils.degToRad(from + ((to - from) * i) / 12);
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry];
  });
const line = (...points: Point[]): Point[] =>
  points.flatMap((point, i) => {
    const end = points[i + 1];
    return end ? [0, 0.1, 0.5, 0.9].map((step): Point => [point[0] + (end[0] - point[0]) * step, point[1] + (end[1] - point[1]) * step]) : [point];
  });
const SIX = [...line([0.5, 1], [0.12, 0.55]).slice(0, -1), ...arc(0.3, 0.3, 0.3, 0.3, 160, 520)];
/** Digits as one bent wire each, on a 0.6 by 1 field. */
const DIGITS: Point[][] = [
  arc(0.3, 0.5, 0.29, 0.5, 90, 450),
  line([0.1, 0.76], [0.32, 1], [0.32, 0]),
  [...arc(0.3, 0.71, 0.28, 0.29, 170, -35), ...line([0.02, 0], [0.6, 0])],
  [...arc(0.28, 0.75, 0.26, 0.25, 150, -80), ...arc(0.28, 0.26, 0.3, 0.26, 80, -150)],
  line([0.45, 0], [0.45, 1], [0, 0.3], [0.62, 0.3]),
  [...line([0.54, 1], [0.1, 1], [0.05, 0.55]), ...arc(0.28, 0.32, 0.3, 0.32, 120, -150)],
  SIX,
  line([0.02, 1], [0.58, 1], [0.2, 0]),
  [...arc(0.3, 0.76, 0.24, 0.24, -88, 268), ...arc(0.3, 0.26, 0.3, 0.26, 92, -268)],
  SIX.map(([x, y]): Point => [0.6 - x, 1 - y]),
];

export function createBoard(textureSize: number, anisotropy: number) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    group.add(mesh);
    return mesh;
  };
  const fibres = fibreTile();
  const map = new THREE.CanvasTexture(paintFace(textureSize, fibres));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(fibres);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);
  bumpMap.anisotropy = anisotropy;
  const face = add(
    new THREE.CircleGeometry(RADIUS.edge * MM, 128),
    new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 1.5, roughness: 0.96 }),
  );
  face.receiveShadow = true;

  // A rolled steel band holds the sisal; its lip catches the light all the way round.
  const band = new THREE.MeshStandardMaterial({ color: 0x3a3a3c, metalness: 0.9, roughness: 0.38 });
  const edge = RADIUS.edge * MM;
  const profile = [[0, -DEPTH], [edge - 0.02, -DEPTH], [edge + 0.03, -DEPTH + 0.05], [edge + 0.03, 0.02], [edge + 0.018, 0.05], [edge - 0.012, 0.05], [edge - 0.025, 0.025], [edge - 0.025, -0.02]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const shell = new THREE.LatheGeometry(profile, 128);
  shell.rotateX(Math.PI / 2);
  band.side = THREE.DoubleSide;
  add(shell, band);

  const wire = new THREE.MeshStandardMaterial({ color: 0xd6d7d4, metalness: 0.95, roughness: 0.28, side: THREE.DoubleSide });
  // All wire is baked into two pieces, one that throws a shadow and one that does not. Together with the
  // dart's metal it is a single shader, and compiling shaders is what the first throw waits for.
  const flat: THREE.BufferGeometry[] = [], raised: THREE.BufferGeometry[] = [];
  for (const radius of [RADIUS.bull, RADIUS.outerBull, RADIUS.trebleIn, RADIUS.trebleOut, RADIUS.doubleIn, RADIUS.doubleOut]) {
    flat.push(new THREE.TorusGeometry(radius * MM, 0.0085, 6, radius < 20 ? 48 : 144).translate(0, 0, 0.012));
  }
  // Blade wires: a ridge facing the thrower instead of a round bar.
  const length = (RADIUS.doubleOut - RADIUS.outerBull) * MM;
  const blade = new THREE.CylinderGeometry(0.0085, 0.0085, length, 4);
  const place = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const angle = ((i + 0.5) * Math.PI) / 10;
    const middle = RADIUS.outerBull * MM + length / 2;
    place.position.set(Math.sin(angle) * middle, Math.cos(angle) * middle, 0.012);
    place.rotation.set(0, 0, -angle);
    place.updateMatrix();
    flat.push(blade.clone().applyMatrix4(place.matrix));
  }
  blade.dispose();

  // The removable number ring stands clear of the face, so it throws a real shadow.
  const height = 21 * MM, lift = 0.07;
  raised.push(new THREE.TorusGeometry((RADIUS.numbers + 14.5) * MM, 0.011, 6, 144).translate(0, 0, lift));
  const uses = DIGITS.map(() => [] as THREE.Matrix4[]);
  NUMBERS.forEach((number, i) => {
    const angle = (i * Math.PI) / 10;
    const flipped = i > 5 && i < 15;
    const digits = String(number);
    [...digits].forEach((digit, position) => {
      const offset = (position - (digits.length - 1) / 2) * height * (digits.includes("1") ? 0.68 : 0.8) * (flipped ? -1 : 1);
      const radius = RADIUS.numbers * MM;
      place.position.set(
        Math.sin(angle) * radius + Math.cos(angle) * offset,
        Math.cos(angle) * radius - Math.sin(angle) * offset,
        lift,
      );
      place.rotation.set(0, 0, -angle + (flipped ? Math.PI : 0));
      place.updateMatrix();
      uses[Number(digit)].push(place.matrix.clone());
    });
  });
  uses.forEach((matrices, digit) => {
    const curve = new THREE.CatmullRomCurve3(DIGITS[digit].map(([x, y]) => new THREE.Vector3((x - 0.3) * height, (y - 0.5) * height, 0)));
    const tube = new THREE.TubeGeometry(curve, 56, 0.0135, 6);
    for (const matrix of matrices) raised.push(tube.clone().applyMatrix4(matrix));
  });
  add(mergeGeometries(flat), wire);
  add(mergeGeometries(raised), wire).castShadow = true;
  return group;
}
