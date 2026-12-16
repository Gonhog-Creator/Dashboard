# Aether — Command Center visual system

Design name: **Aether** (working name; the product remains Command Center).
North star: Garmin Forerunner 170 startup — near-black canvas, concentrated blue luminosity,
soft optical falloff, precise geometry, restrained motion — with Linear-grade information density.

## Tokens

All values are CSS custom properties in `src/app/globals.css` (`.dark` scope; light `:root` untouched).

| Token | Value | Usage |
|---|---|---|
| `--background` | `#030508` | App canvas, near black |
| `--foreground` | `#EAF3FF` | Primary text, cool white |
| `--card` | `#080E18` | Matte panel base |
| `--popover` | `#101925` | Elevated surfaces (dialogs, palette) |
| `--primary` | `#008CFF` | Action/selection/focus only — not decoration |
| `--ring` | `#61D5FF` | Focus rings, nav indicator |
| `--accent` | `#0C2037` | Hover/active wash |
| `--muted-foreground` | `#8B9BB1` | Metadata, secondary text (~6.5–7:1 on card) |
| `--destructive` | `#FF737D` | Semantic red only |
| `--border` | `rgba(139,173,214,0.13)` | Hairline panel borders |
| `--chart-1..5` | ice/periwinkle/mint/amber/lilac | Shared chart series palette |
| `--aether-*` | cobalt/ice/success/warning/danger/info | Semantic accent scale |

Sidebar tokens mirror the above with `--sidebar` `#060A11`.
Financial gain/loss, health/status, and domain colors (CoC, calendar event
colors, contribution levels, astro imagery) intentionally keep their
semantic hues — the system tints chrome, not data.

## Typography

Geist Sans/Geist Mono via `next/font` (`--font-geist-sans` — fixed self-reference).
Utilities in `globals.css`:

- `aether-page-title` — 26px/600, tracking −0.035em; route `<h1>`s
- `aether-section-heading` — 16px/600
- `aether-metric` — 32px/550, tabular-nums; stat values
- `aether-eyebrow` — 11px uppercase 0.08em; sparse section eyebrows only
- Mono font reserved for timestamps, code, identifiers

## Effects (glow budget)

One ambient light per viewport: `aether-canvas` on `<body>` — radial cobalt
falloff (900×520px ellipse, anchored above the fold, `fixed` attachment).

Panel recipe (`aether-panel`):

```
background: linear-gradient(155deg, rgba(24,55,91,.18), transparent 52%), var(--card)
border: 1px solid var(--border)
shadow: inset 0 1px 0 rgba(200,225,255,.035), 0 8px 24px rgba(0,0,0,.18)
```

Optional 1px top-edge highlight (`aether-edge`) — featured/keyboard-focused
panels only, decorative, `pointer-events:none`.

Status dots use at most 6px restrained glow (`aether-dot` / notification
badge). No pulsing idle animations, no neon outlines, no text glow, no
backdrop-filter scrims (dialog scrim is opaque `black/55`; Science overlay
panel is opaque, no blur over the WebGL canvas).

## Motion

Fast 120ms / normal 180ms / panel 240ms, ease `cubic-bezier(.2,.8,.2,1)`.
Animate opacity/transform only. `prefers-reduced-motion` globally collapses
decorative animation to near-zero while preserving functional feedback.

## Widgets / panels

`Widget` supports `variant`: `standard`, `dense` (12px padding), `featured`
(edge highlight), `interactive` (hover affordance). Contract unchanged.

## Verification harness

`.aether/` contains dev-only Playwright scripts (`check-overflow.cjs`,
`check-states.cjs`) and before/after screenshots. Not shipped, excluded from lint.
