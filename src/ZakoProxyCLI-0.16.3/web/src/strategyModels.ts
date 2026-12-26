import type { StrategyModel, StrategyTemplatesResponse } from "./api";

export type StrategyOverrides = Record<string, string>;

function hasAutoProfile(item: StrategyModel): boolean {
  if (item.auto_profile_id !== undefined) return Boolean(item.auto_profile_id);
  return Boolean(item.profile_id && !item.manual);
}

function isSelectable(item: StrategyModel, overrides?: StrategyOverrides): boolean {
  return Boolean(overrides?.[item.model] || item.profile_id || hasAutoProfile(item));
}

export function initialStrategyOverrides(options: StrategyModel[]): StrategyOverrides {
  const result: StrategyOverrides = {};
  for (const item of options) {
    if (item.manual && item.override_spec) {
      result[item.model] = item.override_spec;
    }
  }
  return result;
}

export function selectedStrategyModels(
  options: StrategyModel[],
  selected: string[] | null,
  overrides?: StrategyOverrides,
): string[] {
  const requested = new Set(selected ?? options.filter((item) => item.selected).map((item) => item.model));
  return [
    ...new Set(
      options
        .filter((item) => isSelectable(item, overrides) && requested.has(item.model))
        .map((item) => item.model),
    ),
  ];
}

export function toggleStrategyModel(
  options: StrategyModel[],
  selected: string[],
  model: string,
  checked: boolean,
  overrides?: StrategyOverrides,
): string[] {
  return selectedStrategyModels(
    options,
    checked ? [...selected, model] : selected.filter((item) => item !== model),
    overrides,
  );
}

export function applyStrategyOverride(
  options: StrategyModel[],
  selected: string[],
  overrides: StrategyOverrides,
  model: string,
  spec: string | null,
): { models: string[]; overrides: StrategyOverrides } {
  const nextOverrides: StrategyOverrides = { ...overrides };
  if (spec) {
    nextOverrides[model] = spec;
    return {
      overrides: nextOverrides,
      models: selectedStrategyModels(options, [...selected, model], nextOverrides),
    };
  }
  delete nextOverrides[model];
  const option = options.find((item) => item.model === model);
  const keepSelected = option ? hasAutoProfile(option) && selected.includes(model) : false;
  return {
    overrides: nextOverrides,
    models: selectedStrategyModels(
      options,
      keepSelected ? selected : selected.filter((item) => item !== model),
      nextOverrides,
    ),
  };
}

export function buildStrategyOverridesPayload(
  options: StrategyModel[],
  selected: string[],
  overrides: StrategyOverrides,
): StrategyOverrides {
  const byModel = new Map(options.map((item) => [item.model, item]));
  const payload: StrategyOverrides = {};
  for (const model of selected) {
    if (overrides[model]) {
      payload[model] = overrides[model];
    } else if (byModel.get(model)?.manual) {
      payload[model] = "auto";
    }
  }
  return payload;
}

export function describeStrategyChoice(
  item: StrategyModel,
  overrides: StrategyOverrides,
  catalog?: StrategyTemplatesResponse,
): { spec: string | null; label: string; isManual: boolean; autoLabel: string | null } {
  const spec = overrides[item.model] ?? null;
  const autoName = item.auto_profile_name ?? (!item.manual ? item.profile_name : null);
  const autoSource = item.auto_profile_source ?? (!item.manual ? item.profile_source : null);
  const autoLabel = autoName ?? autoSource ?? null;

  if (spec) {
    if (spec.startsWith("template:")) {
      const tid = spec.slice("template:".length);
      const found = catalog?.templates.find((t) => t.id === tid);
      return {
        spec,
        isManual: true,
        autoLabel,
        label: `手动指定：${found?.name ?? tid}`,
      };
    }
    if (spec.startsWith("source:")) {
      const sid = spec.slice("source:".length);
      const found = catalog?.sources.find((s) => s.id === sid);
      return {
        spec,
        isManual: true,
        autoLabel,
        label: `手动指定：${found?.name ?? item.profile_name ?? sid}`,
      };
    }
  }

  if (autoSource || autoName) {
    return {
      spec: null,
      isManual: false,
      autoLabel,
      label: `来源：${autoSource ?? autoName}`,
    };
  }
  return {
    spec: null,
    isManual: false,
    autoLabel: null,
    label: "暂无自动匹配 · 可点下方按钮指定模板",
  };
}
