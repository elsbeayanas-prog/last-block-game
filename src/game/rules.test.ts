import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyUpgrade,
  calculateHitDamage,
  calculateStars,
  computePlayerStats,
  createDefaultSave,
  decideEnemyAction,
  getUpgradeCost,
  isLevelUnlocked,
  purchaseOrEquipOutfit,
  recordLevelClear,
  resolveObstacleCollisions,
  sanitizeSaveData,
  stepChasePhysics,
} from './rules';

test('player stats scale properly with upgrades and costs increment', () => {
  const base = computePlayerStats({ health: 0, damage: 0, speed: 0, special: 0 });
  const maxed = computePlayerStats({ health: 5, damage: 5, speed: 5, special: 5 });

  assert.equal(base.maxHp, 120);
  assert.equal(maxed.maxHp, 245);
  assert.ok(maxed.baseDamage > base.baseDamage);
  assert.ok(maxed.moveSpeed > base.moveSpeed);
  assert.ok(maxed.specialDamage > base.specialDamage);
  assert.ok(maxed.specialCost < base.specialCost);

  assert.equal(getUpgradeCost('health', 0), 75);
  assert.equal(getUpgradeCost('health', 5), null);
});

test('3-hit combo, weapons, and dodge counters increase damage and knockback', () => {
  const hit1 = calculateHitDamage({
    baseDamage: 22,
    comboStep: 1,
    isHeavy: false,
    weapon: 'none',
    isCounter: false,
    targetIsBoss: false,
  });
  const hit3 = calculateHitDamage({
    baseDamage: 22,
    comboStep: 3,
    isHeavy: false,
    weapon: 'none',
    isCounter: false,
    targetIsBoss: false,
  });
  const counterBat = calculateHitDamage({
    baseDamage: 22,
    comboStep: 2,
    isHeavy: false,
    weapon: 'bat',
    isCounter: true,
    targetIsBoss: false,
  });

  assert.ok(hit3.damage > hit1.damage);
  assert.ok(hit3.knockback > hit1.knockback);
  assert.ok(hit3.hitstopSec > hit1.hitstopSec);
  assert.ok(counterBat.damage > hit3.damage);
});

test('obstacle collision pushes actor outside solid AABB and clamps to arena bounds', () => {
  const obstacles = [
    { id: 'c1', x: 0, z: 0, halfW: 1, halfD: 1, height: 1, kind: 'crate' as const },
  ];
  const pushed = resolveObstacleCollisions(0.8, 0.1, 0.6, obstacles, 15, 11);
  assert.ok(pushed.x >= 1.59, `Expected pushed.x >= 1.59, got ${pushed.x}`);

  const clamped = resolveObstacleCollisions(50, -50, 0.6, obstacles, 15, 11);
  assert.equal(clamped.x, 14.4);
  assert.equal(clamped.z, -10.4);
});

test('distinct enemy AI policies behave differently for trickster, bruiser, runner, and boss', () => {
  // Trickster kites away when close
  const trickClose = decideEnemyAction({
    archetype: 'trickster',
    dxToPlayer: 2,
    dzToPlayer: 0,
    distance: 2,
    attackCooldown: 0,
    hasAttackToken: true,
    bossPhase: 1,
    strafeSign: 1,
  });
  assert.ok(trickClose.moveX < 0, 'Trickster should retreat when too close');

  // Trickster shoots from mid-range
  const trickMid = decideEnemyAction({
    archetype: 'trickster',
    dxToPlayer: 6.5,
    dzToPlayer: 0,
    distance: 6.5,
    attackCooldown: 0,
    hasAttackToken: true,
    bossPhase: 1,
    strafeSign: 1,
  });
  assert.equal(trickMid.startRangedTelegraph, true);

  // Runner orbits when lacking an attack token
  const runnerOrbit = decideEnemyAction({
    archetype: 'runner',
    dxToPlayer: 3,
    dzToPlayer: 0,
    distance: 3,
    attackCooldown: 0,
    hasAttackToken: false,
    bossPhase: 1,
    strafeSign: 1,
  });
  assert.ok(Math.abs(runnerOrbit.moveZ) > 0.5, 'Runner without token should strafe/orbit');

  // Boss Phase 2 triggers shockwave telegraph
  const bossP2 = decideEnemyAction({
    archetype: 'boss',
    dxToPlayer: 3.5,
    dzToPlayer: 0,
    distance: 3.5,
    attackCooldown: 0,
    hasAttackToken: true,
    bossPhase: 2,
    strafeSign: 1,
  });
  assert.equal(bossP2.startShockwaveTelegraph, true);
});

test('save progression, star ratings, upgrades, and outfit unlocks work deterministically', () => {
  let save = createDefaultSave();
  assert.equal(isLevelUnlocked(save, 'old-quarter'), true);
  assert.equal(isLevelUnlocked(save, 'rooftop-run'), false);
  assert.equal(isLevelUnlocked(save, 'coastal-chase'), true);

  const stars3 = calculateStars({ hpRemainingRatio: 0.8, clearTimeSec: 70, targetTimeSec: 95, maxCombo: 9 });
  assert.equal(stars3, 3);

  const stars1 = calculateStars({ hpRemainingRatio: 0.2, clearTimeSec: 150, targetTimeSec: 95, maxCombo: 2 });
  assert.equal(stars1, 1);

  save = recordLevelClear(save, 'old-quarter', {
    stars: stars3,
    coinsEarned: 250,
    clearTimeSec: 70,
    maxCombo: 9,
  });
  assert.equal(save.coins, 250);
  assert.equal(isLevelUnlocked(save, 'rooftop-run'), true);
  assert.equal(save.progress['old-quarter'].stars, 3);

  const up = applyUpgrade(save, 'health');
  assert.equal(up.purchased, true);
  assert.equal(up.save.upgrades.health, 1);
  assert.equal(up.save.coins, 175);

  const outfitFail = purchaseOrEquipOutfit(up.save, 'sunset-bomber');
  assert.equal(outfitFail.changed, false); // costs 180, has 175

  const richSave = { ...up.save, coins: 300 };
  const outfitOk = purchaseOrEquipOutfit(richSave, 'sunset-bomber');
  assert.equal(outfitOk.changed, true);
  assert.equal(outfitOk.save.equippedOutfit, 'sunset-bomber');
  assert.ok(outfitOk.save.unlockedOutfits.includes('sunset-bomber'));

  // Sanitization recovers gracefully from corrupt input
  const sanitized = sanitizeSaveData({ coins: -50, upgrades: { health: 99 } });
  assert.equal(sanitized.coins, 0);
  assert.equal(sanitized.upgrades.health, 5);
  assert.equal(sanitized.equippedOutfit, 'classic-teal');
});

test('vehicle chase physics clamp road width, accelerate on boost, and detect finish line', () => {
  const step1 = stepChasePhysics({
    x: 5.5,
    steerInput: 1,
    speed: 31,
    boosting: true,
    distance: 930,
    targetDistance: 950,
    dt: 0.5,
    roadHalfWidth: 6.5,
  });
  assert.equal(step1.x, 5.4); // clamped to roadHalfWidth - 1.1
  assert.ok(step1.speed > 31);
  assert.equal(step1.finished, true);
  assert.equal(step1.progress, 1);
});
