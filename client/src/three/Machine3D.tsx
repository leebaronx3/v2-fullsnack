import type { ProjectCard } from '@shared/api';
import { useEffect, useRef } from 'react';
import {
  BoxGeometry,
  CanvasTexture,
  Curve,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { prefersStill, type Theme, useTheme } from '../lib/theme';
import { BAG, createBag, disposeBag } from './bag';
import { createStage, ease, type Stage } from './stage';

const CELL = { w: 1.28, h: 1.64 };
const SHELF_DEPTH = 1.5;
const COIL = { radius: 0.33, turns: 5, length: 1.25 };
const SHELF_COLOR: Record<Theme, string> = { light: '#0b0f3b', dark: '#2b3a9e' };

class Helix extends Curve<Vector3> {
  override getPoint(t: number, target = new Vector3()) {
    const angle = t * COIL.turns * Math.PI * 2 - Math.PI / 2;
    return target.set(Math.cos(angle) * COIL.radius, Math.sin(angle) * COIL.radius, (t - 0.5) * COIL.length);
  }
}

function tagTexture(code: string, hours: number | null): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.roundRect(0, 0, 256, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#0b0f3b';
    ctx.textBaseline = 'middle';
    ctx.font = '800 40px "Rubik Variable", sans-serif';
    ctx.fillText(code, 20, 35);
    ctx.font = '500 34px "Rubik Variable", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(hours ? `${hours} h` : '', 238, 35);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

interface Slot {
  project: ProjectCard;
  root: Group;
  bag: Group;
  coil: Mesh;
  home: Vector3;
  lift: number;
  /** Seconds since it was chosen, or null while it stands on the shelf. */
  dropping: number | null;
}

export interface MachineProps {
  slots: { code: string; project: ProjectCard }[];
  /** The project under the keyboard focus or being typed. */
  highlighted: number | null;
  /** The project to dispense. onDispensed runs when the bag is out of sight. */
  dispensing: number | null;
  onPick: (project: ProjectCard) => void;
  onDispensed: () => void;
  onReady: () => void;
}

export default function Machine3D(props: MachineProps) {
  const { slots, highlighted, dispensing } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage>(null);
  const items = useRef<Slot[]>([]);
  const shelfPaint = useRef<MeshStandardMaterial>(null);
  const pointer = useRef({ x: 0, y: 0, inside: false, hovered: -1 });
  const callbacks = useRef(props);
  callbacks.current = props;
  const theme = useTheme();
  const initialTheme = useRef(theme);
  const key = slots.map((s) => s.project.id).join();

  // biome-ignore lint/correctness/useExhaustiveDependencies: rebuilt only when the projects change
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let cancelled = false;
    const world = new Group();
    const trash: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(thing: T): T => {
      trash.push(thing);
      return thing;
    };
    const metal = keep(new MeshStandardMaterial({ color: '#aeb8cc', metalness: 0.9, roughness: 0.3 }));
    const paint = keep(
      new MeshStandardMaterial({ color: SHELF_COLOR[initialTheme.current], roughness: 0.5 }),
    );
    shelfPaint.current = paint;
    const coilShape = keep(new TubeGeometry(new Helix(), 170, 0.02, 8));
    const tagShape = keep(new PlaneGeometry(0.62, 0.155));
    const boardShape = keep(new BoxGeometry(CELL.w, 0.2, SHELF_DEPTH));
    let columns = 4;

    const arrange = () => {
      const rows = Math.ceil(items.current.length / columns);
      items.current.forEach((slot, i) => {
        const x = ((i % columns) - (columns - 1) / 2) * CELL.w;
        const y = ((rows - 1) / 2 - Math.floor(i / columns)) * CELL.h;
        slot.root.position.set(x, y, 0);
      });
      return rows;
    };

    /** Moves the camera back until every shelf fits. */
    const frameAll = (camera: PerspectiveCamera) => {
      const rows = arrange() || 3;
      const reach = 2 * Math.tan((camera.fov * Math.PI) / 360);
      const height = (rows * CELL.h + 0.5) / reach;
      const width = (columns * CELL.w + 0.3) / reach / camera.aspect;
      camera.position.set(0, 0.25, Math.max(height, width) + 0.9);
    };

    const current = createStage({
      canvas: element,
      fov: 24,
      theme: initialTheme.current,
      onResize: (camera, aspect) => {
        columns = aspect > 0.95 ? 4 : 3;
        frameAll(camera);
      },
      onFrame: (seconds) => {
        const still = prefersStill();
        const { x, y, inside, hovered } = pointer.current;
        const [tiltY, tiltX] = inside && !still ? [x * 0.16, y * 0.07] : [0, 0];
        world.rotation.y = ease(world.rotation.y, tiltY, 5, seconds);
        world.rotation.x = ease(world.rotation.x, tiltX, 5, seconds);
        let moving = world.rotation.y !== tiltY || world.rotation.x !== tiltX;

        items.current.forEach((slot, i) => {
          if (slot.dropping !== null) {
            moving = true;
            slot.dropping += seconds;
            const push = Math.min(slot.dropping / 0.75, 1);
            slot.coil.rotation.z = -push * Math.PI * 2;
            const fall = Math.max(0, slot.dropping - 0.62);
            slot.bag.position.set(slot.home.x, slot.home.y - 9 * fall * fall, slot.home.z + push * 0.85);
            slot.bag.rotation.set(fall * 2.6, 0, fall * 0.9);
            if (slot.dropping > 1.45) {
              slot.dropping = null;
              slot.bag.visible = false;
              callbacks.current.onDispensed();
            }
            return;
          }
          const raised = i === hovered || slot.project.id === callbacks.current.highlighted ? 1 : 0;
          slot.lift = ease(slot.lift, raised, 12, seconds);
          if (slot.lift !== raised) moving = true;
          slot.bag.position.set(slot.home.x, slot.home.y + slot.lift * 0.07, slot.home.z + slot.lift * 0.22);
          slot.bag.rotation.set(-0.04 - slot.lift * 0.05, slot.lift * 0.22, 0);
        });
        return moving;
      },
    });
    stage.current = current;
    current.scene.add(world);

    Promise.all(
      callbacks.current.slots.map(async (s) => ({ ...s, bag: await createBag(s.project, { back: false }) })),
    ).then((made) => {
      if (cancelled) {
        for (const { bag } of made) disposeBag(bag);
        return;
      }
      items.current = made.map(({ project, code, bag }) => {
        const root = new Group();
        const floor = -CELL.h / 2 + 0.2;
        const board = new Mesh(boardShape, paint);
        board.position.y = floor - 0.1;
        board.receiveShadow = true;
        const tag = new Mesh(
          tagShape,
          keep(
            new MeshStandardMaterial({ map: keep(tagTexture(code, project.estimatedHours)), roughness: 0.6 }),
          ),
        );
        tag.position.set(0, floor - 0.1, SHELF_DEPTH / 2 + 0.004);
        const coil = new Mesh(coilShape, metal);
        coil.position.set(0, floor + COIL.radius + 0.02, 0);
        coil.castShadow = true;
        const home = new Vector3(0, floor + BAG.height / 2 + 0.01, 0.36);
        root.add(board, tag, coil, bag);
        world.add(root);
        return { project, root, bag, coil, home, lift: 0, dropping: null };
      });
      // The number of rows is only known now.
      frameAll(current.camera);
      current.invalidate();
      callbacks.current.onReady();
    });

    return () => {
      cancelled = true;
      for (const { bag } of items.current) disposeBag(bag);
      items.current = [];
      for (const thing of trash) thing.dispose();
      current.dispose();
    };
  }, [key]);

  useEffect(() => {
    shelfPaint.current?.color.set(SHELF_COLOR[theme]);
    stage.current?.setTheme(theme);
  }, [theme]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the frame reads the new highlight
  useEffect(() => stage.current?.invalidate(), [highlighted]);

  useEffect(() => {
    const slot = items.current.find((s) => s.project.id === dispensing);
    if (!slot) return;
    slot.dropping = 0;
    stage.current?.invalidate();
  }, [dispensing]);

  const slotAt = (e: { clientX: number; clientY: number }): number => {
    const element = canvas.current;
    if (!element || !stage.current) return -1;
    const box = element.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 2 - 1;
    const y = ((e.clientY - box.top) / box.height) * 2 - 1;
    Object.assign(pointer.current, { x, y, inside: true });
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(x, -y), stage.current.camera);
    const [hit] = ray.intersectObjects(
      items.current.map((s) => s.bag),
      true,
    );
    return items.current.findIndex((s) => isInside(hit?.object, s.bag));
  };

  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas can't take focus, and the list of links next to it can
    <canvas
      ref={canvas}
      className="machine-canvas"
      aria-hidden="true"
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        pointer.current.hovered = slotAt(e);
        e.currentTarget.style.cursor = pointer.current.hovered < 0 ? '' : 'pointer';
        stage.current?.invalidate();
      }}
      onPointerLeave={() => {
        Object.assign(pointer.current, { inside: false, hovered: -1 });
        stage.current?.invalidate();
      }}
      onClick={(e) => {
        const slot = items.current[slotAt(e)];
        if (slot) callbacks.current.onPick(slot.project);
      }}
    />
  );
}

function isInside(object: Object3D | null | undefined, root: Object3D): boolean {
  return !!object && (object === root || isInside(object.parent, root));
}
