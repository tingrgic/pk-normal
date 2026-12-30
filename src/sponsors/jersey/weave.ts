import * as THREE from "three";

/** A small tile of cloth: how the surface leans (red, green) and how deep it lies (alpha). */
function tile(size: number, height: (x: number, y: number) => number, strength: number, anisotropy: number) {
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => height(((x + size) % size) / size, ((y + size) % size) / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength;
    const long = Math.hypot(dx, dy, 1);
    data[i] = 127.5 + (dx / long) * 127.5;
    data[i + 1] = 127.5 + (dy / long) * 127.5;
    data[i + 2] = 255;
    data[i + 3] = 255 * at(x, y);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
const bump = (d: number, r: number) => Math.exp(-(d * d) / (r * r));

/** Piqué: small hollows in staggered rows, two columns by two rows to a tile. */
export const pique = (anisotropy: number) => tile(64, (x, y) => {
  let hollow = 0;
  for (const [cx, cy] of [[0.25, 0.25], [0.75, 0.75], [1.25, 0.25], [-0.25, 0.75], [0.25, 1.25], [0.75, -0.25], [0.25, -0.75], [0.75, 1.75]] as const) {
    hollow = Math.max(hollow, bump(Math.hypot((x - cx) * 1.05, (y - cy) * 1.25), 0.19));
  }
  return 0.92 - hollow * 0.85 + 0.08 * Math.sin(y * Math.PI * 12) * (1 - hollow);
}, 5, anisotropy);

/** The collar's rib: ridges side by side, each a chain of stitches. */
export const rib = (anisotropy: number) => tile(64, (x, y) => {
  const ridge = Math.abs(Math.sin(x * Math.PI * 2));
  return 0.12 + 0.78 * Math.sqrt(ridge) + 0.1 * ridge * Math.cos((y * 3 + Math.abs(((x * 2) % 1) - 0.5)) * Math.PI * 2);
}, 5, anisotropy);
