import { createCipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const key = process.env.BLUEPRINT_BUNDLE_KEY?.trim() || "";
if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error("Set BLUEPRINT_BUNDLE_KEY to 32 random bytes in hexadecimal.");
const source = new URL("../products/blueprint/AI-Voice-Realism-Blueprint.zip", import.meta.url);
const zip = readFileSync(source);
const nonce = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), nonce);
const ciphertext = Buffer.concat([cipher.update(zip), cipher.final()]);
const output = new URL("../products/blueprint/blueprint.zip.enc", import.meta.url);
writeFileSync(output, Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]));
