import { z } from 'zod';
import { ReproductiveOrganComponent, type ReproductiveOrganId } from '@body/organs';
import { createEntityId, createSeededRng, InvalidParameterError } from '@core/index';
import { mutationSpecSchema, ReproductionComponent, reproductionSpecSchema } from '@genome/index';
import { computeWorldEnergy, EnergyComponent, type EnergyLedger } from '@life/index';
import { COLLISION_GROUP } from '@physics/types';
import type { PlantStage } from '@plants/components';
import { spawnSpeciesEntity, speciesRegistry } from '@species/index';
import type { World, WorldConfig } from '@world/index';
import type { RecordedCommand, SimCommand } from './commands';

const vec2Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

const plantStageSchema = z.enum([
  'seed',
  'sprout',
  'mature',
  'flowering',
  'fruiting',
  'senescence',
]);

const reproductiveOrganSchema = z.enum(['reproductive-male', 'reproductive-female']);

const fieldBrushModeSchema = z.enum(['set', 'add']);

const simCommandSchema: z.ZodType<SimCommand> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('spawn-body'),
    position: vec2Schema,
    radius: z.number().finite().positive(),
    color: z.number().int().nonnegative().optional(),
    kind: z.number().int().optional(),
    linearVelocity: vec2Schema.optional(),
    tags: z.array(z.string()).readonly().optional(),
  }),
  z.object({
    type: z.literal('spawn-species'),
    speciesId: z.string().min(1),
    position: vec2Schema,
    angle: z.number().finite().optional(),
    plantStage: plantStageSchema.optional(),
    reproductiveOrgan: reproductiveOrganSchema.optional(),
    initialEnergy: z.number().finite().positive().optional(),
    initialAgeSeconds: z.number().finite().nonnegative().optional(),
    maxAgeSeconds: z.number().finite().positive().optional(),
  }),
  z.object({
    type: z.literal('remove-entity'),
    entityId: z
      .number()
      .int()
      .positive()
      .transform((id) => createEntityId(id)),
  }),
  z.object({
    type: z.literal('paint-field'),
    fieldName: z.string().min(1),
    x: z.number().finite(),
    y: z.number().finite(),
    radiusMeters: z.number().finite().positive(),
    value: z.number().finite(),
    mode: fieldBrushModeSchema.optional(),
  }),
  z.object({
    type: z.literal('apply-impulse'),
    entityId: z
      .number()
      .int()
      .positive()
      .transform((id) => createEntityId(id)),
    impulse: vec2Schema,
  }),
  z.object({
    type: z.literal('clear-world'),
  }),
]) as z.ZodType<SimCommand>;

const recordedCommandSchema: z.ZodType<RecordedCommand> = z.object({
  tick: z.number().int().nonnegative(),
  command: simCommandSchema,
});

/**
 * Initial field paint entry in a {@link ScenarioConfig}.
 */
export interface ScenarioFieldPaint {
  readonly fieldName: string;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly value: number;
  readonly mode?: 'set' | 'add' | undefined;
}

/**
 * Initial species spawn entry in a {@link ScenarioConfig}.
 */
export interface ScenarioSpeciesSpawn {
  readonly speciesId: string;
  readonly position: { readonly x: number; readonly y: number };
  readonly angle?: number | undefined;
  readonly plantStage?: PlantStage | undefined;
  readonly reproductiveOrgan?: ReproductiveOrganId | undefined;
  readonly initialEnergy?: number | undefined;
  readonly initialAgeSeconds?: number | undefined;
  readonly maxAgeSeconds?: number | undefined;
}

/**
 * Static physical obstacle placed inside a scenario arena (`rock` circle or `wall` rectangle).
 */
export type ScenarioObstacle =
  | {
      readonly shape: 'rock';
      readonly position: { readonly x: number; readonly y: number };
      readonly radius: number;
      readonly color?: number | undefined;
    }
  | {
      readonly shape: 'wall';
      readonly position: { readonly x: number; readonly y: number };
      readonly width: number;
      readonly height: number;
      readonly angle?: number | undefined;
      readonly color?: number | undefined;
    };

const scenarioObstacleSchema: z.ZodType<ScenarioObstacle> = z.discriminatedUnion('shape', [
  z.object({
    shape: z.literal('rock'),
    position: vec2Schema,
    radius: z.number().finite().positive(),
    color: z.number().int().nonnegative().optional(),
  }),
  z.object({
    shape: z.literal('wall'),
    position: vec2Schema,
    width: z.number().finite().positive(),
    height: z.number().finite().positive(),
    angle: z.number().finite().optional(),
    color: z.number().int().nonnegative().optional(),
  }),
]);

/**
 * Serializable, replayable EcoSim scenario definition (ADR 0009).
 */
export interface ScenarioConfig {
  readonly version: 1;
  readonly name: string;
  readonly description: string;
  readonly world: WorldConfig;
  readonly enableReproduction: boolean;
  readonly initialFields: readonly ScenarioFieldPaint[];
  readonly initialSpawns: readonly ScenarioSpeciesSpawn[];
  readonly initialObstacles?: readonly ScenarioObstacle[];
  readonly commands: readonly RecordedCommand[];
}

/**
 * Zod schema validating a {@link ScenarioConfig}.
 */
export const scenarioConfigSchema = z.object({
  version: z.literal(1).default(1),
  name: z.string().min(1),
  description: z.string().default(''),
  world: z.object({
    seed: z.number().int(),
    widthMeters: z.number().finite().positive(),
    heightMeters: z.number().finite().positive(),
    gridCols: z.number().int().positive(),
    gridRows: z.number().int().positive(),
  }),
  enableReproduction: z.boolean().default(true),
  initialFields: z
    .array(
      z.object({
        fieldName: z.string().min(1),
        x: z.number().finite(),
        y: z.number().finite(),
        radiusMeters: z.number().finite().positive(),
        value: z.number().finite(),
        mode: fieldBrushModeSchema.optional(),
      }),
    )
    .default([]),
  initialSpawns: z
    .array(
      z.object({
        speciesId: z.string().min(1),
        position: vec2Schema,
        angle: z.number().finite().optional(),
        plantStage: plantStageSchema.optional(),
        reproductiveOrgan: reproductiveOrganSchema.optional(),
        initialEnergy: z.number().finite().positive().optional(),
        initialAgeSeconds: z.number().finite().nonnegative().optional(),
        maxAgeSeconds: z.number().finite().positive().optional(),
      }),
    )
    .default([]),
  initialObstacles: z.array(scenarioObstacleSchema).default([]),
  commands: z.array(recordedCommandSchema).default([]),
});

/**
 * Parses and validates an unknown value as a {@link ScenarioConfig}.
 */
export function parseScenarioConfig(input: unknown): ScenarioConfig {
  return scenarioConfigSchema.parse(input);
}

/**
 * Parses a JSON string into a validated {@link ScenarioConfig}.
 */
export function parseScenarioJson(json: string): ScenarioConfig {
  let raw: unknown;
  try {
    raw = JSON.parse(json) as unknown;
  } catch (err) {
    throw new InvalidParameterError(
      'json',
      err instanceof Error ? err.message : String(err),
      'valid ScenarioConfig JSON',
      'parseScenarioJson',
    );
  }
  return parseScenarioConfig(raw);
}

/**
 * Serializes a {@link ScenarioConfig} to formatted JSON suitable for saving or sharing.
 */
export function serializeScenario(scenario: ScenarioConfig): string {
  return JSON.stringify(scenario, null, 2);
}

const INITIAL_PLANT_AGE_RANGES: Readonly<
  Record<'grass' | 'berry-bush', Readonly<Record<PlantStage, readonly [number, number]>>>
> = {
  grass: {
    seed: [0, 0],
    sprout: [5, 22],
    mature: [35, 180],
    flowering: [85, 240],
    fruiting: [95, 270],
    senescence: [430, 480],
  },
  'berry-bush': {
    seed: [0, 0],
    sprout: [8, 45],
    mature: [70, 340],
    flowering: [110, 460],
    fruiting: [130, 520],
    senescence: [860, 960],
  },
};

function sampleInitialPlantAge(
  rng: ReturnType<typeof createSeededRng>,
  speciesId: 'grass' | 'berry-bush',
  stage: PlantStage,
): number {
  const [minAge, maxAge] = INITIAL_PLANT_AGE_RANGES[speciesId][stage];
  return Number(rng.nextRange(minAge, maxAge).toFixed(2));
}

/**
 * Builds the default balanced 40x40 m meadow scenario containing `grass`, `berry-bush`, `rabbit`,
 * and `fox` placed deterministically from `seed`.
 */
export function createDefaultMeadowScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 40;
  const height = 40;
  const margin = 3;

  const initialFields: ScenarioFieldPaint[] = [
    { fieldName: 'soil.nutrients', x: 20, y: 20, radiusMeters: 22, value: 10, mode: 'set' },
    { fieldName: 'soil.moisture', x: 20, y: 20, radiusMeters: 24, value: 0.72, mode: 'set' },
  ];

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const randomPos = () => ({
    x: Number(rng.nextRange(margin, width - margin).toFixed(3)),
    y: Number(rng.nextRange(margin, height - margin).toFixed(3)),
  });

  const grassStages: readonly PlantStage[] = [
    'mature',
    'mature',
    'flowering',
    'sprout',
    'fruiting',
  ];
  for (let i = 0; i < 24; i += 1) {
    const plantStage = grassStages[i % grassStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'grass',
      position: randomPos(),
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    });
  }
  const bushStages: readonly PlantStage[] = [
    'fruiting',
    'flowering',
    'mature',
    'fruiting',
    'flowering',
    'sprout',
  ];
  for (let i = 0; i < 8; i += 1) {
    const plantStage = bushStages[i % bushStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'berry-bush',
      position: randomPos(),
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'berry-bush', plantStage),
    });
  }
  for (let i = 0; i < 7; i += 1) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: i < 4 ? 'reproductive-female' : 'reproductive-male',
    });
  }
  for (let i = 0; i < 2; i += 1) {
    initialSpawns.push({
      speciesId: 'fox',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: i === 0 ? 'reproductive-female' : 'reproductive-male',
    });
  }

  return {
    version: 1,
    name: 'default-meadow',
    description: 'Balanced 40x40m meadow with grass, berry bushes, rabbits, and foxes.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 40,
      gridRows: 40,
    },
    enableReproduction: true,
    initialFields,
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds a minimal empty sandbox scenario ready for interactive painting and spawning.
 */
export function createEmptySandboxScenario(seed = 42): ScenarioConfig {
  return {
    version: 1,
    name: 'empty-sandbox',
    description: 'Blank 40x40m sandbox arena with fertile soil for custom experiments.',
    world: {
      seed,
      widthMeters: 40,
      heightMeters: 40,
      gridCols: 40,
      gridRows: 40,
    },
    enableReproduction: true,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 20, y: 20, radiusMeters: 24, value: 6, mode: 'set' },
      { fieldName: 'soil.moisture', x: 20, y: 20, radiusMeters: 24, value: 0.65, mode: 'set' },
    ],
    initialSpawns: [],
    commands: [],
  };
}

/**
 * Builds the first ecological validation benchmark scenario: 5 rabbits (3 female, 2 male) placed
 * in a barren 40x40 m arena with zero plants so starvation survival curves and locomotion
 * kinematics can be verified against real Oryctolagus cuniculus fasting data (7–12 days).
 */
export function createRabbitStarvationScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 40;
  const height = 40;
  const organs: readonly ReproductiveOrganId[] = [
    'reproductive-female',
    'reproductive-female',
    'reproductive-female',
    'reproductive-male',
    'reproductive-male',
  ];
  const initialSpawns: ScenarioSpeciesSpawn[] = organs.map((organ, idx) => {
    const theta = (idx / organs.length) * Math.PI * 2 + rng.nextRange(-0.25, 0.25);
    const radius = rng.nextRange(6, 12);
    return {
      speciesId: 'rabbit',
      position: {
        x: Number((width * 0.5 + Math.cos(theta) * radius).toFixed(3)),
        y: Number((height * 0.5 + Math.sin(theta) * radius).toFixed(3)),
      },
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: organ,
    };
  });

  return {
    version: 1,
    name: 'rabbit-starvation-5',
    description:
      'Ecological starvation benchmark: 5 rabbits (3 female, 2 male) in a 40x40m arena with zero plants.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 40,
      gridRows: 40,
    },
    enableReproduction: true,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 20, y: 20, radiusMeters: 24, value: 4, mode: 'set' },
      { fieldName: 'soil.moisture', x: 20, y: 20, radiusMeters: 24, value: 0.5, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds the foraging control benchmark: 5 rabbits (3 female, 2 male) in a fertile grass meadow
 * with no predators, verifying that rabbits forage effectively and sustain energy over time.
 */
export function createRabbitForagingScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 40;
  const height = 40;
  const margin = 3;
  const randomPos = () => ({
    x: Number(rng.nextRange(margin, width - margin).toFixed(3)),
    y: Number(rng.nextRange(margin, height - margin).toFixed(3)),
  });

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const grassStages: readonly PlantStage[] = ['mature', 'mature', 'flowering', 'fruiting'];
  for (let i = 0; i < 30; i += 1) {
    const plantStage = grassStages[i % grassStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'grass',
      position: randomPos(),
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    });
  }
  const organs: readonly ReproductiveOrganId[] = [
    'reproductive-female',
    'reproductive-female',
    'reproductive-female',
    'reproductive-male',
    'reproductive-male',
  ];
  for (const organ of organs) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: organ,
    });
  }

  return {
    version: 1,
    name: 'rabbit-foraging-5',
    description:
      'Foraging control benchmark: 5 rabbits (3 female, 2 male) with 30 grass patches and no predators.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 40,
      gridRows: 40,
    },
    enableReproduction: true,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 20, y: 20, radiusMeters: 24, value: 8, mode: 'set' },
      { fieldName: 'soil.moisture', x: 20, y: 20, radiusMeters: 24, value: 0.72, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds a compact observation scenario for watching sexual reproduction (organ contact) and
 * newborn juvenile-to-adult growth without altering brain modules: 5 well-fed rabbits (3 female,
 * 2 male) in a lush 16x16 m grass enclosure where pairs naturally cross paths and raise young.
 */
export function createRabbitReproductionScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 24;
  const height = 24;
  const margin = 1.8;

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const grassStages: readonly PlantStage[] = ['mature', 'mature', 'flowering', 'fruiting'];
  // Abundant grass around a lush 24x24m glade (48 patches -> carrying capacity for ~11-12 rabbits).
  for (let i = 0; i < 48; i += 1) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const gx = 2.4 + col * 2.75 + rng.nextRange(-0.5, 0.5);
    const gy = 2.8 + row * 3.6 + rng.nextRange(-0.5, 0.5);
    const plantStage = grassStages[i % grassStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'grass',
      position: {
        x: Number(Math.min(width - margin, Math.max(margin, gx)).toFixed(3)),
        y: Number(Math.min(height - margin, Math.max(margin, gy)).toFixed(3)),
      },
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    });
  }

  // 3 female + 2 male well-fed adult rabbits in the breeding glade
  const rabbitPlacements: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly angle: number;
    readonly organ: ReproductiveOrganId;
  }> = [
    { x: 10.2, y: 10.8, angle: 0.2, organ: 'reproductive-female' },
    { x: 13.8, y: 11.0, angle: Math.PI - 0.15, organ: 'reproductive-male' },
    { x: 10.8, y: 13.4, angle: -0.25, organ: 'reproductive-female' },
    { x: 13.4, y: 13.2, angle: Math.PI + 0.2, organ: 'reproductive-male' },
    { x: 12.0, y: 9.5, angle: Math.PI * 0.5, organ: 'reproductive-female' },
  ];
  for (const r of rabbitPlacements) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: {
        x: Number((r.x + rng.nextRange(-0.3, 0.3)).toFixed(3)),
        y: Number((r.y + rng.nextRange(-0.3, 0.3)).toFixed(3)),
      },
      angle: Number((r.angle + rng.nextRange(-0.2, 0.2)).toFixed(4)),
      reproductiveOrgan: r.organ,
      initialEnergy: Number(rng.nextRange(86, 96).toFixed(2)),
    });
  }

  return {
    version: 1,
    name: 'rabbit-reproduction-5',
    description:
      'Reproduction benchmark: 5 well-fed rabbits (3 female, 2 male) in a lush 24x24m grass glade validating mate-seeking, calibrated birth rate, and newborn growth.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 24,
      gridRows: 24,
    },
    enableReproduction: true,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 12, y: 12, radiusMeters: 18, value: 10, mode: 'set' },
      { fieldName: 'soil.moisture', x: 12, y: 12, radiusMeters: 18, value: 0.75, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds a 24x24 m behavioral test arena (`rabbit-behavior-lab`) with interior stone walls,
 * an L-shaped corner pocket, scattered rocks, grass patches on both sides of the divider, and
 * 4 rabbits at varied satiety levels to observe resting, wandering, obstacle avoidance, and foraging.
 */
export function createRabbitBehaviorLabScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 24;
  const height = 24;

  const initialObstacles: ScenarioObstacle[] = [
    // Upper-left L-shaped corner pocket to test corner detection & smooth escape
    { shape: 'wall', position: { x: 7.5, y: 6.5 }, width: 6.0, height: 0.6 },
    { shape: 'wall', position: { x: 4.8, y: 9.5 }, width: 0.6, height: 5.4 },
    // Central divider wall with wide top & bottom passages
    { shape: 'wall', position: { x: 15.0, y: 12.0 }, width: 0.65, height: 8.5 },
    // Lower-left barrier wall
    { shape: 'wall', position: { x: 8.5, y: 18.0 }, width: 5.5, height: 0.6 },
    // Scattered boulders across open zones
    { shape: 'rock', position: { x: 11.2, y: 9.2 }, radius: 0.75 },
    { shape: 'rock', position: { x: 19.5, y: 7.0 }, radius: 0.85 },
    { shape: 'rock', position: { x: 19.2, y: 17.5 }, radius: 0.8 },
    { shape: 'rock', position: { x: 6.5, y: 14.2 }, radius: 0.6 },
  ];

  const grassCoords: ReadonlyArray<readonly [number, number]> = [
    [3.0, 3.2],
    [10.2, 3.5],
    [12.4, 14.8],
    [9.4, 14.2],
    [4.2, 20.6],
    [11.8, 21.0],
    [18.2, 3.6],
    [21.4, 10.6],
    [18.0, 12.6],
    [21.2, 15.0],
    [17.6, 20.8],
    [21.0, 21.2],
  ];
  const stages: readonly PlantStage[] = ['mature', 'flowering', 'fruiting', 'mature'];
  const initialSpawns: ScenarioSpeciesSpawn[] = grassCoords.map(([gx, gy], idx) => {
    const plantStage = stages[idx % stages.length] as PlantStage;
    return {
      speciesId: 'grass',
      position: {
        x: Number((gx + rng.nextRange(-0.25, 0.25)).toFixed(3)),
        y: Number((gy + rng.nextRange(-0.25, 0.25)).toFixed(3)),
      },
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    };
  });

  const rabbitSpecs: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly angle: number;
    readonly organ: ReproductiveOrganId;
    readonly energy: number;
  }> = [
    // Well-fed rabbit in open west meadow -> demonstrates stationary resting & calm wandering
    { x: 9.5, y: 11.5, angle: 0.4, organ: 'reproductive-female', energy: 88 },
    // Rabbit placed facing directly into the L-shaped corner pocket -> tests corner escape
    { x: 6.6, y: 8.2, angle: -Math.PI * 0.75, organ: 'reproductive-male', energy: 84 },
    // Hungry rabbit near lower barrier -> demonstrates obstacle avoidance while seeking grass
    { x: 7.8, y: 16.2, angle: Math.PI * 0.5, organ: 'reproductive-female', energy: 46 },
    // Moderately hungry rabbit on east side of divider -> demonstrates rock steering & foraging
    { x: 18.6, y: 10.5, angle: Math.PI, organ: 'reproductive-male', energy: 52 },
  ];

  for (const r of rabbitSpecs) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: {
        x: Number((r.x + rng.nextRange(-0.12, 0.12)).toFixed(3)),
        y: Number((r.y + rng.nextRange(-0.12, 0.12)).toFixed(3)),
      },
      angle: Number((r.angle + rng.nextRange(-0.15, 0.15)).toFixed(4)),
      reproductiveOrgan: r.organ,
      initialEnergy: r.energy,
    });
  }

  return {
    version: 1,
    name: 'rabbit-behavior-lab',
    description:
      'Behavior test arena (24x24m) with stone walls, an L-shaped corner, rocks, grass patches, and 4 rabbits to observe resting, wandering, obstacle avoidance, and foraging.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 24,
      gridRows: 24,
    },
    enableReproduction: false,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 12, y: 12, radiusMeters: 16, value: 8, mode: 'set' },
      { fieldName: 'soil.moisture', x: 12, y: 12, radiusMeters: 16, value: 0.72, mode: 'set' },
    ],
    initialSpawns,
    initialObstacles,
    commands: [],
  };
}

/**
 * Builds the overgrazing collapse benchmark (`grazing-collapse-4`): 6 rabbits in a compact 16x16 m
 * enclosure with only 5 grass patches (demand ~2.4x daily pasture regrowth), verifying overgrazing
 * depletes the meadow and leads to herbivore starvation (Myers & Poole 1963 / INRAE).
 */
export function createGrazingCollapseScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 16;
  const height = 16;
  const margin = 2;
  const randomPos = () => ({
    x: Number(rng.nextRange(margin, width - margin).toFixed(3)),
    y: Number(rng.nextRange(margin, height - margin).toFixed(3)),
  });

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const grassCoords: ReadonlyArray<readonly [number, number]> = [
    [5.0, 5.0],
    [11.0, 5.0],
    [8.0, 8.0],
    [5.0, 11.0],
    [11.0, 11.0],
  ];
  for (const [gx, gy] of grassCoords) {
    initialSpawns.push({
      speciesId: 'grass',
      position: {
        x: Number((gx + rng.nextRange(-0.4, 0.4)).toFixed(3)),
        y: Number((gy + rng.nextRange(-0.4, 0.4)).toFixed(3)),
      },
      plantStage: 'mature',
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', 'mature'),
    });
  }

  const organs: readonly ReproductiveOrganId[] = [
    'reproductive-female',
    'reproductive-female',
    'reproductive-female',
    'reproductive-male',
    'reproductive-male',
    'reproductive-male',
  ];
  for (const organ of organs) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: organ,
    });
  }

  return {
    version: 1,
    name: 'grazing-collapse-4',
    description:
      'Overgrazing collapse benchmark: 6 rabbits in a 16x16m paddock with only 5 grass patches (demand exceeds daily regrowth).',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 16,
      gridRows: 16,
    },
    enableReproduction: false,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 8, y: 8, radiusMeters: 12, value: 8, mode: 'set' },
      { fieldName: 'soil.moisture', x: 8, y: 8, radiusMeters: 12, value: 0.72, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds the dynamic grazing equilibrium benchmark (`grazing-equilibrium-4`): 4 rabbits in a
 * 22x22 m pasture with 18 grass patches ("take half, leave half" ~45–55% daily regrowth harvest),
 * verifying long-term herbivore survival without runaway plant expansion.
 */
export function createGrazingEquilibriumScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 22;
  const height = 22;
  const margin = 2.2;
  const randomPos = () => ({
    x: Number(rng.nextRange(margin, width - margin).toFixed(3)),
    y: Number(rng.nextRange(margin, height - margin).toFixed(3)),
  });

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const grassStages: readonly PlantStage[] = ['mature', 'mature', 'flowering', 'mature'];
  for (let i = 0; i < 18; i += 1) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const gx = 3.0 + col * 4.0 + rng.nextRange(-0.7, 0.7);
    const gy = 3.2 + row * 5.0 + rng.nextRange(-0.7, 0.7);
    const plantStage = grassStages[i % grassStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'grass',
      position: {
        x: Number(Math.min(width - margin, Math.max(margin, gx)).toFixed(3)),
        y: Number(Math.min(height - margin, Math.max(margin, gy)).toFixed(3)),
      },
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    });
  }

  const organs: readonly ReproductiveOrganId[] = [
    'reproductive-female',
    'reproductive-female',
    'reproductive-male',
    'reproductive-male',
  ];
  for (const organ of organs) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: organ,
    });
  }

  return {
    version: 1,
    name: 'grazing-equilibrium-4',
    description:
      'Dynamic grazing equilibrium benchmark: 4 rabbits in a 22x22m pasture with 18 grass patches balancing intake against regrowth.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 22,
      gridRows: 22,
    },
    enableReproduction: false,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 11, y: 11, radiusMeters: 16, value: 10, mode: 'set' },
      { fieldName: 'soil.moisture', x: 11, y: 11, radiusMeters: 16, value: 0.72, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Builds the natural plant expansion benchmark (`grazing-expansion-4`): 2 rabbits under light
 * grazing pressure in a fertile 30x30 m meadow starting with 10 grass patches and 4 berry bushes,
 * verifying gradual flora expansion bounded by crowding and soil carrying capacity.
 */
export function createGrazingExpansionScenario(seed = 42): ScenarioConfig {
  const rng = createSeededRng(seed);
  const width = 30;
  const height = 30;
  const margin = 3;
  const randomPos = () => ({
    x: Number(rng.nextRange(margin, width - margin).toFixed(3)),
    y: Number(rng.nextRange(margin, height - margin).toFixed(3)),
  });

  const initialSpawns: ScenarioSpeciesSpawn[] = [];
  const grassStages: readonly PlantStage[] = ['mature', 'flowering', 'fruiting', 'mature'];
  for (let i = 0; i < 10; i += 1) {
    const plantStage = grassStages[i % grassStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'grass',
      position: randomPos(),
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'grass', plantStage),
    });
  }

  const bushStages: readonly PlantStage[] = ['fruiting', 'flowering', 'mature', 'fruiting'];
  for (let i = 0; i < 4; i += 1) {
    const plantStage = bushStages[i % bushStages.length] as PlantStage;
    initialSpawns.push({
      speciesId: 'berry-bush',
      position: randomPos(),
      plantStage,
      initialAgeSeconds: sampleInitialPlantAge(rng, 'berry-bush', plantStage),
    });
  }

  const organs: readonly ReproductiveOrganId[] = ['reproductive-female', 'reproductive-male'];
  for (const organ of organs) {
    initialSpawns.push({
      speciesId: 'rabbit',
      position: randomPos(),
      angle: Number((rng.next() * Math.PI * 2).toFixed(4)),
      reproductiveOrgan: organ,
    });
  }

  return {
    version: 1,
    name: 'grazing-expansion-4',
    description:
      'Natural plant expansion benchmark: 2 rabbits under light grazing in a 30x30m meadow with 10 grass patches and 4 berry bushes.',
    world: {
      seed,
      widthMeters: width,
      heightMeters: height,
      gridCols: 30,
      gridRows: 30,
    },
    enableReproduction: false,
    initialFields: [
      { fieldName: 'soil.nutrients', x: 15, y: 15, radiusMeters: 22, value: 8, mode: 'set' },
      { fieldName: 'soil.moisture', x: 15, y: 15, radiusMeters: 22, value: 0.72, mode: 'set' },
    ],
    initialSpawns,
    commands: [],
  };
}

/**
 * Resolves a built-in scenario preset by name or alias.
 */
export function getBuiltinScenario(name: string, seed = 42): ScenarioConfig {
  switch (name) {
    case 'default':
    case 'meadow':
    case 'default-meadow':
      return createDefaultMeadowScenario(seed);
    case 'rabbit-starvation':
    case 'rabbit-starvation-5':
    case 'starvation':
      return createRabbitStarvationScenario(seed);
    case 'rabbit-foraging':
    case 'rabbit-foraging-5':
    case 'foraging':
      return createRabbitForagingScenario(seed);
    case 'rabbit-reproduction':
    case 'rabbit-reproduction-5':
    case 'reproduction':
      return createRabbitReproductionScenario(seed);
    case 'rabbit-behavior':
    case 'rabbit-behavior-lab':
    case 'behavior-lab':
      return createRabbitBehaviorLabScenario(seed);
    case 'grazing-collapse':
    case 'grazing-collapse-4':
      return createGrazingCollapseScenario(seed);
    case 'grazing-equilibrium':
    case 'grazing-equilibrium-4':
      return createGrazingEquilibriumScenario(seed);
    case 'grazing-expansion':
    case 'grazing-expansion-4':
      return createGrazingExpansionScenario(seed);
    case 'empty':
    case 'sandbox':
    case 'empty-sandbox':
      return createEmptySandboxScenario(seed);
    default:
      throw new InvalidParameterError(
        'scenarioName',
        name,
        "one of ['default-meadow', 'rabbit-starvation-5', 'rabbit-foraging-5', 'rabbit-reproduction-5', 'rabbit-behavior-lab', 'grazing-collapse-4', 'grazing-equilibrium-4', 'grazing-expansion-4', 'empty-sandbox']",
        'getBuiltinScenario',
      );
  }
}

/**
 * Applies a {@link ScenarioConfig}'s initial fields, static obstacles, and species spawns to
 * `world` and seeds `ledger` with the resulting initial world energy.
 */
export function applyScenarioToWorld(
  world: World,
  scenario: ScenarioConfig,
  ledger?: EnergyLedger,
): void {
  for (const paint of scenario.initialFields) {
    if (world.fields.has(paint.fieldName)) {
      world.fields.paintField(
        paint.fieldName,
        paint.x,
        paint.y,
        paint.radiusMeters,
        paint.value,
        paint.mode ?? 'set',
      );
    }
  }

  for (const obstacle of scenario.initialObstacles ?? []) {
    if (obstacle.shape === 'wall') {
      world.spawnWall({
        position: obstacle.position,
        width: obstacle.width,
        height: obstacle.height,
        ...(obstacle.angle !== undefined ? { angle: obstacle.angle } : {}),
        ...(obstacle.color !== undefined ? { color: obstacle.color } : {}),
      });
    } else {
      world.spawnSimpleBody({
        position: obstacle.position,
        radius: obstacle.radius,
        bodyKind: 'fixed',
        collisionGroup: COLLISION_GROUP.WALL,
        kind: 1,
        color: obstacle.color ?? 0x64748b,
        tags: ['obstacle', 'rock'],
      });
    }
  }

  for (const spawn of scenario.initialSpawns) {
    const blueprint = speciesRegistry.get(spawn.speciesId);
    const entity = spawnSpeciesEntity(world, blueprint, spawn.position, {
      ...(spawn.angle !== undefined ? { angle: spawn.angle } : {}),
      ...(spawn.plantStage !== undefined ? { plantOptions: { stage: spawn.plantStage } } : {}),
      ...(spawn.reproductiveOrgan !== undefined
        ? { reproductiveOrgan: spawn.reproductiveOrgan }
        : {}),
      ...(spawn.initialEnergy !== undefined ? { initialEnergy: spawn.initialEnergy } : {}),
      ...(spawn.initialAgeSeconds !== undefined
        ? { initialAgeSeconds: spawn.initialAgeSeconds }
        : {}),
      ...(spawn.maxAgeSeconds !== undefined ? { maxAgeSeconds: spawn.maxAgeSeconds } : {}),
    });

    if (blueprint.kingdom === 'animal') {
      const organ = world.ecs.getComponent(entity, ReproductiveOrganComponent);
      const entityEnergy = world.ecs.getComponent(entity, EnergyComponent);
      const entityMaxEnergy = entityEnergy?.max ?? blueprint.metabolism.maxEnergy;
      if (scenario.enableReproduction) {
        const spec = reproductionSpecSchema.parse({
          mode: 'sexual',
          minEnergyToReproduce: Math.round(entityMaxEnergy * 0.68),
          mateRadiusMeters: 1.8,
          cooldownSeconds: 180,
          maleCooldownSeconds: 20,
          requireOrganContact: true,
        });
        const initialCooldown = world.rng.nextRange(8, 24);
        world.ecs.addComponent(entity, ReproductionComponent, {
          speciesId: blueprint.id,
          blueprint,
          spec,
          mutation: mutationSpecSchema.parse({}),
          cooldownRemainingSeconds: initialCooldown,
          generation: 0,
          offspringCount: 0,
        });
        if (organ !== undefined) {
          organ.receptive = initialCooldown <= 0;
        }
      } else if (organ !== undefined) {
        organ.receptive = false;
      }
    }
  }

  if (ledger !== undefined) {
    ledger.reset();
    ledger.recordInitialSpawn(computeWorldEnergy(world));
  }
}
