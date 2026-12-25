import type { VaultData } from "../types";

type Change =
  | { kind: "appAdded" | "appRemoved" | "addressesChanged" | "agentsChanged" }
  | { kind: "renamed"; from: string }
  | { kind: "keysAdded" | "keysChanged" | "keysRemoved"; keys: string[] };

interface AppChanges {
  name: string;
  changes: Change[];
}

function sameRules(before: string[], after: string[]) {
  const previous = new Set(before);
  return previous.size === new Set(after).size && after.every((rule) => previous.has(rule));
}

function compareApp(before: VaultData, after: VaultData): Change[] {
  const changes: Change[] = [];
  if (before.appName !== after.appName) {
    changes.push({ kind: "renamed", from: before.appName });
  }

  const previous = new Set(Object.keys(before.values));
  const current = new Set(Object.keys(after.values));
  const added = [...current].filter((key) => !previous.has(key));
  const changed = [...current].filter((key) =>
    previous.has(key) && before.values[key] !== after.values[key],
  );
  const removed = [...previous].filter((key) => !current.has(key));
  if (added.length) {
    changes.push({ kind: "keysAdded", keys: added });
  }
  if (changed.length) {
    changes.push({ kind: "keysChanged", keys: changed });
  }
  if (removed.length) {
    changes.push({ kind: "keysRemoved", keys: removed });
  }

  if (!sameRules(before.allowedAddresses, after.allowedAddresses)) {
    changes.push({ kind: "addressesChanged" });
  }
  if (!sameRules(before.allowedUserAgents, after.allowedUserAgents)) {
    changes.push({ kind: "agentsChanged" });
  }
  return changes;
}

export function vaultChanges(before: VaultData[], after: VaultData[]): AppChanges[] {
  const previous = new Map(before.map((app) => [app.keyId.toLowerCase(), app]));
  const result: AppChanges[] = [];
  for (const app of after) {
    const id = app.keyId.toLowerCase();
    const original = previous.get(id);
    if (!original) {
      result.push({ name: app.appName, changes: [{ kind: "appAdded" }] });
      continue;
    }

    previous.delete(id);
    const changes = compareApp(original, app);
    if (changes.length) {
      result.push({ name: app.appName, changes });
    }
  }
  for (const app of previous.values()) {
    result.push({ name: app.appName, changes: [{ kind: "appRemoved" }] });
  }
  return result;
}
