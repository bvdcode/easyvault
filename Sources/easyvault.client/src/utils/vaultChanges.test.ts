import { describe, expect, it } from "vitest";
import type { VaultData } from "../types";
import { vaultChanges } from "./vaultChanges";

const app: VaultData = {
  keyId: "188f5436-719e-4e3e-995c-adbf249af633",
  appName: "Catalog",
  values: { SAME: "first", OLD: "second", TOKEN: "third" },
  allowedAddresses: ["10.0.0.0/8", "127.0.0.1"],
  allowedUserAgents: ["test"],
};

describe("vaultChanges", () => {
  it("reports only key names and changed access categories after a rename", () => {
    const updated = {
      ...app,
      appName: "Products",
      values: { SAME: "first", TOKEN: "new", EXTRA: "fourth" },
      allowedAddresses: [],
      allowedUserAgents: ["other"],
    };

    expect(vaultChanges([app], [updated])).toEqual([{
      name: "Products",
      changes: [
        { kind: "renamed", from: "Catalog" },
        { kind: "keysAdded", keys: ["EXTRA"] },
        { kind: "keysChanged", keys: ["TOKEN"] },
        { kind: "keysRemoved", keys: ["OLD"] },
        { kind: "addressesChanged" },
        { kind: "agentsChanged" },
      ],
    }]);
  });

  it("distinguishes deletion and recreation under the same name without exposing IDs", () => {
    expect(vaultChanges([app], [{ ...app, keyId: "new" }])).toEqual([
      { name: app.appName, changes: [{ kind: "appAdded" }] },
      { name: app.appName, changes: [{ kind: "appRemoved" }] },
    ]);
  });

  it("ignores ordering and equivalent GUID casing", () => {
    const second = { ...app, keyId: "second" };
    const reordered = {
      ...app,
      keyId: app.keyId.toUpperCase(),
      values: { TOKEN: "third", OLD: "second", SAME: "first" },
      allowedAddresses: [...app.allowedAddresses].reverse(),
    };
    expect(vaultChanges([app, second], [second, reordered])).toEqual([]);
  });

  it("treats inherited property names and empty values as ordinary keys", () => {
    expect(vaultChanges([{ ...app, values: {} }], [{ ...app, values: { constructor: "" } }]))
      .toEqual([{ name: app.appName, changes: [{ kind: "keysAdded", keys: ["constructor"] }] }]);
  });
});
