import type { AabbCollider, EnemyArchetype } from './types';

export interface CircleEntity {
  x: number;
  z: number;
  radius: number;
}

/**
 * Push a circle out of an AABB collider smoothly so actors slide along walls.
 */
export function resolveCircleAabb(ent: CircleEntity, box: AabbCollider): boolean {
  const closestX = Math.max(box.minX, Math.min(ent.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(ent.z, box.maxZ));
  const dx = ent.x - closestX;
  const dz = ent.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= ent.radius * ent.radius) return false;

  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    const push = ent.radius - dist;
    ent.x += (dx / dist) * push;
    ent.z += (dz / dist) * push;
  } else {
    // Center is inside box; push out along shortest axis
    const left = ent.x - box.minX;
    const right = box.maxX - ent.x;
    const top = ent.z - box.minZ;
    const bottom = box.maxZ - ent.z;
    const m = Math.min(left, right, top, bottom);
    if (m === left) ent.x = box.minX - ent.radius;
    else if (m === right) ent.x = box.maxX + ent.radius;
    else if (m === top) ent.z = box.minZ - ent.radius;
    else ent.z = box.maxZ + ent.radius;
  }
  return true;
}

export function clampToWorld(ent: CircleEntity, halfExtent: number, harborMinZ = -63): void {
  ent.x = Math.max(-halfExtent + ent.radius, Math.min(halfExtent - ent.radius, ent.x));
  ent.z = Math.max(harborMinZ + ent.radius, Math.min(halfExtent - ent.radius, ent.z));
}

export function resolveEntityCollisions(
  ent: CircleEntity,
  colliders: AabbCollider[],
  halfExtent: number
): boolean {
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    if (resolveCircleAabb(ent, colliders[i])) hit = true;
  }
  clampToWorld(ent, halfExtent);
  return hit;
}

export interface VehicleKinematicsInput {
  x: number;
  z: number;
  rotY: number;
  speed: number;
  throttle: number; // -1..1
  steer: number; // -1..1
  brake: boolean;
  maxSpeed: number;
  accel: number;
  dt: number;
}

export interface VehicleKinematicsOutput {
  x: number;
  z: number;
  rotY: number;
  speed: number;
  steerAngle: number;
}

/**
 * Arcade GTA-style car physics with smooth speed clamping, handbrake drift, and reverse steering flip.
 */
export function stepVehicleKinematics(v: VehicleKinematicsInput): VehicleKinematicsOutput {
  let speed = v.speed;
  const drag = v.brake ? 14 : 5.5;

  if (v.throttle !== 0 && !v.brake) {
    speed += v.throttle * v.accel * v.dt;
  } else {
    const sign = Math.sign(speed);
    const mag = Math.max(0, Math.abs(speed) - drag * v.dt);
    speed = mag * sign;
  }

  speed = Math.max(-v.maxSpeed * 0.45, Math.min(v.maxSpeed, speed));

  const speedFactor = Math.min(1, Math.abs(speed) / 6);
  const reverseFlip = speed >= -0.2 ? 1 : -1;
  const driftBoost = v.brake && Math.abs(speed) > 4 ? 1.45 : 1.0;
  const turnRate = 2.35 * speedFactor * driftBoost * reverseFlip;
  const rotY = v.rotY - v.steer * turnRate * v.dt;

  const forwardX = Math.sin(rotY);
  const forwardZ = Math.cos(rotY);
  const x = v.x + forwardX * speed * v.dt;
  const z = v.z + forwardZ * speed * v.dt;

  return {
    x,
    z,
    rotY,
    speed,
    steerAngle: -v.steer * 0.42,
  };
}

export interface EnemySteeringOutput {
  moveX: number;
  moveZ: number;
  wantsAttack: boolean;
  speedMultiplier: number;
}

/**
 * Three genuinely distinct enemy movement policies:
 * - chaser: closes gap directly with slight weaving
 * - kiter: maintains mid-range (6-9m) and strafes sideways around the player
 * - bruiser: slow armored advance that charges straight when windup triggers
 */
export function computeEnemySteering(
  archetype: EnemyArchetype,
  ex: number,
  ez: number,
  px: number,
  pz: number,
  time: number,
  seed: number
): EnemySteeringOutput {
  const dx = px - ex;
  const dz = pz - ez;
  const dist = Math.hypot(dx, dz) || 0.001;
  const nx = dx / dist;
  const nz = dz / dist;

  if (archetype === 'kiter') {
    const preferred = 8.0;
    const strafeDir = seed % 2 === 0 ? 1 : -1;
    const pxp = -nz * strafeDir;
    const pzp = nx * strafeDir;
    let radial = 0;
    if (dist > preferred + 1.8) radial = 0.75;
    else if (dist < preferred - 1.8) radial = -0.85;
    const mx = nx * radial + pxp * 0.72;
    const mz = nz * radial + pzp * 0.72;
    const mLen = Math.hypot(mx, mz) || 1;
    return {
      moveX: mx / mLen,
      moveZ: mz / mLen,
      wantsAttack: dist >= 4.0 && dist <= 13.5,
      speedMultiplier: 1.05,
    };
  }

  if (archetype === 'bruiser') {
    return {
      moveX: nx,
      moveZ: nz,
      wantsAttack: dist <= 2.9,
      speedMultiplier: 0.72,
    };
  }

  // chaser with slight organic sine weave
  const weave = Math.sin(time * 2.6 + seed * 1.7) * 0.25;
  const mx = nx - nz * weave;
  const mz = nz + nx * weave;
  const mLen = Math.hypot(mx, mz) || 1;
  return {
    moveX: mx / mLen,
    moveZ: mz / mLen,
    wantsAttack: dist <= 2.25,
    speedMultiplier: 1.15,
  };
}
