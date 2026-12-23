import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Keeps the small grey type readable. The numbers are WCAG 2 contrast ratios
// worked out from the colours in app/globals.css, so a later palette tweak
// that drops body-size text under 4.5:1 fails here instead of in production.
const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

function token(name) {
  const match = css.match(new RegExp(`--${name}:\\s*#([0-9a-f]{6})\\s*;`, "i"));
  assert.ok(match, `--${name} must be a six-digit hex colour`);
  return [0, 2, 4].map((at) => Number.parseInt(match[1].slice(at, at + 2), 16));
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const blend = (top, alpha, under) => top.map((value, index) => value * alpha + under[index] * (1 - alpha));

test("muted text on the bone background meets 4.5:1", () => {
  const ratio = contrast(token("muted"), token("bone"));
  assert.ok(ratio >= 4.5, `--muted on --bone is ${ratio.toFixed(2)}:1`);
});

test("--muted is only used where the background is bone", () => {
  // It is too dark for the black sections and far too close to the orange ones.
  const users = [...css.matchAll(/([^{}]+)\{[^{}]*color:\s*var\(--muted\)[^{}]*\}/g)].map((match) => match[1].trim());
  assert.deepEqual(users.sort(), [".project-name p", ".sdcc-footer span", ".sdcc-nav > span", ".site-footer span,\n.site-footer p"].sort());
});

test("route labels on the orange section meet 4.5:1", () => {
  const match = css.match(/\.route-list code \{\s*color:\s*rgba\(17, 17, 15, ([0-9.]+)\);/);
  assert.ok(match, "the route label colour must stay a tint of the ink colour");
  const ratio = contrast(blend(token("ink"), Number(match[1]), token("orange")), token("orange"));
  assert.ok(ratio >= 4.5, `route label on --orange is ${ratio.toFixed(2)}:1`);
});

test("ink on orange and on bone, the two main pairings, meet 4.5:1", () => {
  assert.ok(contrast(token("ink"), token("orange")) >= 4.5);
  assert.ok(contrast(token("ink"), token("bone")) >= 4.5);
});

test("the decorative mark is announced once, as an image", async () => {
  const html = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(html, /className="hero-stamp" role="img" aria-label="Basement Boys mark"/);
});
