import { describe, expect, it } from 'vitest';
import type { PortHandle } from '@bus/ports';
import { resolveWiring } from '@bus/wiring';
import { createEntityId } from '@core/index';
import { resolvePortMap, type NeighborObservation, type SensorContext } from './sensor-def';
import { visionSensor } from './vision-sensor';

function makeContext(
  neighbors: readonly NeighborObservation[],
  castRayImpl?: SensorContext['castRay'],
): SensorContext {
  return {
    entityId: createEntityId(1),
    position: { x: 0, y: 0 },
    angle: 0,
    queryNeighbors: () => neighbors,
    sampleField: () => 0,
    castRay: castRayImpl ?? (() => null),
  };
}

describe('visionSensor', () => {
  it('bins visible neighbors into sectors, ignores self/out-of-FOV, and computes tag bearings', () => {
    const params = visionSensor.params.parse({
      rangeMeters: 10,
      fovRadians: Math.PI / 2,
      sectors: 4,
      tags: ['plant', 'predator'],
    });
    const outputs = resolvePortMap(visionSensor.outputs, params);
    const { bus, handles } = resolveWiring([{ instanceId: 'eye', inputs: {}, outputs }], []);
    const eyeHandles = handles.get('eye')?.outputs as Record<string, PortHandle>;
    const instance = visionSensor.create(params, { outputs: eyeHandles });

    const ctx = makeContext([
      {
        entityId: createEntityId(1),
        position: { x: 0, y: 0 },
        radius: 0.4,
        tags: new Set(['plant']),
      },
      {
        entityId: createEntityId(2),
        position: { x: -3, y: 0 },
        radius: 0.5,
        tags: new Set(['plant']),
      },
      {
        entityId: createEntityId(3),
        position: { x: 5, y: 2 },
        radius: 0.5,
        tags: new Set(['plant']),
      },
      {
        entityId: createEntityId(4),
        position: { x: 4, y: -1 },
        radius: 1.0,
        tags: new Set(['predator']),
      },
    ]);

    instance.sample(ctx, bus.writer);
    bus.swap();

    expect(bus.reader.get(eyeHandles['seen.plant'] as PortHandle)).toBeGreaterThan(0.4);
    expect(bus.reader.get(eyeHandles['dir.plant'] as PortHandle)).toBeGreaterThan(0);
    expect(bus.reader.get(eyeHandles['seen.predator'] as PortHandle)).toBeGreaterThan(0.5);
    expect(bus.reader.get(eyeHandles['dir.predator'] as PortHandle)).toBeLessThan(0);

    instance.sample(makeContext([]), bus.writer);
    bus.swap();
    for (let s = 0; s < 4; s += 1) {
      expect(bus.reader.get(eyeHandles['sector.distance'] as PortHandle, s)).toBe(1);
    }
    expect(bus.reader.get(eyeHandles['seen.plant'] as PortHandle)).toBe(0);
  });

  it('respects raycast occlusion when occlusion is "raycast"', () => {
    const params = visionSensor.params.parse({
      rangeMeters: 10,
      fovRadians: Math.PI / 2,
      sectors: 4,
      tags: ['plant'],
      occlusion: 'raycast',
    });
    const outputs = resolvePortMap(visionSensor.outputs, params);
    const { bus, handles } = resolveWiring([{ instanceId: 'eye', inputs: {}, outputs }], []);
    const eyeHandles = handles.get('eye')?.outputs as Record<string, PortHandle>;
    const instance = visionSensor.create(params, { outputs: eyeHandles });

    const occludedCtx = makeContext(
      [
        {
          entityId: createEntityId(5),
          position: { x: 6, y: 0 },
          radius: 0.4,
          tags: new Set(['plant']),
        },
      ],
      () => ({ entityId: createEntityId(99), distance: 2 }),
    );
    instance.sample(occludedCtx, bus.writer);
    bus.swap();
    expect(bus.reader.get(eyeHandles['seen.plant'] as PortHandle)).toBe(0);
  });

  it('emits left/front/right obstacle proximities via wall-filtered rays when detectObstacles is enabled', () => {
    const params = visionSensor.params.parse({
      rangeMeters: 8,
      fovRadians: Math.PI,
      sectors: 4,
      tags: ['plant'],
      detectObstacles: true,
      obstacleRangeMeters: 2,
      obstacleSpreadRadians: 0.5,
    });
    const outputs = resolvePortMap(visionSensor.outputs, params);
    const { bus, handles } = resolveWiring([{ instanceId: 'eye', inputs: {}, outputs }], []);
    const eyeHandles = handles.get('eye')?.outputs as Record<string, PortHandle>;
    const instance = visionSensor.create(params, { outputs: eyeHandles });

    const seenMasks: Array<number | undefined> = [];
    const ctx = makeContext([], (_origin, dir, _maxDist, mask) => {
      seenMasks.push(mask);
      // Left ray has dy < 0, center has dy ~ 0, right ray has dy > 0 when facing +x
      if (dir.y < -0.1) return { entityId: null, distance: 0.5 }; // proximity 0.75
      if (Math.abs(dir.y) <= 0.1) return { entityId: null, distance: 1.0 }; // proximity 0.5
      return null; // clear on right
    });

    instance.sample(ctx, bus.writer);
    bus.swap();

    expect(seenMasks).toHaveLength(3);
    expect(seenMasks.every((m) => m === 0x0008)).toBe(true);
    expect(bus.reader.get(eyeHandles['obstacle.left'] as PortHandle)).toBeCloseTo(0.75, 4);
    expect(bus.reader.get(eyeHandles['obstacle.front'] as PortHandle)).toBeCloseTo(0.5, 4);
    expect(bus.reader.get(eyeHandles['obstacle.right'] as PortHandle)).toBe(0);

    // Analytical boundary fast-path when hasInteriorObstacles is false and worldBounds is set
    let rayCalls = 0;
    const centerCtx: SensorContext = {
      ...makeContext([], () => {
        rayCalls += 1;
        return null;
      }),
      position: { x: 10, y: 10 },
      hasInteriorObstacles: false,
      worldBounds: { width: 20, height: 20 },
    };
    instance.sample(centerCtx, bus.writer);
    bus.swap();
    expect(rayCalls).toBe(0);
    expect(bus.reader.get(eyeHandles['obstacle.front'] as PortHandle)).toBe(0);

    // Near right boundary wall (x = 19.2 facing +x, distance = 0.8m -> proximity = 1 - 0.8/2 = 0.6)
    const wallCtx: SensorContext = {
      ...centerCtx,
      position: { x: 19.2, y: 10 },
      angle: 0,
    };
    instance.sample(wallCtx, bus.writer);
    bus.swap();
    expect(rayCalls).toBe(0);
    expect(bus.reader.get(eyeHandles['obstacle.front'] as PortHandle)).toBeCloseTo(0.6, 4);
  });
});
