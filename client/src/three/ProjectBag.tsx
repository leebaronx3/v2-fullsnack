import type { ProjectCard } from '@shared/api';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { prefersStill, useTheme } from '../lib/theme';
import { createBag, disposeBag } from './bag';
import { createStage, ease, type Stage } from './stage';

interface Props {
  project: ProjectCard;
  flipped: boolean;
  onReady: () => void;
}

/** One bag that can be turned by dragging. Flipping shows the project facts printed on the back. */
export default function ProjectBag({ project, flipped, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage>(null);
  const turn = useRef({ y: -0.35, x: 0.04, targetY: -0.35, targetX: 0.04 });
  const theme = useTheme();
  const initialTheme = useRef(theme);
  const latest = useRef({ project, onReady });
  latest.current = { project, onReady };

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new like should not rebuild the bag
  useEffect(() => {
    if (!canvas.current) return;
    const state = turn.current;
    let bag: Group | undefined;
    let cancelled = false;
    const current = createStage({
      canvas: canvas.current,
      fov: 26,
      theme: initialTheme.current,
      onResize: (camera, aspect) => {
        camera.position.y = -0.07;
        // Far enough back for the whole bag, also in a narrow frame and while it turns.
        camera.position.z = Math.max(3.75, 2.9 / aspect);
      },
      onFrame: (seconds) => {
        if (!bag) return false;
        state.y = ease(state.y, state.targetY, prefersStill() ? 1000 : 6, seconds);
        state.x = ease(state.x, state.targetX, prefersStill() ? 1000 : 6, seconds);
        bag.rotation.set(state.x, state.y, 0);
        return state.y !== state.targetY || state.x !== state.targetX;
      },
    });
    stage.current = current;
    createBag(latest.current.project, { back: true }).then((made) => {
      if (cancelled) return disposeBag(made);
      bag = made;
      current.scene.add(made);
      current.invalidate();
      latest.current.onReady();
    });
    return () => {
      cancelled = true;
      if (bag) disposeBag(bag);
      current.dispose();
    };
  }, [project.id]);

  useEffect(() => stage.current?.setTheme(theme), [theme]);

  useEffect(() => {
    turn.current.targetY = flipped ? Math.PI + 0.12 : -0.25;
    turn.current.targetX = 0.04;
    stage.current?.invalidate();
  }, [flipped]);

  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas can't take focus, and the page has the same facts as text
    <canvas
      ref={canvas}
      className="bag-canvas"
      aria-hidden="true"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const state = turn.current;
        state.targetY += e.movementX * 0.011;
        state.targetX = Math.max(-0.5, Math.min(0.5, state.targetX + e.movementY * 0.004));
        stage.current?.invalidate();
      }}
    />
  );
}
