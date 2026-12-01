# Grazing Carrying Capacity & Herbivore–Plant Calibration Reference

This document summarizes empirical ecological benchmarks for the European rabbit (_Oryctolagus cuniculus_) grazing on temperate pasture, and maps them directly onto EcoSim's SI time and energy scale (`10 sim s = 1 ecological day`) for calibrating plant productivity, reproduction rates, and overgrazing collapse tests.

## 1. Empirical Studies & Field Benchmarks

| Reference                         | Experimental Setup / Scope                                | Key Quantitative Findings                                                                                                                                         |
| --------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Myers & Poole (1963)**          | _J. Ecology_ 51(2): 435–451 — confined pasture enclosures | **25–50 rabbits/ha** (10–20/acre, `200–400 m²/rabbit`) reduces sown pasture yield by up to **25%** and shifts composition; higher densities degrade the sward.    |
| **Short (1985)**                  | _J. Applied Ecology_ 22: 435–447 — arid grazing system    | Adult wild rabbit consumes **~68–80 g DM/day** (`~68 g DM · W^-0.75 · day^-1`); in low-productivity rangeland, **5–6 rabbits/ha** halve standing forage.          |
| **Legendre et al. (2019, INRAE)** | _Animal_ 13(3): 495–501 — organic pasture paddocks        | Voluntary intake plateaus at **~75 g DM / kg^0.75 / day** when standing biomass `>= 4 t DM/ha`. Fixed small paddocks cause overgrazing (`< 0.3 t DM/ha` stubble). |

### Derived Real-World Equilibrium vs. Collapse Thresholds

For a productive temperate meadow (net primary productivity **NPP ≈ 25–40 kg DM / ha / day**, i.e. `2.5–4.0 g DM / m² / day`) grazed by adult rabbits consuming **~75–80 g DM / rabbit / day**:

- **Sustainable Low-Impact Carrying Capacity** (`<= 25%` yield draw, Myers & Poole 1963): **~25–50 rabbits/ha** (`200–400 m²` per rabbit).
- **Maximum Dynamic Equilibrium** (`50–80%` of daily regrowth consumed): **~120–160 rabbits/ha** (`~60–80 m²` per rabbit).
- **Overgrazing Collapse Threshold** (`Demand > 100%` of daily regrowth): **`> 300–400 rabbits/ha`** (`< 25–33 m²` per rabbit). Standing biomass drops below `< 0.3 t DM/ha`, root reserves deplete, palatable plants die off, and herbivore starvation follows.

## 2. Mapping to EcoSim (`10 sim s = 1 Ecological Day`)

Current EcoSim adult `rabbit` baseline (`mass ≈ 1.53 kg`, `assimilationEfficiency = 0.78`):

- **Total metabolic burn:** `~0.92 EU/s` = **`~9.2 EU / day`**.
- **Required plant energy extraction:** `9.2 / 0.78` ≈ **`11.8 EU / rabbit / day`** (`1.18 EU/s`).
- **4 adult rabbits:** require **`~47.2 EU / day`** (`4.72 EU/s`).

### Plant-to-Rabbit Equilibrium Ratios (Calibrated Baseline)

Let `P_day` be one mature `grass` patch's maximum daily energy production (`photosynthesisRatePerArea * maxLeafArea * moisture * 10 s`).

- **Calibrated `grass` baseline (`photosynthesisRatePerArea = 1.25`, `maxLeafArea = 0.8`, `moisture = 0.72`, `nutrientFraction = 0.12`, `maxHealth = 72`, `healthRegenPerSecond = 0.6`, `matureToFloweringAgeSeconds = 130`, `crowdingRadiusMeters = 3.4`):**
  - `P_day ≈ 7.2 EU / day` → **1 adult rabbit** (`~11.8 EU/day`) requires **~1.7 mature grass patches** purely for 100% extraction, or **~4.0–4.5 patches** under a sustainable "take half, leave half" (~45–55% harvest) regime.
- **Calibrated `berry-bush` baseline (`photosynthesisRatePerArea = 1.15`, `nutrientFraction = 0.14`, `maxHealth = 100`, `healthRegenPerSecond = 0.45`, `matureToFloweringAgeSeconds = 165`, `crowdingRadiusMeters = 5.5`):**
  - Slow-growing woody shrub producing paced berries (`fruitIntervalSeconds = 22`, `fruitLifespanSeconds = 70`).

## 3. Registered Benchmark Scenarios (`npm run bench:ecology`)

All three controlled regimes (`enableReproduction: false`) are registered in `src/sim/scenario-registry.ts` and validated by `src/headless/benchmark.test.ts` (real Rapier 2D WASM):

| Scenario ID             | Setup (Arena, Rabbits, Plants)                    | Demand / NPP | Verified Outcome (`seed = 42`)                                           |
| ----------------------- | ------------------------------------------------- | ------------ | ------------------------------------------------------------------------ |
| `grazing-collapse-4`    | `16×16 m`, 6 rabbits, 5 grass (`240 s`)           | `~2.0×`      | Plants `5 → 0`, rabbits `6 → 0` starvation (`LT50 = 104.4 s`)            |
| `grazing-equilibrium-4` | `22×22 m`, 4 rabbits, 18 grass (`240 s`)          | `~0.36–0.5×` | Rabbits `4 → 4` (`0%` mortality), plants `18 → 15` (bounded coexistence) |
| `grazing-expansion-4`   | `30×30 m`, 2 rabbits, 10 grass + 4 bush (`300 s`) | `~0.20×`     | Rabbits `2 → 2` (`0%` mortality), plants `14 → 21` (gradual expansion)   |

## 4. References & Source Links

1. **Myers, K., & Poole, W. E. (1963).** _A study of the biology of the wild rabbit, Oryctolagus cuniculus (L.), in confined populations. IV. The effects of rabbit grazing on sown pastures._ Journal of Ecology, 51(2), 435–451.
   - DOI: [https://doi.org/10.2307/2257695](https://doi.org/10.2307/2257695)
   - JSTOR: [https://www.jstor.org/stable/2257695](https://www.jstor.org/stable/2257695)
2. **Short, J. (1985).** _The functional response of kangaroos, sheep and rabbits in an arid grazing system._ Journal of Applied Ecology, 22(2), 435–447.
   - DOI: [https://doi.org/10.2307/2403176](https://doi.org/10.2307/2403176)
3. **Legendre, H., Goby, J.-P., Duprat, A., Gidenne, T., & Martin, G. (2019).** _Herbage intake and growth of rabbits under different pasture type, herbage allowance and quality conditions in organic production._ Animal, 13(3), 495–501.
   - DOI: [https://doi.org/10.1017/S1751731118001775](https://doi.org/10.1017/S1751731118001775)
   - PubMed: [https://pubmed.ncbi.nlm.nih.gov/30010520/](https://pubmed.ncbi.nlm.nih.gov/30010520/)
