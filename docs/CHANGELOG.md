# Changelog

All notable changes to EcoSim, including any changes to default Constraint Rule values (with benchmark results), are recorded here.

## [Unreleased]

### Added & Calibrated — Milestone 2 (Visual Overhaul, Organ-Based Sex, Allometric Locomotion & Ecological Benchmarks)

- **Visual Overhaul (Groups 1–4):** Added high-DPI top-down layered vector sprites for animals (`src/render/species-shapes.ts`), 6-stage plant sprites (`src/render/plant-shapes.ts`, `src/plants/spawn.ts`), world objects (`src/render/object-shapes.ts`, `src/life/death.ts`, `src/life/decomposition.ts`), and organic dark-meadow terrain (`src/render/terrain.ts`, `src/render/renderer.ts`).
- **Organ-Based Sex & Signaling:** Added `reproductive-male` and `reproductive-female` organs + `ReproductiveOrganComponent` (`src/body/organs/reproductive-organ.ts`) and `reproductive-sensor` (`src/body/sensors/reproductive-sensor.ts`) with complementary organ contact enforcement (`src/genome/reproduction.ts`), Inspector readout, and subtle animal marker spots.
- **Allometric Locomotion & Ecological Calibration:** Added `bodyScale` (`scale²` thrust, `scale⁴` torque) and closed-loop `angularVelocity` rate control to `thruster` and `rotator`, decoupled `differential-drive` turning, naturalistic `move → pause → turn` wandering (`random-wander`), alignment-gated feeding/hunting (`seek-gradient`, `fox-hunt-prey`), randomized initial energy/age/lifespan/`adultScaleRange`, newborn juvenile sizing (`0.48×`) synced during `stepAgingSystem`, and `10 sim s = 1 ecological day` metabolic calibration. Fixed bite-event `actuatorPos` aliasing and grass runaway re-flowering.
- **Wall/Obstacle Perception, Stationary Rest & Rabbit Behavior Lab:** Added `collisionMask`-filtered raycasts (`src/physics/`), optional 3-ray `detectObstacles` (`obstacle.left`/`front`/`right`) + wall-filtered `occlusion: 'raycast'` with an analytical outer-boundary fast path in `vision-sensor` (`src/body/sensors/vision-sensor.ts`), shared `avoid-obstacle` (with corner-escape hysteresis) and `rest-idle` (hormone-driven stationary rest cycle) brain modules (`src/brain/modules/`), `World.spawnWall()` + `WallObstacleComponent` + `initialObstacles` + stone wall rendering (`src/world/`, `src/sim/`, `src/render/renderer.ts`), wired into `RABBIT_BLUEPRINT` with calibrated hunger threshold (`0.25`), and added the `rabbit-behavior-lab` scenario (`24×24 m` arena with L-corner, divider wall, boulders, and grass) + real-Rapier behavioral test (`tests/scenarios/rabbit-behavior.test.ts`).
- **Mate-Seeking (`seek-mate`) & Reproduction Calibration (2026-12-01):**
  - Added physiological organ receptivity (`ReproductiveOrganData.receptive`) synced with cooldowns in `stepReproductionSystem`, sex-asymmetric `maleCooldownSeconds` (`20 s` male recovery vs. `180 s` female gestation), and receptive-mate filtering in `reproductive-sensor`.
  - Implemented and registered shared `seek-mate` brain module (`src/brain/modules/seek-mate.ts`, `11` registered brain modules) wired into `RABBIT_BLUEPRINT` with aligned hunger (`0.20`) and reproductive energy (`0.68 × entityMaxEnergy`) thresholds.
  - Fixed `Float32Array` soil-nutrient withdrawal quantization drift in `stepPhotosynthesisSystem` (`src/plants/photosynthesis.ts`), reducing 300 s `EnergyLedger` discrepancy by >300× (`-0.0926 EU → -0.00028 EU`).
  - Documented empirical _Oryctolagus cuniculus_ reproductive benchmarks in `docs/concepts/reproduction-calibration.md` and promoted `rabbit-reproduction-5` to the `npm run bench:ecology` suite (`6` total ecological benchmarks).
- **Plant Ecology Calibration, Detritus & Fruit Foraging (2026-12-01):**
  - Added general biological `RemainsKind` (`'corpse' | 'detritus'`) on `HealthData`/`CorpseData` (`src/life/{components,death}.ts`) and `RENDER_KIND.PLANT_LITTER` (`src/render/{species-shapes,object-shapes}.ts`) so dead plants decompose as scentless organic plant litter rather than animal bone corpses.
  - Added `LifecycleData.dormant` (`src/life/aging.ts`) so dormant seeds pause biological aging until germination, `HealthData.regenRatePerSecond` (`src/life/health.ts`) for grazing recovery, `dispersalMode: 'fruit' | 'seed'`, `fruitIntervalSeconds`, `seedDispersalRadiusMeters`, `seedMaxDormancySeconds`, same-species crowding, and foliage-scaled grazing in `src/plants/`.
  - Calibrated `grass` (`dispersalMode: 'seed'`, `maxAgeSeconds: 560`, `photosynthesisRatePerArea: 1.25`, `maxHealth: 72`, `healthRegenPerSecond: 0.6`, `crowdingRadiusMeters: 3.4`) and `berry-bush` (`dispersalMode: 'fruit'`, `maxAgeSeconds: 1100`, `photosynthesisRatePerArea: 1.15`, `fruitIntervalSeconds: 22`, `fruitLifespanSeconds: 70`, `crowdingRadiusMeters: 5.5`) to `10 sim s = 1 ecological day` using empirical _Oryctolagus cuniculus_ grazing literature (`docs/concepts/grazing-carrying-capacity.md`), added staggered initial plant ages in `src/sim/scenario.ts`, wired visual `forageFruit` (`seek-gradient` with `useScent: false`) into `RABBIT_BLUEPRINT`, and added 3 carrying-capacity benchmarks (`grazing-collapse-4`, `grazing-equilibrium-4`, `grazing-expansion-4`) with plant population validation in `src/headless/benchmark.ts`.
- **Scenario Registry, Launcher Screen, HUD & Ecological Benchmarks:** Added `src/sim/scenario-registry.ts` with auto-derived card metadata (`arenaMeters`, `enableReproduction`, `entitySummary`), dedicated **Scenario Launcher** start screen (`src/ui/panels/scenario-launcher.ts`, `src/ui/launcher-filter.ts`) featuring searchable/filterable scenario cards, Blank Sandbox shortcut, JSON loader, seed input, and `← Scenarios` HUD return button (`src/ui/panels/sandbox-toolbar.ts`, `src/ui/hud.ts`, `src/main.ts`), and `npm run bench:ecology` (`src/headless/benchmark.ts`, `scripts/run-benchmarks.ts`).

### Added & Optimized — Phase 8 (Optimization & Procedural Canvas Rendering)

- Added target-scale & micro-benchmark runner (`scripts/bench-scale.ts`, `npm run bench`) and deterministic scale stress test (`tests/scenarios/scale-budget.test.ts`).
- Optimized `SpatialHash` (`src/world/spatial-hash.ts`) with integer-packed cell keys, direct entry buckets, in-place same-cell updates, and monotonic `queryStamp` deduplication (`4.15 ms → 1.20 ms`, **3.46× faster**).
- Added `PhysicsBodyData.isFixed` (`src/world/components.ts`, `src/world/world.ts`, `src/plants/lifecycle.ts`) to skip immovable plants/fruits in `syncFromPhysics()`, removed per-plant `{ col, row }` allocations in `GridField.addAtWorld` and `stepPhotosynthesisSystem`, and added an already-sorted fast path in `EcsWorld.query()` (`src/core/ecs.ts`).
- Eliminated per-creature closures in `stepNervousSystem` (`src/species/creature-runtime.ts`) and enforced declared sensor `sampleRateHz` with deterministic per-entity staggering while keeping brain modules ticking every tick for lossless pulse propagation.
- **Target-Scale Benchmark (500 animals + 500 plants + 100 objects, real Rapier WASM):** mean tick time dropped from **`18.86 ms`** (max `22.56 ms`) to **`8.00 ms`** (min `7.00 ms`, max `11.03 ms`), meeting the Section 7 `<= 8 ms` budget with all default Constraint Rules unchanged.
- Connected procedural species layouts (`src/render/species-shapes.ts`) and `AppearanceTextureCache` + pooled PixiJS `Sprite`s to `EcoSimRenderer` (`src/render/renderer.ts`).

### Added — Phase 7 (Observation & Sandbox Tools)

- Added `src/sim/scenario.ts` (Zod-validated `ScenarioConfig`, `createDefaultMeadowScenario`, `createEmptySandboxScenario`, JSON save/load, and deterministic tick-stamped command replay per [ADR 0009](adr/0009-deterministic-sandbox-commands.md)).
- Added `src/sim/inspector.ts` (`inspectEntity`, `pickEntityAtWorldPos`) and `src/sim/stats.ts` (`collectSimulationStats`, `collectGenomeSummary`, `StatsHistory`, `statsHistoryToCsv`).
- Upgraded `SimCommand` (`spawn-species`, `clear-world`), `Simulation` (full ecosystem loop, `EnergyLedger`, `FieldHeatmapSnapshot`, Scenario replay/export), and `SimWorkerApi` RPCs.
- Added `src/render/heatmap.ts` and upgraded `EcoSimRenderer` with field heatmap overlays, entity selection rings, and brush drag mode.
- Added modular Observation & Sandbox HUD (`src/ui/`: `sandbox-state.ts`, `chart-svg.ts`, `inspector-format.ts`, `hud.ts`, `hud.css`, and `panels/{playback-bar,sandbox-toolbar,inspector-panel,toolbar-a11y}.ts`) wired into `src/main.ts`.
- Added headless CLI runner (`src/headless/runner.ts`, `src/headless/run.ts`, `npm run headless`) with JSON/CSV export, real Rapier integration tests (`tests/integration/sandbox-and-headless.test.ts`), 90% coverage thresholds for `src/ui/` and `src/headless/`, and `docs/guides/sandbox-and-headless.md`.

### Added — Phase 6 (Evolution and Learning)

- Recorded [ADR 0010](adr/0010-learning-neuromodulators.md) (simple event-driven `hormone.reward` / `hormone.aversive` neuromodulators gating learning only).
- Added `src/genome/`: `mutateBlueprint`, `crossoverBlueprints`, `ReproductionComponent`, and energy-conserving asexual + sexual `stepReproductionSystem`.
- Added `extractAppearanceFeatures` (`src/appearance/features.ts`) and `features: true` appearance-feature outputs in `vision-sensor`.
- Integrated `@oxyrlab/neuro-learn` in `src/brain/learning/` and `src/brain/nn/`: `runLearnerContract` for all 4 learners + `mlp-sgd` numerical gradient check, `nn-controller` (`kind: 'nn'`), `threat-memory` (`kind: 'learning'` with conditioning, RBF generalization, and extinction), and ADR 0010 neuromodulator pulse helpers.
- Registered all 4 learning Constraint Rules (`max-learner-state-size`, `max-memory-slots`, `learning-rate-bounds`, `learning-max-updates-per-second` — 19 total rules) with defaults in `src/config/rules.default.ts`.
- Added `runLearningModuleContract`, real Rapier WASM learned-fear & reproduction integration tests (`tests/integration/evolution-and-learning.test.ts`), 90% coverage thresholds for `src/genome/**/*.ts`, and `docs/concepts/{genome,learning}.md` + `docs/guides/add-learning-module.md`.

### Added — Phase 5 (First Ecosystem)

- Added shared brain modules (`src/brain/modules/`): `hunger-drive`, `seek-gradient`, `random-wander`, and `behavior-arbiter` (named `behavior` bundle slots).
- Added `src/species/`: `SpeciesBlueprint` + `speciesRegistry`, `validateAnimalBlueprint` + `spawnSpeciesEntity`, multi-body `World.removeEntity` handle cleanup, `CreatureBrainComponent` + `stepNervousSystem`, `stepEcosystemTick` + `computeWorldStateHash`, and 4 built-in species (`grass`, `berry-bush`, canonical reference `rabbit` with `rabbit-flee-predator`, and `fox` with `fox-hunt-prey`).
- Added balanced real-Rapier ecosystem scenario tests (`tests/scenarios/first-ecosystem.test.ts`), automatic brain-module registry contract tests, 90% coverage thresholds for `src/species/**/*.ts`, `docs/guides/add-species.md`, and auto-generated `docs/catalog/species/*.md`.

### Added — Phase 4 (Plants)

- Added `src/plants/`: `PlantComponent`, `FruitComponent`, `plantSpeciesSpecSchema` / `parsePlantSpeciesSpec`, `spawnPlant` / `spawnFruit`, `stepPhotosynthesisSystem`, `stepPlantLifecycleSystem` (full state machine + organ growth + collider resizing), `stepPollinationSystem`, `stepFruitSystem` / `recordFruitBites`, and `stepSeedDispersalSystem`.
- Added 90% per-module coverage thresholds for `src/plants/**/*.ts`, unit tests for every module, and real Rapier WASM integration tests (`tests/integration/plant-cycle.test.ts`) covering full plant generation turnover, endozoochorous seed dispersal, closed nutrient recycling, and exact `EnergyLedger` conservation.
- Added `docs/concepts/plants.md` and updated `docs/README.md` & `docs/STATUS.md`.

### Added — Phase 3 (Life)

- Added `src/life/`: `EnergyComponent`, `LifecycleComponent`, `HealthComponent`, `DietComponent`, `CorpseComponent`, auditable `EnergyLedger` + `computeWorldEnergy`, `stepAgingSystem`, `stepMetabolismSystem`, `stepHealthSystem`, `stepInteractionSystem`, `stepDeathSystem`, and `stepDecompositionSystem`.
- Added internal proprioceptive sensors `energy-sensor` (`level`, `deficit`) and `pain-sensor` (`pain`, `health`) in `src/body/sensors/` wired via `SensorContext.bodyState`.
- Added 90% per-module coverage thresholds for `src/life/**/*.ts`, full unit tests, updated registry contract tests, and real Rapier WASM lifecycle + exact `EnergyLedger` integration tests (`tests/integration/life-cycle.test.ts`).
- Added `docs/concepts/metabolism.md` and `docs/concepts/lifecycle.md`, and regenerated `docs/catalog/sensors.md`.

### Added — Phase 2 (Nervous System)

- Added `src/bus/`: double-buffered `Float32Array` `SignalBus`, typed `port` builders (`analog`, `pulse`, `bundle('behavior')`), broadcast hormones (`HORMONE_SPECS`), and static wiring resolver (`resolveWiring`, `inspectWiring`).
- Added typed `define*` / `register*` helpers and registries for organs (`src/body/organs`), sensors (`src/body/sensors`), actuators (`src/body/actuators`), brain modules (`src/brain`), and spines (`src/spine`).
- Added initial components: `body-core`, `eye`, `nose`, `mouth`, `vision-sensor`, `olfactory-sensor`, `thruster`, `rotator`, `bite`, and `differential-drive` spine.
- Registered all 7 nervous-system Constraint Rules (`max-sensors-per-creature`, `max-brain-modules`, `max-bus-channels`, `unmerged-fan-in`, `unconnected-input`, `unused-output`, `numeric-index-on-logical-port`) with defaults in `src/config/rules.default.ts`.
- Added contract suites (`runOrganContract`, `runSensorContract`, `runActuatorContract`, `runBrainModuleContract`, `runSpineContract`) and end-to-end Rapier nervous-system integration tests (`tests/integration/nervous-system.test.ts`).
- Added `docs/architecture/signal-bus.md`, `docs/concepts/{organ,sensor,actuator,brain,spine}.md`, `docs/guides/{add-organ,add-sensor,add-brain-module}.md`, and auto-generated catalogs for all registries.

### Added — Phase 1.5 (Appearance)

- Added primitive shape registry (`src/appearance/shapes/`) with all 7 shapes (`circle`, `ellipse`, `rect`, `capsule`, `triangle`, `polygon`, `convex`) and 2D convex hull / ear-clipping decomposition geometry helpers (`src/appearance/geometry.ts`).
- Added `ColorGene`, `BodyPartSpec`, `expandBodyParts` (mirroring + `$actuator:*`/`$sensor:*` resolution), `chain()` helper, pure `resolveLayout()`, and `buildPhysicsBodyFromLayout()` (`src/appearance/`).
- Registered all 8 initial appearance and physics Constraint Rules (`src/rules/defs/`) with Layer 1 defaults in `src/config/rules.default.ts`.
- Added purely visual animation evaluator (`src/render/animation.ts`) and `AppearanceTextureCache` (`src/render/texture-cache.ts`).
- Added `runShapeContract`, automatic registry contract suite, `cat` and `worm` Blueprint fixtures, and Rapier + Rules integration tests.

### Added — Phase 1 (World and Physics)

- Added deterministic Rapier 2D (WASM) adapter (`src/physics/`) behind `PhysicsAdapter`, plus `MockPhysicsAdapter` and WASM handle-leak tests.
- Added `World`, `GridField`, `FieldSet`, and `SpatialHash` (`src/world/`).
- Added fixed-timestep `Simulation`, tick-stamped `CommandQueue` (ADR 0009), compact Transferable `RenderSnapshot`, and Comlink Web Worker (`src/sim/`).
- Added pure 2D `Camera` with viewport culling and basic PixiJS v8 `EcoSimRenderer` (`src/render/`).

### Added — Phase 0 (Infrastructure)

- Initialized EcoSim project with Vite, strict TypeScript, ESLint (determinism rules), Prettier, and Vitest with coverage thresholds.
- Implemented `src/core/`, `src/rules/` engine, `src/config/`, `tests/helpers/`, `docs/` foundation, and ADRs 0001–0008.
