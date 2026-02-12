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

describe("Color Token Generator — Integration", () => {
  it("should generate a scale and convert it to CSS variables end-to-end", () => {
    const scale = generateColorScale("#6366f1", "primary");
    const css = toCSSVariables(scale);

    // The CSS string should contain all 10 shades with proper naming
    const shades = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];
    for (const shade of shades) {
      const pattern = new RegExp(`--primary-${shade}:\\s*#[0-9a-fA-F]{6};`);
      expect(css).toMatch(pattern);
    }
  });

  it("should produce consistent results across multiple invocations with the same input", () => {
    const scale1 = generateColorScale("#3b82f6", "blue");
    const scale2 = generateColorScale("#3b82f6", "blue");
    expect(scale1).toEqual(scale2);

    const css1 = toCSSVariables(scale1);
    const css2 = toCSSVariables(scale2);
    expect(css1).toBe(css2);
  });

  it("should generate distinct palettes for different base colors with the same name", () => {
    const redScale = generateColorScale("#ef4444", "color");
    const blueScale = generateColorScale("#3b82f6", "color");

    // Scales should be different
    expect(redScale).not.toEqual(blueScale);

    // But both should still produce valid CSS
    const redCSS = toCSSVariables(redScale);
    const blueCSS = toCSSVariables(blueScale);

    const lines1 = redCSS.split("\n").filter((l) => l.trim().length > 0);
    const lines2 = blueCSS.split("\n").filter((l) => l.trim().length > 0);
    expect(lines1).toHaveLength(10);
    expect(lines2).toHaveLength(10);
  });

  it("should generate multiple named palettes that can be combined into a single CSS block", () => {
    const primary = generateColorScale("#6366f1", "primary");
    const secondary = generateColorScale("#ec4899", "secondary");
    const neutral = generateColorScale("#6b7280", "neutral");

    const combined = [
      toCSSVariables(primary),
      toCSSVariables(secondary),
      toCSSVariables(neutral),
    ].join("\n");

    const fullCSS = `:root {\n${combined}\n}`;

    // Should contain all three palettes
    expect(fullCSS).toContain("--primary-500:");
    expect(fullCSS).toContain("--secondary-500:");
    expect(fullCSS).toContain("--neutral-500:");

    // Total of 30 declarations (10 per palette)
    const declarations = combined
      .split("\n")
      .filter((line) => line.trim().startsWith("--"));
    expect(declarations).toHaveLength(30);
  });

  it("should preserve hue identity across the entire scale (hue shift stays within 10 degrees)", () => {
    const baseHex = "#6366f1";
    const scale = generateColorScale(baseHex, "indigo");

    // Extract hue from base
    function hexToHue(hex: string): number {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      if (delta === 0) return 0;
      let h = 0;
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
      return h;
    }

    const baseHue = hexToHue(baseHex);

    for (const [, hex] of Object.entries(scale)) {
      const shadeHue = hexToHue(hex);
      // Allow achromatic shades (very light/dark) to have any hue
      const lightness = hexToHslLightness(hex);
      if (lightness > 5 && lightness < 95) {
        const hueDiff = Math.abs(shadeHue - baseHue);
        const wrappedDiff = Math.min(hueDiff, 360 - hueDiff);
        expect(wrappedDiff).toBeLessThanOrEqual(10);
      }
    }
  });

  it("should work with the full pipeline: 3-digit hex → scale → CSS variables", () => {
    const scale = generateColorScale("#f0a", "pink");
    const css = toCSSVariables(scale);

    // Verify the pipeline produced valid output
    const lines = css.split("\n").filter((l) => l.trim().length > 0);
    expect(lines).toHaveLength(10);

    for (const line of lines) {
      expect(line.trim()).toMatch(/^--pink-\d+:\s*#[0-9a-fA-F]{6};$/);
    }

    // Verify lightness ordering is preserved
    const shadeKeys = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];
    const lightnessValues = shadeKeys.map((key) => hexToHslLightness(scale[key]));
    for (let i = 1; i < lightnessValues.length; i++) {
      expect(lightnessValues[i]).toBeLessThanOrEqual(lightnessValues[i - 1]);
    }
  });
});
