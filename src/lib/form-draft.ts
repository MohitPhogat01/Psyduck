import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
// Serialize writes and removal, including a rapid Back immediately after typing.
const queues = new Map<string, Promise<unknown>>();
function enqueue(key: string, operation: () => Promise<unknown>) {
  const next = (queues.get(key) || Promise.resolve())
    .catch(() => {})
    .then(operation);
  queues.set(key, next);
  return next;
}
export function useFormDraft<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T,
  base = JSON.stringify(initial),
) {
  const storageKey = `little-place:form-draft:v1:${key}`;
  const [value, setValue] = useState(initial);
  const current = useRef(initial);
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  const initialRef = useRef(initial);
  const validRef = useRef(valid);
  useEffect(() => {
    let mounted = true;
    enqueue(storageKey, () => AsyncStorage.getItem(storageKey))
      .then((raw) => {
        if (!mounted) return;
        if (raw) {
          const draft = JSON.parse(String(raw));
          if (draft.base === base && validRef.current(draft.value)) {
            current.current = draft.value;
            setValue(draft.value);
            setRestored(true);
          }
        }
        setReady(true);
      })
      .catch(() => {
        if (mounted) {
          setError("Your draft could not be opened. Try reopening this form.");
        }
      });
    return () => {
      mounted = false;
    };
  }, [storageKey, base]);
  const change: typeof setValue = (next) => {
    const updated =
      typeof next === "function"
        ? (next as (v: T) => T)(current.current)
        : next;
    current.current = updated;
    setValue(updated);
    if (active.current)
      void enqueue(storageKey, () =>
        AsyncStorage.setItem(
          storageKey,
          JSON.stringify({ base, value: updated }),
        ),
      )
        .then(() => setError(""))
        .catch(() =>
          setError(
            "Draft couldn’t be saved. Keep this form open and try again.",
          ),
        );
  };
  const clear = async () => {
    active.current = false;
    try {
      await enqueue(storageKey, () => AsyncStorage.removeItem(storageKey));
    } catch (e) {
      active.current = true;
      throw e;
    }
    setRestored(false);
  };
  const discard = async () => {
    await clear();
    current.current = initialRef.current;
    setValue(initialRef.current);
    active.current = true;
  };
  return { value, setValue: change, ready, restored, error, clear, discard };
}
