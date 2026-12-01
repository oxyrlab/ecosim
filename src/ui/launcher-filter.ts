import type { ScenarioCategory, ScenarioPresetSummary } from '@sim/scenario-registry';

/**
 * Category filter selection supported by the Scenario Launcher screen.
 */
export type LauncherCategoryFilter = 'all' | ScenarioCategory;

/**
 * Filter criteria applied to scenario cards on the Scenario Launcher screen.
 */
export interface LauncherFilterState {
  readonly category: LauncherCategoryFilter;
  readonly query: string;
}

/**
 * Counts of available scenario presets grouped by {@link LauncherCategoryFilter}.
 */
export interface LauncherCategoryCounts {
  readonly all: number;
  readonly ecosystem: number;
  readonly benchmark: number;
  readonly sandbox: number;
}

/**
 * Filters `scenarios` by category pill and case-insensitive search query across label,
 * description, id, category, and auto-derived entity summary tags.
 */
export function filterScenarioPresets(
  scenarios: readonly ScenarioPresetSummary[],
  filter: LauncherFilterState,
): readonly ScenarioPresetSummary[] {
  const normalizedQuery = filter.query.trim().toLowerCase();
  return scenarios.filter((scenario) => {
    if (filter.category !== 'all' && scenario.category !== filter.category) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    const haystack = [
      scenario.label,
      scenario.description,
      scenario.id,
      scenario.category,
      ...scenario.entitySummary,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Computes scenario preset counts per launcher category tab.
 */
export function countScenariosByCategory(
  scenarios: readonly ScenarioPresetSummary[],
): LauncherCategoryCounts {
  let ecosystem = 0;
  let benchmark = 0;
  let sandbox = 0;
  for (const scenario of scenarios) {
    if (scenario.category === 'ecosystem') ecosystem += 1;
    else if (scenario.category === 'benchmark') benchmark += 1;
    else sandbox += 1;
  }
  return {
    all: scenarios.length,
    ecosystem,
    benchmark,
    sandbox,
  };
}

/**
 * Strips redundant leading category prefixes (e.g. `"Benchmark: "`, `"Lab: "`) from a preset
 * label for cleaner scenario card headings when a separate category badge is displayed.
 */
export function formatScenarioCardTitle(label: string): string {
  return label.replace(/^(?:Benchmark|Lab|Observation):\s*/i, '').trim();
}
