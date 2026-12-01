import { parsePlantSpeciesSpec } from '@plants/components';
import { defineSpecies, type PlantSpeciesBlueprint } from './blueprint';

/**
 * Built-in hardy self-pollinating grass species (`kingdom: 'plant'`, wind/drop seed dispersal).
 * Calibrated to the `10 sim s = 1 ecological day` time scale as the primary producer base layer
 * for herbivores such as `rabbit`.
 */
export const GRASS_BLUEPRINT: PlantSpeciesBlueprint = defineSpecies({
  id: 'grass',
  name: 'Meadow Grass',
  description:
    'Hardy self-pollinating ground cover dispersing seeds and regenerating after moderate grazing.',
  kingdom: 'plant',
  tags: ['plant', 'grass'],
  plantSpec: parsePlantSpeciesSpec({
    speciesId: 'grass',
    seedRadius: 0.06,
    adultRadius: 0.28,
    maxEnergy: 40,
    seedEnergy: 3,
    structuralEnergy: 3,
    basalRatePerKgPerSecond: 0.02,
    massKg: 0.4,
    photosynthesisRatePerArea: 1.25,
    nutrientFraction: 0.12,
    germinationDelaySeconds: 18,
    seedMaxDormancySeconds: 70,
    crowdingRadiusMeters: 3.4,
    maxNeighborsToGerminate: 1,
    sproutToMatureAgeSeconds: 45,
    sproutToMatureEnergy: 14,
    matureToFloweringAgeSeconds: 130,
    matureToFloweringEnergy: 30,
    senescenceAgeSeconds: 480,
    maxAgeSeconds: 560,
    maxStemLength: 0.3,
    maxLeafArea: 0.8,
    maxFlowers: 2,
    pollinationRadiusMeters: 3.5,
    pollinationProbabilityPerSecond: 0.08,
    selfPollinationProbabilityPerSecond: 0.03,
    dispersalMode: 'seed',
    fruitFleshEnergy: 3,
    fruitRadius: 0.08,
    fruitLifespanSeconds: 20,
    fruitGerminationProbability: 0.4,
    fruitIntervalSeconds: 12,
    seedDispersalRadiusMeters: 2.6,
    dispersalDelaySeconds: 6,
    fruitScentRatePerSecond: 0.5,
    plantScentRatePerSecond: 0.5,
    maxFruitsPerCycle: 1,
    maxHealth: 72,
    healthRegenPerSecond: 0.6,
    plantColor: 0x4ade80,
    flowerColor: 0xbef264,
    fruitColor: 0xa3e635,
    seedColor: 0x854d0e,
  }),
});
