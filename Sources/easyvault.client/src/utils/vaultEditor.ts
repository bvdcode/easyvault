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
