import * as THREE from "three";
import { gsap } from "gsap";
import { AIM, createBoard } from "./board";
import { compositionFor } from "./composition";
import { createDart } from "./dart";

export type CinemaPhase = "loading" | "side" | "orbit" | "follow" | "impact" | "complete" | "fallback";

export type Cinema = {
  /** The graphics context is gone; only the still image is left. */
  readonly failed: boolean;
  replay: () => void;
  skip: () => void;
  dispose: () => void;
};
export function createCinema(
  canvas: HTMLCanvasElement,
  reduced: boolean,
  onPhase: (phase: CinemaPhase) => void,
  onFinish: () => void,
): Cinema {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x090909, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  // One lamp above the left shoulder, as over an oche, plus a cool edge from the right.
  scene.add(new THREE.HemisphereLight(0xf5eee5, 0x151519, 0.22));
  const lamp = new THREE.SpotLight(0xffedd2, 900, 40, 0.3, 1);
  lamp.position.set(-5.5, 7.5, 11.5);
  lamp.target.position.set(-0.5, 0.5, 0);
  scene.add(lamp.target);
  lamp.castShadow = true;
  lamp.shadow.radius = 9;
  lamp.shadow.intensity = 0.7;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 24;
  scene.add(lamp);
  // Lights the dart on its way in, and only grazes the board so the sisal shows its grain.
  const key = new THREE.DirectionalLight(0xfaf2e7, 1.9);
  key.position.set(-4, 9, 1.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbcd0ea, 1.1);
  rim.position.set(6, 2, 3);
  scene.add(rim);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const small = Math.min(canvas.clientWidth, canvas.clientHeight) < 700;
  lamp.shadow.mapSize.setScalar(small ? 1024 : 2048);
  const anisotropy = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const board = createBoard(small ? 1024 : 2048, anisotropy);
  const dart = createDart(anisotropy);
  scene.add(board, dart);

  // Baked CubeUV lighting: no expensive PMREM passes on visitors' GPUs.
  const environment = new THREE.TextureLoader().load(
    import.meta.env.BASE_URL + "studio-reflections.webp",
    (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      // Reflections belong to the metal; the sisal stays matt.
      scene.traverse((object) => {
        const material = object instanceof THREE.Mesh && (object.material as THREE.MeshStandardMaterial);
        if (!material || material.metalness < 0.5) return;
        material.envMap = texture;
        material.needsUpdate = true;
      });
      void prepare();
    },
    undefined,
    () => {
      void prepare();
    },
  );
  environment.mapping = THREE.CubeUVReflectionMapping;
  environment.colorSpace = THREE.LinearSRGBColorSpace;
  environment.flipY = false;
  environment.generateMipmaps = false;
  environment.minFilter = THREE.LinearFilter;
  environment.magFilter = THREE.LinearFilter;
  let composition = compositionFor(1440, 900);
  let visible = true,
    disposed = false,
    failed = false,
    settled = false,
    ready = false,
    pendingSkip = false;
  let timeline: gsap.core.Timeline | undefined;
  let throwCount = 0;
  let sector = Math.floor(Math.random() * 20);
  const landing = new THREE.Vector2();
  const flightDirection = new THREE.Vector3();
  const dartAxis = new THREE.Vector3(0, 0, -1);
  const dartRoll = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1), 0.4,
  );
  const state = {
    z: 20,
    angle: -Math.PI / 2,
    radius: 8,
    targetZ: 15,
    blend: 0,
    quiver: 1,
  };
  const target = new THREE.Vector3(),
    flightCamera = new THREE.Vector3(),
    finalCamera = new THREE.Vector3(),
    finalTarget = new THREE.Vector3();
  async function prepare() {
    try {
      await renderer.compileAsync(scene, camera);
      if (disposed || failed) return;
      ready = true;
      if (!(pendingSkip || reduced)) {
        warmUp();
        // The clock starts on a free frame, once the GPU has worked through all that.
        await new Promise(requestAnimationFrame);
        if (disposed || failed) return;
      }
      if (pendingSkip || reduced) end();
      else replay();
    } catch {
      if (disposed || failed) return;
      failed = true;
      onPhase("fallback");
      onFinish();
    }
  }
  /**
   * Draws the finished view once, thumbnail-sized: textures, shaders and shadows reach the GPU now, not in
   * mid-flight, and hardly any pixels are filled for it.
   */
  function warmUp() {
    const size = renderer.getSize(new THREE.Vector2());
    Object.assign(state, { z: 0, blend: 1, angle: 0 });
    renderer.setViewport(0, 0, 32, 32);
    render();
    renderer.setViewport(0, 0, size.x, size.y);
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  /** A slow GPU gets fewer pixels while things move and all of them back for the still. */
  const MOVING_PIXELS = 3e6;
  let slow = 0;
  const watch = (_: number, delta: number) => {
    slow = delta > 26 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow < 5) return;
    gsap.ticker.remove(watch);
    sharpness(1, MOVING_PIXELS);
    render();
  };
  /** The scene is as big as the visitor's screen; past this many pixels it gets softer, not heavier. */
  const MOST_PIXELS = 10e6;
  let area = 1;
  function sharpness(limit: number, most = MOST_PIXELS) {
    const ratio = Math.min(window.devicePixelRatio, limit, Math.sqrt(most / area));
    // Setting it wipes the canvas, even when nothing changes.
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    composition = compositionFor(width, height);
    area = width * height;
    sharpness(composition.dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = composition.fov;
    camera.updateProjectionMatrix();
    render();
  }
  function render() {
    // Off screen the timeline is paused, so only a resize gets here, and that wipes the canvas:
    // draw it again at once or the visitor scrolls back to an empty frame.
    if (!ready || disposed || failed || document.hidden) return;
    // Every throw is a straight trajectory ending with the tip on the face.
    const travel = 1 - state.z / 23;
    dart.position.set(landing.x * travel, landing.y * travel, state.z);
    flightDirection.set(landing.x, landing.y, -23).normalize();
    dart.quaternion.setFromUnitVectors(dartAxis, flightDirection).multiply(dartRoll);
    // Struck sisal lets the tail quiver for a moment, then holds it still.
    if (state.quiver < 1) {
      const swing = Math.exp(-5 * state.quiver) * Math.sin(state.quiver * 44) * (1 - state.quiver);
      dart.rotateX(swing * 0.085);
      dart.rotateY(swing * 0.03);
      board.position.z = -0.05 * Math.exp(-9 * state.quiver) * (1 - state.quiver);
    } else board.position.z = 0;
    const nearZ = state.targetZ;
    flightCamera.set(
      Math.sin(state.angle) * state.radius,
      0.45,
      nearZ + Math.cos(state.angle) * state.radius,
    );
    target.set(
      0,
      0,
      Math.max(
        0,
        state.targetZ - (3 * (state.angle + Math.PI / 2)) / (Math.PI / 2),
      ),
    );
    // Follow the selected trajectory; keep the contact point framed on phones.
    flightCamera.x += landing.x * (1 - nearZ / 23);
    flightCamera.y += landing.y * (1 - nearZ / 23);
    const lookTravel = 1 - target.z / 23;
    target.x = landing.x * lookTravel;
    target.y = landing.y * lookTravel;
    finalCamera.fromArray(composition.camera);
    finalTarget.fromArray(composition.target);
    camera.position.copy(flightCamera).lerp(finalCamera, state.blend);
    target.lerp(finalTarget, state.blend);
    camera.lookAt(target);
    // The dart is still far from the lamp's cone on the way in, so its shadow can wait.
    renderer.shadowMap.needsUpdate = state.z < 15;
    renderer.render(scene, camera);
  }
  function end() {
    settled = true;
    gsap.ticker.remove(watch);
    sharpness(composition.dpr);
    state.z = 0;
    state.blend = 1;
    state.angle = 0;
    state.quiver = 1;
    onPhase("complete");
    onFinish();
    render();
  }
  function replay() {
    if (!ready || failed || disposed) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      end();
      return;
    }
    settled = false;
    timeline?.kill();
    if (throwCount++ === 0) {
      landing.set(0, 0);
    } else {
      // Move at least five wedges each time, away from wires and outer edge.
      sector = (sector + 5 + Math.floor(Math.random() * 11)) % 20;
      const angle = Math.PI / 2 - sector * Math.PI / 10;
      const radius = throwCount % 2 === 0 ? AIM.treble : AIM.single;
      landing.set(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    Object.assign(state, {
      z: composition.entryZ,
      angle: -Math.PI / 2,
      radius: composition.sideRadius,
      targetZ: composition.sideTargetZ,
      blend: 0,
      quiver: 1,
    });
    onPhase("side");
    slow = 0;
    gsap.ticker.add(watch);
    timeline = gsap.timeline({ onUpdate: render, onComplete: end });
    const rate = composition.rate;
    timeline
      .to(state, { z: 15, duration: composition.sideDuration, ease: "power2.out" })
      .call(() => onPhase("orbit"))
      .to(state, {
        angle: 0,
        radius: composition.followRadius,
        z: 11,
        targetZ: 11,
        duration: 1.05 * rate,
        ease: "power2.inOut",
      })
      .call(() => onPhase("follow"))
      .to(state, { z: 0, targetZ: 0, duration: 0.72 * rate, ease: "power2.in" })
      .call(() => onPhase("impact"))
      .fromTo(state, { quiver: 0 }, { quiver: 1, duration: 0.75, ease: "none", immediateRender: false })
      .to(state, { blend: 1, duration: 1.15, ease: "power3.inOut" }, "<.1");
    render();
    if (!visible || document.hidden) timeline.pause();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      if (!document.hidden && !settled) timeline?.resume();
      render();
    } else timeline?.pause();
  });
  observer.observe(canvas);
  const visibility = () => {
    if (document.hidden) timeline?.pause();
    else if (visible) {
      if (!settled) timeline?.resume();
      render();
    }
  };
  const lost = (event: Event) => {
    event.preventDefault();
    failed = true;
    timeline?.kill();
    onPhase("fallback");
    onFinish();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", lost);
  resize();

  return {
    get failed() { return failed; },
    replay,
    skip() {
      timeline?.kill();
      if (failed) onPhase("fallback");
      else if (!ready) {
        pendingSkip = true;
        onPhase("fallback");
        onFinish();
      } else end();
    },
    dispose() {
      disposed = true;
      gsap.ticker.remove(watch);
      timeline?.kill();
      observer.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      const used = new Set<{ dispose(): void }>([lamp.shadow]);
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const material = object.material as THREE.MeshStandardMaterial;
        used.add(object.geometry).add(material);
        for (const texture of [material.map, material.bumpMap]) if (texture) used.add(texture);
      });
      used.forEach((item) => item.dispose());
      environment.dispose();
      renderer.dispose();
    },
  };
}
