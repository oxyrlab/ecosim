# Project Status

- **Milestone 1 (Phases 0–8):** **Completed** (2026-11-27)
- **Milestone 2 (Visual Overhaul, Organ-Based Reproduction, Allometric Physics, Rabbit Behavior, Plant Ecology & Benchmarks):** **In Progress** — first 6 workstreams completed and verified (2026-12-01). See [MILESTONE-2.md](MILESTONE-2.md) for full details.
- **Last Updated:** 2026-12-01

## Milestone 2 Progress Summary (2026-12-01)

- **Visual Overhaul (Groups 1–4):** Layered top-down sprites for `rabbit` & `fox`, 6-stage `grass` & `berry-bush`, crisp `fruit`/`corpse`/`plant-litter`/`rock`, and organic meadow terrain (`src/render/`).
- **Organ-Based Biological Sex:** Added `reproductive-male` / `reproductive-female` organs (`6` organs total) and `reproductive-sensor` (`5` sensors total) with complementary contact enforcement, Inspector readout, and subtle sex marker spots on animals.
- **Physics, Steering & Ecological Calibration:** Allometric `thruster` (`scale²`) and closed-loop `rotator` (`scale⁴` + `angularVelocity` rate control), natural `move → pause → turn` exploration, alignment-gated feeding/hunting, randomized initial energy/age/lifespan/`adultScaleRange`, newborn juvenile sizing (`0.48×`) with live growth sync in `stepAgingSystem`, and `10 sim s = 1 ecological day` metabolic calibration. Fixed shared `actuatorPos` bite-event aliasing and grass runaway flowering.
- **Wall/Obstacle Perception, Rest-Idle Cycle & Behavior Lab:** Added `collisionMask`-filtered raycasts (`COLLISION_GROUP.WALL`), optional 3-ray `detectObstacles` (`obstacle.left`/`front`/`right`) + raycast wall occlusion to `vision-sensor` (with zero-WASM analytical boundary fast-path when no interior walls exist), shared `avoid-obstacle` (with corner-escape hysteresis) and `rest-idle` (`hormone.satiety` / `hormone.adrenaline` stationary rest cycle) brain modules (`10` brain modules total), `World.spawnWall()` + `WallObstacleComponent` + `initialObstacles` + stone wall rendering, and the `rabbit-behavior-lab` test arena (`24×24 m` with L-corner, divider wall, boulders, and grass).
- **Plant Ecology Calibration, Detritus Decomposition & Fruit Foraging (2026-12-01):** Separated biological death remains via `HealthData.remainsKind` (`'corpse'` vs. `'detritus'` -> scentless `RENDER_KIND.PLANT_LITTER` without bones), added `LifecycleData.dormant` for non-aging dormant seeds + `seedMaxDormancySeconds` soil recycling + same-species crowding, added `HealthData.regenRatePerSecond` + foliage-scaled grazing resilience, introduced `dispersalMode: 'seed' | 'fruit'` and `fruitIntervalSeconds` pacing (`grass` scatters seeds instead of red berries; `berry-bush` paces long-lived berries and outlives grass), wired visual `forageFruit` (`seek-gradient` with `useScent: false`) into `RABBIT_BLUEPRINT`, and added staggered initial plant ages across scenarios.
- **Mate-Seeking (`seek-mate`) & Calibrated Reproduction (2026-12-01):** Added organ physiological receptivity (`ReproductiveOrganData.receptive`), sex-asymmetric recovery cooldowns (`maleCooldownSeconds: 20 s` vs. `cooldownSeconds: 180 s` female gestation), shared `seek-mate` brain module (`11` brain modules total) wired into `RABBIT_BLUEPRINT` with aligned energy thresholds (`hunger: 0.20`, `ready: 0.68`), fixed `Float32Array` soil-nutrient quantization drift in `stepPhotosynthesisSystem` (`ΔE <= 0.003 EU`), and promoted `rabbit-reproduction-5` to a quantitative benchmark ([reproduction-calibration.md](concepts/reproduction-calibration.md)).
- **Scenario Registry, Launcher UI & Ecological Benchmarks:** Added shared `SCENARIO_PRESETS` (`default-meadow`, `rabbit-starvation-5`, `rabbit-foraging-5`, `rabbit-reproduction-5`, `rabbit-behavior-lab`, `grazing-collapse-4`, `grazing-equilibrium-4`, `grazing-expansion-4`, `empty-sandbox`), dedicated **Scenario Launcher** entry screen (`src/ui/panels/scenario-launcher.ts`, `src/ui/launcher-filter.ts`) with scenario cards, category filter pills, live search, seed selector, Load JSON, and Blank Sandbox CTA + HUD `← Scenarios` return button, HUD Scenario Dropdown + `Seed` / `Random Seed` / `Reset`, and `npm run bench:ecology` (all 6 ecological benchmarks passing against biological reference bounds, including plant carrying-capacity and rabbit reproduction regimes).
- **Current Verification:** `150` test files / `402` tests passing, `format:check`, `typecheck`, `lint`, `docs:check`, `vite build`, and all 6 `npm run bench:ecology` scenarios green.

## Milestone 1 Completion Summary (Phases 0–8)

All foundational phases from the initial specification are complete and verified:

- **Phases 0–7:** Infrastructure, deterministic Rapier 2D physics & grid fields, procedural appearance, double-buffered `SignalBus` & modular nervous system, metabolism & `EnergyLedger`, full plant lifecycle, first 4-species ecosystem (`grass`, `berry-bush`, `rabbit`, `fox`), evolution/reproduction & `@oxyrlab/neuro-learn` learning (ADR 0010), live Observation HUD, deterministic Interactive Sandbox (ADR 0009), and Headless CLI runner.
- **Phase 8 (Optimization & Procedural Canvas Rendering):**
  - Added reproducible scale & micro-benchmark runner (`scripts/bench-scale.ts`, `npm run bench`) and deterministic scale stress test (`tests/scenarios/scale-budget.test.ts`).
  - Optimized `SpatialHash` (`4.15 ms → 1.20 ms`, **3.46× faster**), skipped fixed bodies in `syncFromPhysics()`, eliminated per-creature closures and per-plant coordinate allocations, and enforced staggered sensor `sampleRateHz` while keeping brain modules ticking every tick for lossless pulse chains.
  - Reduced target-scale mean tick time (500 animals + 500 plants + 100 objects, real Rapier WASM) from **`18.86 ms`** to **`8.00 ms`** (`min 7.00 ms`), meeting the Section 7 `<= 8 ms` budget without altering Constraint Rule defaults.
  - Connected Phase 1.5 procedural species shapes (`src/render/species-shapes.ts`) and `AppearanceTextureCache` + pooled PixiJS `Sprite`s directly to `EcoSimRenderer`.
- **Final Milestone 1 Verification:** `138` test files / `375` tests passing (`98.29%` Stmts, `92.92%` Branch, `99.10%` Funcs, `99.20%` Lines), `format:check`, `typecheck`, `lint`, `docs:check`, `vite build`, and `npm run bench` all green.

## Exact Next Task

- **Immediate Next Priority (Fox Behavior & Predator–Prey Benchmarks):** Wire obstacle avoidance and `seek-mate` into `FOX_BLUEPRINT`, calibrate fox predation & reproduction rates, and add predator–prey ecological benchmark scenarios.

## Open Design Questions

- None currently open.

## Open Issues & Technical Debt

- None in Milestone 1 (Phases 0–8).
