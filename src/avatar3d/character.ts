import * as THREE from 'three';
import type { ExerciseId } from '../exercises/library';

/** Flat-illustrative palette (user-approved mock-up: beige room, teal top, wooden chair). */
export const PALETTE = {
  wall: 0xf0e7d8, floor: 0xe6dccb, rugBase: 0xfdfaf3, rugStripeA: 0xb08968,
  rugStripeB: 0xd9c9ae, chair: 0xc49a6c, chairDark: 0xa87f56,
  skin: 0xeab99a, hair: 0xd9d9d9, shirt: 0x4d9b94, pants: 0x55606e,
  shoe: 0x3a3a3a, pot: 0xc97b56, plant: 0x7fae6f, eyes: 0x4a352b, blush: 0xf2b8a0,
} as const;

// 3-step gradient map => flat, banded "illustration" shading instead of smooth 3D shading.
const gradientMap = new THREE.DataTexture(
  new Uint8Array([110, 110, 110, 200, 200, 200, 255, 255, 255]),
  3, 1, THREE.RGBFormat,
);
gradientMap.needsUpdate = true;
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;

const flat = (color: number) => new THREE.MeshToonMaterial({ color, gradientMap });
const capsule = (r: number, len: number, m: THREE.Material) =>
  new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m);

export interface Rig {
  root: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Group;
  armL: Limb; armR: Limb;
  legL: Leg; legR: Leg;
}

export interface Limb { shoulder: THREE.Group; elbow: THREE.Group }
export interface Leg { hip: THREE.Group; knee: THREE.Group }

const HIPS_Y = 0.55;
const SHOULDER_Y = HIPS_Y + 0.4;

function makeArm(side: 1 | -1): Limb {
  const shoulder = new THREE.Group();
  shoulder.position.set(0.19 * side, SHOULDER_Y, 0);
  const upper = capsule(0.045, 0.2, flat(PALETTE.shirt));
  upper.position.y = -0.13;
  shoulder.add(upper);
  const elbow = new THREE.Group();
  elbow.position.y = -0.25;
  const fore = capsule(0.04, 0.18, flat(PALETTE.skin));
  fore.position.y = -0.11;
  elbow.add(fore);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), flat(PALETTE.skin));
  hand.position.y = -0.23;
  elbow.add(hand);
  shoulder.add(elbow);
  return { shoulder, elbow };
}

function makeLeg(side: 1 | -1): Leg {
  const hip = new THREE.Group();
  hip.position.set(0.1 * side, HIPS_Y, 0.02);
  const thigh = capsule(0.065, 0.26, flat(PALETTE.pants));
  thigh.position.y = -0.17;
  hip.add(thigh);
  const knee = new THREE.Group();
  knee.position.y = -0.34;
  const shin = capsule(0.05, 0.28, flat(PALETTE.pants));
  shin.position.y = -0.18;
  knee.add(shin);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.19), flat(PALETTE.shoe));
  foot.position.set(0, -0.36, 0.05);
  knee.add(foot);
  hip.add(knee);
  return { hip, knee };
}

function makeChair(): THREE.Group {
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.055, 0.48), flat(PALETTE.chair));
  seat.position.set(0, 0.47, 0.02);
  chair.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.05), flat(PALETTE.chair));
  back.position.set(0, 0.78, -0.22);
  chair.add(back);
  for (const [lx, lz] of [[-0.21, 0.2], [0.21, 0.2], [-0.21, -0.18], [0.21, -0.18]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), flat(PALETTE.chairDark));
    leg.position.set(lx, 0.225, lz);
    chair.add(leg);
  }
  return chair;
}

function makeRug(): THREE.Group {
  const rug = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.02, 1.15), flat(PALETTE.rugBase));
  rug.add(base);
  const stripe = (z: number, w: number, color: number) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.022, w), flat(color));
    s.position.z = z;
    rug.add(s);
  };
  stripe(-0.46, 0.07, PALETTE.rugStripeA);
  stripe(0, 0.16, PALETTE.rugStripeB);
  stripe(0.46, 0.07, PALETTE.rugStripeA);
  for (const ez of [-0.59, 0.59]) {
    for (let x = -0.78; x <= 0.78; x += 0.075) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 5), flat(PALETTE.rugBase));
      f.rotation.z = Math.PI / 2;
      f.position.set(x, 0.01, ez);
      rug.add(f);
    }
  }
  return rug;
}

function makeShelf(): THREE.Group {
  const shelf = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.16), flat(PALETTE.chair));
  shelf.add(board);
  for (const bx of [-0.18, 0.18]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.035), flat(PALETTE.chairDark));
    bracket.position.set(bx, -0.085, 0.02);
    shelf.add(bracket);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.1, 12), flat(PALETTE.pot));
  pot.position.set(-0.08, 0.065, 0);
  shelf.add(pot);
  const leafMat = flat(PALETTE.plant);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), leafMat);
    leaf.scale.set(1, 2.6, 0.4);
    leaf.position.set(-0.08 + Math.cos(a) * 0.035, 0.16, Math.sin(a) * 0.02);
    leaf.rotation.z = Math.cos(a) * 0.5;
    shelf.add(leaf);
  }
  return shelf;
}

function makeHead(): THREE.Group {
  const headG = new THREE.Group();
  headG.position.set(0, HIPS_Y + 0.62, 0.01);
  headG.add(new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 20), flat(PALETTE.skin)));
  const hairMat = flat(PALETTE.hair);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat,
  );
  cap.position.set(0, 0.008, -0.014);
  headG.add(cap);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.15 + 0.7 * (i / 6));
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), hairMat);
    bump.position.set(Math.cos(a) * 0.1, 0.055 + Math.sin(a) * 0.045, -0.045);
    headG.add(bump);
  }
  for (const ex of [-0.042, 0.042]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), flat(PALETTE.eyes));
    eye.position.set(ex, 0.005, 0.104);
    headG.add(eye);
  }
  for (const bx of [-0.07, 0.07]) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), new THREE.MeshBasicMaterial({ color: PALETTE.blush }));
    b.position.set(bx, -0.03, 0.098);
    b.rotation.y = bx > 0 ? 0.35 : -0.35;
    headG.add(b);
  }
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.006, 8, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: PALETTE.eyes }),
  );
  smile.position.set(0, -0.028, 0.1);
  smile.rotation.z = Math.PI;
  smile.rotation.x = 0.15;
  headG.add(smile);
  return headG;
}

/** Builds the whole illustrative scene and returns it plus the rig joints the animations drive. */
export function buildScene(exercise: ExerciseId): { scene: THREE.Scene; rig: Rig } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.wall);
  scene.fog = new THREE.Fog(PALETTE.wall, 8, 14);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), flat(PALETTE.wall));
  wall.position.set(0, 3, -1.4);
  scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), flat(PALETTE.floor));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const rug = makeRug();
  rug.position.set(0, 0.005, 0.1);
  scene.add(rug);

  const shelf = makeShelf();
  shelf.position.set(-1.05, 1.35, -1.3);
  scene.add(shelf);

  scene.add(makeChair());

  const root = new THREE.Group();
  const torso = capsule(0.15, 0.26, flat(PALETTE.shirt));
  torso.position.y = HIPS_Y + 0.23;
  root.add(torso);
  const head = makeHead();
  root.add(head);
  const armL = makeArm(-1), armR = makeArm(1);
  root.add(armL.shoulder, armR.shoulder);
  const legL = makeLeg(-1), legR = makeLeg(1);
  // Seated rest pose: thighs forward, shins down, ankles crossed.
  for (const leg of [legL, legR]) leg.hip.rotation.x = -Math.PI / 2;
  legL.knee.rotation.y = 0.28;
  legR.knee.rotation.y = -0.28;
  root.add(legL.hip, legR.hip);
  // sit_to_stand is performed from the chair; the others stay seated.
  if (exercise === 'sit_to_stand') {
    legL.knee.rotation.y = 0;
    legR.knee.rotation.y = 0;
  }
  scene.add(root);

  return { scene, rig: { root, torso, head, armL, armR, legL, legR } };
}

export { flat };
