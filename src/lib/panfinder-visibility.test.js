import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Execute the actual visibility state and request handler from both consumers.
// This tests their loading/error behavior without testing markup or styling.
function visibilityHarness(file) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const state = source.match(/const \[pfVisible, setPfVisible\] = useState\(([^)]*)\);/);
  const handler = source.match(/const load = \(\) => \{([\s\S]*?)\n    \};/);
  if (!state || !handler) throw new Error("Visibility handler not found");
  let visible = new Function(`return ${state[1]};`)();
  let request;
  const load = new Function("pfVisibleFn", "setPfVisible", "setVisibilityLoading", handler[1]);
  return {
    visible: () => visible,
    async resolve(result) {
      load(() => request = Promise.resolve(result), value => { visible = value; }, () => {});
      await request;
      await new Promise(resolve => setTimeout(resolve, 0));
    },
    async fail() {
      load(() => request = Promise.reject(new Error("network unavailable")), value => { visible = value; }, () => {});
      await new Promise(resolve => setTimeout(resolve, 0));
    },
  };
}

for (const file of ["../routes/_authenticated/dashboard.tsx", "../routes/_authenticated/dashboard.index.tsx"]) {
  test(`${file}: hidden PANME never appears before or after its initial read`, async () => {
    const state = visibilityHarness(file);
    expect(state.visible()).toBe(false);
    await state.resolve({ visible: false });
    expect(state.visible()).toBe(false);
  });

  test(`${file}: admin unhide and hide continue updating visibility`, async () => {
    const state = visibilityHarness(file);
    await state.resolve({ visible: true });
    expect(state.visible()).toBe(true);
    await state.resolve({ visible: false });
    expect(state.visible()).toBe(false);
  });

  test(`${file}: a failed read cannot reveal a hidden option or overwrite a confirmed value`, async () => {
    const state = visibilityHarness(file);
    await state.fail();
    expect(state.visible()).toBe(false);
    await state.resolve({ visible: true });
    await state.fail();
    expect(state.visible()).toBe(true);
    await state.resolve({ visible: false });
    await state.fail();
    expect(state.visible()).toBe(false);
  });
}