import { expect, test } from "bun:test";
import { normalizeReason } from "./pan-providers.server";

test("shows the requested message for the unmasked verification response", () => {
  expect(normalizeReason("aadhaar-to-pan-unmasked verification successful")).toBe(
    "PAN is not linked with this Aadhaar",
  );
});
