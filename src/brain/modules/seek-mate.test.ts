import { describe, expect, it } from 'vitest';
import type { PortHandle } from '@bus/ports';
import { SignalBus } from '@bus/signal-bus';
import { createSeededRng } from '@core/index';
import { seekMateModule, seekMateParamsSchema } from './seek-mate';

function hAt(offset: number, range: readonly [number, number]): PortHandle {
  return { offset, count: 1, kind: 'analog', range };
}

describe('seek-mate module', () => {
  it('approaches a nearby mate when ready, slows on organ contact, and yields to danger or unreadiness', () => {
    const params = seekMateParamsSchema.parse({});
    const bus = new SignalBus([
      { name: 'ready', kind: 'analog', range: [0, 1], description: 'r' },
      { name: 'mate.near', kind: 'analog', range: [0, 1], description: 'mn' },
      { name: 'mate.dir', kind: 'analog', range: [-1, 1], description: 'md' },
      { name: 'contact', kind: 'analog', range: [0, 1], description: 'c' },
      { name: 'hormone.adrenaline', kind: 'analog', range: [0, 1], description: 'adr' },
      { name: 'urgency', kind: 'analog', range: [0, 1], description: 'u' },
      { name: 'turn', kind: 'analog', range: [-1, 1], description: 't' },
      { name: 'forward', kind: 'analog', range: [-1, 1], description: 'f' },
    ]);

    const h = {
      ready: hAt(0, [0, 1]),
      near: hAt(1, [0, 1]),
      dir: hAt(2, [-1, 1]),
      contact: hAt(3, [0, 1]),
      adrenaline: hAt(4, [0, 1]),
      urgency: hAt(5, [0, 1]),
      turn: hAt(6, [-1, 1]),
      forward: hAt(7, [-1, 1]),
    };

    const inst = seekMateModule.create(
      params,
      {
        inputs: {
          ready: h.ready,
          'mate.near': h.near,
          'mate.dir': h.dir,
          contact: h.contact,
        },
        outputs: { urgency: h.urgency, turn: h.turn, forward: h.forward },
        publish: {},
        subscribe: { 'hormone.adrenaline': h.adrenaline },
      },
      createSeededRng(1),
    );

    // 1. Not ready -> silent
    bus.writer.set(h.ready, 0);
    bus.writer.set(h.near, 0.8);
    bus.writer.set(h.dir, 0.3);
    bus.swap();
    inst.tick(bus.reader, bus.writer, 0.1);
    bus.swap();
    expect(bus.reader.get(h.urgency)).toBe(0);
    expect(inst.serialize?.()).toEqual({ active: false });

    // 2. Ready with mate ahead-right -> steers right and approaches
    bus.writer.set(h.ready, 1);
    bus.writer.set(h.near, 0.6);
    bus.writer.set(h.dir, 0.25);
    bus.writer.set(h.contact, 0);
    bus.writer.set(h.adrenaline, 0);
    bus.swap();
    inst.tick(bus.reader, bus.writer, 0.1);
    bus.swap();
    expect(bus.reader.get(h.urgency)).toBeGreaterThan(0.45);
    expect(bus.reader.get(h.turn)).toBeGreaterThan(0);
    expect(bus.reader.get(h.forward)).toBeGreaterThan(0.2);
    expect(inst.serialize?.()).toEqual({ active: true });

    // 3. Organ contact -> slows down to contactSpeed to hold overlap
    bus.writer.set(h.contact, 1);
    bus.writer.set(h.dir, 0.01);
    bus.swap();
    inst.tick(bus.reader, bus.writer, 0.1);
    bus.swap();
    expect(bus.reader.get(h.forward)).toBeCloseTo(params.contactSpeed);
    expect(bus.reader.get(h.turn)).toBe(0);

    // 4. Danger spike (adrenaline) immediately aborts mating pursuit
    bus.writer.set(h.adrenaline, 0.5);
    bus.swap();
    inst.tick(bus.reader, bus.writer, 0.1);
    bus.swap();
    expect(bus.reader.get(h.urgency)).toBe(0);
    expect(bus.reader.get(h.forward)).toBe(0);
  });
});
