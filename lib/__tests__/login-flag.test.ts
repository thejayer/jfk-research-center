import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isLoginGateEnabled } from "../login-flag";

describe("login gate flag", () => {
  it("reads the flag with bracket access so Next cannot inline it at build", () => {
    const src = readFileSync(
      new URL("../login-flag.ts", import.meta.url),
      "utf8",
    );
    expect(src).toContain('env["JFK_LOGIN_GATE_ENABLED"]');
    expect(src).not.toMatch(/process\.env\.JFK_LOGIN_GATE_ENABLED/);
  });

  it("defaults off unless JFK_LOGIN_GATE_ENABLED is the string true", () => {
    expect(isLoginGateEnabled({})).toBe(false);
    expect(isLoginGateEnabled({ JFK_LOGIN_GATE_ENABLED: "1" })).toBe(false);
    expect(isLoginGateEnabled({ JFK_LOGIN_GATE_ENABLED: "TRUE" })).toBe(
      false,
    );
    expect(isLoginGateEnabled({ JFK_LOGIN_GATE_ENABLED: "true " })).toBe(
      false,
    );
    expect(isLoginGateEnabled({ JFK_LOGIN_GATE_ENABLED: "true" })).toBe(
      true,
    );
  });
});
