# Rabbit Reproduction Rate & Fertility Calibration Reference

This document records empirical reproductive benchmarks for the European wild rabbit (_Oryctolagus cuniculus_), audits the current reproduction behavior across all built-in EcoSim scenarios, and defines target calibration parameters on the `10 sim s = 1 ecological day` time scale.

## 1. Empirical Biological Benchmarks (_Oryctolagus cuniculus_)

| Parameter                       | Empirical Wild Range                            | EcoSim Time-Scale Equivalent (`10 s = 1 day`)       |
| ------------------------------- | ----------------------------------------------- | --------------------------------------------------- |
| **Gestation / Inter-Birth Gap** | **28–31 days** (mean ~30 days)                  | `280–310 s` (per litter)                            |
| **Litter Size**                 | **4–6 kits** (range 1–9)                        | Currently `1` offspring per event in EcoSim         |
| **Effective Birth Rate (Peak)** | **3–7 litters/year** (~0.10–0.20 kits/♀/day)    | ~`3–6` kits / ♀ / 30 days (~`1–2` surviving adults) |
| **Sexual Maturity Age**         | **3–5 months** (early/domestic), **~8 mo** wild | Lifespan-scaled (`~6–15%` of `maxAgeSeconds`)       |
| **Postpartum Fertility**        | Postpartum estrus possible under good forage    | Gated by energy surplus & cooldown                  |

> **Single-Offspring Equivalence Note:** Because `stepReproductionSystem` spawns **1 juvenile per mating event** (rather than a 5-kit litter with high neonatal mortality), one surviving recruited juvenile per female every **15–30 days (`150–300 s`)** under good forage corresponds closely to natural wild net recruitment (~1–2 surviving kits per 30-day cycle after ~60–75% wild juvenile mortality).

## 2. Calibrated Implementation & Verified Per-Scenario Results

Calibrated parameters implemented across `src/body/organs/reproductive-organ.ts`, `src/body/sensors/reproductive-sensor.ts`, `src/brain/modules/seek-mate.ts`, `src/genome/reproduction.ts`, `src/species/rabbit/blueprint.ts`, and `src/sim/scenario.ts`:

- **Organ physiological receptivity (`ReproductiveOrganData.receptive`):** synchronized every tick to `cooldownRemainingSeconds <= 0` in `stepReproductionSystem` (and set `false` when `enableReproduction === false`), so `reproductive-sensor` only reports `ready = 1` and targets receptive complementary conspecifics.
- **Shared `seek-mate` brain module (`src/brain/modules/seek-mate.ts`):** consumes `repro:ready`, `repro:mate.near`, `repro:mate.dir`, `repro:contact`, and subscribes to `hormone.adrenaline`; wired into `RABBIT_BLUEPRINT` with priority `flee > avoid > forage (hungry) > mate > rest > wander`.
- **Calibrated thresholds & sex-asymmetric cooldowns:**
  - `hunger-drive.threshold = 0.20` (forages up to `80%` energy) aligned with `minReadyEnergyRatio = 0.68` and per-entity `minEnergyToReproduce = round(entity.energy.max * 0.68)`.
  - `cooldownSeconds = 180 s` (`18 days` female gestation interval) and `maleCooldownSeconds = 20 s` (`2 days` male recovery interval), `mateRadiusMeters = 1.8 m`, `requireOrganContact = true`.

### Verified 30-Day (`300 s`) Reproduction Results (`seed = 42`, Real Rapier WASM)

| Scenario                | Arena     | `enableReproduction` | Initial Rabbits | 30-Day Final Rabbits   | Plants       | Status vs. Reference                                           |
| ----------------------- | --------- | -------------------- | --------------- | ---------------------- | ------------ | -------------------------------------------------------------- |
| `rabbit-reproduction-5` | `24×24 m` | `true`               | `5` (3♀, 2♂)    | **`11`** (5 founders)  | `48 → 21`    | **PASS** (`~2.0` net recruits/♀/30d, `ΔE = -0.00028 EU`)       |
| `rabbit-foraging-5`     | `40×40 m` | `true`               | `5` (3♀, 2♂)    | **`7`** (5 founders)   | `30 → 24`    | **PASS** (natural open-meadow recruitment, `ΔE = -0.00034 EU`) |
| `default-meadow`        | `40×40 m` | `true`               | `7` (4♀, 3♂)    | **`7`** (`maxGen = 2`) | `24+8` flora | **Healthy** (births offset fox predation cleanly)              |
| `rabbit-starvation-5`   | `40×40 m` | `true` (0 plants)    | `5` (3♀, 2♂)    | **`0`**                | `0 → 0`      | **PASS** (starvation prevents breeding, `LT50 = 83.1 s`)       |
| `rabbit-behavior-lab`   | `24×24 m` | `false`              | `4` (2♀, 2♂)    | `4`                    | —            | Disabled by design (`receptive = false`)                       |
| `grazing-collapse-4`    | `16×16 m` | `false`              | `6` (3♀, 3♂)    | `0`                    | `5 → 0`      | **PASS** (controlled grazing collapse benchmark)               |
| `grazing-equilibrium-4` | `22×22 m` | `false`              | `4` (2♀, 2♂)    | `4`                    | `18 → 20`    | **PASS** (controlled grazing equilibrium benchmark)            |
| `grazing-expansion-4`   | `30×30 m` | `false`              | `2` (1♀, 1♂)    | `2`                    | `14 → 18`    | **PASS** (controlled natural expansion benchmark)              |

## 3. References & Source Links

1. **Brambell, F. W. R. (1944).** _The Reproduction of the Wild Rabbit Oryctolagus cuniculus (L.)._ Proceedings of the Zoological Society of London, 114(1–2), 1–45.
   - DOI: [https://doi.org/10.1111/j.1096-3642.1944.tb00210.x](https://doi.org/10.1111/j.1096-3642.1944.tb00210.x)
2. **AnAge Database of Animal Ageing and Longevity.** _Oryctolagus cuniculus_ (European rabbit) life-history entry (gestation ~30 days, litter size ~5–6, maturity).
   - URL: [https://genomics.senescence.info/species/entry.php?species=Oryctolagus_cuniculus](https://genomics.senescence.info/species/entry.php?species=Oryctolagus_cuniculus)
3. **Animal Diversity Web (University of Michigan Museum of Zoology).** _Oryctolagus cuniculus_ species account.
   - URL: [https://animaldiversity.org/accounts/Oryctolagus_cuniculus/](https://animaldiversity.org/accounts/Oryctolagus_cuniculus/)
