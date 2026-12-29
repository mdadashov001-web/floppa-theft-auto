import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { BuildingDef, CollectibleDef, NpcDef, VehicleKind } from '../game/types';
import {
  BUILDINGS,
  GROUND_Y,
  POOLS,
  ROAD_Y,
  ROADS,
  SIDEWALK_Y,
  STREET_LAMPS,
  TREES,
} from '../game/worldLayout';
import type { ProceduralTextures } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  tail: THREE.Mesh;
  hitFlashMats: THREE.MeshStandardMaterial[];
  marker?: THREE.Mesh;
}

export interface VehicleRig {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  taillightMat: THREE.MeshStandardMaterial;
  policeRed?: THREE.MeshStandardMaterial;
  policeBlue?: THREE.MeshStandardMaterial;
  headlightCones: THREE.Mesh[];
}

export interface CollectibleRig {
  id: string;
  def: CollectibleDef;
  group: THREE.Group;
  baseY: number;
}

export interface CityBuildResult {
  group: THREE.Group;
  collidableMeshes: THREE.Object3D[];
  reflectors: Reflector[];
  lighthouseBeam: THREE.Group | null;
  beaconLight: THREE.SpotLight | null;
  lampLights: THREE.PointLight[];
  lampBulbs: THREE.MeshStandardMaterial[];
  fountainRings: THREE.Mesh[];
}

function makeContactShadow(textures: ProceduralTextures, radius: number, y = 0.03): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

export function buildFloppaModel(
  opts: {
    furColor: number;
    jacketColor: number;
    accentColor: number;
    earStyle?: NpcDef['earStyle'];
    accessory?: NpcDef['accessory'];
    scale?: number;
    isProtagonist?: boolean;
  },
  textures: ProceduralTextures
): CharacterRig {
  const scale = opts.scale ?? 1.0;
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Ground contact shadow
  root.add(makeContactShadow(textures, 0.78, 0.03));

  const body = new THREE.Group();
  root.add(body);

  const furMat = new THREE.MeshStandardMaterial({
    color: opts.furColor,
    roughness: 0.88,
    metalness: 0.0,
  });
  const darkFurMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.furColor).multiplyScalar(0.55),
    roughness: 0.92,
    metalness: 0.0,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: opts.jacketColor,
    roughness: 0.62,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentColor,
    roughness: 0.28,
    metalness: 0.65,
    emissive: new THREE.Color(opts.accentColor).multiplyScalar(opts.isProtagonist ? 0.12 : 0.06),
  });
  const snoutMat = new THREE.MeshStandardMaterial({
    color: 0xe6d4be,
    roughness: 0.82,
    metalness: 0.0,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0x241a18,
    roughness: 0.22,
    metalness: 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1c212b,
    roughness: 0.82,
    metalness: 0.04,
  });

  // Legs (articulated pivots at hip)
  const makeLeg = (xSign: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xSign * 0.2, 0.68, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 6, 10), pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    legPivot.add(thigh);
    // Sneaker / boot
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.16, 0.32), darkFurMat);
    boot.position.set(0, -0.56, 0.05);
    boot.castShadow = true;
    legPivot.add(boot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.33), accentMat);
    sole.position.set(0, -0.64, 0.05);
    legPivot.add(sole);
    return legPivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Torso (layered jacket with collar & chest stripe)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.72, 12), jacketMat);
  torso.position.y = 1.02;
  torso.scale.set(1.12, 1, 0.82);
  torso.castShadow = true;
  body.add(torso);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.42), snoutMat);
  innerShirt.position.set(0, 1.02, 0.12);
  body.add(innerShirt);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.37, 0);
  body.add(collar);

  // Iconic gold chain for protagonist or mobster
  if (opts.isProtagonist) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.025, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd066, metalness: 0.92, roughness: 0.18 })
    );
    chain.rotation.x = Math.PI / 2 - 0.35;
    chain.position.set(0, 1.24, 0.15);
    body.add(chain);
  }

  // Arms
  const makeArm = (xSign: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xSign * 0.41, 1.28, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 6, 10), jacketMat);
    sleeve.position.y = -0.25;
    sleeve.castShadow = true;
    armPivot.add(sleeve);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), furMat);
    paw.position.y = -0.5;
    paw.castShadow = true;
    armPivot.add(paw);
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Swishing Caracal Tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.1, -0.22),
    new THREE.Vector3(0, 0.08, -0.45),
    new THREE.Vector3(0, 0.25, -0.52),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.055, 7, false), furMat);
  tail.position.set(0, 0.78, -0.18);
  tail.castShadow = true;
  body.add(tail);

  // Sculpted Caracal / Floppa Head
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0.02);
  body.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.5), furMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Rounded cheek puffs (gives that chunky iconic Floppa silhouette!)
  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), furMat);
  cheekL.position.set(-0.22, -0.06, 0.12);
  cheekL.scale.set(0.95, 0.85, 0.85);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.22;
  head.add(cheekL, cheekR);

  // Snout + nose + chin
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.22), snoutMat);
  snout.position.set(0, -0.1, 0.25);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.08), noseMat);
  nose.position.set(0, -0.03, 0.35);
  head.add(nose);

  // Eyes (expressive amber-gold cat eyes)
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4e8c1, roughness: 0.2, emissive: 0x33280a });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0e });
  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.05), eyeWhiteMat);
    eye.position.set(ex, 0.05, 0.245);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.062, 0.02), pupilMat);
    pupil.position.set(0, 0, 0.022);
    eye.add(pupil);
    head.add(eye);
  });

  // Iconic Tufted Caracal Ears!
  const earStyle = opts.earStyle ?? 'tufted';
  const earHeight = earStyle === 'tall' ? 0.38 : earStyle === 'short' ? 0.22 : 0.32;
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.2, 0.25, 0);
    earGroup.rotation.z = side * (earStyle === 'folded' ? -0.9 : -0.24);
    const earCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, earHeight, 4), furMat);
    earCone.position.y = earHeight * 0.45;
    earCone.rotation.y = Math.PI * 0.25;
    earCone.castShadow = true;
    earGroup.add(earCone);

    const earBack = new THREE.Mesh(new THREE.ConeGeometry(0.085, earHeight * 0.85, 4), darkFurMat);
    earBack.position.set(0, earHeight * 0.42, -0.025);
    earBack.rotation.y = Math.PI * 0.25;
    earGroup.add(earBack);

    if (earStyle === 'tufted') {
      // Dramatic black Floppa ear tufts!
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.24, 5), noseMat);
      tuft.position.set(side * 0.025, earHeight + 0.08, 0);
      tuft.rotation.z = side * -0.4;
      earGroup.add(tuft);
    }
    head.add(earGroup);
  });

  // Accessories
  const acc = opts.accessory ?? 'none';
  if (acc === 'shades' || opts.isProtagonist) {
    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b0e14,
      roughness: 0.08,
      metalness: 0.85,
      clearcoat: 1.0,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.06), shadeMat);
    frame.position.set(0, 0.05, 0.285);
    head.add(frame);
  } else if (acc === 'glasses') {
    const gMat = new THREE.MeshStandardMaterial({ color: 0xd9a86c, metalness: 0.85, roughness: 0.2 });
    const l = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 6, 12), gMat);
    l.position.set(-0.14, 0.05, 0.27);
    const r = l.clone();
    r.position.x = 0.14;
    head.add(l, r);
  } else if (acc === 'hat') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.72 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.04, 14), hatMat);
    brim.position.y = 0.24;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 12), hatMat);
    crown.position.y = 0.34;
    head.add(brim, crown);
  } else if (acc === 'crown') {
    const cMat = new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.9, roughness: 0.2 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.13, 8), cMat);
    band.position.y = 0.28;
    head.add(band);
  } else if (acc === 'headphones') {
    const hMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.25, metalness: 0.5 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 8, 16, Math.PI), hMat);
    arc.position.y = 0.06;
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10), hMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.31, 0.02, 0);
    const cupR = cupL.clone();
    cupR.position.x = 0.31;
    head.add(arc, cupL, cupR);
  } else if (acc === 'apron') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.58, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.85 })
    );
    apron.position.set(0, 0.86, 0.27);
    body.add(apron);
  } else if (acc === 'badge') {
    const badge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.06, 0),
      new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.9, roughness: 0.2 })
    );
    badge.position.set(-0.14, 1.18, 0.29);
    body.add(badge);
  } else if (acc === 'bandana') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.52), accentMat);
    band.position.y = 0.18;
    head.add(band);
  }

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    tail,
    hitFlashMats: [furMat, jacketMat],
  };
}

export function buildVehicleModel(
  kind: VehicleKind,
  paintColor: number,
  textures: ProceduralTextures
): VehicleRig {
  const root = new THREE.Group();
  const isVan = kind === 'van';
  const isCoupe = kind === 'coupe';
  const isPolice = kind === 'police';

  const length = isVan ? 4.9 : isCoupe ? 4.5 : 4.6;
  const width = isVan ? 2.1 : 2.0;
  const chassisH = isVan ? 1.15 : 0.62;

  root.add(makeContactShadow(textures, length * 0.58, 0.03));

  const chassis = new THREE.Group();
  root.add(chassis);

  // Clearcoat metallic car paint (MeshPhysicalMaterial)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    metalness: 0.68,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    bumpMap: textures.metalBump,
    bumpScale: 0.008,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.55,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe8,
    metalness: 0.92,
    roughness: 0.14,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x132033,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.86,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffd27d,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2222,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  // Lower body shell
  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, chassisH, length), paintMat);
  lower.position.y = 0.42 + chassisH * 0.5;
  lower.castShadow = true;
  lower.receiveShadow = true;
  chassis.add(lower);

  // Hood slope accent
  if (!isVan) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.14, length * 0.34), paintMat);
    hood.position.set(0, 0.42 + chassisH + 0.05, length * 0.28);
    hood.rotation.x = 0.08;
    chassis.add(hood);
  }

  // Cabin greenhouse
  const cabLen = isVan ? length * 0.62 : isCoupe ? length * 0.44 : length * 0.52;
  const cabH = isVan ? 0.9 : 0.62;
  const cabZ = isVan ? -0.35 : isCoupe ? -0.25 : -0.12;
  const cabinRoof = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.18, cabH, cabLen),
    isPolice ? new THREE.MeshPhysicalMaterial({ color: 0xeaeef5, roughness: 0.24, metalness: 0.3, clearcoat: 1 }) : paintMat
  );
  cabinRoof.position.set(0, 0.42 + chassisH + cabH * 0.48, cabZ);
  cabinRoof.castShadow = true;
  chassis.add(cabinRoof);

  // Recessed glass wrap
  const glassWrap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, cabH * 0.68, cabLen - 0.16), glassMat);
  glassWrap.position.set(0, 0.42 + chassisH + cabH * 0.45, cabZ);
  chassis.add(glassWrap);

  // Sport rear spoiler on coupes
  if (isCoupe) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 0.07, 0.34), trimMat);
    wing.position.set(0, 0.42 + chassisH + 0.26, -length * 0.46);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.18), trimMat);
    strutL.position.set(-0.62, 0.42 + chassisH + 0.12, -length * 0.45);
    const strutR = strutL.clone();
    strutR.position.x = 0.62;
    chassis.add(wing, strutL, strutR);
  }

  // Chrome bumpers + grille
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.18, 0.22), chromeMat);
  frontBumper.position.set(0, 0.46, length * 0.5 + 0.02);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -length * 0.5 - 0.02;
  chassis.add(frontBumper, rearBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.22, 0.08), trimMat);
  grille.position.set(0, 0.72, length * 0.5 + 0.01);
  chassis.add(grille);

  // Headlights & volumetric glow cones
  const headlightMeshes: THREE.Mesh[] = [];
  const headlightCones: THREE.Mesh[] = [];
  const coneGeo = new THREE.ConeGeometry(1.4, 7.5, 16, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, 3.75);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.065,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  [-0.66, 0.66].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), headlightMat);
    hl.position.set(hx, 0.76, length * 0.5 + 0.02);
    chassis.add(hl);
    headlightMeshes.push(hl);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(hx, 0.72, length * 0.5 + 0.05);
    cone.rotation.x = 0.08;
    chassis.add(cone);
    headlightCones.push(cone);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), taillightMat);
    tl.position.set(hx, 0.78, -length * 0.5 - 0.02);
    chassis.add(tl);
  });

  // Police Lightbar
  let policeRed: THREE.MeshStandardMaterial | undefined;
  let policeBlue: THREE.MeshStandardMaterial | undefined;
  if (isPolice) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.24), trimMat);
    barBase.position.set(0, 0.42 + chassisH + cabH + 0.05, cabZ + 0.15);
    policeRed = new THREE.MeshStandardMaterial({ color: 0xff2b3c, emissive: 0xff2030, emissiveIntensity: 2.2 });
    policeBlue = new THREE.MeshStandardMaterial({ color: 0x2980ff, emissive: 0x2075ff, emissiveIntensity: 2.2 });
    const lRed = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.22), policeRed);
    lRed.position.set(-0.34, 0.42 + chassisH + cabH + 0.11, cabZ + 0.15);
    const lBlue = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.22), policeBlue);
    lBlue.position.set(0.34, 0.42 + chassisH + cabH + 0.11, cabZ + 0.15);
    chassis.add(barBase, lRed, lBlue);
  }

  // Wheels + Alloy rims
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.9, metalness: 0.05 });
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const tireGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14);
  tireGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelZ = [length * 0.31, -length * 0.31];
  const wheelX = [-(width * 0.5 + 0.02), width * 0.5 + 0.02];

  wheelZ.forEach((wz, zIdx) => {
    wheelX.forEach((wx) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.4, wz);
      const wheel = new THREE.Mesh(tireGeo, tireMat);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      wheel.add(rim);
      pivot.add(wheel);
      root.add(pivot);
      wheels.push(wheel);
      if (zIdx === 0) frontSteerPivots.push(pivot);
    });
  });

  return {
    root,
    chassis,
    wheels,
    frontSteerPivots,
    headlightMeshes,
    taillightMat,
    policeRed,
    policeBlue,
    headlightCones,
  };
}

function buildDetailedBuilding(
  b: BuildingDef,
  textures: ProceduralTextures,
  collidableMeshes: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);

  if (b.style === 'lighthouse') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 4.1, 3.0, 12),
      new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.9 })
    );
    base.position.y = 1.5;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 3.0, b.h - 4, 14),
      new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.72 })
    );
    tower.position.y = 3 + (b.h - 4) * 0.5;
    tower.castShadow = true;
    g.add(tower);

    // Classic red warning bands
    [9, 17].forEach((bandY) => {
      const r = 3.0 - ((bandY - 3) / (b.h - 4)) * 1.1;
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.96, r * 1.01, 2.8, 14),
        new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.68 })
      );
      stripe.position.y = bandY;
      g.add(stripe);
    });

    // Gallery deck + glowing lantern room
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.0, 0.7, 14),
      new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.4, metalness: 0.6 })
    );
    deck.position.y = b.h - 1.2;
    g.add(deck);

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 2.4, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfff3cc,
        emissive: 0xffd27d,
        emissiveIntensity: 3.0,
        roughness: 0.1,
      })
    );
    lantern.position.y = b.h + 0.3;
    g.add(lantern);

    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 2.0, 12),
      new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.45, metalness: 0.35 })
    );
    dome.position.y = b.h + 2.4;
    g.add(dome);
    collidableMeshes.push(tower);
    return g;
  }



  // Standard multi-part architectural city block (no undefined texture map keys)
  const useBrick = b.style === 'brick' || b.style === 'cafe';
  const mainMatParams: THREE.MeshStandardMaterialParameters = {
    color: b.wallColor,
    map: useBrick ? textures.brickMap : textures.buildingWindowMap,
    roughness: useBrick ? 0.85 : 0.62,
    metalness: useBrick ? 0.05 : 0.18,
  };
  if (useBrick) {
    mainMatParams.bumpMap = textures.brickBump;
    mainMatParams.bumpScale = 0.08;
  } else {
    mainMatParams.emissive = new THREE.Color(0xffffff);
    mainMatParams.emissiveMap = textures.buildingWindowEmissive;
    mainMatParams.emissiveIntensity = 0.92;
    mainMatParams.roughnessMap = textures.buildingRoughness;
  }
  const mainMat = new THREE.MeshStandardMaterial(mainMatParams);

  const trimMat = new THREE.MeshStandardMaterial({
    color: b.trimColor,
    roughness: 0.42,
    metalness: 0.48,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mainMat);
  hull.position.y = b.h * 0.5;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);
  collidableMeshes.push(hull);

  // Ground-floor recessed storefront plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 3.2, b.d + 0.5), trimMat);
  plinth.position.y = 1.6;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Warm illuminated storefront windows (especially cozy on Caracal Roastery!)
  const glassColor = b.style === 'cafe' ? 0xffcf87 : b.style === 'club' ? 0xff5fa2 : b.style === 'precinct' ? 0x6ea6db : 0xf0be75;
  const shopWindowMat = new THREE.MeshStandardMaterial({
    color: glassColor,
    emissive: glassColor,
    emissiveIntensity: b.style === 'cafe' ? 1.45 : 0.9,
    roughness: 0.15,
    metalness: 0.25,
  });
  [-1, 1].forEach((side) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 2.0, 0.15), shopWindowMat);
    win.position.set(0, 1.5, side * (b.d * 0.5 + 0.24));
    g.add(win);
  });

  // Awning over storefront
  if (b.awningColor !== undefined) {
    const awnMat = new THREE.MeshStandardMaterial({ color: b.awningColor, roughness: 0.8 });
    [-1, 1].forEach((side) => {
      const awn = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.82, 0.28, 1.5), awnMat);
      awn.position.set(0, 3.3, side * (b.d * 0.5 + 0.85));
      awn.rotation.x = side * 0.24;
      awn.castShadow = true;
      g.add(awn);
    });
  }

  // Roof cornice & parapet
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.65, b.d + 0.8), trimMat);
  cornice.position.y = b.h + 0.25;
  g.add(cornice);

  // Rooftop HVAC box + antenna mast
  const hvac = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.3, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.6, metalness: 0.5 })
  );
  hvac.position.set(b.w * 0.2, b.h + 1.0, b.d * 0.15);
  g.add(hvac);

  if (b.h >= 18) {
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.14, 5.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x7b8899, metalness: 0.8, roughness: 0.3 })
    );
    mast.position.set(-b.w * 0.25, b.h + 3.2, -b.d * 0.2);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff4040, emissive: 0xff2020, emissiveIntensity: 2.5 })
    );
    tip.position.y = 2.8;
    mast.add(tip);
    g.add(mast);
  }

  // Glowing neon roofline band for skyscrapers & club
  if (b.hasNeonRoof) {
    const neonCol = b.style === 'club' ? 0xff4da6 : b.trimColor;
    const neonMat = new THREE.MeshStandardMaterial({
      color: neonCol,
      emissive: neonCol,
      emissiveIntensity: 1.9,
      roughness: 0.15,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.92, 0.24, b.d + 0.92), neonMat);
    band.position.y = b.h + 0.05;
    g.add(band);
  }

  // Neon sign plaque facing both main approaches
  if (b.signText) {
    const sTex = textures.createSignTexture(b.signText, b.signColor ?? '#ffd27d');
    const signMat = new THREE.MeshStandardMaterial({
      map: sTex,
      emissiveMap: sTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    const signW = Math.min(b.w * 0.86, 10.5);
    const signH = signW * 0.25;
    [-1, 1].forEach((side) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
      sign.position.set(0, Math.min(b.h - 1.5, 5.2), side * (b.d * 0.5 + 0.42));
      if (side < 0) sign.rotation.y = Math.PI;
      g.add(sign);
    });
  }

  return g;
}

export function buildCityEnvironment(
  textures: ProceduralTextures,
  isSoftwareGl: boolean
): CityBuildResult {
  const group = new THREE.Group();
  const collidableMeshes: THREE.Object3D[] = [];
  const reflectors: Reflector[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const fountainRings: THREE.Mesh[] = [];

  // Extended base ground terrain out to horizon (never floating box!)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f38,
    map: textures.sidewalkMap,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.08,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  ground.receiveShadow = true;
  group.add(ground);

  // Central Plaza warm damp stone floor (offset >= 0.02 on Y to prevent Z-fighting)
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xa39b8e,
    map: textures.plazaTileMap,
    roughness: 0.36,
    metalness: 0.22,
  });
  const plazaPad = new THREE.Mesh(new THREE.BoxGeometry(22, SIDEWALK_Y, 16), plazaMat);
  plazaPad.position.set(0, SIDEWALK_Y * 0.5, 0);
  plazaPad.receiveShadow = true;
  group.add(plazaPad);

  // Wet Asphalt Road Network
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughness,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.03,
    roughness: 0.68,
    metalness: 0.16,
  });
  for (const r of ROADS) {
    const geo = new THREE.PlaneGeometry(r.w, r.d);
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(r.x, ROAD_Y, r.z);
    if (r.orientation === 'x') {
      // rotate plane texture along X cleanly
      mesh.rotation.z = Math.PI / 2;
      mesh.scale.set(r.d / r.w, r.w / r.d, 1);
    }
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Harbor wooden boardwalk edge
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodDeckMap,
    roughness: 0.78,
    metalness: 0.05,
  });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(168, 0.35, 16), deckMat);
  boardwalk.position.set(0, 0.08, -56);
  boardwalk.receiveShadow = true;
  group.add(boardwalk);

  // Harbor industrial crane landmark (north pier)
  const craneGroup = new THREE.Group();
  craneGroup.position.set(-14, 0, -61);
  const craneMat = new THREE.MeshStandardMaterial({ color: 0xc97b2e, roughness: 0.45, metalness: 0.6 });
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), craneMat);
  cBase.position.y = 1.1;
  const cMast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 16, 1.1), craneMat);
  cMast.position.y = 9;
  const cBoom = new THREE.Mesh(new THREE.BoxGeometry(18, 0.9, 1.0), craneMat);
  cBoom.position.set(6, 16.5, 0);
  cBoom.rotation.z = 0.06;
  craneGroup.add(cBase, cMast, cBoom);
  group.add(craneGroup);

  // Outer distant skyline silhouettes fading into horizon fog
  const farMat = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.9 });
  const farPositions = [
    [-108, -20, 18, 42],
    [-112, 24, 22, 54],
    [-92, 74, 20, 38],
    [-46, 98, 22, 48],
    [18, 102, 26, 62],
    [68, 92, 20, 44],
    [108, 36, 20, 50],
    [110, -18, 24, 40],
  ];
  for (const [fx, fz, fw, fh] of farPositions) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fw), farMat);
    tower.position.set(fx, fh * 0.5, fz);
    group.add(tower);
  }

  // Planar Reflections (Three.js Reflector on GPU; glossy physical fallback on software WebGL)
  for (const pool of POOLS) {
    const geo = new THREE.PlaneGeometry(pool.w, pool.d);
    if (!isSoftwareGl && (pool.kind === 'fountain' || pool.kind === 'harbor')) {
      const refl = new Reflector(geo, {
        clipBias: 0.003,
        textureWidth: pool.kind === 'fountain' ? 512 : 512,
        textureHeight: pool.kind === 'fountain' ? 512 : 256,
        color: pool.kind === 'harbor' ? 0x456b82 : 0x6b8da8,
      });
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(pool.x, pool.y, pool.z);
      group.add(refl);
      reflectors.push(refl);
    } else {
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: pool.kind === 'harbor' ? 0x16384a : pool.kind === 'puddle' ? 0x1c2736 : 0x2c5c75,
        roughness: pool.kind === 'puddle' ? 0.08 : 0.12,
        metalness: 0.55,
        clearcoat: 1.0,
        transparent: pool.kind === 'puddle',
        opacity: pool.kind === 'puddle' ? 0.52 : 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(geo, waterMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pool.x, pool.y, pool.z);
      group.add(mesh);
    }
  }

  // Central Plaza Fountain Sculpture (golden Caracal silhouette centerpiece!)
  const fountainRim = new THREE.Mesh(
    new THREE.TorusGeometry(5.1, 0.38, 10, 4),
    new THREE.MeshStandardMaterial({ color: 0x524e47, roughness: 0.52, metalness: 0.18 })
  );
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.rotation.z = Math.PI / 4;
  fountainRim.scale.set(1.38, 1.38, 1);
  fountainRim.position.y = 0.28;
  group.add(fountainRim);

  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.75, 1.25, 12),
    new THREE.MeshStandardMaterial({ color: 0x45423d, roughness: 0.48, metalness: 0.2 })
  );
  ped.position.y = 0.72;
  ped.castShadow = true;
  group.add(ped);

  const goldenStatue = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffc857,
      metalness: 0.92,
      roughness: 0.18,
      emissive: 0x6b4300,
      emissiveIntensity: 0.48,
    })
  );
  goldenStatue.position.y = 2.15;
  goldenStatue.castShadow = true;
  group.add(goldenStatue);

  // Subtle animated fountain ripple rings floating cleanly above pool y=0.18
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8 + i * 1.1, 1.98 + i * 1.1, 24),
      new THREE.MeshBasicMaterial({
        color: 0x99d6ff,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.205;
    group.add(ring);
    fountainRings.push(ring);
  }

  // Buildings
  let lighthouseBeam: THREE.Group | null = null;
  let beaconLight: THREE.SpotLight | null = null;
  for (const b of BUILDINGS) {
    const bg = buildDetailedBuilding(b, textures, collidableMeshes);
    group.add(bg);
    if (b.style === 'lighthouse') {
      lighthouseBeam = new THREE.Group();
      lighthouseBeam.position.set(b.x, b.h + 0.4, b.z);
      const beamGeo = new THREE.ConeGeometry(4.5, 42, 16, 1, true);
      beamGeo.rotateX(Math.PI / 2);
      beamGeo.translate(0, 0, 21);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe299,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      lighthouseBeam.add(new THREE.Mesh(beamGeo, beamMat));
      group.add(lighthouseBeam);

      if (!isSoftwareGl) {
        beaconLight = new THREE.SpotLight(0xffdf96, 6, 65, 0.35, 0.6, 1.4);
        beaconLight.target.position.set(0, -10, 35);
        lighthouseBeam.add(beaconLight, beaconLight.target);
      }
    }
  }

  // Streetlamps with volumetric cones & selective dynamic point lights
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.45, metalness: 0.72 });
  const coneGeo = new THREE.ConeGeometry(2.8, 6.2, 14, 1, true);
  for (const l of STREET_LAMPS) {
    const lg = new THREE.Group();
    lg.position.set(l.x, 0, l.z);
    lg.rotation.y = l.rotY;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 5.8, 8), poleMat);
    pole.position.y = 2.9;
    pole.castShadow = true;
    lg.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.35), poleMat);
    arm.position.set(0, 5.75, 0.58);
    lg.add(arm);

    const bulbColor = l.color ?? 0xffc670;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: bulbColor,
      emissive: bulbColor,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    lampBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.32), bulbMat);
    bulb.position.set(0, 5.62, 1.15);
    lg.add(bulb);

    // Volumetric light cone
    const cone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: bulbColor,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    cone.position.set(0, 2.7, 1.15);
    lg.add(cone);

    if (l.hasDynamicLight) {
      const pl = new THREE.PointLight(bulbColor, 26, 20, 2);
      pl.position.set(0, 5.2, 1.15);
      lg.add(pl);
      lampLights.push(pl);
    }

    group.add(lg);
  }

  // City Trees (InstancedMesh trunks & tinted multi-sphere crowns for performance)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.0, 7);
  const crownGeo = new THREE.DodecahedronGeometry(1.75, 1);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREES.length);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, TREES.length);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  TREES.forEach((tr, i) => {
    dummy.position.set(tr.x, 1.5 * tr.scale, tr.z);
    dummy.scale.set(tr.scale, tr.scale, tr.scale);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tr.x, 3.7 * tr.scale, tr.z);
    dummy.scale.set(tr.scale * (0.9 + (i % 3) * 0.1), tr.scale * 1.05, tr.scale * 0.95);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.34 + (i % 5) * 0.015, 0.44, 0.13 + (i % 4) * 0.025);
    crowns.setColorAt(i, cTmp);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.castShadow = true;
  crowns.castShadow = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // Cozy Caracal Roastery patio tables & warm glowing lanterns!
  const patioCoords = [
    [-24.5, -17.5],
    [-29.5, -17.5],
    [-34.5, -17.5],
  ];
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.7 });
  for (const [tx, tz] of patioCoords) {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.8, 8), poleMat);
    stem.position.y = 0.4;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 12), tableMat);
    top.position.y = 0.84;
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4ede1, roughness: 0.2 })
    );
    cup.position.set(0.18, 0.95, 0.1);
    tg.add(stem, top, cup);
    group.add(tg);
  }

  return {
    group,
    collidableMeshes,
    reflectors,
    lighthouseBeam,
    beaconLight,
    lampLights,
    lampBulbs,
    fountainRings,
  };
}

export function buildCollectibleModel(def: CollectibleDef): CollectibleRig {
  const g = new THREE.Group();
  g.position.set(def.x, 1.0, def.z);

  const colorMap: Record<CollectibleDef['kind'], number> = {
    shrimp: 0xffb833,
    espresso: 0xc97b42,
    tape: 0xff5fa2,
    cash: 0x52d681,
    medkit: 0xf44336,
  };
  const col = colorMap[def.kind];
  const mat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 1.15,
    metalness: 0.45,
    roughness: 0.22,
  });

  if (def.kind === 'shrimp') {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 14, Math.PI * 1.45), mat);
    g.add(torus);
  } else if (def.kind === 'espresso') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.46, 12), mat);
    g.add(cup);
  } else if (def.kind === 'medkit') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.26), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }));
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), mat);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.3), mat);
    g.add(box, cross, cross2);
  } else {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
    g.add(gem);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 16),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.82;
  g.add(ring);

  return { id: def.id, def, group: g, baseY: 1.0 };
}
