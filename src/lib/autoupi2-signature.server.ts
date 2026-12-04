import { createHmac, timingSafeEqual } from "node:crypto";

export function validAutoUpi2Signature(raw: string, signature: string, secret: string, now = Date.now()) {
  const fields = Object.fromEntries(signature.split(",").map((part) => part.trim().split("=")));
  const timestamp = Number(fields.t);
  if (!/^\d+$/.test(fields.t ?? "") || !Number.isFinite(timestamp) || Math.abs(now / 1000 - timestamp) > 300 || !/^[a-f0-9]{64}$/i.test(fields.v1 ?? "")) return false;
  const expected = createHmac("sha256", secret).update(`${fields.t}.${raw}`).digest();
  const provided = Buffer.from(fields.v1, "hex");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}