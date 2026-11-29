import { describe, expect, it } from 'vitest';
import type { PortHandle } from '@bus/ports';
import { SignalBus } from '@bus/signal-bus';
import { createSeededRng } from '@core/index';
import { restIdleModule, restIdleParamsSchema } from './rest-idle';

function hAt(offset: number, range: readonly [number, number]): PortHandle {
  return { offset, count: 1, kind: 'analog', range };
}

function createHarness(paramsInput: Record<string, unknown> = {}, seed = 11) {
  const params = restIdleParamsSchema.parse(paramsInput);
  const bus = new SignalBus([
    { name: 'hormone.satiety', kind: 'analog', range: [0, 1], description: 's' },
    { name: 'hormone.adrenaline', kind: 'analog', range: [0, 1], description: 'a' },
    { name: 'urgency', kind: 'analog', range: [0, 1], description: 'u' },
    { name: 'turn', kind: 'analog', range: [-1, 1], description: 't' },
    { name: 'forward', kind: 'analog', range: [-1, 1], description: 'f' },
  ]);
  const satiety = hAt(0, [0, 1]);
  const adrenaline = hAt(1, [0, 1]);
  const urgency = hAt(2, [0, 1]);
  const turn = hAt(3, [-1, 1]);
  const forward = hAt(4, [-1, 1]);

  const inst = restIdleModule.create(
    params,
    {
      inputs: {},
      outputs: { urgency, turn, forward },
      publish: {},
      subscribe: { 'hormone.satiety': satiety, 'hormone.adrenaline': adrenaline },
    },
    createSeededRng(seed),
  );

  const step = (sat: number, adr: number, dt = 0.5) => {
    bus.writer.set(satiety, sat);
    bus.writer.set(adrenaline, adr);
    bus.swap();
    inst.tick(bus.reader, bus.writer, dt);
    bus.swap();
    return {
      urgency: bus.reader.get(urgency),
      turn: bus.reader.get(turn),
      forward: bus.reader.get(forward),
    };
  };

  return { inst, step, params };
}

describe('rest-idle module', () => {
  it('alternates deterministically between stationary resting and awake windows when satiated', () => {
    const { inst, step, params } = createHarness({
      minRestSeconds: 1.0,
      maxRestSeconds: 1.5,
      minActiveSeconds: 1.0,
      maxActiveSeconds: 1.5,
      initialRestProbability: 0,
    });

    const urgencies: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      const out = step(0.9, 0, 0.5);
      expect(out.turn).toBe(0);
      expect(out.forward).toBe(0);
      urgencies.push(out.urgency);
    }

    expect(urgencies.some((u) => u === 0)).toBe(true);
    expect(urgencies.some((u) => Math.abs(u - params.restUrgency) < 1e-5)).toBe(true);
    expect(inst.serialize?.()).toBeDefined();
  });

  it('wakes up immediately when hungry or threatened by adrenaline', () => {
    const { step, params } = createHarness({
      initialRestProbability: 1,
      minRestSeconds: 5,
      maxRestSeconds: 6,
    });

    expect(step(0.9, 0, 0.2).urgency).toBeCloseTo(params.restUrgency);
    // Predator adrenaline interrupts rest immediately
    expect(step(0.9, 0.5, 0.2).urgency).toBe(0);
    // Hunger (low satiety) prevents resting
    expect(step(0.2, 0, 0.2).urgency).toBe(0);
  });
});
