import { describe, expect, it } from 'vitest';
import { computeWorldEnergy } from '@life/index';
import { createRapierPhysicsAdapter } from '@physics/index';
import {
  createRabbitBehaviorLabScenario,
  getBuiltinScenario,
  inspectEntity,
  Simulation,
} from '@sim/index';
import { CreatureBrainComponent } from '@species/index';
import { TransformComponent } from '@world/index';

describe('rabbit-behavior-lab scenario (real Rapier WASM)', () => {
  it('exhibits corner/wall avoidance, stationary resting, wandering, and foraging without getting trapped', async () => {
    const scenario = getBuiltinScenario('rabbit-behavior-lab', 42);
    expect(scenario.name).toBe('rabbit-behavior-lab');
    expect((scenario.initialObstacles ?? []).length).toBe(8);

    const physics = await createRapierPhysicsAdapter();
    const sim = new Simulation({ world: scenario.world, scenario }, physics);

    try {
      const snap0 = sim.getSnapshot();
      expect(snap0.wallCount).toBe(4);

      const rabbitIds = sim.world.ecs.query(CreatureBrainComponent, TransformComponent);
      expect(rabbitIds).toHaveLength(4);

      const observedSlots = new Set<string>();
      const startPositions = new Map<number, { x: number; y: number }>();
      for (const id of rabbitIds) {
        const t = sim.world.ecs.requireComponent(id, TransformComponent);
        startPositions.set(id, { x: t.x, y: t.y });
      }

      let sawStationaryRest = false;
      const dt = sim.fixedTimestepSeconds;
      const totalTicks = Math.round(45 / dt); // 45 simulated seconds

      for (let tick = 0; tick < totalTicks; tick += 1) {
        sim.stepFixed();
        if (tick % 6 === 0) {
          for (const id of rabbitIds) {
            if (!sim.world.ecs.isAlive(id)) continue;
            const info = inspectEntity(sim.world, id);
            const arbiter = info?.brainModules?.find((m) => m.instanceId === 'arbiter');
            const activeSlot =
              arbiter !== undefined &&
              arbiter.state !== null &&
              typeof arbiter.state === 'object' &&
              'activeSlot' in arbiter.state
                ? String((arbiter.state as { activeSlot: unknown }).activeSlot)
                : null;
            if (activeSlot !== null) {
              observedSlots.add(activeSlot);
              if (activeSlot === 'rest' && info !== null) {
                sawStationaryRest = true;
              }
            }
          }
        }
      }

      // All 4 core behavioral modes must occur organically during the run
      expect(observedSlots.has('avoid')).toBe(true);
      expect(observedSlots.has('rest')).toBe(true);
      expect(observedSlots.has('wander')).toBe(true);
      expect(observedSlots.has('forage')).toBe(true);
      expect(sawStationaryRest).toBe(true);

      // Every rabbit remains alive and moves meaningfully (none trapped in the L-corner)
      const aliveRabbits = sim.world.ecs.query(CreatureBrainComponent, TransformComponent);
      expect(aliveRabbits).toHaveLength(4);
      for (const id of aliveRabbits) {
        const start = startPositions.get(id);
        expect(start).toBeDefined();
        if (start === undefined) continue;
        const end = sim.world.ecs.requireComponent(id, TransformComponent);
        const displacement = Math.hypot(end.x - start.x, end.y - start.y);
        expect(displacement).toBeGreaterThan(0.8);
        // Stay cleanly inside the 24x24 arena bounds
        expect(end.x).toBeGreaterThan(0.2);
        expect(end.x).toBeLessThan(23.8);
        expect(end.y).toBeGreaterThan(0.2);
        expect(end.y).toBeLessThan(23.8);
      }

      // Energy conservation invariant holds cleanly
      expect(sim.ledger.audit(computeWorldEnergy(sim.world), 0.05).balanced).toBe(true);

      // Determinism check: identical seed produces identical state hash
      const hashA = sim.computeStateHash();
      const physicsB = await createRapierPhysicsAdapter();
      const simB = new Simulation(
        { world: scenario.world, scenario: createRabbitBehaviorLabScenario(42) },
        physicsB,
      );
      try {
        for (let tick = 0; tick < totalTicks; tick += 1) {
          simB.stepFixed();
        }
        expect(simB.computeStateHash()).toBe(hashA);
      } finally {
        simB.free();
      }
    } finally {
      sim.free();
    }
  }, 20_000);
});
