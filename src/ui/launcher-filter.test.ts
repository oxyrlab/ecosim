import { describe, expect, it } from 'vitest';
import { listScenarioPresets } from '@sim/scenario-registry';
import {
  countScenariosByCategory,
  filterScenarioPresets,
  formatScenarioCardTitle,
} from './launcher-filter';

describe('launcher-filter', () => {
  it('filters scenarios by category and case-insensitive search query across metadata', () => {
    const presets = listScenarioPresets();
    expect(filterScenarioPresets(presets, { category: 'all', query: '' })).toHaveLength(
      presets.length,
    );

    const benchmarks = filterScenarioPresets(presets, { category: 'benchmark', query: '' });
    expect(benchmarks.length).toBeGreaterThanOrEqual(6);
    expect(benchmarks.every((s) => s.category === 'benchmark')).toBe(true);

    const sandboxOnly = filterScenarioPresets(presets, { category: 'sandbox', query: '' });
    expect(sandboxOnly.map((s) => s.id)).toEqual(['empty-sandbox']);

    const searchCollapse = filterScenarioPresets(presets, {
      category: 'all',
      query: '  OVERGRAZING ',
    });
    expect(searchCollapse.some((s) => s.id === 'grazing-collapse-4')).toBe(true);

    const searchObstacles = filterScenarioPresets(presets, {
      category: 'ecosystem',
      query: 'obstacles',
    });
    expect(searchObstacles.map((s) => s.id)).toContain('rabbit-behavior-lab');

    expect(filterScenarioPresets(presets, { category: 'all', query: 'no-such-term' })).toEqual([]);
  });

  it('counts presets per category and strips redundant label prefixes cleanly', () => {
    const presets = listScenarioPresets();
    const counts = countScenariosByCategory(presets);
    expect(counts.all).toBe(presets.length);
    expect(counts.ecosystem + counts.benchmark + counts.sandbox).toBe(presets.length);
    expect(counts.sandbox).toBe(1);

    expect(formatScenarioCardTitle('Benchmark: Grazing Equilibrium (4 Rabbits, 18 Grass)')).toBe(
      'Grazing Equilibrium (4 Rabbits, 18 Grass)',
    );
    expect(formatScenarioCardTitle('Lab: Rabbit Behavior & Obstacles')).toBe(
      'Rabbit Behavior & Obstacles',
    );
    expect(formatScenarioCardTitle('Default Meadow — Balanced Ecosystem')).toBe(
      'Default Meadow — Balanced Ecosystem',
    );
  });
});
