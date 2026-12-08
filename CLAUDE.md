# Shnasheel (شناشيل) — project instructions

## UI / UX
Use the `ui-ux-pro-max` skill first for UI/UX work (per the global rule), BUT it must
respect our locked design system — do **not** let it regenerate our visual identity.

- **Single source of truth for visuals:** `design-tokens/tokens.json`
  (→ generates `tokens.g.dart` for Flutter and `tokens.css` for Vue).
  Never hardcode a color/size in a screen — always reference a generated token.
- Use the skill for **patterns, component structure, UX guidelines, and polish** —
  not for picking new colors/fonts that override our tokens.

### Hard visual rules (see MEMORY.md §4 for the full list)
- Brass `#B98A2E` = **verification only**. Never CTAs, promos, or headers.
- One accent + one radius + one theme (petrol + brass).
- Arabic-first, full **RTL**; Arabic body text ≥ 15px; numbers/prices/phones LTR.
- Always build empty / loading / error states; motion must be motivated.

See `MEMORY.md` for confirmed decisions and the build log.
