import test from 'node:test';
import assert from 'node:assert/strict';
import { DIALOGUE_NODES, MISSION_MAP, MISSIONS, NPC_MAP, NPCS } from './storyData';
import {
  computeEnemySteering,
  resolveCircleAabb,
  resolveEntityCollisions,
  stepVehicleKinematics,
} from './physics';
import {
  applyChoiceEffects,
  applyIncomingDamage,
  calculateAttackDamage,
  clampWanted,
  createInitialSave,
  formatPlaytime,
  parseSaveData,
} from './state';
import { COLLECTIBLES, PLAYER_SPAWN, WORLD_COLLIDERS, WORLD_HALF } from './worldLayout';

test('story graph integrity: all 18 NPCs, 22 missions, and dialogue links resolve cleanly', () => {
  assert.ok(NPCS.length >= 18, `expected >= 18 NPCs, got ${NPCS.length}`);
  assert.ok(MISSIONS.length >= 22, `expected >= 22 missions, got ${MISSIONS.length}`);

  for (const m of MISSIONS) {
    assert.ok(NPC_MAP.has(m.giverNpcId), `mission ${m.id} missing giver NPC ${m.giverNpcId}`);
    if (m.targetNpcId) {
      assert.ok(NPC_MAP.has(m.targetNpcId), `mission ${m.id} missing target NPC ${m.targetNpcId}`);
    }
    assert.ok(
      DIALOGUE_NODES[m.dialogueStartNodeId],
      `mission ${m.id} missing start dialogue ${m.dialogueStartNodeId}`
    );
    if (m.nextMissionId) {
      assert.ok(MISSION_MAP.has(m.nextMissionId), `mission ${m.id} missing next ${m.nextMissionId}`);
    }
  }

  for (const node of Object.values(DIALOGUE_NODES)) {
    assert.ok(NPC_MAP.has(node.speakerId), `dialogue node ${node.id} missing speaker ${node.speakerId}`);
    if (node.nextNodeId) {
      assert.ok(DIALOGUE_NODES[node.nextNodeId], `dialogue ${node.id} broken nextNodeId ${node.nextNodeId}`);
    }
    if (node.choices) {
      for (const ch of node.choices) {
        if (ch.nextNodeId) {
          assert.ok(
            DIALOGUE_NODES[ch.nextNodeId],
            `dialogue ${node.id} choice broken nextNodeId ${ch.nextNodeId}`
          );
        }
        if (ch.completeMissionId) {
          assert.ok(
            MISSION_MAP.has(ch.completeMissionId),
            `dialogue ${node.id} broken completeMissionId ${ch.completeMissionId}`
          );
        }
      }
    }
  }
});

test('spawn point and collectibles are clear of solid building interiors', () => {
  const spawn = { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z, radius: 0.65 };
  assert.equal(resolveEntityCollisions(spawn, WORLD_COLLIDERS, WORLD_HALF), false);
  for (const c of COLLECTIBLES) {
    const pt = { x: c.x, z: c.z, radius: 0.45 };
    assert.equal(
      resolveEntityCollisions(pt, WORLD_COLLIDERS, WORLD_HALF),
      false,
      `collectible ${c.id} overlaps collider`
    );
  }
});

test('circle-vs-AABB resolution pushes actor cleanly outside wall', () => {
  const box = { id: 'wall', minX: 0, maxX: 10, minZ: 0, maxZ: 10, height: 5 };
  const ent = { x: -0.3, z: 5, radius: 0.8 };
  const collided = resolveCircleAabb(ent, box);
  assert.equal(collided, true);
  assert.ok(ent.x <= -0.79, `expected x <= -0.8, got ${ent.x}`);
  assert.equal(ent.z, 5);
});

test('vehicle kinematics clamp max speed and steer properly', () => {
  let state = { x: 0, z: 0, rotY: 0, speed: 0, steerAngle: 0 };
  for (let i = 0; i < 200; i++) {
    state = stepVehicleKinematics({
      ...state,
      throttle: 1,
      steer: 0.5,
      brake: false,
      maxSpeed: 28,
      accel: 18,
      dt: 0.05,
    });
  }
  assert.ok(state.speed <= 28.001);
  assert.ok(state.speed > 27);
  assert.notEqual(state.rotY, 0);
});

test('enemy archetypes produce distinct steering policies', () => {
  const chaser = computeEnemySteering('chaser', 0, 0, 10, 0, 0.5, 1);
  const kiter = computeEnemySteering('kiter', 0, 0, 8, 0, 0.5, 1);
  const bruiser = computeEnemySteering('bruiser', 0, 0, 10, 0, 0.5, 1);
  assert.ok(chaser.speedMultiplier > bruiser.speedMultiplier);
  assert.ok(Math.abs(kiter.moveZ) > 0.5, 'kiter should strafe laterally at preferred distance');
  assert.equal(bruiser.moveX, 1);
});

test('damage, armor absorption, dialogue effects, wanted clamp, and save round-trip work', () => {
  const hit = applyIncomingDamage(100, 50, 40);
  assert.ok(hit.armor < 50);
  assert.ok(hit.health < 100);
  assert.equal(hit.defeated, false);

  const lethal = applyIncomingDamage(10, 0, 50);
  assert.equal(lethal.defeated, true);
  assert.equal(lethal.health, 0);

  const heavy = calculateAttackDamage(20, true, 60);
  const light = calculateAttackDamage(20, false, 0);
  assert.ok(heavy.damage > light.damage);
  assert.ok(heavy.hitstop > light.hitstop);

  assert.equal(clampWanted(99), 5);
  assert.equal(clampWanted(-4), 0);

  const next = applyChoiceEffects(
    { cash: 100, respect: 0, karma: 0, wanted: 1, health: 70, maxHealth: 100, items: [], decisionsMade: 0 },
    { label: 'Test', nextNodeId: null, cashDelta: 150, karmaDelta: 20, wantedDelta: -1, healPlayer: 20, grantItem: 'Badge' }
  );
  assert.equal(next.cash, 250);
  assert.equal(next.karma, 20);
  assert.equal(next.wanted, 0);
  assert.equal(next.health, 90);
  assert.ok(next.items.includes('Badge'));

  const save = createInitialSave();
  save.cash = 999;
  const restored = parseSaveData(JSON.stringify(save));
  assert.ok(restored);
  assert.equal(restored.cash, 999);
  assert.equal(parseSaveData('not-json'), null);
  assert.equal(formatPlaytime(3725), '1h 02m');
});
