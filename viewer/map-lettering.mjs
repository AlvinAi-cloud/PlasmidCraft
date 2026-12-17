// Tight map text follows a circle in the editor. Word and some graphics
// importers discard SVG textPath. Bake the same curve into ordinary paths
// for export, keeping each name together as one selectable vector object.
import { units, letters, kerning } from "./vendor/map-letters.mjs";

const rounded = n => Math.round(n * 1000) / 1000;
const normalized = name => String(name).normalize("NFC").replace(/[ \n\t\r]+/g, " ").trim();

function measure(name, visit) {
  let previous = "", advance = 0;
  for (const char of name) {
    const glyph = letters[char];
    if (!glyph) return null;
    advance += kerning[previous + char] || 0;
    if (visit && glyph[1]) visit(glyph, advance + glyph[0] / 2);
    advance += glyph[0];
    previous = char;
  }
  return advance;
}

export function curvedLabelWidth(name, size) {
  const width = measure(normalized(name));
  return width === null ? null : width * size / units;
}

// Position each glyph by its midpoint so spacing follows the baseline. Rotate
// its absolute control points too, avoiding linked definitions and font files.
export function curvedLabelPath(name, size, radius, angle) {
  const text = normalized(name);
  const width = measure(text);
  if (width === null) return null;
  const scale = size / units;
  const direction = Math.sin(angle) > 0 ? -1 : 1;
  const paths = [];
  measure(text, ([advance, outline], midpoint) => {
    const a = angle + direction * (midpoint - width / 2) * scale / radius;
    const cos = Math.cos(a), sin = Math.sin(a);
    paths.push(outline.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => {
      const along = (Number(x) - advance / 2) * scale * direction;
      const radial = radius + Number(y) * scale * direction;
      return rounded(radial * cos - along * sin) + " " + rounded(radial * sin + along * cos);
    }));
  });
  return paths.join("");
}
