import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ExerciseId } from '../exercises/library';
import { buildScene, loadModel, type Rig } from './character';
import { getAnimation } from './animations';
import { ADVANCED, isAdvanced, type AdvancedId } from './advancedAnimations';

interface Props {
  exercise: ExerciseId | AdvancedId;
  /** Compact mode: tighter camera for the small in-session demo slot. */
  compact?: boolean;
}

/**
 * 360-degree 3D exercise demo: one-finger drag orbits, wheel/pinch zooms.
 * Owns its canvas and WebGL context; everything is disposed on unmount.
 */
export default function ExerciseAvatar({ exercise, compact = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
    camera.position.set(1.5, 1.2, 2.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, compact ? 0.75 : 0.85, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 1.1;
    controls.maxDistance = 6;
    controls.maxPolarAngle = Math.PI * 0.55;

    // The scene appears once the shared GLB has loaded; until then the canvas stays blank.
    let scene: THREE.Scene | null = null;
    let rig: Rig | null = null;
    let disposed = false;
    loadModel().then((model) => {
      if (disposed) return;
      ({ scene, rig } = buildScene(model));
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc0, 1.35));
      const dir = new THREE.DirectionalLight(0xfff8ec, 0.55);
      dir.position.set(2.5, 4, 3);
      scene.add(dir);
    }).catch((err) => console.error('3D avatar failed to load', err));

    const driver = isAdvanced(exercise) ? ADVANCED[exercise].driver
      : exercise === 'wall_push_up' ? ADVANCED.wall_pushup.driver : getAnimation(exercise);
    const clock = new THREE.Clock();
    let raf = 0;

    const resize = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // document.hidden skips the clock-driven pose so a hidden tab doesn't
    // fast-forward the animation (matches advanceClock's behaviour in runner.ts).
    const render = () => {
      raf = requestAnimationFrame(render);
      if (!scene || !rig) return;
      if (!document.hidden) driver(rig, clock.getElapsedTime());
      controls.update();
      renderer.render(scene, camera);
    };
    render();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      scene?.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    };
  }, [exercise, compact]);

  return <div ref={hostRef} className="avatar3d" role="img" aria-label="3D exercise demo" />;
}
