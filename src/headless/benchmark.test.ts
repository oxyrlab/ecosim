import { describe, expect, it } from 'vitest';
import { getScenarioPreset } from '@sim/index';
import { formatBenchmarkReport, runScenarioBenchmark } from './benchmark';

describe('ecological scenario benchmarks (real Rapier 2D WASM)', () => {
  it('passes the 5-rabbit (3F, 2M) zero-plant starvation benchmark against biological reference bounds', async () => {
    const preset = getScenarioPreset('rabbit-starvation-5');
    const result = await runScenarioBenchmark(preset, { seed: 42 });
    const report = formatBenchmarkReport([result]);

    expect(report).toContain('rabbit-starvation-5');
    expect(result.initialCount).toBe(5);
    expect(result.finalAliveCount).toBe(0);
    expect(result.deathCauses['starvation']).toBe(5);
    expect(result.deathCauses['aging'] ?? 0).toBe(0);
    expect(result.meanAngularSpeedDegPerSec).toBeLessThanOrEqual(180);
    expect(result.energyBalanced).toBe(true);
    expect(result.passed).toBe(true);
  }, 30_000);

  it('passes the 5-rabbit (3F, 2M) grass meadow foraging control benchmark', async () => {
    const preset = getScenarioPreset('rabbit-foraging-5');
    const result = await runScenarioBenchmark(preset, { seed: 42 });
    expect(result.initialCount).toBe(5);
    expect(result.finalAliveCount).toBeGreaterThanOrEqual(4);
    expect(result.meanAngularSpeedDegPerSec).toBeLessThanOrEqual(180);
    expect(result.energyBalanced).toBe(true);
    expect(result.passed).toBe(true);
  }, 30_000);

  it('passes all three grazing carrying-capacity benchmarks (collapse, equilibrium, expansion)', async () => {
    const collapse = await runScenarioBenchmark(getScenarioPreset('grazing-collapse-4'), {
      seed: 42,
    });
    expect(collapse.initialPlantCount).toBe(5);
    expect(collapse.finalPlantCount).toBeLessThanOrEqual(3);
    expect(collapse.mortalityFraction).toBeGreaterThanOrEqual(0.5);
    expect(collapse.passed).toBe(true);

    const eq = await runScenarioBenchmark(getScenarioPreset('grazing-equilibrium-4'), { seed: 42 });
    expect(eq.initialCount).toBe(4);
    expect(eq.finalAliveCount).toBeGreaterThanOrEqual(3);
    expect(eq.finalPlantCount).toBeGreaterThanOrEqual(10);
    expect(eq.finalPlantCount).toBeLessThanOrEqual(30);
    expect(eq.passed).toBe(true);

    const exp = await runScenarioBenchmark(getScenarioPreset('grazing-expansion-4'), { seed: 42 });
    expect(exp.initialCount).toBe(2);
    expect(exp.finalPlantCount).toBeGreaterThan(exp.initialPlantCount);
    expect(exp.passed).toBe(true);

    const repro = await runScenarioBenchmark(getScenarioPreset('rabbit-reproduction-5'), {
      seed: 42,
    });
    expect(repro.initialCount).toBe(5);
    expect(repro.finalTotalCount).toBeGreaterThanOrEqual(7);
    expect(repro.energyBalanced).toBe(true);
    expect(repro.passed).toBe(true);
  }, 60_000);
});
