import '@brain/index';
import './flee-predator';
import { defineSpecies, type AnimalSpeciesBlueprint } from '../blueprint';

/**
 * Canonical reference animal species (`rabbit`) per Section 10.3 & Phase 5.
 * Herbivore with procedural silhouette (torso, head, long mirrored ears, mirrored paw thrusters,
 * mouth bite, cotton tail), vision + olfactory + energy + pain sensors, shared foraging/wander/
 * arbiter modules, and species-specific `rabbit-flee-predator` reflex.
 */
export const RABBIT_BLUEPRINT: AnimalSpeciesBlueprint = defineSpecies({
  id: 'rabbit',
  name: 'Meadow Rabbit',
  description:
    'Reference herbivore species foraging on plants and berries while fleeing predators.',
  kingdom: 'animal',
  tags: ['animal', 'herbivore', 'prey', 'rabbit'],
  stubColor: 0xe5e7eb,
  body: {
    parts: [
      {
        id: 'torso',
        z: 1,
        shape: { type: 'ellipse', w: 0.44, h: 0.26 },
        massDensity: 12,
        style: { fill: { h: 35, s: 0.22, l: 0.72 } },
        sensors: [
          { instanceId: 'energy', sensor: 'energy-sensor' },
          { instanceId: 'pain', sensor: 'pain-sensor' },
          {
            instanceId: 'repro',
            sensor: 'reproductive-sensor',
            params: { detectionRadiusMeters: 16, minReadyEnergyRatio: 0.68 },
          },
        ],
        actuator: {
          instanceId: 'turner',
          actuator: 'rotator',
          params: { maxTorqueNewtonMeters: 0.9, energyPerTorqueSecond: 0.02 },
        },
      },
      {
        id: 'head',
        parent: 'torso',
        at: 'front',
        pivot: 'back',
        z: 2,
        shape: { type: 'circle', r: 0.12 },
        massDensity: 10,
        style: { fill: { h: 35, s: 0.2, l: 0.78 } },
        sensors: [
          {
            instanceId: 'eyes',
            sensor: 'vision-sensor',
            params: {
              rangeMeters: 9,
              fovRadians: Math.PI * 1.15,
              sectors: 6,
              tags: ['plant', 'fruit', 'predator'],
              occlusion: 'raycast',
              detectObstacles: true,
              obstacleRangeMeters: 2.6,
              obstacleSpreadRadians: 0.62,
            },
          },
          {
            instanceId: 'nose',
            sensor: 'olfactory-sensor',
            params: {
              channels: ['scent.plant', 'scent.predator'],
              antennaSpreadMeters: 0.18,
              maxIntensity: 6,
            },
          },
        ],
        actuator: {
          instanceId: 'mouth',
          actuator: 'bite',
          params: { rangeMeters: 0.65, damage: 8, cooldownSeconds: 0.6, energyCostPerBite: 0.25 },
        },
      },
      {
        id: 'ear',
        parent: 'head',
        at: { x: -0.1, y: -0.85 },
        angle: -0.35,
        z: 3,
        joint: 'visual',
        mirror: true,
        shape: { type: 'ellipse', w: 0.16, h: 0.055 },
        style: { fill: { h: 35, s: 0.18, l: 0.82 } },
      },
      {
        id: 'paw',
        parent: 'torso',
        at: { x: -0.35, y: -0.9 },
        z: 0,
        joint: 'visual',
        mirror: true,
        shape: { type: 'capsule', length: 0.1, radius: 0.035 },
        style: { fill: { h: 35, s: 0.15, l: 0.65 } },
        actuator: {
          instanceId: 'thrust',
          actuator: 'thruster',
          params: { maxForceNewtons: 12, energyPerNewtonSecond: 0.006 },
        },
        anim: [{ kind: 'swing', channel: '$actuator:power', amplitude: 0.4 }],
      },
      {
        id: 'tail',
        parent: 'torso',
        at: 'back',
        pivot: 'front',
        z: 0,
        joint: 'visual',
        shape: { type: 'circle', r: 0.06 },
        style: { fill: { h: 35, s: 0.1, l: 0.94 } },
      },
    ],
  },
  brain: {
    modules: [
      { instanceId: 'hunger', module: 'hunger-drive', params: { threshold: 0.2, gain: 1.3 } },
      {
        instanceId: 'forageFruit',
        module: 'seek-gradient',
        params: { forwardSpeed: 0.68, biteProximityThreshold: 0.9, useScent: false },
      },
      {
        instanceId: 'forage',
        module: 'seek-gradient',
        params: { forwardSpeed: 0.65, biteProximityThreshold: 0.9 },
      },
      {
        instanceId: 'mate',
        module: 'seek-mate',
        params: { baseUrgency: 0.44, approachSpeed: 0.56, contactSpeed: 0.14 },
      },
      { instanceId: 'flee', module: 'rabbit-flee-predator' },
      {
        instanceId: 'avoid',
        module: 'avoid-obstacle',
        params: { activationThreshold: 0.18, cornerCommitSeconds: 0.8 },
      },
      {
        instanceId: 'rest',
        module: 'rest-idle',
        params: {
          restUrgency: 0.28,
          minSatietyToRest: 0.55,
          minRestSeconds: 3.0,
          maxRestSeconds: 7.0,
          minActiveSeconds: 4.0,
          maxActiveSeconds: 9.0,
        },
      },
      {
        instanceId: 'wander',
        module: 'random-wander',
        params: { baseUrgency: 0.18, cruiseSpeed: 0.34, maxTurnRate: 0.55 },
      },
      {
        instanceId: 'arbiter',
        module: 'behavior-arbiter',
        params: {
          slots: ['flee', 'avoid', 'forageFruit', 'forage', 'mate', 'rest', 'wander'],
          weights: {
            flee: 1.8,
            avoid: 1.5,
            forageFruit: 1.3,
            forage: 1.1,
            mate: 1.0,
            rest: 1.0,
            wander: 1.0,
          },
        },
      },
    ],
  },
  spine: {
    instanceId: 'spine',
    spine: 'differential-drive',
    params: { forwardGain: 1, turnGain: 1, differentialTurnScale: 0 },
  },
  wiring: [
    // Energy -> Hunger -> Forage drives
    { from: 'energy:deficit', to: 'hunger:deficit' },
    { from: 'hunger:urge', to: 'forageFruit:drive' },
    { from: 'hunger:urge', to: 'forage:drive' },
    // Fruit vision -> Forage fruit (preferred when berries are visible)
    { from: 'eyes:seen.fruit', to: 'forageFruit:seen' },
    { from: 'eyes:dir.fruit', to: 'forageFruit:dir' },
    // Plant vision & scent -> Forage foliage
    { from: 'eyes:seen.plant', to: 'forage:seen' },
    { from: 'eyes:dir.plant', to: 'forage:dir' },
    { from: 'nose:intensity.scent.plant', to: 'forage:scent.intensity' },
    { from: 'nose:gradient.scent.plant', to: 'forage:scent.gradient' },
    // Wall & obstacle feeler rays -> Avoid obstacle
    { from: 'eyes:obstacle.left', to: 'avoid:obstacle.left' },
    { from: 'eyes:obstacle.front', to: 'avoid:obstacle.front' },
    { from: 'eyes:obstacle.right', to: 'avoid:obstacle.right' },
    // Predator vision, scent, and pain -> Flee
    { from: 'eyes:seen.predator', to: 'flee:seen.predator' },
    { from: 'eyes:dir.predator', to: 'flee:dir.predator' },
    { from: 'nose:intensity.scent.predator', to: 'flee:scent.intensity' },
    { from: 'nose:gradient.scent.predator', to: 'flee:scent.gradient' },
    { from: 'pain:pain', to: 'flee:pain' },
    // Reproductive sensor -> Seek mate
    { from: 'repro:ready', to: 'mate:ready' },
    { from: 'repro:mate.near', to: 'mate:mate.near' },
    { from: 'repro:mate.dir', to: 'mate:mate.dir' },
    { from: 'repro:contact', to: 'mate:contact' },
    // Behavior bundles -> Arbiter
    { bundle: 'behavior', from: 'flee', to: 'arbiter:flee' },
    { bundle: 'behavior', from: 'avoid', to: 'arbiter:avoid' },
    { bundle: 'behavior', from: 'forageFruit', to: 'arbiter:forageFruit' },
    { bundle: 'behavior', from: 'forage', to: 'arbiter:forage' },
    { bundle: 'behavior', from: 'mate', to: 'arbiter:mate' },
    { bundle: 'behavior', from: 'rest', to: 'arbiter:rest' },
    { bundle: 'behavior', from: 'wander', to: 'arbiter:wander' },
    { from: 'forageFruit:bite', to: 'arbiter:bite.in' },
    { from: 'forage:bite', to: 'arbiter:bite.in' },
    // Arbiter -> Spine -> Actuators
    { from: 'arbiter:move.forward', to: 'spine:move.forward' },
    { from: 'arbiter:move.turn', to: 'spine:move.turn' },
    { from: 'arbiter:action.bite', to: 'spine:action.bite' },
    { from: 'spine:left.power', to: 'thrust.l:power' },
    { from: 'spine:right.power', to: 'thrust.r:power' },
    { from: 'spine:rotator.turn', to: 'turner:turn' },
    { from: 'spine:mouth.bite', to: 'mouth:trigger' },
  ],
  metabolism: {
    initialEnergy: 65,
    initialEnergyRange: [52, 78],
    maxEnergy: 100,
    structuralEnergy: 15,
    basalRatePerKgPerSecond: 0.42,
    brainUpkeepPerModulePerSecond: 0.02,
    starvationDamagePerSecond: 3,
  },
  diet: {
    assimilationEfficiency: 0.78,
    edibleTags: ['plant', 'fruit'],
  },
  lifecycle: {
    maxAgeSeconds: 1050,
    maxAgeRange: [900, 1200],
    maturityAgeSeconds: 60,
    initialAgeRange: [80, 240],
    juvenileScale: 0.48,
    adultScale: 1,
    adultScaleRange: [0.85, 1.15],
    senescenceStartFraction: 0.78,
    minSenescenceEfficiency: 0.55,
    maxHealth: 25,
    energyPerDamage: 1.5,
  },
  scentEmission: {
    field: 'scent.prey',
    ratePerSecond: 1.2,
  },
});
