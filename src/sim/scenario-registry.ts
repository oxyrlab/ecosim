import { InvalidParameterError } from '@core/index';
import {
  createDefaultMeadowScenario,
  createEmptySandboxScenario,
  createGrazingCollapseScenario,
  createGrazingEquilibriumScenario,
  createGrazingExpansionScenario,
  createRabbitBehaviorLabScenario,
  createRabbitForagingScenario,
  createRabbitReproductionScenario,
  createRabbitStarvationScenario,
  type ScenarioConfig,
} from './scenario';

/**
 * Functional category of a registered {@link ScenarioPreset} shown in the UI selector and
 * ecological benchmark suite.
 */
export type ScenarioCategory = 'ecosystem' | 'benchmark' | 'sandbox';

/**
 * Quantitative ecological validation criteria attached to a benchmark scenario, anchored to real
 * biological reference data (e.g. Oryctolagus cuniculus fasting survival).
 */
export interface EcologicalBenchmarkSpec {
  /** Human-readable biological reference source and expected real-world range. */
  readonly referenceSource: string;
  /** Explicit ecological time-scale mapping (e.g. `'10 sim s = 1 ecological day'`). */
  readonly timeScaleLabel: string;
  /** Total simulation duration in seconds to evaluate. */
  readonly durationSeconds: number;
  /** Target species ID tracked for survival, cause of death, and locomotion kinematics. */
  readonly targetSpeciesId: string;
  /** Expected final mortality fraction in `[0, 1]` (e.g. `[1, 1]` for total starvation). */
  readonly expectedMortalityRange?: readonly [min: number, max: number];
  /** Minimum fraction of deaths that must be caused by `'starvation'` in `[0, 1]`. */
  readonly minStarvationCauseFraction?: number;
  /** Expected median survival time (`LT50`) in seconds with ideal reference target. */
  readonly expectedLt50Seconds?: {
    readonly min: number;
    readonly max: number;
    readonly ideal: number;
  };
  /** Minimum spread between first and last death in seconds (prevents simultaneous step wipeouts). */
  readonly minDeathSpreadSeconds?: number;
  /** Maximum acceptable mean angular speed `|omega|` in degrees/second (prevents rapid spinning). */
  readonly maxMeanAngularSpeedDegPerSec: number;
  /** Expected mean locomotion speed range in `m/s`. */
  readonly expectedMeanSpeedRange?: readonly [min: number, max: number];
  /** Optional expected final count range `[min, max]` of living established (non-seed) plants. */
  readonly expectedFinalPlantsRange?: readonly [min: number, max: number];
  /** Optional expected final total living count `[min, max]` of `targetSpeciesId` (including offspring). */
  readonly expectedFinalTotalPopulationRange?: readonly [min: number, max: number];
}

/**
 * Registered scenario preset usable both from the interactive Observation UI dropdown and from
 * automated headless benchmark/test runners.
 */
export interface ScenarioPreset {
  readonly id: string;
  readonly label: string;
  readonly category: ScenarioCategory;
  readonly description: string;
  readonly create: (seed?: number) => ScenarioConfig;
  readonly benchmark?: EcologicalBenchmarkSpec;
}

/**
 * Lightweight UI-safe descriptor of a {@link ScenarioPreset} for launcher cards and dropdowns.
 */
export interface ScenarioPresetSummary {
  readonly id: string;
  readonly label: string;
  readonly category: ScenarioCategory;
  readonly description: string;
  readonly hasBenchmark: boolean;
  /** Arena width and height in SI meters. */
  readonly arenaMeters: readonly [width: number, height: number];
  /** Whether animal reproduction is enabled by default in this preset. */
  readonly enableReproduction: boolean;
  /** Compact summary tags derived from initial spawns and obstacles (e.g. `'7 rabbits'`, `'24 grass'`). */
  readonly entitySummary: readonly string[];
}

/**
 * Canonical ordered list of built-in EcoSim scenarios shared between the UI dropdown and headless
 * ecological benchmark suite.
 */
export const SCENARIO_PRESETS: readonly ScenarioPreset[] = Object.freeze([
  {
    id: 'default-meadow',
    label: 'Default Meadow — Balanced Ecosystem',
    category: 'ecosystem',
    description:
      'Balanced 40x40m meadow with grass, berry bushes, rabbits (4♀, 3♂), and foxes (1♀, 1♂).',
    create: createDefaultMeadowScenario,
  },
  {
    id: 'rabbit-starvation-5',
    label: 'Benchmark: 5 Rabbits (3♀, 2♂) — No Plants',
    category: 'benchmark',
    description:
      '5 rabbits (3 female, 2 male) in a barren 40x40m arena with zero plants to validate starvation dynamics and natural movement.',
    create: createRabbitStarvationScenario,
    benchmark: {
      referenceSource: 'Oryctolagus cuniculus total fasting survival: 7–12 days (mean ~9 days)',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 180,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [1, 1],
      minStarvationCauseFraction: 1,
      expectedLt50Seconds: { min: 65, max: 125, ideal: 90 },
      minDeathSpreadSeconds: 5,
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.25, 3.5],
    },
  },
  {
    id: 'rabbit-foraging-5',
    label: 'Benchmark: 5 Rabbits (3♀, 2♂) — Grass Meadow',
    category: 'benchmark',
    description:
      'Control scenario: 5 rabbits (3 female, 2 male) in a grass meadow verifying foraging sustains life.',
    create: createRabbitForagingScenario,
    benchmark: {
      referenceSource: 'Oryctolagus cuniculus foraging survival in abundant meadow (high survival)',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 150,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [0, 0.2],
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.2, 3.8],
    },
  },
  {
    id: 'rabbit-reproduction-5',
    label: 'Benchmark: Rabbit Reproduction & Growth (3♀, 2♂)',
    category: 'benchmark',
    description:
      '5 well-fed rabbits (3 female, 2 male) in a lush 24x24m grass glade validating mate-seeking, calibrated birth rate, and newborn growth.',
    create: createRabbitReproductionScenario,
    benchmark: {
      referenceSource:
        'Brambell (1944) & AnAge: Oryctolagus cuniculus calibrated net recruitment (~1–2 surviving offspring / female / 30 days)',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 300,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [0, 0.2],
      expectedFinalTotalPopulationRange: [7, 15],
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.2, 3.8],
    },
  },
  {
    id: 'rabbit-behavior-lab',
    label: 'Lab: Rabbit Behavior & Obstacles (Walls & Rocks)',
    category: 'ecosystem',
    description:
      '4 rabbits in a 24x24m arena with interior stone walls, an L-corner, rocks, and grass patches to inspect resting, wandering, wall avoidance, and foraging.',
    create: createRabbitBehaviorLabScenario,
  },
  {
    id: 'grazing-collapse-4',
    label: 'Benchmark: Overgrazing Collapse (6 Rabbits, 5 Grass)',
    category: 'benchmark',
    description:
      'Overgrazing regime: 6 rabbits in a 16x16m paddock with only 5 grass patches (demand > regrowth -> meadow collapse & starvation).',
    create: createGrazingCollapseScenario,
    benchmark: {
      referenceSource:
        'Myers & Poole (1963) / INRAE pasture paddocks: demand > regrowth collapses sward (<0.3 t DM/ha)',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 240,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [0.5, 1.0],
      minStarvationCauseFraction: 0.8,
      expectedFinalPlantsRange: [0, 3],
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.2, 3.8],
    },
  },
  {
    id: 'grazing-equilibrium-4',
    label: 'Benchmark: Grazing Equilibrium (4 Rabbits, 18 Grass)',
    category: 'benchmark',
    description:
      'Balanced grazing regime: 4 rabbits in a 22x22m pasture with 18 grass patches maintaining coexistence without runaway growth.',
    create: createGrazingEquilibriumScenario,
    benchmark: {
      referenceSource:
        'Short (1985) & Myers & Poole (1963): dynamic grazing equilibrium ("take half, leave half" ~45–55% regrowth harvest)',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 240,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [0, 0.25],
      expectedFinalPlantsRange: [10, 30],
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.2, 3.8],
    },
  },
  {
    id: 'grazing-expansion-4',
    label: 'Benchmark: Natural Plant Expansion (2 Rabbits, 10 Grass + 4 Bushes)',
    category: 'benchmark',
    description:
      'Light grazing regime: 2 rabbits in a 30x30m fertile meadow allowing gradual, bounded plant expansion toward carrying capacity.',
    create: createGrazingExpansionScenario,
    benchmark: {
      referenceSource:
        'Myers & Poole (1963): low grazing pressure (<25% yield draw) permits gradual pasture & shrub expansion',
      timeScaleLabel: '10 sim s = 1 ecological day',
      durationSeconds: 300,
      targetSpeciesId: 'rabbit',
      expectedMortalityRange: [0, 0.5],
      expectedFinalPlantsRange: [18, 45],
      maxMeanAngularSpeedDegPerSec: 180,
      expectedMeanSpeedRange: [0.2, 3.8],
    },
  },
  {
    id: 'empty-sandbox',
    label: 'Blank Sandbox Arena',
    category: 'sandbox',
    description: 'Empty fertile 40x40m arena ready for manual spawning and field painting.',
    create: createEmptySandboxScenario,
  },
]);

const presetById = new Map<string, ScenarioPreset>(SCENARIO_PRESETS.map((p) => [p.id, p]));

function summarizeScenarioPreset(preset: ScenarioPreset): ScenarioPresetSummary {
  const sample = preset.create(42);
  const counts = new Map<string, number>();
  for (const spawn of sample.initialSpawns) {
    counts.set(spawn.speciesId, (counts.get(spawn.speciesId) ?? 0) + 1);
  }
  const entitySummary: string[] = [];
  for (const [speciesId, count] of counts.entries()) {
    entitySummary.push(`${count} ${speciesId.replace(/-/g, ' ')}`);
  }
  const obstacleCount = sample.initialObstacles?.length ?? 0;
  if (obstacleCount > 0) {
    entitySummary.push(`${obstacleCount} obstacles`);
  }
  if (entitySummary.length === 0) {
    entitySummary.push('Empty fertile arena');
  }
  return {
    id: preset.id,
    label: preset.label,
    category: preset.category,
    description: preset.description,
    hasBenchmark: preset.benchmark !== undefined,
    arenaMeters: [sample.world.widthMeters, sample.world.heightMeters],
    enableReproduction: sample.enableReproduction,
    entitySummary,
  };
}

/**
 * Lists all built-in scenario presets as lightweight descriptors with auto-derived metadata.
 */
export function listScenarioPresets(): readonly ScenarioPresetSummary[] {
  return SCENARIO_PRESETS.map(summarizeScenarioPreset);
}

/**
 * Resolves a registered {@link ScenarioPreset} by exact `id`.
 */
export function getScenarioPreset(id: string): ScenarioPreset {
  const found = presetById.get(id);
  if (found === undefined) {
    throw new InvalidParameterError(
      'scenarioId',
      id,
      `one of [${SCENARIO_PRESETS.map((p) => `'${p.id}'`).join(', ')}]`,
      'getScenarioPreset',
    );
  }
  return found;
}

/**
 * Returns all built-in {@link ScenarioPreset}s that declare quantitative ecological benchmarks.
 */
export function listBenchmarkPresets(): readonly ScenarioPreset[] {
  return SCENARIO_PRESETS.filter((p) => p.benchmark !== undefined);
}
