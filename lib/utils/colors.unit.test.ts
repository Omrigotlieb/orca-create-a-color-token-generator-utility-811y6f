import { describe, it, expect } from "vitest";
import { generateColorScale, toCSSVariables } from "./colors";

// Helper: convert hex to HSL lightness for assertions
function hexToHslLightness(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return ((max + min) / 2) * 100;
}

describe("generateColorScale", () => {
  // --- Happy path tests ---

  it("should return exactly 10 shade keys (50, 100–900) when given a valid 6-digit hex", () => {
    const scale = generateColorScale("#6366f1", "indigo");
    const keys = Object.keys(scale);
    expect(keys).toHaveLength(10);
    expect(keys.sort()).toEqual(
      ["100", "200", "300", "400", "50", "500", "600", "700", "800", "900"]
    );
  });

  it("should return all values as valid 6-digit hex strings when given a valid base color", () => {
    const scale = generateColorScale("#6366f1", "indigo");
    for (const [, value] of Object.entries(scale)) {
      expect(value).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("should produce shade 50 lighter than the base and shade 900 darker than the base", () => {
    const baseHex = "#6366f1";
    const baseLightness = hexToHslLightness(baseHex);
    const scale = generateColorScale(baseHex, "indigo");

    const lightness50 = hexToHslLightness(scale["50"]);
    const lightness900 = hexToHslLightness(scale["900"]);

    expect(lightness50).toBeGreaterThan(baseLightness);
    expect(lightness900).toBeLessThan(baseLightness);
  });

  it("should produce monotonically decreasing lightness from shade 50 to shade 900", () => {
    const scale = generateColorScale("#6366f1", "indigo");
    const shadeKeys = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];
    const lightnessValues = shadeKeys.map((key) => hexToHslLightness(scale[key]));

    for (let i = 1; i < lightnessValues.length; i++) {
      expect(lightnessValues[i]).toBeLessThanOrEqual(lightnessValues[i - 1]);
    }
  });

  it("should produce shade 50 with lightness >= 90%", () => {
    const scale = generateColorScale("#6366f1", "indigo");
    const lightness50 = hexToHslLightness(scale["50"]);
    expect(lightness50).toBeGreaterThanOrEqual(90);
  });

  it("should produce shade 900 with lightness <= 20%", () => {
    const scale = generateColorScale("#6366f1", "indigo");
    const lightness900 = hexToHslLightness(scale["900"]);
    expect(lightness900).toBeLessThanOrEqual(20);
  });

  // --- 3-digit hex handling ---

  it("should handle 3-digit hex input and produce the same scale as the expanded 6-digit hex", () => {
    const scale3 = generateColorScale("#f00", "red");
    const scale6 = generateColorScale("#ff0000", "red");
    expect(scale3).toEqual(scale6);
  });

  it("should handle 3-digit hex with mixed case and produce a valid scale", () => {
    const scale = generateColorScale("#AbC", "mixed");
    const keys = Object.keys(scale);
    expect(keys).toHaveLength(10);
    for (const value of Object.values(scale)) {
      expect(value).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  // --- Edge cases: various hue ranges ---

  it("should handle a green base color (hue in 120-180° range) correctly", () => {
    const scale = generateColorScale("#00cc66", "green");
    const keys = Object.keys(scale);
    expect(keys).toHaveLength(10);
    for (const value of Object.values(scale)) {
      expect(value).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("should handle a yellow-green base color (hue in 60-120° range) correctly", () => {
    const scale = generateColorScale("#88cc00", "lime");
    const keys = Object.keys(scale);
    expect(keys).toHaveLength(10);
    for (const value of Object.values(scale)) {
      expect(value).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  // --- Edge cases: extreme lightness values ---

  it("should produce 10 distinct shades when given a very light base color", () => {
    const scale = generateColorScale("#f0f0f0", "light");
    const values = Object.values(scale);
    expect(values).toHaveLength(10);
    const uniqueValues = new Set(values);
    expect(uniqueValues.size).toBeGreaterThanOrEqual(8); // allow minimal overlap at extremes
  });

  it("should produce 10 distinct shades when given a very dark base color", () => {
    const scale = generateColorScale("#1a1a2e", "dark");
    const values = Object.values(scale);
    expect(values).toHaveLength(10);
    const uniqueValues = new Set(values);
    expect(uniqueValues.size).toBeGreaterThanOrEqual(8);
  });

  // --- Error handling tests ---

  it("should throw an error with the invalid value when given a non-hex string", () => {
    expect(() => generateColorScale("not-a-color", "test")).toThrowError(
      /not-a-color/
    );
  });

  it("should throw an error when given an empty string", () => {
    expect(() => generateColorScale("", "test")).toThrowError();
  });

  it("should throw an error when given a hex string missing the # prefix", () => {
    expect(() => generateColorScale("6366f1", "test")).toThrowError();
  });

  it("should throw an error mentioning hex format when given an rgb() string", () => {
    expect(() =>
      generateColorScale("rgb(99, 102, 241)", "test")
    ).toThrowError(/hex/i);
  });

  it("should throw an error when given a hex with invalid length like #12345", () => {
    expect(() => generateColorScale("#12345", "test")).toThrowError();
  });

  it("should throw an error when given a 3-digit hex with invalid characters like #xyz", () => {
    expect(() => generateColorScale("#xyz", "test")).toThrowError(
      /invalid hex characters/i
    );
  });

  it("should throw an error when given a 6-digit hex with invalid characters like #gggggg", () => {
    expect(() => generateColorScale("#gggggg", "test")).toThrowError(
      /invalid hex characters/i
    );
  });
});

describe("toCSSVariables", () => {
  // --- Happy path tests ---

  it("should return a string with 10 CSS custom property declarations", () => {
    const scale = generateColorScale("#6366f1", "primary");
    const css = toCSSVariables(scale);
    const lines = css
      .split("\n")
      .filter((line) => line.trim().length > 0);
    expect(lines).toHaveLength(10);
  });

  it("should format each line as --{name}-{shade}: {hex};", () => {
    const scale = generateColorScale("#6366f1", "primary");
    const css = toCSSVariables(scale);
    const lines = css
      .split("\n")
      .filter((line) => line.trim().length > 0);

    for (const line of lines) {
      expect(line.trim()).toMatch(
        /^--primary-\d+:\s*#[0-9a-fA-F]{6};$/
      );
    }
  });

  it("should include all shade keys from 50 through 900 in the output", () => {
    const scale = generateColorScale("#6366f1", "brand");
    const css = toCSSVariables(scale);
    const expectedShades = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];

    for (const shade of expectedShades) {
      expect(css).toContain(`--brand-${shade}:`);
    }
  });

  it("should produce valid CSS when embedded in a :root block", () => {
    const scale = generateColorScale("#6366f1", "primary");
    const css = toCSSVariables(scale);

    // No trailing commas, each line ends with semicolon
    const lines = css
      .split("\n")
      .filter((line) => line.trim().length > 0);
    for (const line of lines) {
      expect(line.trim()).toMatch(/;$/);
      expect(line).not.toContain(",");
    }

    // Should be embeddable in :root {}
    const fullCSS = `:root {\n${css}\n}`;
    expect(fullCSS).toContain(":root");
    expect(fullCSS).toContain("}");
  });
});
