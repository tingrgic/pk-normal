import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { ShirtSpot } from "../../../data/sponsor-places";
import crestUrl from "./crest.webp";
import shirtUrl from "./shirt.glb?url";
import normalUrl from "./shirt-normal.webp";
import shadeUrl from "./shirt-shade.webp";
import spots from "./spots.json";
import { pique, rib } from "./weave";

export type View = "front" | "back" | "left" | "right";
/** Sides are the wearer's: "left" shows the left sleeve. */
const turns: Record<View, number> = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };

export type Jersey = {
  view: (view: View) => void;
  /** Turns to a place, or back to the whole shirt. */
  focus: (spot: ShirtSpot | null) => void;
  turn: (dx: number, dy: number) => void;
  /** The canvas was redrawn. */
  refresh: (spot: ShirtSpot) => void;
  /** A still of one side, for the offer. Transparent around the shirt. */
  still: (view: View, width: number, height: number, focus?: ShirtSpot) => HTMLCanvasElement;
  /** Where the places are on such a still, corner by corner; scripts/jersey/views.mjs writes it down. */
  corners: (view: View, width: number, height: number) => Partial<Record<ShirtSpot, [number, number][]>>;
  dispose: () => void;
};

const SIDE = 1.17; // metres of cloth across the texture, as in scripts/jersey/bake.py
const middle = new THREE.Vector3(0, (spots.bounds.min[1]! + spots.bounds.max[1]!) / 2, 0);
const FIELD = 22;
/** The shirt hangs a little above the middle; the buttons are under it. */
const LIFT = 0.03;

type Pose = { yaw: number; pitch: number; distance: number; x: number; y: number; z: number };
type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Weave up close, baked shade in the light as well, and darkness inside the shirt. */
function woven(material: THREE.MeshStandardMaterial, weave: THREE.Texture, repeat: [number, number], depth: number, inside: boolean) {
  material.onBeforeCompile = (shader: Shader) => {
    shader.uniforms.weave = { value: weave };
    shader.uniforms.weaveRepeat = { value: new THREE.Vector2(...repeat) };
    shader.uniforms.weaveDepth = { value: depth };
    if (inside) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 reach;\nvarying float vReach;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvReach = reach.r;");
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D weave; uniform vec2 weaveRepeat; uniform float weaveDepth;
        ${inside ? "varying float vReach;" : ""}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec4 weaveAt = texture2D(weave, vNormalMapUv * weaveRepeat);
        float worn = texture2D(aoMap, vAoMapUv).r;
        ${inside ? "if (!gl_FrontFacing) worn = vReach * 0.75;" : "if (any(greaterThan(abs(vMapUv - 0.5), vec2(0.5)))) discard;"}
        diffuseColor.rgb *= mix(0.22, 1.0, worn) * mix(1.0, 0.35 + weaveAt.a * 0.85, weaveDepth);`)
      .replace("#include <normal_fragment_maps>", `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale;
        mapN.xy += (weaveAt.xy * 2.0 - 1.0) * vec2(weaveDepth, -weaveDepth);
        normal = normalize(tbn * mapN);`)
      .replace("#include <aomap_fragment>", `
        reflectedLight.indirectDiffuse *= worn;
        reflectedLight.indirectSpecular *= worn;
        reflectedLight.directDiffuse *= mix(0.4, 1.0, worn);
        reflectedLight.directSpecular *= mix(0.25, 1.0, worn);
        #ifdef USE_SHEEN
          sheenSpecularIndirect *= worn;
          sheenSpecularDirect *= mix(0.25, 1.0, worn);
        #endif`);
  };
}

export async function createJersey(
  host: HTMLElement,
  art: Record<ShirtSpot, HTMLCanvasElement>,
  options: { reduced: () => boolean; onPick: (spot: ShirtSpot) => void; onLost: () => void },
): Promise<Jersey> {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: false });
  const small = Math.min(innerWidth, innerHeight) < 700;
  const ratio = () => Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio());
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const anisotropy = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD, 1, 0.2, 12);
  // One lamp above the left shoulder, a cool edge from behind on both sides.
  scene.add(new THREE.HemisphereLight(0xf2efe8, 0x23252b, 1.5));
  const lamp = new THREE.DirectionalLight(0xfff6ea, 5.4);
  lamp.position.set(-1.5, 3.1, 2.3);
  lamp.target.position.copy(middle);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(lamp.shadow.camera, { left: -0.55, right: 0.55, top: 0.55, bottom: -0.55, near: 1.5, far: 5 });
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.006;
  scene.add(lamp, lamp.target);
  for (const [x, y, z, power] of [[2.4, 1.9, -1.7, 5], [-2.6, 1.7, -1.9, 3]] as const) {
    const edge = new THREE.DirectionalLight(0xccd9ee, power);
    edge.position.set(x, y, z);
    edge.target.position.copy(middle);
    scene.add(edge, edge.target);
  }

  const textures: THREE.Texture[] = [];
  const load = async (url: string) => {
    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.anisotropy = anisotropy;
    texture.flipY = false; // as glTF has it
    textures.push(texture);
    return texture;
  };
  const clean = () => {
    textures.forEach((texture) => texture.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  };
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [model, seams, shade, crest] = await Promise.all([loader.loadAsync(shirtUrl), load(normalUrl), load(shadeUrl), load(crestUrl)])
    .catch((error: unknown) => { clean(); throw error; });
  const cotton = pique(anisotropy), ribbed = rib(anisotropy);
  textures.push(cotton, ribbed);
  const materials: THREE.Material[] = [];
  const keep = <T extends THREE.Material>(material: T) => (materials.push(material), material);
  const cloth = (weave: THREE.Texture, repeat: [number, number], depth: number) => {
    const material = keep(new THREE.MeshPhysicalMaterial({
      color: 0x1a1c20, roughness: 0.82, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide,
      sheen: 0.55, sheenRoughness: 0.55, sheenColor: 0x8d8f96,
      normalMap: seams, normalScale: new THREE.Vector2(1.5, -1.5), aoMap: shade,
    }));
    woven(material, weave, repeat, depth, true);
    return material;
  };
  const shirt = new THREE.Group();
  shirt.add(model.scene);
  scene.add(shirt);
  const part = (name: string) => {
    let found: THREE.Mesh | undefined;
    model.scene.getObjectByName(name)?.traverse((object) => { if (object instanceof THREE.Mesh) found ??= object; });
    if (!found) throw Error("The shirt has no " + name);
    (found.material as THREE.Material).dispose();
    return found;
  };
  const body = [part("cloth"), part("collar")];
  body[0]!.material = cloth(cotton, [SIDE / 0.0034, SIDE / 0.0026], 0.55);
  body[1]!.material = cloth(ribbed, [SIDE / 0.0024, SIDE / 0.0024], 0.8);
  for (const mesh of body) {
    mesh.geometry.setAttribute("reach", mesh.geometry.getAttribute("color")!);
    mesh.geometry.deleteAttribute("color");
    mesh.castShadow = mesh.receiveShadow = true;
  }
  const buttons = part("buttons"), thread = part("thread");
  buttons.material = keep(new THREE.MeshPhysicalMaterial({ color: 0x35363a, roughness: 0.24, metalness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.2, iridescence: 0.35, iridescenceIOR: 1.5 }));
  thread.material = keep(new THREE.MeshStandardMaterial({ color: 0x151516, roughness: 0.8, side: THREE.DoubleSide }));
  buttons.castShadow = buttons.receiveShadow = thread.receiveShadow = true;

  const stitched = part("spot_crest");
  const cream = keep(new THREE.MeshPhysicalMaterial({
    color: 0xe9e2cc, roughness: 0.58, sheen: 0.4, sheenRoughness: 0.4, sheenColor: 0xfff6dd,
    normalMap: crest, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  cream.onBeforeCompile = (shader: Shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", `
        vec4 stitch = texture2D(normalMap, vNormalMapUv);
        diffuseColor.rgb *= mix(0.38, 1.05, smoothstep(0.05, 0.8, stitch.b));
        diffuseColor.a *= smoothstep(0.25, 0.7, stitch.a);`)
      .replace("#include <normal_fragment_maps>", `
        vec3 mapN = vec3((stitch.xy * 2.0 - 1.0) * vec2(1.0, -1.0), 0.0);
        mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));
        normal = normalize(tbn * mapN);`);
  };
  stitched.material = cream;
  stitched.receiveShadow = true;

  const places = new Map<THREE.Object3D, ShirtSpot>();
  const prints = {} as Record<ShirtSpot, THREE.CanvasTexture>;
  for (const name of Object.keys(art) as ShirtSpot[]) {
    const mesh = part("spot_" + name);
    const print = (prints[name] = new THREE.CanvasTexture(art[name]));
    print.flipY = false;
    print.colorSpace = THREE.SRGBColorSpace;
    print.anisotropy = anisotropy;
    textures.push(print);
    const material = keep(new THREE.MeshStandardMaterial({
      map: print, transparent: true, roughness: 0.62, normalMap: seams.clone(), normalScale: new THREE.Vector2(1.2, -1.2), aoMap: shade.clone(),
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    material.normalMap!.channel = material.aoMap!.channel = 1;
    textures.push(material.normalMap!, material.aoMap!);
    woven(material, cotton, [SIDE / 0.0034, SIDE / 0.0026], 0.22, false);
    mesh.material = material;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    places.set(mesh, name);
  }

  // ---- where the camera stands
  const pose: Pose = { yaw: -0.42, pitch: 0.05, distance: 3, x: 0, y: middle.y - LIFT, z: 0 };
  let goal: Pose = { ...pose, yaw: 0.32 };
  let spin = 0;
  let frame = 0, last = 0, disposed = false, visible = true, lost = false;
  const height = spots.bounds.max[1]! - spots.bounds.min[1]!;
  const width = spots.bounds.max[0]! - spots.bounds.min[0]!;
  let aspect = 1;
  const reachFor = (w: number, h: number, ratio_: number) => {
    const t = Math.tan(THREE.MathUtils.degToRad(FIELD / 2));
    return Math.max(h / 2 / t, w / 2 / t / ratio_);
  };
  const whole = (ratio_ = aspect) => reachFor(width * 1.08, height * 1.2, ratio_) + 0.18;
  const nearest = (yaw: number, from: number) => yaw + Math.round((from - yaw) / (2 * Math.PI)) * 2 * Math.PI;
  const poseFor = (spot: ShirtSpot | null, from: Pose, ratio_ = aspect): Pose => {
    if (!spot) return { yaw: from.yaw, pitch: 0.05, distance: whole(ratio_), x: 0, y: middle.y - LIFT, z: 0 };
    const { at, normal, size } = spots[spot];
    const [x, y, z] = at as [number, number, number];
    const across = Math.max(size[0]! * 1.9, 0.24);
    return {
      yaw: nearest(-Math.atan2(normal[0]!, normal[2]!), from.yaw),
      pitch: Math.min(0.32, Math.max(0, Math.asin(Math.min(1, normal[1]! / Math.hypot(...normal))) * 0.6)),
      distance: reachFor(across, Math.max(size[1]! * 2.4, 0.24), ratio_) + 0.05,
      x, y, z,
    };
  };
  const spot = new THREE.Vector3();
  const place = (to: Pose) => {
    shirt.rotation.y = to.yaw;
    spot.set(to.x, to.y, to.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, to.yaw);
    camera.position.set(spot.x, spot.y + Math.sin(to.pitch) * to.distance, spot.z + Math.cos(to.pitch) * to.distance);
    camera.lookAt(spot);
  };
  const draw = () => {
    if (lost) return;
    place(pose);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  };
  const tick = (now: number) => {
    frame = 0;
    if (disposed || !visible) return;
    const step = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (Math.abs(spin) > 0.02 && !held) {
      goal.yaw += spin * step;
      spin *= Math.exp(-step * 3.2);
    }
    const ease = options.reduced() ? 1 : 1 - Math.exp(-step * (held ? 26 : 6.5));
    let moving = Math.abs(spin) > 0.02 && !held;
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      const left = goal[key] - pose[key];
      if (Math.abs(left) > 0.0004) { pose[key] += left * ease; moving = true; } else pose[key] = goal[key];
    }
    draw();
    if (moving) wake();
  };
  const wake = () => {
    if (!frame && !disposed && visible) {
      if (performance.now() - last > 100) last = performance.now() - 16;
      frame = requestAnimationFrame(tick);
    }
  };

  const canvas = renderer.domElement;
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || disposed) return;
    const zoomed = chosen !== null;
    renderer.setPixelRatio(ratio());
    renderer.setSize(w, h, false);
    camera.aspect = aspect = w / h;
    camera.updateProjectionMatrix();
    goal = zoomed ? { ...poseFor(chosen, goal), yaw: goal.yaw } : { ...goal, distance: whole() };
    pose.distance = goal.distance;
    draw();
  };
  let chosen: ShirtSpot | null = null;

  // ---- turning by hand
  let held: { id: number; x: number; y: number; far: number; at: number } | null = null;
  const down = (event: PointerEvent) => {
    if (held || event.button) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0, at: event.timeStamp };
    spin = 0;
  };
  const move = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) {
      if (event.pointerType === "mouse") canvas.style.cursor = pick(event) ? "pointer" : "";
      return;
    }
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    held.far += Math.abs(dx) + Math.abs(dy);
    if (held.far > 6 && !canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
    if (held.far <= 6) return;
    const time = Math.max(8, event.timeStamp - held.at);
    const by = (dx / Math.max(320, host.clientWidth)) * 4.6;
    goal.yaw += by;
    // On touch the vertical move belongs to the page.
    if (event.pointerType === "mouse") goal.pitch = Math.min(0.5, Math.max(-0.2, goal.pitch + dy * 0.003));
    spin = options.reduced() ? 0 : Math.min(6, Math.max(-6, (by / time) * 1000));
    Object.assign(held, { x: event.clientX, y: event.clientY, at: event.timeStamp });
    wake();
  };
  const up = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    const tapped = held.far <= 6 && event.type === "pointerup";
    if (event.timeStamp - held.at > 80 || event.type !== "pointerup") spin = 0;
    held = null;
    if (tapped) {
      const name = pick(event);
      if (name) options.onPick(name);
    }
    wake();
  };
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector2();
  function pick(event: PointerEvent): ShirtSpot | null {
    const box = canvas.getBoundingClientRect();
    point.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(point, camera);
    const hit = ray.intersectObjects([...places.keys()], false).find(({ face, object }) => face && face.normal.clone().transformDirection(object.matrixWorld).dot(ray.ray.direction) < -0.1);
    return hit ? places.get(hit.object)! : null;
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const gone = (event: Event) => { event.preventDefault(); lost = true; options.onLost(); };
  canvas.addEventListener("webglcontextlost", gone);
  const sizes = new ResizeObserver(resize);
  const seen = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; if (visible) wake(); });
  const shown = () => { if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", shown);

  await renderer.compileAsync(scene, camera).catch(() => {});
  host.append(canvas);
  resize();
  Object.assign(pose, { distance: goal.distance + (options.reduced() ? 0 : 0.35), yaw: options.reduced() ? goal.yaw : -0.42 });
  sizes.observe(host);
  seen.observe(host);
  wake();

  return {
    view(view) {
      chosen = null; spin = 0;
      goal = { ...poseFor(null, goal), yaw: nearest(turns[view], goal.yaw) };
      wake();
    },
    focus(name) {
      chosen = name; spin = 0;
      goal = poseFor(name, goal);
      wake();
    },
    turn(dx, dy) {
      spin = 0;
      goal.yaw += dx;
      goal.pitch = Math.min(0.5, Math.max(-0.2, goal.pitch + dy));
      wake();
    },
    refresh(name) {
      prints[name].needsUpdate = true;
      wake();
    },
    still(view, w, h, close) {
      const out = document.createElement("canvas");
      out.width = w; out.height = h;
      if (lost || disposed) return out;
      const before = { ...pose }, side = aspect;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      Object.assign(pose, close ? poseFor(close, pose, w / h) : { ...poseFor(null, pose, w / h), yaw: turns[view] });
      draw();
      out.getContext("2d")!.drawImage(canvas, 0, 0);
      Object.assign(pose, before);
      aspect = side;
      renderer.setPixelRatio(ratio());
      if (host.clientWidth && host.clientHeight) renderer.setSize(host.clientWidth, host.clientHeight, false);
      camera.aspect = side;
      camera.updateProjectionMatrix();
      draw();
      return out;
    },
    corners(view, w, h) {
      const from = { ...poseFor(null, pose, w / h), yaw: turns[view] }, side = camera.aspect;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      place(from);
      camera.updateMatrixWorld();
      const seen_: Partial<Record<ShirtSpot, [number, number][]>> = {};
      for (const name of Object.keys(art) as ShirtSpot[]) {
        const lean = new THREE.Vector3(...(spots[name].normal as [number, number, number])).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, from.yaw);
        if (lean.z < 0.45) continue;
        seen_[name] = spots[name].corners.map((corner) => {
          const at = new THREE.Vector3(...(corner as [number, number, number])).applyAxisAngle(THREE.Object3D.DEFAULT_UP, from.yaw).project(camera);
          return [(at.x + 1) / 2, (1 - at.y) / 2].map((value) => Number(value.toFixed(4))) as [number, number];
        });
      }
      camera.aspect = side;
      camera.updateProjectionMatrix();
      draw();
      return seen_;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      sizes.disconnect(); seen.disconnect();
      document.removeEventListener("visibilitychange", shown);
      canvas.removeEventListener("webglcontextlost", gone);
      canvas.remove();
      scene.traverse((object) => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      materials.forEach((material) => material.dispose());
      lamp.shadow.map?.dispose();
      clean();
    },
  };
}
