import { describe, expect, it } from 'vitest';
import { InvalidParameterError } from '@core/index';
import { createMockPhysicsAdapter } from '@physics/mock-adapter';
import { World } from '@world/index';
import { EnergyComponent, HealthComponent, LifecycleComponent } from './components';
import { applyDamage, stepHealthSystem } from './health';

describe('health system', () => {
  it('applies queued damage, emits normalized pain pulse, resets pulse when unhurt, and marks dead at 0', () => {
    const world = new World(
      { seed: 1, widthMeters: 10, heightMeters: 10, gridCols: 5, gridRows: 5 },
      createMockPhysicsAdapter(),
    );
    const e = world.spawnSimpleBody({ position: { x: 2, y: 2 }, radius: 0.3 });
    const health = {
      current: 20,
      max: 20,
      pendingDamage: 0,
      recentPainPulse: 0,
      dead: false,
      deathCause: 'none' as const,
      energyPerDamage: 1,
    };
    world.ecs.addComponent(e, HealthComponent, health);

    applyDamage(health, 0);
    expect(health.pendingDamage).toBe(0);

    applyDamage(health, 5, 'damage');
    stepHealthSystem(world, 1 / 30);
    expect(health.current).toBe(15);
    expect(health.recentPainPulse).toBeCloseTo(0.25);
    expect(health.dead).toBe(false);

    // Next tick without damage resets pain pulse
    stepHealthSystem(world, 1 / 30);
    expect(health.recentPainPulse).toBe(0);

    // Lethal damage marks dead
    applyDamage(health, 20, 'damage');
    stepHealthSystem(world, 1 / 30);
    expect(health.current).toBe(0);
    expect(health.dead).toBe(true);
    expect(health.deathCause).toBe('damage');

    // Subsequent step on dead entity clears pain pulse and stays dead
    stepHealthSystem(world, 1 / 30);
    expect(health.recentPainPulse).toBe(0);

    // Direct pendingDamage (e.g. without applyDamage) still computes pain pulse and default deathCause
    const e2 = world.spawnSimpleBody({ position: { x: 3, y: 3 }, radius: 0.3 });
    const h2 = {
      current: 10,
      max: 10,
      pendingDamage: 12,
      recentPainPulse: 0,
      dead: false,
      deathCause: 'none' as const,
      energyPerDamage: 1,
    };
    world.ecs.addComponent(e2, HealthComponent, h2);
    stepHealthSystem(world, 1 / 30);
    expect(h2.current).toBe(0);
    expect(h2.recentPainPulse).toBe(1);
    expect(h2.dead).toBe(true);
    expect(h2.deathCause).toBe('damage');

    // Passive health regeneration heals nourished, non-senescent entities and pauses when starving or senescent
    const e3 = world.spawnSimpleBody({ position: { x: 5, y: 5 }, radius: 0.3 });
    const h3 = {
      current: 10,
      max: 40,
      pendingDamage: 0,
      recentPainPulse: 0,
      dead: false,
      deathCause: 'none' as const,
      energyPerDamage: 1,
      regenRatePerSecond: 2,
    };
    const e3Energy = {
      current: 20,
      max: 40,
      massKg: 0.5,
      basalRatePerKgPerSecond: 0,
      brainUpkeepPerSecond: 0,
      pendingActuatorCost: 0,
      starvationDamagePerSecond: 0,
      structuralEnergy: 2,
    };
    const e3Life = {
      ageSeconds: 10,
      maxAgeSeconds: 100,
      maturityAgeSeconds: 20,
      juvenileScale: 0.5,
      adultScale: 1,
      senescenceStartFraction: 0.8,
      minSenescenceEfficiency: 0.4,
      currentScale: 1,
      efficiency: 1,
      dormant: false,
    };
    world.ecs.addComponent(e3, HealthComponent, h3);
    world.ecs.addComponent(e3, EnergyComponent, e3Energy);
    world.ecs.addComponent(e3, LifecycleComponent, e3Life);

    stepHealthSystem(world, 3);
    expect(h3.current).toBeCloseTo(16);

    // Starving (below 25% energy) pauses regen
    e3Energy.current = 5;
    stepHealthSystem(world, 3);
    expect(h3.current).toBeCloseTo(16);

    // Senescent (efficiency < 0.99) pauses regen
    e3Energy.current = 30;
    e3Life.efficiency = 0.7;
    stepHealthSystem(world, 3);
    expect(h3.current).toBeCloseTo(16);

    expect(() => applyDamage(health, -1)).toThrow(InvalidParameterError);
    expect(() => stepHealthSystem(world, -1)).toThrow(InvalidParameterError);
    world.free();
  });
});
