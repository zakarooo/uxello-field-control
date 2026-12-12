import { describe, expect, it } from "vitest";
import { assertDemoSeedAllowed } from "../../scripts/seed-guard";

describe("garde-fou du seed DEMO", () => {
  it("refuse la production explicite", () => {
    expect(() =>
      assertDemoSeedAllowed("production", "postgresql://user:pass@localhost:5432/db"),
    ).toThrow(/production/);
  });

  it("refuse Neon sans APP_ENV=demo", () => {
    expect(() =>
      assertDemoSeedAllowed(undefined, "postgresql://user:pass@ep-x.neon.tech/db"),
    ).toThrow(/APP_ENV=demo/);
  });

  it("accepte une branche Neon explicitement DEMO", () => {
    expect(() =>
      assertDemoSeedAllowed("demo", "postgresql://user:pass@ep-x.neon.tech/db"),
    ).not.toThrow();
  });

  it("accepte une base locale en développement", () => {
    expect(() =>
      assertDemoSeedAllowed("dev", "postgresql://user:pass@localhost:55432/db"),
    ).not.toThrow();
  });

  it("accepte une base de test locale", () => {
    expect(() =>
      assertDemoSeedAllowed("test", "postgresql://user:pass@localhost:55432/db"),
    ).not.toThrow();
  });
});
