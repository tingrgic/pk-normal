import * as THREE from "three";

/** How far the point sits in the sisal once the dart has landed. */
const EMBEDDED = 0.13;

/** Lettering runs along the shaft; `outward` puts the tops of the letters at the outer edge. */
function flightPrint(outward: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 448;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e2301f";
  ctx.fillRect(0, 0, 256, 448);
  ctx.fillStyle = "#11110f";
  ctx.fillRect(0, 0, 256, 26);
  ctx.translate(outward ? 140 : 132, 236);
  ctx.rotate(outward ? -Math.PI / 2 : Math.PI / 2);
  ctx.fillStyle = "#f4f1e9";
  ctx.font = '700 112px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("NORMAL", 0, 6, 290);
  return canvas;
}

/** A steel-tip dart along +z, turned on a lathe the way a real one is; the point is at the origin. */
export function createDart(anisotropy: number) {
  const dart = new THREE.Group();
  const turned = (profile: number[][], material: THREE.Material, segments = 40) => {
    const geometry = new THREE.LatheGeometry(profile.map(([z, radius]) => new THREE.Vector2(radius, z - EMBEDDED)), segments);
    geometry.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    dart.add(mesh);
  };
  const steel = new THREE.MeshStandardMaterial({ color: 0xd9dadb, metalness: 1, roughness: 0.18, side: THREE.DoubleSide });
  const tungsten = new THREE.MeshStandardMaterial({ color: 0x9b9a97, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.7, roughness: 0.32, side: THREE.DoubleSide });
  const red = new THREE.MeshStandardMaterial({ color: 0xd42a1c, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide });

  turned([[0, 0.001], [0.05, 0.011], [0.13, 0.019], [0.2, 0.021], [0.56, 0.021]], steel, 24);

  // Barrel: tapered nose, three bands of ring grip with plain metal between, tapered tail.
  const barrel: number[][] = [[0.54, 0.028], [0.545, 0.038], [0.66, 0.074]];
  for (const [from, rings] of [[0.68, 7], [0.89, 5], [1.05, 7]]) {
    for (let i = 0; i < rings; i++) {
      const z = from + i * 0.023;
      barrel.push([z, 0.08], [z + 0.012, 0.08], [z + 0.013, 0.068], [z + 0.022, 0.068]);
    }
    barrel.push([from + rings * 0.023, 0.08], [from + rings * 0.023 + 0.025, 0.081]);
  }
  barrel.push([1.27, 0.076], [1.38, 0.052]);
  turned(barrel, tungsten, 48);

  turned([[1.38, 0.05], [1.385, 0.056], [1.42, 0.056], [1.425, 0.048]], red);
  turned([[1.425, 0.044], [1.5, 0.04], [1.56, 0.031], [1.84, 0.031], [1.86, 0.036], [2.0, 0.036], [2.05, 0.022], [2.06, 0]], black);

  // Standard flight: four wings with rounded corners, print the right way round on both faces.
  const start = 1.84 - EMBEDDED, end = start + 0.76, width = 0.4;
  const shape = new THREE.Shape();
  shape.moveTo(0.012, start);
  shape.lineTo(0.05, start);
  shape.lineTo(width - 0.06, start + 0.2);
  shape.quadraticCurveTo(width, start + 0.24, width, start + 0.32);
  shape.lineTo(width, end - 0.1);
  shape.quadraticCurveTo(width, end, width - 0.1, end);
  shape.lineTo(0.012, end);
  shape.closePath();
  const wing = new THREE.ShapeGeometry(shape, 8);
  wing.rotateX(Math.PI / 2);
  // The far face is the same wing turned inside out, so both faces share one shader.
  const reverse = wing.clone();
  reverse.setIndex([...reverse.index!.array].reverse());
  const normals = reverse.attributes.normal;
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
  // The upper wing reads outward and the other three inward, on both faces, so the name is
  // upright from the left on the way in and from the right once the dart is in the board.
  const prints = [flightPrint(true), flightPrint(false)];
  for (const [face, upper] of [[wing, true], [reverse, true], [wing, false], [reverse, false]] as const) {
    const map = new THREE.CanvasTexture(prints[(face === wing) === upper ? 1 : 0]);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = anisotropy;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const mirrored = face === reverse ? -1 : 1;
    map.repeat.set(mirrored / width, 1 / (end - start));
    map.offset.set(mirrored < 0 ? 1 : 0, -start / (end - start));
    // Thin polyester: some light always comes through from the far side.
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.34, metalness: 0.05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.32 });
    for (const i of upper ? [1] : [0, 2, 3]) {
      const fin = new THREE.Mesh(face, material);
      fin.rotation.z = (i * Math.PI) / 2;
      fin.castShadow = face === wing;
      dart.add(fin);
    }
  }
  return dart;
}
