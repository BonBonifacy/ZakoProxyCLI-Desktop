import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  applyStrategyOverride,
  buildStrategyOverridesPayload,
  describeStrategyChoice,
  initialStrategyOverrides,
  selectedStrategyModels,
  toggleStrategyModel,
} from "../src/strategyModels.ts";

const option = (model, selected = false, supported = true, extra = {}) => ({
  model,
  selected,
  profile_id: supported ? `profile-${model}` : null,
  profile_name: supported ? `自动 · ${model}` : null,
  profile_source: supported ? "冷咖啡" : null,
  model_family: null,
  manual: false,
  override_spec: null,
  auto_profile_id: supported ? `profile-${model}` : null,
  auto_profile_name: supported ? `自动 · ${model}` : null,
  auto_profile_source: supported ? "冷咖啡" : null,
  ...extra,
});
const options = [option("glm-5.3", true), option("claude-new"), option("unknown", false, false)];

test("opening a key restores exactly its saved model selections and manual overrides", () => {
  assert.deepEqual(selectedStrategyModels(options, null), ["glm-5.3"]);
  assert.deepEqual(selectedStrategyModels(options.map((item) => ({ ...item, selected: false })), null), []);
  const manualOptions = [
    option("deepseek-v4.1-flash", true, true, { manual: true, override_spec: "template:codex" }),
    option("unknown", true, false, {
      profile_id: "coldcoffee@deepseek@756e6b6e6f776e",
      manual: true,
      override_spec: "template:deepseek",
      auto_profile_id: null,
    }),
  ];
  assert.deepEqual(initialStrategyOverrides(manualOptions), {
    "deepseek-v4.1-flash": "template:codex",
    unknown: "template:deepseek",
  });
});

test("checking models does not require a template and never adds unsupported models without an override", () => {
  const result = toggleStrategyModel(options, ["glm-5.3"], "claude-new", true);
  assert.deepEqual(result, ["glm-5.3", "claude-new"]);
  assert.deepEqual(toggleStrategyModel(options, result, "claude-new", true), result);
  assert.deepEqual(toggleStrategyModel(options, result, "unknown", true), result);
});

test("manual template overrides enable unrecognized models, override recognized ones, and reset cleanly to auto", () => {
  const step1 = applyStrategyOverride(options, ["glm-5.3"], {}, "unknown", "template:deepseek");
  assert.deepEqual(step1.overrides, { unknown: "template:deepseek" });
  assert.deepEqual(step1.models, ["glm-5.3", "unknown"]);
  assert.deepEqual(
    buildStrategyOverridesPayload(options, step1.models, step1.overrides),
    { unknown: "template:deepseek" },
  );

  const step2 = applyStrategyOverride(options, step1.models, step1.overrides, "unknown", null);
  assert.deepEqual(step2.overrides, {});
  assert.deepEqual(step2.models, ["glm-5.3"]);

  const serverManual = [
    option("deepseek-v4.1-flash", true, true, { manual: true, override_spec: "template:codex" }),
  ];
  const reset = applyStrategyOverride(
    serverManual,
    ["deepseek-v4.1-flash"],
    { "deepseek-v4.1-flash": "template:codex" },
    "deepseek-v4.1-flash",
    null,
  );
  assert.deepEqual(reset.models, ["deepseek-v4.1-flash"]);
  assert.deepEqual(reset.overrides, {});
  assert.deepEqual(
    buildStrategyOverridesPayload(serverManual, reset.models, reset.overrides),
    { "deepseek-v4.1-flash": "auto" },
  );

  const catalog = {
    templates: [{ id: "deepseek", name: "冷咖啡 · DeepSeek-V4.1-Flash-1214", source_url: "", source_revision: "", validation: "unverified" }],
    sources: [{ id: "hanshuang-deepseek-flash-v1", name: "寒霜 / Hanshuang · DeepSeek API", source_name: "寒霜 / Hanshuang", model_family: "deepseek" }],
  };
  assert.equal(
    describeStrategyChoice(options[2], { unknown: "template:deepseek" }, catalog).label,
    "手动指定：冷咖啡 · DeepSeek-V4.1-Flash-1214",
  );
  assert.equal(
    describeStrategyChoice(options[0], { "glm-5.3": "source:hanshuang-deepseek-flash-v1" }, catalog).label,
    "手动指定：寒霜 / Hanshuang · DeepSeek API",
  );
});

test("deselection is explicit, including all-off and sibling aliases", () => {
  assert.deepEqual(toggleStrategyModel(options, ["glm-5.3"], "glm-5.3", false), []);
  assert.deepEqual(selectedStrategyModels(options, []), []);
  const aliases = [option("deepseek-4.1-flash", true), option("deepseek-v4.1-flash", true)];
  assert.deepEqual(toggleStrategyModel(aliases, selectedStrategyModels(aliases, null), "deepseek-v4.1-flash", false), ["deepseek-4.1-flash"]);
});

test("group changes retain only supported selected models without enabling others", () => {
  assert.deepEqual(selectedStrategyModels([option("claude-new"), option("grok-new", true)], ["glm-5.3", "claude-new"]), ["claude-new"]);
  assert.deepEqual(selectedStrategyModels([], ["glm-5.3"]), []);
});

test("key editor wires per-model template picker and strategy_overrides submission", async () => {
  const source = await readFile(new URL("../src/Management.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("StrategyTemplatePicker"));
  assert.ok(source.includes("/strategy-templates"));
  assert.ok(source.includes("strategy_models: selectedModels"));
  assert.ok(source.includes("strategy_overrides: overridePayload"));
  assert.ok(source.includes("submitDisabled={!selectedGroup || !optionsReady}"));
});
