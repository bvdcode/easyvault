import { z } from "zod";
import type { VaultData } from "../types";

export function newApplication(): VaultData {
  return {
    keyId: crypto.randomUUID(),
    appName: "",
    allowedAddresses: [],
    allowedUserAgents: [],
    values: {},
  };
}

export interface PendingSecret {
  key: string;
  value: string;
  hasInput: boolean;
  duplicate: boolean;
  canAdd: boolean;
}

export interface VaultEntryDraft {
  appName: string;
  values: Record<string, string>;
  allowedAddresses: string[];
  allowedUserAgents: string[];
}

export function getPendingSecret(
  rawKey: string,
  rawValue: string,
  values: Record<string, string>,
): PendingSecret {
  const key = rawKey.trim();
  const value = rawValue.trim();
  const duplicate = Object.prototype.hasOwnProperty.call(values, key);

  return {
    key,
    value,
    hasInput: Boolean(rawKey || rawValue),
    duplicate,
    canAdd: Boolean(key && value) && !duplicate,
  };
}

export function canApplyVaultEntry(
  draft: VaultEntryDraft,
  pending: PendingSecret,
  hasPendingRule: boolean,
): boolean {
  return Boolean(draft.appName.trim())
    && !hasPendingRule
    && (pending.hasInput ? pending.canAdd : Object.keys(draft.values).length > 0);
}

export function buildVaultEntry(
  item: VaultData,
  draft: VaultEntryDraft,
  others: VaultData[],
  pending: PendingSecret,
): VaultData {
  const values = Object.entries(draft.values).map(([key, secret]) => [
    key,
    item.values[key] === secret ? secret : secret.trim(),
  ]);

  if (pending.canAdd) {
    values.push([pending.key, pending.value]);
  }

  values.sort(([left], [right]) => left.localeCompare(right));
  return {
    ...item,
    appName: uniqueName(draft.appName.trim(), others),
    values: Object.fromEntries(values),
    allowedAddresses: draft.allowedAddresses,
    allowedUserAgents: draft.allowedUserAgents,
  };
}

export function uniqueName(name: string, others: VaultData[]) {
  const taken = new Set(others.map((app) => app.appName.toLowerCase()));
  let candidate = name;
  let suffix = 2;
  while (taken.has(candidate.toLowerCase())) {
    candidate = `${name} (${suffix++})`;
  }
  return candidate;
}

export type RuleList = "allowedAddresses" | "allowedUserAgents";

const templates = {
  allowedAddresses: [
    { value: "172.17.0.0/16", label: "docker" },
    { value: "127.0.0.1", label: "localhost" },
    { value: "::1", label: "localhost" },
    { value: "192.168.0.0/16", label: "privateNetwork" },
    { value: "172.16.0.0/12", label: "privateNetwork" },
    { value: "10.0.0.0/8", label: "privateNetwork" },
  ],
  allowedUserAgents: [
    { value: "curl/*", label: "curl" },
    { value: "PostmanRuntime/*", label: "postman" },
    { value: "Wget/*", label: "wget" },
    { value: "python-requests/*", label: "python" },
  ],
};

const address = z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()]);

export function validAddress(value: string) {
  if (value.includes("*")) {
    return /^[0-9a-fA-F:.*]+$/.test(value);
  }
  return address.safeParse(value).success;
}

export function ruleSuggestions(
  apps: VaultData[],
  list: RuleList,
  translate: (key: string) => string,
) {
  const sources = new Map<string, string[]>();
  for (const app of apps) {
    for (const rule of new Set(app[list])) {
      if (!rule.trim() || rule.startsWith("This sample allows all ")) {
        continue;
      }
      const names = sources.get(rule) ?? [];
      names.push(app.appName);
      sources.set(rule, names);
    }
  }
  const reused = Array.from(sources, ([value, names]) => ({
    value,
    detail: names.join(", "),
    group: translate("vaultEdit.fromApps"),
  }));
  const popular = templates[list]
    .filter(({ value }) => !sources.has(value))
    .map(({ value, label }) => ({
      value,
      detail: translate(`vaultEdit.templates.${label}`),
      group: translate("vaultEdit.popular"),
    }));
  return [...reused, ...popular];
}
