import { describe, expect, it } from "vitest";
import { generateInviteCode, hashInviteCode, normaliseInviteCode } from "../src/lib/invite-code";

describe("invite codes", () => {
  it("look like ATL-XXXX-XXXX-XXXX with no look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode();
      expect(code).toMatch(/^ATL-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
      expect(code.slice(4)).not.toMatch(/[01ILO]/);
    }
  });

  it("are unique in practice", () => {
    const codes = new Set(Array.from({ length: 2000 }, generateInviteCode));
    expect(codes.size).toBe(2000);
  });

  it("match however they're typed", () => {
    const code = "ATL-7KQ4-M9XR-2HDV";
    const hash = hashInviteCode(code);
    for (const typed of ["atl-7kq4-m9xr-2hdv", "ATL 7KQ4 M9XR 2HDV", "7KQ4-M9XR-2HDV", "7kq4m9xr2hdv", "  ATL-7KQ4-M9XR-2HDV.  ", "ATL–7KQ4–M9XR–2HDV"]) {
      expect(hashInviteCode(typed), typed).toBe(hash);
    }
  });

  it("only strips the ATL prefix from a full-length code", () => {
    // A code whose random part itself starts with ATL, typed without the prefix.
    expect(normaliseInviteCode("ATL2-3456-789A")).toBe("ATL23456789A");
    expect(normaliseInviteCode("ATL-ATL2-3456-789A")).toBe("ATL23456789A");
  });

  it("different codes never share a hash", () => {
    expect(hashInviteCode("ATL-7KQ4-M9XR-2HDV")).not.toBe(hashInviteCode("ATL-7KQ4-M9XR-2HDW"));
    expect(hashInviteCode("ATL-7KQ4-M9XR-2HDV")).toMatch(/^[0-9a-f]{64}$/);
  });
});
