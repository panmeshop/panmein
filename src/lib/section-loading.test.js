import { describe, expect, test } from "bun:test";
import { SectionLoadingState } from "./section-loading";

describe("section loading completion", () => {
  test("starts at 1 and reaches 100 only after every request settles", () => {
    const state = new SectionLoadingState();
    state.update("wallet", true);
    state.update("minimum", true);
    expect(state.getSnapshot()).toEqual({ pending: 2, percent: 1 });
    state.update("wallet", false);
    expect(state.getSnapshot()).toEqual({ pending: 1, percent: 50 });
    state.update("minimum", false);
    expect(state.getSnapshot()).toEqual({ pending: 0, percent: 100 });
  });

  test("removing an unmounted section cannot leave the popup stuck", () => {
    const state = new SectionLoadingState();
    state.update("section", true);
    state.remove("section");
    expect(state.getSnapshot().pending).toBe(0);
  });

  test("refresh starts a new real loading cycle and unrelated inactive tasks do not affect progress", () => {
    const state = new SectionLoadingState();
    state.update("section", true);
    state.update("section", false);
    state.update("other", false);
    state.update("section", true);
    expect(state.getSnapshot()).toEqual({ pending: 1, percent: 1 });
  });
});