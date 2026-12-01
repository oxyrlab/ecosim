import type { ScenarioCategory, ScenarioPresetSummary } from '@sim/scenario-registry';
import {
  countScenariosByCategory,
  filterScenarioPresets,
  formatScenarioCardTitle,
  type LauncherCategoryFilter,
} from '../launcher-filter';

/**
 * Callbacks wired from {@link createScenarioLauncher} to the main application controller.
 */
export interface ScenarioLauncherCallbacks {
  readonly onLaunchScenario: (scenarioId: string, seed: number) => void;
  readonly onLoadScenarioJson: (jsonText: string) => void;
  readonly onResumeActive: () => void;
}

/**
 * Live handle returned by {@link createScenarioLauncher}.
 */
export interface ScenarioLauncherHandle {
  readonly element: HTMLElement;
  /** Opens the launcher overlay; when `canResume` is true, displays a Resume button for the running sim. */
  show(seed: number, activeScenarioId: string | null, canResume: boolean): void;
  /** Hides the launcher overlay cleanly. */
  hide(): void;
  /** Returns whether the launcher is currently visible. */
  isVisible(): boolean;
  /** Cleans up global event listeners and removes DOM elements. */
  destroy(): void;
}

const CATEGORY_TABS: ReadonlyArray<{
  readonly id: LauncherCategoryFilter;
  readonly label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'ecosystem', label: 'Ecosystem' },
  { id: 'benchmark', label: 'Benchmarks' },
  { id: 'sandbox', label: 'Sandbox' },
];

function categoryBadgeLabel(category: ScenarioCategory): string {
  if (category === 'benchmark') return 'Benchmark';
  if (category === 'sandbox') return 'Sandbox';
  return 'Ecosystem';
}

/**
 * Creates the full-viewport Scenario Launcher gallery featuring category filters, instant search,
 * seed selector, quick Blank Sandbox & Load JSON entry points, and responsive scenario cards.
 */
export function createScenarioLauncher(
  scenarios: readonly ScenarioPresetSummary[],
  callbacks: ScenarioLauncherCallbacks,
): ScenarioLauncherHandle {
  let currentCategory: LauncherCategoryFilter = 'all';
  let currentQuery = '';
  let currentSeed = 42;
  let currentActiveId: string | null = null;
  let currentCanResume = false;
  let visible = true;

  const counts = countScenariosByCategory(scenarios);

  const overlay = document.createElement('div');
  overlay.className = 'ecosim-launcher';
  overlay.setAttribute('role', 'region');
  overlay.setAttribute('aria-label', 'EcoSim Scenario Launcher');

  const inner = document.createElement('div');
  inner.className = 'ecosim-launcher-inner';

  // --- Header ---
  const header = document.createElement('header');
  header.className = 'ecosim-launcher-header';

  const brandBlock = document.createElement('div');
  brandBlock.className = 'ecosim-launcher-brand';
  const title = document.createElement('h1');
  title.className = 'ecosim-launcher-title';
  title.textContent = 'EcoSim';
  const subtitle = document.createElement('p');
  subtitle.className = 'ecosim-launcher-subtitle';
  subtitle.textContent =
    'Deterministic 2D ecosystem & modular nervous system simulator — pick a scenario or enter a blank sandbox.';
  brandBlock.append(title, subtitle);

  const headerActions = document.createElement('div');
  headerActions.className = 'ecosim-launcher-actions';

  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.className = 'ecosim-btn ecosim-launcher-btn-resume';
  resumeBtn.textContent = '← Resume Simulation';
  resumeBtn.style.display = 'none';
  resumeBtn.addEventListener('click', callbacks.onResumeActive);

  const blankBtn = document.createElement('button');
  blankBtn.type = 'button';
  blankBtn.className = 'ecosim-btn ecosim-launcher-btn-primary';
  blankBtn.textContent = '+ Blank Sandbox';
  blankBtn.addEventListener('click', () => {
    callbacks.onLaunchScenario('empty-sandbox', currentSeed);
  });

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.style.display = 'none';
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file === undefined) return;
    void file.text().then((text) => {
      callbacks.onLoadScenarioJson(text);
      fileInput.value = '';
    });
  });

  const loadJsonBtn = document.createElement('button');
  loadJsonBtn.type = 'button';
  loadJsonBtn.className = 'ecosim-btn';
  loadJsonBtn.textContent = 'Load JSON';
  loadJsonBtn.addEventListener('click', () => fileInput.click());

  headerActions.append(resumeBtn, blankBtn, loadJsonBtn, fileInput);
  header.append(brandBlock, headerActions);

  // --- Controls bar (Category filter tabs + Search + Seed) ---
  const controls = document.createElement('div');
  controls.className = 'ecosim-launcher-controls';

  const tabNav = document.createElement('div');
  tabNav.className = 'ecosim-launcher-tabs';
  tabNav.setAttribute('role', 'group');
  tabNav.setAttribute('aria-label', 'Filter scenarios by category');

  const tabButtons = new Map<LauncherCategoryFilter, HTMLButtonElement>();
  for (const tab of CATEGORY_TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ecosim-btn ecosim-launcher-tab';
    btn.setAttribute('aria-pressed', tab.id === currentCategory ? 'true' : 'false');
    const count = counts[tab.id];
    btn.textContent = `${tab.label} (${count})`;
    btn.addEventListener('click', () => {
      currentCategory = tab.id;
      updateTabs();
      renderCards();
    });
    tabButtons.set(tab.id, btn);
    tabNav.append(btn);
  }

  const searchWrap = document.createElement('div');
  searchWrap.className = 'ecosim-launcher-search-wrap';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.className = 'ecosim-input ecosim-launcher-search';
  searchInput.placeholder = 'Search scenarios, species, obstacles…';
  searchInput.setAttribute('aria-label', 'Search scenarios');
  searchInput.addEventListener('input', () => {
    currentQuery = searchInput.value;
    renderCards();
  });

  const seedWrap = document.createElement('div');
  seedWrap.className = 'ecosim-launcher-seed-wrap';
  const seedLabel = document.createElement('label');
  seedLabel.className = 'ecosim-launcher-seed-label';
  seedLabel.textContent = 'Seed';
  const seedInput = document.createElement('input');
  seedInput.type = 'number';
  seedInput.className = 'ecosim-input ecosim-launcher-seed-input';
  seedInput.min = '1';
  seedInput.max = '2147483647';
  seedInput.step = '1';
  seedInput.value = String(currentSeed);
  seedInput.setAttribute('aria-label', 'Initial simulation seed');
  seedInput.addEventListener('change', () => {
    const parsed = Math.trunc(Number(seedInput.value));
    if (Number.isFinite(parsed) && parsed > 0) {
      currentSeed = parsed;
    } else {
      seedInput.value = String(currentSeed);
    }
  });
  seedLabel.append(seedInput);

  const randomSeedBtn = document.createElement('button');
  randomSeedBtn.type = 'button';
  randomSeedBtn.className = 'ecosim-btn';
  randomSeedBtn.textContent = 'Random';
  randomSeedBtn.title = 'Generate a random deterministic world seed';
  randomSeedBtn.addEventListener('click', () => {
    currentSeed = 1 + Math.floor(Math.random() * 999_999);
    seedInput.value = String(currentSeed);
  });

  seedWrap.append(seedLabel, randomSeedBtn);
  searchWrap.append(searchInput, seedWrap);
  controls.append(tabNav, searchWrap);

  // --- Results summary & Grid ---
  const resultsMeta = document.createElement('p');
  resultsMeta.className = 'ecosim-launcher-meta';

  const grid = document.createElement('div');
  grid.className = 'ecosim-launcher-grid';

  const emptyState = document.createElement('div');
  emptyState.className = 'ecosim-launcher-empty';
  emptyState.style.display = 'none';
  const emptyText = document.createElement('p');
  emptyText.textContent = 'No scenarios match your current filter or search query.';
  const resetFilterBtn = document.createElement('button');
  resetFilterBtn.type = 'button';
  resetFilterBtn.className = 'ecosim-btn';
  resetFilterBtn.textContent = 'Reset filters';
  resetFilterBtn.addEventListener('click', () => {
    currentCategory = 'all';
    currentQuery = '';
    searchInput.value = '';
    updateTabs();
    renderCards();
  });
  emptyState.append(emptyText, resetFilterBtn);

  inner.append(header, controls, resultsMeta, grid, emptyState);
  overlay.append(inner);

  const updateTabs = (): void => {
    for (const [id, btn] of tabButtons.entries()) {
      btn.setAttribute('aria-pressed', String(id === currentCategory));
    }
  };

  const renderCards = (): void => {
    const filtered = filterScenarioPresets(scenarios, {
      category: currentCategory,
      query: currentQuery,
    });
    resultsMeta.textContent =
      filtered.length === scenarios.length
        ? `Showing all ${scenarios.length} scenarios`
        : `Showing ${filtered.length} of ${scenarios.length} scenarios`;

    grid.replaceChildren();
    if (filtered.length === 0) {
      grid.style.display = 'none';
      emptyState.style.display = '';
      return;
    }

    grid.style.display = '';
    emptyState.style.display = 'none';

    for (const preset of filtered) {
      const card = document.createElement('article');
      card.className = 'ecosim-scenario-card';
      card.dataset.category = preset.category;
      if (currentCanResume && currentActiveId === preset.id) {
        card.classList.add('is-active');
      }

      const cardTop = document.createElement('div');
      cardTop.className = 'ecosim-card-top';

      const badge = document.createElement('span');
      badge.className = `ecosim-card-badge ecosim-badge-${preset.category}`;
      badge.textContent = categoryBadgeLabel(preset.category);

      const arenaPill = document.createElement('span');
      arenaPill.className = 'ecosim-card-arena';
      arenaPill.textContent = `${preset.arenaMeters[0]}×${preset.arenaMeters[1]} m`;

      cardTop.append(badge, arenaPill);

      const cardTitle = document.createElement('h2');
      cardTitle.className = 'ecosim-card-title';
      cardTitle.textContent = formatScenarioCardTitle(preset.label);

      const cardDesc = document.createElement('p');
      cardDesc.className = 'ecosim-card-desc';
      cardDesc.textContent = preset.description;

      const chipRow = document.createElement('div');
      chipRow.className = 'ecosim-card-chips';
      for (const item of preset.entitySummary) {
        const chip = document.createElement('span');
        chip.className = 'ecosim-card-chip';
        chip.textContent = item;
        chipRow.append(chip);
      }
      if (preset.category !== 'sandbox') {
        const reproChip = document.createElement('span');
        reproChip.className = 'ecosim-card-chip';
        reproChip.textContent = preset.enableReproduction
          ? 'Reproduction: On'
          : 'Reproduction: Off';
        chipRow.append(reproChip);
      }

      const cardFooter = document.createElement('div');
      cardFooter.className = 'ecosim-card-footer';

      const launchBtn = document.createElement('button');
      launchBtn.type = 'button';
      launchBtn.className = 'ecosim-btn ecosim-card-launch';
      launchBtn.textContent =
        preset.id === 'empty-sandbox' ? 'Open Blank Sandbox →' : 'Launch Scenario →';
      launchBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        callbacks.onLaunchScenario(preset.id, currentSeed);
      });

      cardFooter.append(launchBtn);
      card.append(cardTop, cardTitle, cardDesc, chipRow, cardFooter);

      // Clicking anywhere on the card launches the scenario for effortless browsing
      card.addEventListener('click', () => {
        callbacks.onLaunchScenario(preset.id, currentSeed);
      });

      grid.append(card);
    }
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && visible && currentCanResume) {
      ev.preventDefault();
      callbacks.onResumeActive();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  renderCards();

  return {
    element: overlay,
    show(seed: number, activeScenarioId: string | null, canResume: boolean): void {
      currentSeed = seed;
      currentActiveId = activeScenarioId;
      currentCanResume = canResume;
      seedInput.value = String(seed);
      resumeBtn.style.display = canResume ? '' : 'none';
      visible = true;
      overlay.hidden = false;
      renderCards();
      searchInput.focus();
    },
    hide(): void {
      visible = false;
      overlay.hidden = true;
    },
    isVisible(): boolean {
      return visible;
    },
    destroy(): void {
      window.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    },
  };
}
