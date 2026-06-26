// API-key vault with at-rest encryption.
// Uses AES-256-GCM. Keys are derived from VAULT_MASTER_KEY (must be at least
// 32 chars) — recoverable by anyone with that env var, so treat it as a
// production secret.

import crypto from "crypto";

const ALGO = "aes-256-gcm";

function masterKey(): Buffer {
  const raw = process.env.VAULT_MASTER_KEY;
  if (!raw || raw.length < 32) {
    throw new Error("VAULT_MASTER_KEY must be set and at least 32 chars long.");
  }
  // Derive a 32-byte key deterministically from the user secret.
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, masterKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Serialize: base64(iv) . base64(tag) . base64(ciphertext)
  return [iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(".");
}

export function decryptSecret(envelope: string): string {
  const [ivB64, tagB64, ctB64] = envelope.split(".");
  if (!ivB64 || !tagB64 || !ctB64) throw new Error("Malformed vault envelope.");
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const ct = Buffer.from(ctB64, "base64");
  const decipher = crypto.createDecipheriv(ALGO, masterKey(), iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(ct), decipher.final()]);
  return dec.toString("utf8");
}

/** Convenience: redact a secret for logging. Never log the plain key. */
export function redact(secret: string | undefined | null): string {
  if (!secret) return "(unset)";
  if (secret.length <= 8) return "•••";
  return secret.slice(0, 3) + "…" + secret.slice(-3);
}
