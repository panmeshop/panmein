import { expect, test } from "bun:test";
import { initializeAdminPage } from "./admin-initialization";

test("settings failure never denies a verified admin", async () => {
  const access = [];
  const errors = [];
  await initializeAdminPage({ check: async () => ({ isAdmin: true }), onAccess: value => access.push(value), load: async () => { throw new Error("settings unavailable"); }, onError: error => errors.push(error.message) });
  expect(access).toEqual([true]);
  expect(errors).toEqual(["settings unavailable"]);
});

test("an explicit non-admin check denies access without loading admin data", async () => {
  const access = [];
  let loaded = false;
  await initializeAdminPage({ check: async () => ({ isAdmin: false }), onAccess: value => access.push(value), load: async () => { loaded = true; }, onError: error => { throw error; } });
  expect(access).toEqual([false]);
  expect(loaded).toBe(false);
});

test("a failed access request is not treated as a non-admin result", async () => {
  const access = [];
  const errors = [];
  await initializeAdminPage({ check: async () => { throw new Error("network unavailable"); }, onAccess: value => access.push(value), load: async () => { throw new Error("should not load"); }, onError: error => errors.push(error.message) });
  expect(access).toEqual([]);
  expect(errors).toEqual(["network unavailable"]);
});