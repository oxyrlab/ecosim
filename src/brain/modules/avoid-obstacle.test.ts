import { describe, expect, it } from 'vitest';
import type { PortHandle } from '@bus/ports';
import { SignalBus } from '@bus/signal-bus';
import { createSeededRng } from '@core/index';
import { avoidObstacleModule, avoidObstacleParamsSchema } from './avoid-obstacle';

function hAt(offset: number, range: readonly [number, number]): PortHandle {
  return { offset, count: 1, kind: 'analog', range };
}

function createHarness(paramsInput: Record<string, unknown> = {}, seed = 7) {
  const params = avoidObstacleParamsSchema.parse(paramsInput);
  const bus = new SignalBus([
    { name: 'left', kind: 'analog', range: [0, 1], description: 'l' },
    { name: 'front', kind: 'analog', range: [0, 1], description: 'f' },
    { name: 'right', kind: 'analog', range: [0, 1], description: 'r' },
    { name: 'urgency', kind: 'analog', range: [0, 1], description: 'u' },
    { name: 'turn', kind: 'analog', range: [-1, 1], description: 't' },
    { name: 'forward', kind: 'analog', range: [-1, 1], description: 'fwd' },
  ]);
  const left = hAt(0, [0, 1]);
  const front = hAt(1, [0, 1]);
  const right = hAt(2, [0, 1]);
  const urgency = hAt(3, [0, 1]);
  const turn = hAt(4, [-1, 1]);
  const forward = hAt(5, [-1, 1]);

  const inst = avoidObstacleModule.create(
    params,
    {
      inputs: { 'obstacle.left': left, 'obstacle.front': front, 'obstacle.right': right },
      outputs: { urgency, turn, forward },
      publish: {},
      subscribe: {},
    },
    createSeededRng(seed),
  );

  const step = (l: number, f: number, r: number, dt = 0.1) => {
    bus.writer.set(left, l);
    bus.writer.set(front, f);
    bus.writer.set(right, r);
    bus.swap();
    inst.tick(bus.reader, bus.writer, dt);
    bus.swap();
    return {
      urgency: bus.reader.get(urgency),
      turn: bus.reader.get(turn),
      forward: bus.reader.get(forward),
    };
  };

  return { inst, step };
}

describe('avoid-obstacle module', () => {
  it('stays silent when all obstacle rays are below activationThreshold', () => {
    const { step } = createHarness();
    const out = step(0.05, 0.1, 0.02);
    expect(out.urgency).toBe(0);
    expect(out.turn).toBe(0);
    expect(out.forward).toBe(0);
  });

  it('steers right when obstacle is on the left and left when obstacle is on the right', () => {
    const { step: stepLeftWall } = createHarness();
    const leftWallOut = stepLeftWall(0.7, 0.1, 0);
    expect(leftWallOut.urgency).toBeGreaterThan(0.5);
    expect(leftWallOut.turn).toBeGreaterThan(0.5);

    const { step: stepRightWall } = createHarness();
    const rightWallOut = stepRightWall(0, 0.1, 0.7);
    expect(rightWallOut.urgency).toBeGreaterThan(0.5);
    expect(rightWallOut.turn).toBeLessThan(-0.5);
  });

  it('commits deterministically to one turn direction in a 90-degree corner and releases once clear', () => {
    const { inst, step } = createHarness({ cornerCommitSeconds: 0.6 }, 42);
    const first = step(0.8, 0.85, 0.8, 0.1);
    expect(first.urgency).toBeGreaterThan(0.7);
    expect(Math.abs(first.turn)).toBeGreaterThan(0.7);
    expect(first.forward).toBeLessThan(0.05);

    const committedSign = Math.sign(first.turn);
    // Even if side sensors jitter slightly while still cornered, turn direction remains committed.
    const second = step(0.7, 0.8, 0.75, 0.1);
    expect(Math.sign(second.turn)).toBe(committedSign);
    expect(inst.serialize?.()).toBeDefined();

    // Once all rays clear, module releases and drops urgency back to 0.
    const cleared = step(0, 0, 0, 0.1);
    expect(cleared.urgency).toBe(0);
    expect(cleared.turn).toBe(0);
  });
});
