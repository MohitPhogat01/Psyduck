import { cycleSchema, emptyCycle, type CycleData } from "./model";
export const VAULT_KEY = "psyduck:cycle:v1";
export type LockKind = "pin" | "passphrase";
export type VaultSession = {
  changeLock?: (pin: string, data: CycleData) => Promise<void>;
  data: CycleData;
  save: (data: CycleData) => Promise<void>;
  destroy: () => Promise<void>;
};
const bytesTo64 = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
const from64 = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
export async function vaultExists() {
  return localStorage.getItem(VAULT_KEY) !== null;
}
export async function vaultLockKind(): Promise<LockKind> {
  const raw = localStorage.getItem(VAULT_KEY);
  return raw && JSON.parse(raw).lockKind !== "pin" ? "passphrase" : "pin";
}
function validatePin(pin: string) {
  if (!/^\d{4}$/.test(pin))
    throw new Error("Enter exactly four digits for your PIN.");
}
async function derive(secret: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function deviceLockAvailable() {
  return false;
}
export async function openVault(
  passphrase: string,
  create = false,
  _deviceLock = false,
): Promise<VaultSession> {
  if (!globalThis.crypto?.subtle)
    throw new Error(
      "Private tracking needs a secure browser connection (HTTPS or localhost).",
    );
  const raw = localStorage.getItem(VAULT_KEY);
  if (create && raw)
    throw new Error(
      "A private cycle journal already exists. Unlock it instead.",
    );
  if (!create && !raw)
    throw new Error("No cycle journal was found on this browser.");
  if (create) validatePin(passphrase);
  const envelope = raw ? JSON.parse(raw) : null;
  if (envelope && (envelope.version !== 1 || envelope.iterations !== 600000))
    throw new Error("This cycle journal format is not supported.");
  let lockKind: LockKind = envelope
    ? envelope.lockKind === "pin"
      ? "pin"
      : "passphrase"
    : "pin";
  let salt = envelope
    ? from64(envelope.salt)
    : crypto.getRandomValues(new Uint8Array(16));
  let key = await derive(passphrase, salt);
  let data = emptyCycle();
  if (envelope) {
    try {
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: from64(envelope.iv) },
        key,
        from64(envelope.ciphertext),
      );
      data = cycleSchema.parse(JSON.parse(new TextDecoder().decode(plain)));
    } catch {
      throw new Error(
        `Couldn’t unlock this journal. Check your ${lockKind === "pin" ? "PIN" : "passphrase"}. Your saved data has not changed.`,
      );
    }
  }
  const persist = async (
    next: CycleData,
    nextKey: CryptoKey,
    nextSalt: Uint8Array<ArrayBuffer>,
    nextKind: LockKind,
  ) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      nextKey,
      new TextEncoder().encode(JSON.stringify(cycleSchema.parse(next))),
    );
    localStorage.setItem(
      VAULT_KEY,
      JSON.stringify({
        version: 1,
        iterations: 600000,
        salt: bytesTo64(nextSalt),
        lockKind: nextKind,
        iv: bytesTo64(iv),
        ciphertext: bytesTo64(new Uint8Array(ciphertext)),
      }),
    );
  };
  const save = (next: CycleData) => persist(next, key, salt, lockKind);
  if (create) await save(data);
  return {
    data,
    save,
    changeLock: async (secret, next) => {
      validatePin(secret);
      const nextSalt = crypto.getRandomValues(new Uint8Array(16));
      const nextKey = await derive(secret, nextSalt);
      // Keep the old key usable if encrypting or writing the new envelope fails.
      await persist(next, nextKey, nextSalt, "pin");
      key = nextKey;
      salt = nextSalt;
      lockKind = "pin";
    },
    destroy: async () => {
      localStorage.removeItem(VAULT_KEY);
    },
  };
}

export async function resetVault() {
  localStorage.removeItem(VAULT_KEY);
}
