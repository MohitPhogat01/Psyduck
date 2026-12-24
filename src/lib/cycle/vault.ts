import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";
import {
  AESEncryptionKey,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
} from "expo-crypto";
import { cycleSchema, emptyCycle, type CycleData } from "./model";
export const VAULT_KEY = "psyduck:cycle:v1";
const KEY = "psyduck.cycle.encryption.v1";
export type LockKind = "pin" | "passphrase";
export type VaultSession = {
  changeLock?: (pin: string, data: CycleData) => Promise<void>;
  data: CycleData;
  save: (data: CycleData) => Promise<void>;
  destroy: () => Promise<void>;
};
export async function vaultExists() {
  return (await AsyncStorage.getItem(VAULT_KEY)) !== null;
}
export async function vaultLockKind(): Promise<LockKind> {
  return "pin";
}
export async function deviceLockAvailable() {
  return (
    (await LocalAuthentication.hasHardwareAsync()) &&
    (await LocalAuthentication.isEnrolledAsync())
  );
}
export async function openVault(
  _passphrase: string,
  create = false,
  deviceLock = false,
): Promise<VaultSession> {
  const raw = await AsyncStorage.getItem(VAULT_KEY);
  if (create && raw)
    throw new Error(
      "A private cycle journal already exists. Unlock it instead.",
    );
  if (!create && !raw)
    throw new Error("No cycle journal was found on this device.");
  const envelope = raw ? JSON.parse(raw) : null;
  if (envelope && envelope.version !== 1)
    throw new Error("This cycle journal format is not supported.");
  const auth = envelope ? Boolean(envelope.auth) : deviceLock;
  const options = {
    requireAuthentication: auth,
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    authenticationPrompt: "Unlock your private journal",
  };
  let key: AESEncryptionKey;
  if (create) {
    if (auth && !(await deviceLockAvailable()))
      throw new Error(
        "Set up Face ID or a fingerprint on this phone first, or turn off device authentication.",
      );
    key = await AESEncryptionKey.generate();
    await SecureStore.setItemAsync(KEY, await key.encoded("hex"), options);
  } else {
    const stored = await SecureStore.getItemAsync(KEY, options);
    if (!stored)
      throw new Error(
        "The encryption key is unavailable. It may have changed with your device’s security settings.",
      );
    key = await AESEncryptionKey.import(stored, "hex");
  }
  let data = emptyCycle();
  if (envelope) {
    const plain = await aesDecryptAsync(
      AESSealedData.fromCombined(envelope.ciphertext),
      key,
    );
    data = cycleSchema.parse(
      JSON.parse(new TextDecoder().decode(new Uint8Array(plain))),
    );
  }
  const save = async (next: CycleData) => {
    const sealed = await aesEncryptAsync(
      new TextEncoder().encode(JSON.stringify(cycleSchema.parse(next))),
      key,
    );
    const ciphertext = await sealed.combined("base64");
    await AsyncStorage.setItem(
      VAULT_KEY,
      JSON.stringify({ version: 1, auth, ciphertext }),
    );
  };
  if (create) await save(data);
  return {
    data,
    save,
    destroy: async () => {
      await AsyncStorage.removeItem(VAULT_KEY);
      await SecureStore.deleteItemAsync(KEY);
    },
  };
}

export async function resetVault() {
  await AsyncStorage.removeItem(VAULT_KEY);
  await SecureStore.deleteItemAsync(KEY);
}
