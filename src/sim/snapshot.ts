import {
  RenderableStubComponent,
  TransformComponent,
  WallObstacleComponent,
  type World,
} from '@world/index';

/**
 * Number of `Float32` values packed per entity in {@link RenderSnapshot.entities}:
 * `[id, kind, x, y, angle, size, color]`.
 */
export const SNAPSHOT_STRIDE = 7;

/**
 * Number of `Float32` values packed per rectangular wall obstacle in {@link RenderSnapshot.walls}:
 * `[x, y, width, height, angle, color]`.
 */
export const WALL_SNAPSHOT_STRIDE = 6;

/**
 * Compact, Transferable render snapshot sent from the simulation Worker to the main thread.
 */
export interface RenderSnapshot {
  /** Current fixed simulation tick. */
  readonly tick: number;
  /** Elapsed simulation time in seconds. */
  readonly timeSeconds: number;
  /** Number of entities packed in `entities`. */
  readonly entityCount: number;
  /** World width in meters. */
  readonly worldWidth: number;
  /** World height in meters. */
  readonly worldHeight: number;
  /**
   * Interleaved `Float32Array` of length `entityCount * SNAPSHOT_STRIDE` storing
   * `[id, kind, x, y, angle, size, color]` per entity.
   */
  readonly entities: Float32Array;
  /** Optional count of rectangular wall obstacles packed in `walls`. */
  readonly wallCount?: number;
  /**
   * Optional interleaved `Float32Array` of length `wallCount * WALL_SNAPSHOT_STRIDE` storing
   * `[x, y, width, height, angle, color]` per static rectangular wall.
   */
  readonly walls?: Float32Array;
}

/**
 * Unpacked record for one entity read from a {@link RenderSnapshot}.
 */
export interface SnapshotEntityView {
  readonly id: number;
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly size: number;
  readonly color: number;
}

/**
 * Unpacked record for one static rectangular wall read from a {@link RenderSnapshot}.
 */
export interface SnapshotWallView {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly angle: number;
  readonly color: number;
}

/**
 * Packs all renderable entities (and optional static rectangular walls) of `world` into a fresh
 * Transferable {@link RenderSnapshot}.
 *
 * @param world - Simulation world to snapshot.
 * @returns Compact {@link RenderSnapshot} safe to transfer across a Web Worker boundary.
 */
export function buildRenderSnapshot(world: World): RenderSnapshot {
  const entities = world.ecs.query(TransformComponent, RenderableStubComponent);
  const buffer = new Float32Array(entities.length * SNAPSHOT_STRIDE);

  for (let i = 0; i < entities.length; i += 1) {
    const entity = entities[i] as (typeof entities)[number];
    const transform = world.ecs.requireComponent(entity, TransformComponent);
    const renderable = world.ecs.requireComponent(entity, RenderableStubComponent);
    const offset = i * SNAPSHOT_STRIDE;

    buffer[offset] = entity;
    buffer[offset + 1] = renderable.kind;
    buffer[offset + 2] = transform.x;
    buffer[offset + 3] = transform.y;
    buffer[offset + 4] = transform.angle;
    buffer[offset + 5] = renderable.radius;
    buffer[offset + 6] = renderable.color;
  }

  const wallEntities = world.ecs.query(TransformComponent, WallObstacleComponent);
  let walls: Float32Array | undefined;
  if (wallEntities.length > 0) {
    walls = new Float32Array(wallEntities.length * WALL_SNAPSHOT_STRIDE);
    for (let i = 0; i < wallEntities.length; i += 1) {
      const entity = wallEntities[i] as (typeof wallEntities)[number];
      const transform = world.ecs.requireComponent(entity, TransformComponent);
      const wall = world.ecs.requireComponent(entity, WallObstacleComponent);
      const offset = i * WALL_SNAPSHOT_STRIDE;

      walls[offset] = transform.x;
      walls[offset + 1] = transform.y;
      walls[offset + 2] = wall.width;
      walls[offset + 3] = wall.height;
      walls[offset + 4] = transform.angle;
      walls[offset + 5] = wall.color;
    }
  }

  return {
    tick: world.tick,
    timeSeconds: world.timeSeconds,
    entityCount: entities.length,
    worldWidth: world.config.widthMeters,
    worldHeight: world.config.heightMeters,
    entities: buffer,
    ...(walls !== undefined ? { wallCount: wallEntities.length, walls } : {}),
  };
}

/**
 * Reads entity `index` (`0 <= index < snapshot.entityCount`) from a {@link RenderSnapshot}.
 */
export function readSnapshotEntity(snapshot: RenderSnapshot, index: number): SnapshotEntityView {
  const offset = index * SNAPSHOT_STRIDE;
  const buf = snapshot.entities;
  return {
    id: buf[offset] as number,
    kind: buf[offset + 1] as number,
    x: buf[offset + 2] as number,
    y: buf[offset + 3] as number,
    angle: buf[offset + 4] as number,
    size: buf[offset + 5] as number,
    color: buf[offset + 6] as number,
  };
}

/**
 * Reads static rectangular wall `index` (`0 <= index < (snapshot.wallCount ?? 0)`) from a {@link RenderSnapshot}.
 */
export function readSnapshotWall(snapshot: RenderSnapshot, index: number): SnapshotWallView {
  const offset = index * WALL_SNAPSHOT_STRIDE;
  const buf = snapshot.walls;
  if (buf === undefined) {
    return { x: 0, y: 0, width: 0, height: 0, angle: 0, color: 0 };
  }
  return {
    x: buf[offset] as number,
    y: buf[offset + 1] as number,
    width: buf[offset + 2] as number,
    height: buf[offset + 3] as number,
    angle: buf[offset + 4] as number,
    color: buf[offset + 5] as number,
  };
}
