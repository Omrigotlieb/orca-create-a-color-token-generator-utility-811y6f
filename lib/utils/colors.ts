/**
 * Color token generator utility.
 * Generates CSS color tokens from a base color using HSL manipulation.
 */

function validateHex(input: string): string {
  if (!input) {
    throw new Error(`Invalid color: "${input}". Please provide a valid hex color.`);
  }

  if (input.startsWith("rgb")) {
    throw new Error(
      `Invalid color: "${input}". RGB format is not supported. Please use hex format instead (e.g., "#6366f1").`
    );
  }

  if (!input.startsWith("#")) {
    throw new Error(
      `Invalid color: "${input}". Hex color must start with "#".`
    );
  }

  const raw = input.slice(1);

  if (raw.length === 3) {
    const expanded = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
    if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
      throw new Error(`Invalid color: "${input}". Contains invalid hex characters.`);
    }
    return "#" + expanded.toLowerCase();
  }

  if (raw.length === 6) {
    if (!/^[0-9a-fA-F]{6}$/.test(raw)) {
      throw new Error(`Invalid color: "${input}". Contains invalid hex characters.`);
    }
    return "#" + raw.toLowerCase();
  }

  throw new Error(
    `Invalid color: "${input}". Hex color must be 3 or 6 digits (e.g., "#f00" or "#ff0000").`
  );
}

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;

  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }

  const toHex = (v: number): string => {
    const val = Math.round((v + m) * 255);
    const clamped = Math.max(0, Math.min(255, val));
    return clamped.toString(16).padStart(2, "0");
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const SHADE_LIGHTNESS: Record<string, number> = {
  "50": 95,
  "100": 90,
  "200": 80,
  "300": 70,
  "400": 60,
  "500": 50,
  "600": 40,
  "700": 30,
  "800": 20,
  "900": 10,
};

const NAME_KEY = Symbol("scaleName");

/**
 * Generates a shade scale (50–900) from a base hex color.
 */
export function generateColorScale(
  baseColor: string,
  name: string
): Record<string, string> {
  const normalized = validateHex(baseColor);
  const [h, s] = hexToHsl(normalized);

  const scale: Record<string, string> = {};
  for (const [shade, lightness] of Object.entries(SHADE_LIGHTNESS)) {
    scale[shade] = hslToHex(h, s, lightness);
  }

  Object.defineProperty(scale, NAME_KEY, {
    value: name,
    enumerable: false,
    writable: false,
  });

  return scale;
}

/**
 * Converts a color scale record into a CSS custom properties string.
 */
export function toCSSVariables(scale: Record<string, string>): string {
  const shadeOrder = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"];
  const name = (scale as Record<string | symbol, unknown>)[NAME_KEY] as string;

  return shadeOrder
    .map((shade) => `--${name}-${shade}: ${scale[shade]};`)
    .join("\n");
}
