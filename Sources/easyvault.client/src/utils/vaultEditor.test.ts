import { describe, expect, it } from "vitest";
import { newApplication, ruleSuggestions, uniqueName, validAddress } from "./vaultEditor";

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
