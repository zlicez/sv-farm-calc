import { afterEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { createId } from "../src/lib/utils/createId";

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("local record IDs", () => {
  it("uses native randomUUID when available with its crypto receiver", () => {
    const provider = {
      randomUUID: vi.fn(function (this: unknown) {
        expect(this).toBe(provider);
        return "native-id";
      }),
    };
    vi.stubGlobal("crypto", provider);
    expect(createId()).toBe("native-id");
    expect(provider.randomUUID).toHaveBeenCalledOnce();
  });

  it("uses random bytes and sets the UUID version and variant without randomUUID", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => bytes.fill(255));
    vi.stubGlobal("crypto", { getRandomValues });
    expect(createId()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(getRandomValues).toHaveBeenCalledOnce();
  });

  it("generates distinct UUIDs with only getRandomValues, as on HTTP origins", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
    });
    const ids = Array.from({ length: 1000 }, createId);
    expect(ids.every((id) => UUID_V4.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps IDs distinct without crypto even within one clock tick", () => {
    vi.stubGlobal("crypto", undefined);
    vi.spyOn(Math, "random").mockReturnValue(0);
    vi.spyOn(Date, "now").mockReturnValue(1791806400000);
    const ids = Array.from({ length: 1000 }, createId);
    expect(ids.every((id) => UUID_V4.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
