import {
  DirectionalLight,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Theme } from '../lib/theme';

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  /** Asks for one more frame. Nothing is drawn while the scene is still. */
  invalidate: () => void;
  setTheme: (theme: Theme) => void;
  dispose: () => void;
}

interface StageOptions {
  canvas: HTMLCanvasElement;
  fov: number;
  theme: Theme;
  onResize: (camera: PerspectiveCamera, aspect: number) => void;
  /** Moves things along. Answers whether anything is still moving. */
  onFrame: (seconds: number) => boolean;
}

export function createStage({ canvas, fov, theme, onResize, onFrame }: StageOptions): Stage {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  pmrem.dispose();

  const sun = new DirectionalLight('#fff', 2.4);
  sun.position.set(-3.5, 6, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  scene.add(sun);

  const camera = new PerspectiveCamera(fov, 1, 0.1, 60);
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    frame = 0;
    const moving = onFrame(last ? Math.min((now - last) / 1000, 0.05) : 1 / 60);
    last = moving ? now : 0;
    renderer.render(scene, camera);
    if (moving) invalidate();
  };
  const invalidate = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const setTheme = (next: Theme) => {
    const dark = next === 'dark';
    scene.environmentIntensity = dark ? 0.22 : 0.42;
    sun.intensity = dark ? 1.5 : 2.5;
    sun.color.set(dark ? '#cfd8ff' : '#fffaf0');
    invalidate();
  };
  setTheme(theme);

  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    onResize(camera, w / h);
    camera.updateProjectionMatrix();
    invalidate();
  });
  observer.observe(canvas);

  return {
    scene,
    camera,
    invalidate,
    setTheme,
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      environment.dispose();
      renderer.dispose();
    },
  };
}

/** Eases a value to its target at the same speed on any screen. Lands exactly on it when it is close. */
export function ease(current: number, target: number, speed: number, seconds: number): number {
  const next = target + (current - target) * Math.exp(-speed * seconds);
  return Math.abs(next - target) < 0.0005 ? target : next;
}
