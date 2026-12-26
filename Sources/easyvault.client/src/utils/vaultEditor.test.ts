import { describe, expect, it } from "vitest";
import {
  buildVaultEntry,
  canApplyVaultEntry,
  getPendingSecret,
  newApplication,
  ruleSuggestions,
  uniqueName,
  validAddress,
} from "./vaultEditor";

describe("Application editor", () => {
  it("starts each application with empty access lists and no sample secrets", () => {
    const app = newApplication();
    expect(app).toMatchObject({
      appName: "",
      allowedAddresses: [],
      allowedUserAgents: [],
      values: {},
    });
    expect(app.keyId).not.toBe(newApplication().keyId);
  });

  it("preserves the unique naming convention when adding an application", () => {
    const others = ["Mail", "Mail (2)"].map((appName) => ({ ...newApplication(), appName }));
    expect(uniqueName("mail", others)).toBe("mail (3)");
  });

  it("normalizes a pending secret once and rejects empty or duplicate keys", () => {
    const values = { TOKEN: "old" };

    expect(getPendingSecret(" TOKEN ", " value ", values)).toEqual({
      key: "TOKEN",
      value: "value",
      hasInput: true,
      duplicate: true,
      canAdd: false,
    });
    expect(getPendingSecret(" NEW ", " value ", values)).toEqual({
      key: "NEW",
      value: "value",
      hasInput: true,
      duplicate: false,
      canAdd: true,
    });
    expect(getPendingSecret(" ", " ", values).canAdd).toBe(false);
  });

  it("builds a sorted entry while preserving unchanged secret text", () => {
    const item = {
      ...newApplication(),
      appName: "Catalog",
      values: { OLD: "  keep surrounding text  ", CHANGED: "old" },
    };
    const draft = {
      appName: " Catalog ",
      values: { CHANGED: " new ", OLD: "  keep surrounding text  " },
      allowedAddresses: ["10.0.0.0/8"],
      allowedUserAgents: [],
    };

    const entry = buildVaultEntry(
      item,
      draft,
      [{ ...newApplication(), appName: "Catalog" }],
      getPendingSecret(" EXTRA ", " value ", draft.values),
    );

    expect(entry.appName).toBe("Catalog (2)");
    expect(Object.keys(entry.values)).toEqual(["CHANGED", "EXTRA", "OLD"]);
    expect(entry.values).toEqual({
      CHANGED: "new",
      EXTRA: "value",
      OLD: "  keep surrounding text  ",
    });
    expect(entry.allowedAddresses).toEqual(["10.0.0.0/8"]);
  });

  it("requires a complete pending secret only when one was started", () => {
    const draft = {
      appName: "Catalog",
      values: { TOKEN: "value" },
      allowedAddresses: [],
      allowedUserAgents: [],
    };

    expect(canApplyVaultEntry(draft, getPendingSecret("", "", draft.values), false)).toBe(true);
    expect(canApplyVaultEntry(draft, getPendingSecret("NEW", "", draft.values), false)).toBe(false);
    expect(canApplyVaultEntry(draft, getPendingSecret("", "", draft.values), true)).toBe(false);
  });

  it("groups distinct suggestions by source and includes only the requested rule list", () => {
    const apps = ["Mail", "Reports"].map((appName) => ({
      ...newApplication(),
      appName,
      allowedAddresses: ["192.168.2.*", "This sample allows all IPs", "10.0.0.0/8"],
      allowedUserAgents: ["Metrics/*"],
      values: { apiKey: "private" },
    }));
    const options = ruleSuggestions(apps, "allowedAddresses", (key) => key);
    expect(options[0]).toEqual({
      group: "vaultEdit.fromApps",
      value: "192.168.2.*",
      detail: "Mail, Reports",
    });
    expect(options.filter(({ value }) => value === "10.0.0.0/8")).toHaveLength(1);
    expect(options.filter(({ group }) => group === "vaultEdit.fromApps")).toHaveLength(2);
    expect(options).toContainEqual({
      group: "vaultEdit.popular",
      value: "172.16.0.0/12",
      detail: "vaultEdit.templates.privateNetwork",
    });
    expect(ruleSuggestions(apps, "allowedUserAgents", (key) => key)[0].value).toBe("Metrics/*");
  });

  it.each(["127.0.0.1", "192.168.*", "*", "172.16.0.0/12", "::1", "2001:db8::/48"])(
    "accepts %s as an address rule",
    (rule) => expect(validAddress(rule)).toBe(true),
  );

  it.each(["172.16.0.0/33", "::1/129", "172.16.*/12", "999.0.0.1", "curl/*"])(
    "rejects %s as an address rule",
    (rule) => expect(validAddress(rule)).toBe(false),
  );
});
