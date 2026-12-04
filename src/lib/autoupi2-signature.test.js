import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { validAutoUpi2Signature } from "./autoupi2-signature.server";

// Public test fixture only, not a merchant credential.
const fixtureKey = "unit-test-fixture";
const raw = '{"event":"payment.paid","order_id":"ORD123"}';
const now = 1800000000000;
const t = String(now / 1000);
const signature = `t=${t},v1=${createHmac("sha256", fixtureKey).update(`${t}.${raw}`).digest("hex")}`;
test("only a signed, unmodified webhook passes", () => {
  expect(validAutoUpi2Signature(raw, signature, fixtureKey, now)).toBe(true);
  expect(validAutoUpi2Signature(raw + " ", signature, fixtureKey, now)).toBe(false);
  expect(validAutoUpi2Signature(raw, "", fixtureKey, now)).toBe(false);
});
test("replayed callbacks outside five minutes are rejected", () => {
  expect(validAutoUpi2Signature(raw, signature, fixtureKey, now + 301000)).toBe(false);
});