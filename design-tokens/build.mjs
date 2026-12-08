#!/usr/bin/env node
/**
 * Design-token generator — Shnasheel.
 *
 * Reads tokens.json (the single source of truth) and emits platform files:
 *   - Flutter:  mobile/seeker_app/lib/theme/tokens.g.dart
 *               mobile/agent_app/lib/theme/tokens.g.dart   (when it exists)
 *   - Web:      web/seeker/tokens.css, web/dashboard/tokens.css   (when they exist)
 *
 * Zero runtime deps — plain Node. Run:  npm run build   (from design-tokens/)
 * Generated files are marked .g.dart / .css and must NEVER be hand-edited.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const tokens = JSON.parse(readFileSync(resolve(HERE, "tokens.json"), "utf8"));

const HEADER_LINES = [
  "GENERATED FILE — DO NOT EDIT BY HAND.",
  "Source of truth: design-tokens/tokens.json",
  "Regenerate: cd design-tokens && npm run build",
];

// ---- helpers ---------------------------------------------------------------
const camel = (s) => s.replace(/[-_ ]+(.)/g, (_, c) => c.toUpperCase());
const hexToArgb = (hex, opacity = 1) => {
  const h = hex.replace("#", "");
  const a = Math.round(opacity * 255).toString(16).padStart(2, "0").toUpperCase();
  return `0x${a}${h.toUpperCase()}`;
};
const fam = (key) => tokens.font.family[key].value;

// ---- Dart (Flutter) --------------------------------------------------------
function buildDart() {
  const L = [];
  L.push(...HEADER_LINES.map((l) => `// ${l}`), "");
  L.push("import 'dart:ui';", "", "/// Raw design tokens. Consumed by AppTheme; do not use colours/sizes directly in screens.");
  L.push("class Tokens {", "  Tokens._();", "");

  // colours
  L.push("  // ---- colour ----");
  for (const [k, v] of Object.entries(tokens.color)) {
    if (v.comment) L.push(`  /// ${v.comment}`);
    L.push(`  static const Color ${camel(k)} = Color(${hexToArgb(v.value)});`);
  }
  L.push("");

  // spacing
  L.push("  // ---- space ----");
  for (const [k, v] of Object.entries(tokens.space)) {
    const name = /^\d/.test(k) ? "s" + k : "s" + k[0].toUpperCase() + k.slice(1);
    L.push(`  static const double ${name} = ${v.value.toFixed(1)};`);
  }
  L.push("");

  // radius
  L.push("  // ---- radius ----");
  for (const [k, v] of Object.entries(tokens.radius)) {
    L.push(`  static const double radius${k[0].toUpperCase() + k.slice(1)} = ${v.value.toFixed(1)};`);
  }
  L.push("");

  // font families
  L.push("  // ---- font families ----");
  for (const [k, v] of Object.entries(tokens.font.family)) {
    L.push(`  static const String font${k[0].toUpperCase() + k.slice(1)} = ${JSON.stringify(v.value)};`);
  }
  L.push("");

  // type scale — expose size / height / weight per role
  L.push("  // ---- type scale (size, lineHeight, weight, family) ----");
  for (const [k, v] of Object.entries(tokens.font.scale)) {
    const N = k[0].toUpperCase() + k.slice(1);
    L.push(`  static const double fs${N} = ${v.size.toFixed(1)};`);
    L.push(`  static const double lh${N} = ${(v.lineHeight / v.size).toFixed(4)}; // line-height multiple`);
    L.push(`  static const int fw${N} = ${v.weight};`);
    L.push(`  static const String ff${N} = ${JSON.stringify(fam(v.family))};`);
  }
  L.push("");

  // motion
  L.push("  // ---- motion (ms) ----");
  for (const [k, v] of Object.entries(tokens.motion)) {
    L.push(`  static const int motion${k[0].toUpperCase() + k.slice(1)} = ${v.value};`);
  }
  L.push("");

  // elevation as raw shadow params
  L.push("  // ---- elevation ----");
  for (const [k, v] of Object.entries(tokens.elevation)) {
    const N = k[0].toUpperCase() + k.slice(1);
    L.push(`  static const Color shadow${N}Color = Color(${hexToArgb(v.color, v.opacity)});`);
    L.push(`  static const Offset shadow${N}Offset = Offset(${v.x.toFixed(1)}, ${v.y.toFixed(1)});`);
    L.push(`  static const double shadow${N}Blur = ${v.blur.toFixed(1)};`);
  }
  L.push("}", "");
  return L.join("\n");
}

// ---- CSS (Web) -------------------------------------------------------------
function buildCss() {
  const L = [];
  L.push("/*", ...HEADER_LINES.map((l) => ` * ${l}`), " */", "");
  L.push(":root {");
  for (const [k, v] of Object.entries(tokens.color)) L.push(`  --color-${k}: ${v.value};`);
  for (const [k, v] of Object.entries(tokens.space)) L.push(`  --space-${k}: ${v.value}px;`);
  for (const [k, v] of Object.entries(tokens.radius)) L.push(`  --radius-${k}: ${v.value === 9999 ? "9999px" : v.value + "px"};`);
  for (const [k, v] of Object.entries(tokens.font.family)) L.push(`  --font-${k}: "${v.value}";`);
  for (const [k, v] of Object.entries(tokens.font.scale)) {
    L.push(`  --fs-${k}: ${v.size}px;`);
    L.push(`  --lh-${k}: ${v.lineHeight}px;`);
    L.push(`  --fw-${k}: ${v.weight};`);
  }
  for (const [k, v] of Object.entries(tokens.motion)) L.push(`  --motion-${k}: ${v.value}ms;`);
  for (const [k, v] of Object.entries(tokens.elevation)) {
    L.push(`  --shadow-${k}: ${v.x}px ${v.y}px ${v.blur}px rgba(17,32,30,${v.opacity});`);
  }
  L.push("}", "");
  return L.join("\n");
}

// ---- Tailwind v4 @theme (webapp) -----------------------------------------
// Same tokens, named so Tailwind generates utilities (bg-petrol, rounded-m, font-display, shadow-card).
function buildTailwindTheme() {
  const L = [];
  L.push("/*", ...HEADER_LINES.map((l) => ` * ${l}`), " */", "");
  L.push("@theme {");
  for (const [k, v] of Object.entries(tokens.color)) L.push(`  --color-${k}: ${v.value};`);
  for (const [k, v] of Object.entries(tokens.radius)) L.push(`  --radius-${k}: ${v.value === 9999 ? "9999px" : v.value + "px"};`);
  for (const [k, v] of Object.entries(tokens.font.family)) L.push(`  --font-${k}: "${v.value}", system-ui, sans-serif;`);
  for (const [k, v] of Object.entries(tokens.font.scale)) {
    L.push(`  --text-${k}: ${v.size}px;`);
    L.push(`  --text-${k}--line-height: ${v.lineHeight}px;`);
  }
  for (const [k, v] of Object.entries(tokens.elevation)) {
    L.push(`  --shadow-${k}: ${v.x}px ${v.y}px ${v.blur}px rgba(17,32,30,${v.opacity});`);
  }
  for (const [k, v] of Object.entries(tokens.motion)) L.push(`  --duration-${k}: ${v.value}ms;`);
  L.push("}", "");
  return L.join("\n");
}

// ---- write to any target that exists --------------------------------------
function write(path, content) {
  const abs = resolve(ROOT, path);
  if (!existsSync(dirname(abs))) mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
  console.log("  wrote", path);
}

const dart = buildDart();
const css = buildCss();

console.log("Generating design tokens:");
// Flutter targets — write only if the app scaffold exists
// SKIP_MOBILE=1: the web redesign palette (2026-12-08) is not yet approved for the Flutter apps.
if (process.env.SKIP_MOBILE !== "1") {
  for (const app of ["mobile/seeker_app", "mobile/agent_app"]) {
    if (existsSync(resolve(ROOT, app))) write(`${app}/lib/theme/tokens.g.dart`, dart);
  }
}
// Web targets — write only if the app scaffold exists
for (const app of ["web/seeker", "web/dashboard"]) {
  if (existsSync(resolve(ROOT, app))) write(`${app}/src/assets/tokens.css`, css);
}
if (existsSync(resolve(ROOT, "webapp"))) write("webapp/src/app/tokens.g.css", buildTailwindTheme());
console.log("Done.");
