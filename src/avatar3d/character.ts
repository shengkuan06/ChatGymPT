import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/** Flat-illustrative room palette (user-approved mock-up: beige room, wooden chair). */
export const PALETTE = {
  wall: 0xf0e7d8, floor: 0xe6dccb, rugBase: 0xfdfaf3, rugStripeA: 0xb08968,
  rugStripeB: 0xd9c9ae, chair: 0xc49a6c, chairDark: 0xa87f56, pot: 0xc97b56, plant: 0x7fae6f,
  iron: 0x4a4f57, plate: 0x5b8fb9, cuff: 0x8e6bb0, panel: 0xe9dcc6,
} as const;

// 3-step gradient map => flat, banded "illustration" shading instead of smooth 3D shading.
const gradientMap = new THREE.DataTexture(
  new Uint8Array([110, 110, 110, 200, 200, 200, 255, 255, 255]),
  3, 1, THREE.RGBFormat,
);
gradientMap.needsUpdate = true;
gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;

const flat = (color: number) => new THREE.MeshToonMaterial({ color, gradientMap });

/** Joint pivots wrapped around the Ahma GLB's bones (rest pose: standing, arms down). */
export interface Rig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: Limb; armR: Limb;
  legL: Leg; legR: Leg;
  /** Exercise equipment, hidden unless a driver shows it (withLife hides them every frame). */
  props: { dumbbellL: THREE.Object3D; dumbbellR: THREE.Object3D; cuffL: THREE.Object3D; cuffR: THREE.Object3D; wall: THREE.Object3D };
}

/** wrist turns the whole hand; knuckles/fingertips curl the four fingers toward the palm; thumb folds across. */
export interface Limb {
  shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group;
  knuckles: THREE.Group; fingertips: THREE.Group; thumb: THREE.Group;
}
export interface Leg { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group }

function makeChair(): THREE.Group {
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.055, 0.48), flat(PALETTE.chair));
  seat.position.set(0, 0.47, 0.02);
  chair.add(seat);
  // Back top at ~0.93 m: a standing hand can rest on it (standing exercises hold the chair).
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.43, 0.05), flat(PALETTE.chair));
  back.position.set(0, 0.715, -0.22);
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

/** Light hex dumbbell, handle along z (front-back across a gripping fist). */
function makeDumbbell(): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 10), flat(PALETTE.iron));
  handle.rotation.x = Math.PI / 2;
  g.add(handle);
  for (const z of [-0.07, 0.07]) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 6), flat(PALETTE.plate));
    plate.rotation.x = Math.PI / 2;
    plate.position.z = z;
    g.add(plate);
  }
  return g;
}

/** Ankle cuff weight (Otago): a padded ring around the lower shin. */
function makeCuff(): THREE.Mesh {
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.022, 8, 18), flat(PALETTE.cuff));
  cuff.rotation.x = Math.PI / 2;
  return cuff;
}

/** Rigged Ahma model (Blender source: "Ahma 3d modal/ahma_rigged.blend"), fetched once per page. */
const MODEL_URL = `${import.meta.env.BASE_URL}models/ahma.glb`;
let modelPromise: Promise<THREE.Object3D> | null = null;
export function loadModel(): Promise<THREE.Object3D> {
  modelPromise ??= new GLTFLoader().loadAsync(MODEL_URL).then((g) => g.scene)
    .catch((err) => { modelPromise = null; throw err; });
  return modelPromise.then((m) => cloneSkinned(m));
}

/** Knee bend that hangs the shin straight down when the thigh is horizontal. */
export const SEATED_KNEE = Math.PI / 2;
const HIPS_Y = 0.51; // seated hip-joint height on the chair (seat top 0.5)
/** root.position.y that lifts the seated rig to a straight-legged stand. */
export const STAND_Y = 0.31;
/** How far in front of the seated hips the feet sit (thigh length); standing up moves the hips there. */
export const FEET_Z = 0.36;
const TORSO_Y = 0.78; // breathing() drives torso.position.y around this value

/**
 * Wraps a bone in a pivot group at the bone's rest position. Rotating the group then
 * turns the bone (and everything skinned to it) about world-aligned axes, so the
 * animation drivers can use plain Euler angles regardless of the bone's own axes.
 */
function pivot(parent: THREE.Object3D, bone: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  parent.add(g);
  g.position.copy(parent.worldToLocal(bone.getWorldPosition(new THREE.Vector3())));
  g.updateMatrixWorld(true);
  g.attach(bone);
  return g;
}

function rigModel(root: THREE.Group, model: THREE.Object3D): Omit<Rig, 'root' | 'props'> {
  root.add(model);
  root.updateMatrixWorld(true);
  const hipBone = model.getObjectByName('UpperLegL');
  if (!hipBone) throw new Error('ahma.glb: missing UpperLegL bone');
  model.position.y = HIPS_Y - hipBone.getWorldPosition(new THREE.Vector3()).y;
  root.updateMatrixWorld(true);

  // Look every bone up before re-parenting moves them out of the model's subtree.
  const bones = new Map<string, THREE.Object3D>();
  model.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(o.name, o); });
  const bone = (name: string) => {
    const b = bones.get(name);
    if (!b) throw new Error(`ahma.glb: missing ${name} bone`);
    return b;
  };
  const torso = new THREE.Group();
  torso.position.y = TORSO_Y;
  root.add(torso);
  torso.updateMatrixWorld(true);
  torso.attach(bone('Spine'));
  const head = pivot(torso, bone('Neck'));
  const arm = (s: 'L' | 'R'): Limb => {
    const shoulder = pivot(torso, bone(`UpperArm${s}`));
    const elbow = pivot(shoulder, bone(`LowerArm${s}`));
    const wrist = pivot(elbow, bone(`Hand${s}`));
    const knuckles = pivot(wrist, bone(`Fingers1${s}`));
    return {
      shoulder, elbow, wrist, knuckles,
      fingertips: pivot(knuckles, bone(`Fingers2${s}`)), thumb: pivot(wrist, bone(`Thumb${s}`)),
    };
  };
  const leg = (s: 'L' | 'R'): Leg => {
    const hip = pivot(root, bone(`UpperLeg${s}`));
    const knee = pivot(hip, bone(`LowerLeg${s}`));
    return { hip, knee, ankle: pivot(knee, bone(`Foot${s}`)) };
  };
  model.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; }); // skinned bounds go stale
  // Character's left is +x; side-raise / arm-raise drivers tilt armL toward +x.
  return { torso, head, armL: arm('L'), armR: arm('R'), legL: leg('L'), legR: leg('R') };
}

/** Builds the whole illustrative scene around the loaded model; returns the rig joints the animations drive. */
export function buildScene(model: THREE.Object3D): { scene: THREE.Scene; rig: Rig } {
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
  scene.add(root);
  const joints = rigModel(root, model);
  const props = {
    dumbbellL: makeDumbbell(), dumbbellR: makeDumbbell(), cuffL: makeCuff(), cuffR: makeCuff(),
    wall: new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 1.0), flat(PALETTE.panel)),
  };
  for (const [arm, bell, side] of [[joints.armL, props.dumbbellL, 1], [joints.armR, props.dumbbellR, -1]] as const) {
    bell.position.set(-0.012 * side, -0.075, 0); // inside the curled fist, below the wrist
    arm.wrist.add(bell);
  }
  for (const [leg, cuff] of [[joints.legL, props.cuffL], [joints.legR, props.cuffR]] as const) {
    cuff.position.copy(leg.ankle.position).multiplyScalar(0.8); // just above the ankle bone
    leg.knee.add(cuff);
  }
  scene.add(props.wall);
  for (const p of Object.values(props)) p.visible = false;
  const rig = { root, ...joints, props };
  // Seated rest pose: thighs forward, shins down, hands resting.
  for (const leg of [rig.legL, rig.legR]) {
    leg.hip.rotation.x = -Math.PI / 2;
    leg.knee.rotation.x = SEATED_KNEE;
  }
  return { scene, rig };
}

export { flat };
