import { Entry } from "./model";

export type EntryChange = { before?: Entry; after?: Entry; index: number };
const same = (a: Entry | undefined, b: Entry | undefined) =>
  JSON.stringify(a) === JSON.stringify(b);

export function entryChanges(before: Entry[], after: Entry[]): EntryChange[] {
  const previous = new Map(before.map((entry) => [entry.id, entry]));
  const indices = new Map(before.map((entry, index) => [entry.id, index]));
  const next = new Map(after.map((entry) => [entry.id, entry]));
  return [...new Set([...previous.keys(), ...next.keys()])]
    .filter((id) => !same(previous.get(id), next.get(id)))
    .map((id) => ({
      before: previous.get(id),
      after: next.get(id),
      index: indices.get(id) ?? -1,
    }));
}

export function canUndoEntries(current: Entry[], changes: EntryChange[]) {
  const byId = new Map(current.map((e) => [e.id, e]));
  return changes.every((change) =>
    same(byId.get((change.after?.id ?? change.before?.id)!), change.after),
  );
}

// Revert only this action. Later edits to affected entries take precedence.
// Treat a recurring task and its generated occurrence as one transaction.
export function undoEntries(current: Entry[], changes: EntryChange[]) {
  if (!canUndoEntries(current, changes)) return current;
  let result = [...current];
  for (const { before, after, index } of changes) {
    if (!before) result = result.filter((e) => e.id !== after?.id);
    else if (!after)
      result.splice(Math.max(0, Math.min(index, result.length)), 0, before);
    else result = result.map((e) => (e.id === before.id ? before : e));
  }
  return result;
}
