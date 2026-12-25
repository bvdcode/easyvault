import { afterEach, describe, expect, it, vi } from "vitest";
import { generateSecret } from "./generateSecret";

describe("generateSecret", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates exactly 32 ASCII letters and digits", () => {
    expect(generateSecret()).toMatch(/^[a-zA-Z0-9]{32}$/);
  });

  it("discards the incomplete alphabet at the end of the byte range and refills", () => {
    const first = new Uint8Array(32);
    first.set([0, 25, 26, 51, 52, 61, 247, 248, 255]);
    const random = vi.spyOn(crypto, "getRandomValues")
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(new Uint8Array([1, 2]));

    expect(generateSecret()).toBe("azAZ099" + "a".repeat(23) + "bc");
    expect(random).toHaveBeenCalledTimes(2);
  });
});
