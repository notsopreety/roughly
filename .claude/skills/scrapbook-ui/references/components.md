# Components as paper objects

Contents: [Setup](#setup) · [Mapping](#mapping) · [Recipes](#recipes) · [Print and zine effects](#print-and-zine-effects) · [Gotchas](#gotchas) · [Libraries](#libraries)

## Setup

Put this once near the top of `<body>` if you use `.sb-wobble`. The filter must be in the same document.

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="sb-wobble" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency=".014" numOctaves="1" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7"/>
</filter></svg>
```

Filters cost paint time. Use a few per screen, don't animate them, and prefer the uneven `border-radius` edges (`--sb-edge-a/b/c`) for repeated items.

## Mapping

Pick the object that suits the concept. "Kit" names a class in `scrapbook.css`.

| UI part | Paper object | Watch for |
|---|---|---|
| Navigation | Index tabs (kit `.sb-tabs`), bookmark ribbons, contents list | Mark the current page. On phones, wrap or use a menu button; don't hide links off screen |
| Hero | Opened spread, book cover, taped letter | Headline and main action visible on a phone without scrolling |
| Card | Index card, photo, envelope, recipe card | Vary tilt and tape, not the position of information |
| Button | Pen-outlined label (kit `.sb-btn`), cut sticker | One loud button per view |
| Text field | Pen box (kit `.sb-input`), ruled line | Visible label above; placeholder is not a label |
| Checkbox, radio | Hand tick, inked dot (kit `.sb-check`) | Keep the native input |
| Select | Native select in `.sb-input` | Custom lists need full keyboard support; rarely worth it |
| Switch, slider | Paper slider in a slot | `role="switch"`, or a native range with styled thumb |
| Search | Library card | Show results count and an empty result |
| Gallery | Taped photos (kit `.sb-scatter`, `.sb-photo`), contact sheet | Set `--ratio` to avoid layout shift; enlarge in a dialog |
| Carousel | Stack of photos | Scroll-snap row plus real previous and next buttons |
| Dialog | Pinned letter (kit `.sb-dialog` with `.sb-paper`) | Native `<dialog>` and `showModal()`; keep it untilted |
| Toast | Sticky note (kit `.sb-note`) | `role="status"`; don't remove errors on a timer |
| Tooltip | Pencil margin note | Reachable by focus; not for essential text |
| Accordion | Folded slip (kit `.sb-fold`) | Native `details` |
| Tabs | Divider tabs (kit `.sb-tabs`) | Arrow keys and `aria-selected` |
| Table | Ledger (kit `.sb-ledger`) | Plain numerals; wrap in `.sb-ledger-scroll` with `tabindex="0"`, `role="region"` and a label |
| Pricing | Swing tags, tickets, menu | Align prices and features for comparison |
| Quote | Letter scrap, postcard | Real quotes only |
| Timeline | Dated entries along thread or tape | One side on phones |
| Steps | Numbered map route, recipe method | Number only real sequences |
| Badge, status | Rubber stamp (kit `.sb-stamp`) | Words, not only colour |
| Event, booking | Ticket stub (kit `.sb-ticket`) | The mask cuts shadows; wrap with `filter: drop-shadow()` |
| Progress | Pencil hatching (kit `.sb-meter`) | `role="progressbar"` or `meter` with values |
| Loading | Pen stroke drawing itself, pencil outlines of the content | Add status text; hold still for reduced motion |
| Empty state | Blank page with a pencil note | Say what goes here and offer the action |
| Error page | Page torn out, lost-item notice | Link home |
| Chart | Rough.js on graph paper | Accurate data, readable axes, text alternative |
| Divider | Torn edge, stitched line, washi strip | Use when the section really changes |
| Footer | Back cover, library slip, envelope flap | Links stay legible and tappable |

## Recipes

**Photo corners**: an alternative to tape for formal albums. Put it on an unclipped wrapper.
```css
.corners { position: relative; --c: #2b2f3a; }
.corners::after { content: ""; position: absolute; inset: -5px; pointer-events: none;
  background:
    linear-gradient(135deg, var(--c) 50%, #0000 51%) 0 0, linear-gradient(225deg, var(--c) 50%, #0000 51%) 100% 0,
    linear-gradient(45deg, var(--c) 50%, #0000 51%) 0 100%, linear-gradient(315deg, var(--c) 50%, #0000 51%) 100% 100%;
  background-size: 1.6rem 1.6rem; background-repeat: no-repeat; }
```

**Spiral binding**: repeats at any height. Give the page `padding-inline-start: 3.5rem`.
```css
.spiral::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: .6rem; width: 1.5rem;
  background: radial-gradient(circle, var(--sb-desk) .34rem, #0000 .38rem) 50% 0/100% 2rem repeat-y; }
```

**Stitched edge**: `outline: 2px dashed var(--thread); outline-offset: -.6rem;`. Not on focusable elements, where it would replace the focus ring.

**Line that draws itself**: put `pathLength="1"` on the path. The resting state is the finished drawing, so it still shows if animation is off.
```css
@media (prefers-reduced-motion: no-preference) {
  .draw path { stroke-dasharray: 1; animation: draw .9s ease-out both; }
  @keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
}
```

**Doodles in SVG**: use `stroke-linecap="round"` and `stroke-linejoin="round"`, curves that slightly overshoot, and shapes that don't quite close. Keep one stroke weight across the site at rendered size. Set `vector-effect="non-scaling-stroke"` if drawings scale. Draw simple things: arrow, star, leaf, cup, circle. If a drawing needs realism to be recognised, source it.

**Grain**: a small `feTurbulence` SVG as a repeating background on the desk or paper at 4 to 8% opacity. Not over text, and not as a fixed full-page overlay, which makes scrolling slow.

**Night version**: black card with chalk or gel pen, not inverted paper. Keep photo borders and notes light with dark ink, and recheck contrast.

## Print and zine effects

For risograph, poster and photocopied-zine concepts.

- **Overprint**: stack two or three saturated spot inks (for example `#ffe800`, `#ff48b0`, `#00838a`) with `mix-blend-mode: multiply` and offset them 3 to 5px, like a misaligned print. On dark paper use `screen` or `normal`. Keep the real text as one crisp layer on top.
- **Halftone**: `radial-gradient(circle, currentColor 1.5px, transparent 2px) 0 0/8px 8px`, for shadows and flat shapes, not behind text.
- **Duotone photo**: coloured wrapper, image at `filter: grayscale(1) contrast(1.2)` with `mix-blend-mode: multiply`, then a second ink over it with `mix-blend-mode: lighten`. Good for making mixed photos match.
- **Boiling line**: step the `seed` of a turbulence filter through three or four values at about 6 frames a second. One small drawing at most, only under `prefers-reduced-motion: no-preference`, with a way to pause it if it runs longer than 5 seconds.

## Gotchas

- `clip-path` and `mask` cut an element's own shadow, border and focus ring. Put `filter: drop-shadow()` on a wrapper, and never clip a focusable control itself.
- Pair `mask` with `-webkit-mask`.
- `clip-path` animates only between shapes with the same number of points.
- `overflow-x: hidden` breaks `position: sticky`; use `clip`.
- Sticky headers need `scroll-padding-top`, or they cover focused fields and anchor targets.
- Items that scale or tilt on hover get cut inside scrolling rows unless the row has padding.
- `rough-notation` adds an SVG beside its target. In a flex or grid parent, wrap the target in a span first.

## Libraries

Use one when CSS can't do the job; all are MIT. Load them only where needed.

- `roughjs`: sketchy shapes and charts. Set a fixed `seed` so shapes don't change on each draw. Redraw on resize with `ResizeObserver`, or draw into an SVG with a `viewBox`.
```js
import rough from 'roughjs';
const rc = rough.svg(svg);
svg.append(rc.rectangle(10, 10, 80, 120, { roughness: 1.6, seed: 7, fill: '#c0341d', fillStyle: 'hachure' }));
```
- `rough-notation`: animated underline, circle, box and highlight on text. Create it after fonts load or the marks land in the wrong place.
```js
import { annotate } from 'rough-notation';
await document.fonts.ready;
annotate(el, { type: 'underline', color: '#c0341d', multiline: true,
  animate: !matchMedia('(prefers-reduced-motion: reduce)').matches }).show();
```
- `perfect-freehand`: pressure-like strokes, for signature or drawing input.
- `wired-elements`: ready-made sketchy controls, but the current release is a pre-release. Prefer native controls with the kit.
