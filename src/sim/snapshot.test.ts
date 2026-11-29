import { describe, expect, it } from 'vitest';
import { createMockPhysicsAdapter } from '@physics/mock-adapter';
import { World } from '@world/index';
import {
  buildRenderSnapshot,
  readSnapshotEntity,
  readSnapshotWall,
  SNAPSHOT_STRIDE,
  WALL_SNAPSHOT_STRIDE,
} from './snapshot';

describe('snapshot', () => {
  it('packs and unpacks entity state into a compact Float32Array', () => {
    const world = new World(
      { seed: 1, widthMeters: 30, heightMeters: 20, gridCols: 15, gridRows: 10 },
      createMockPhysicsAdapter(),
    );
    const e1 = world.spawnSimpleBody({
      position: { x: 4.5, y: 6.25 },
      angle: 0.5,
      radius: 0.75,
      kind: 2,
      color: 0xff8800,
    });
    world.tick = 12;
    world.timeSeconds = 0.4;

    const snap = buildRenderSnapshot(world);
    expect(snap.tick).toBe(12);
    expect(snap.timeSeconds).toBeCloseTo(0.4);
    expect(snap.entityCount).toBe(1);
    expect(snap.worldWidth).toBe(30);
    expect(snap.worldHeight).toBe(20);
    expect(snap.entities.length).toBe(SNAPSHOT_STRIDE);

    const view = readSnapshotEntity(snap, 0);
    expect(view.id).toBe(e1);
    expect(view.kind).toBe(2);
    expect(view.x).toBeCloseTo(4.5);
    expect(view.y).toBeCloseTo(6.25);
    expect(view.angle).toBeCloseTo(0.5);
    expect(view.size).toBeCloseTo(0.75);
    expect(view.color).toBe(0xff8800);
    expect(snap.wallCount).toBeUndefined();
    expect(readSnapshotWall(snap, 0).width).toBe(0);

    world.spawnWall({
      position: { x: 10, y: 8 },
      width: 5,
      height: 0.6,
      angle: 0.2,
      color: 0x334155,
    });
    const snapWithWall = buildRenderSnapshot(world);
    expect(snapWithWall.wallCount).toBe(1);
    expect(snapWithWall.walls?.length).toBe(WALL_SNAPSHOT_STRIDE);
    const wallView = readSnapshotWall(snapWithWall, 0);
    expect(wallView.x).toBeCloseTo(10);
    expect(wallView.y).toBeCloseTo(8);
    expect(wallView.width).toBeCloseTo(5);
    expect(wallView.height).toBeCloseTo(0.6);
    expect(wallView.angle).toBeCloseTo(0.2);
    expect(wallView.color).toBe(0x334155);

    world.free();
  });
});
