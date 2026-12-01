import { parsePlantSpeciesSpec } from '@plants/components';
import { defineSpecies, type PlantSpeciesBlueprint } from './blueprint';

/**
 * Built-in long-lived fruiting woody shrub species (`kingdom: 'plant'`, endozoochorous berry dispersal).
 * Calibrated to the `10 sim s = 1 ecological day` time scale: slower-growing and longer-lived
 * than `grass`, producing paced, nutrient-rich berries dispersed by foraging herbivores.
 */
export const BERRY_BUSH_BLUEPRINT: PlantSpeciesBlueprint = defineSpecies({
  id: 'berry-bush',
  name: 'Berry Bush',
  description:
    'Long-lived woody flowering shrub producing nutrient-rich berries dispersed by herbivores.',
  kingdom: 'plant',
  tags: ['plant', 'berry-bush'],
  plantSpec: parsePlantSpeciesSpec({
    speciesId: 'berry-bush',
    seedRadius: 0.08,
    adultRadius: 0.48,
    maxEnergy: 90,
    seedEnergy: 4,
    structuralEnergy: 8,
    basalRatePerKgPerSecond: 0.02,
    massKg: 1.2,
    photosynthesisRatePerArea: 1.15,
    nutrientFraction: 0.14,
    germinationDelaySeconds: 30,
    seedMaxDormancySeconds: 100,
    crowdingRadiusMeters: 5.5,
    maxNeighborsToGerminate: 1,
    sproutToMatureAgeSeconds: 90,
    sproutToMatureEnergy: 28,
    matureToFloweringAgeSeconds: 165,
    matureToFloweringEnergy: 62,
    senescenceAgeSeconds: 950,
    maxAgeSeconds: 1100,
    maxStemLength: 0.9,
    maxLeafArea: 1.4,
    maxFlowers: 5,
    pollinationRadiusMeters: 7,
    pollinationProbabilityPerSecond: 0.14,
    selfPollinationProbabilityPerSecond: 0.02,
    dispersalMode: 'fruit',
    fruitFleshEnergy: 12,
    fruitRadius: 0.14,
    fruitLifespanSeconds: 70,
    fruitGerminationProbability: 0.35,
    fruitIntervalSeconds: 22,
    dispersalDelaySeconds: 20,
    fruitScentRatePerSecond: 1.8,
    plantScentRatePerSecond: 0.5,
    maxFruitsPerCycle: 2,
    maxHealth: 100,
    healthRegenPerSecond: 0.45,
    plantColor: 0x16a34a,
    flowerColor: 0xf9a8d4,
    fruitColor: 0xe11d48,
    seedColor: 0x78350f,
  }),
});
