---
name: scrapbook-ui
description: Design and build hand-crafted scrapbook, sketchy, hand-drawn, diary, or junk-journal style websites and components, fully responsive and accessible, with paper, tape, polaroids, torn edges, pen outlines and handwriting. Use this skill whenever the user wants a UI that looks handmade, rough, doodled, paper-like, cut-and-paste, notebook, open journal, bullet-journal, zine, risograph, moodboard, polaroid, vintage keepsake or "aesthetic diary", or says a page should feel "not digital" or "less AI/corporate" in a handmade way, even if they never say "scrapbook". Covers whole sites and single pieces (nav, hero, cards, forms, buttons, modals, tables, galleries, loaders, empty states), restyling existing pages, and finding licensed frames, textures, doodles and icons online.
---

# Scrapbook UI

Build interfaces that look like someone made them at a table with paper, scissors, tape and a pen, and that work as well as any good modern site. The style is called scrapbook UI; close relatives are hand-drawn or sketchy UI, junk journal, and paper-craft.

Two things make it succeed: every visual effect reads as a real material, and none of it costs the user any usability.

## Files here

- `assets/scrapbook.css`: tested kit of papers, tape, torn edges, photos, buttons, fields, tabs, tables and more. Copy it into the project and override its tokens.
- `assets/example.html`: the kit in use as a normal website.
- `assets/journal.css`, `assets/journal.js`, `assets/journal-example.html`: the immersive open-journal version, with desk, cover, stitched spread, keepsakes, stickers, ink colours, saved writing and weather. Loads after `scrapbook.css`.
- `references/journal-spread.md`: how to compose that version. Read it whenever you choose the journal spread.
- `references/components.md`: how to translate each UI part into a paper object, including parts the kit lacks. Read it before building.
- `references/sourcing.md`: where and how to get real assets online. Read it only when you need one.
- `scripts/check-page.mjs`: opens one or more pages at five widths, reports faults, saves screenshots.

## Workflow

### 1. Look at the project
Find the framework, existing styles, fonts and content. Follow the project's conventions; the kit is plain CSS and works anywhere. For an existing page, keep its content, routes and behaviour and change only the presentation.

### 2. Choose how deep to go

- **Journal spread**: the page is an open book on a desk, dense with layered keepsakes. Choose it when the user says diary, journal, scrapbook, memory, cosy, vintage or aesthetic, or for a personal page, story, invitation, portfolio or landing hero. When in doubt for a personal project, choose this; it's what most people picture. Read `references/journal-spread.md`.
- **Paper site**: a normal website made of paper parts. Choose it for shops, blogs, docs, dashboards and anything with many pages or heavy reading.
- **Both**: a journal spread for the home page and paper site for the rest, sharing tokens, pens and tape.

If the user gives a reference, take its mood, density, materials and level of detail. Make your own composition, drawings and words; don't copy its code, text or layout. Fix its usability problems instead of inheriting them.

### 3. Decide whose book this is
Write down four short answers before any code. Without them the result drifts to a stock version with random tape and no subject.

- **Maker and moment**: who made this, and where? A field biologist's log, a band's tour diary and a baker's recipe book use different things.
- **Surface and paper**: what lies under the paper (cutting mat, school desk, painted wall, kraft cover), and which paper (graph, ruled, index card, receipt, newsprint, black card)?
- **Pen and palette**: one main ink, one loud accent, one or two paper or tape colours. Take them from the subject. Aged cream paper on dark wood suits a nostalgic journal and is a fine choice there; make the cover, inks, tape and keepsakes specific. For other subjects, consider white graph paper, coloured card, newsprint or black pages before cream.
- **Signature**: the one object people will remember, such as a fold-out map or a page of stamps. Spend the effort there and keep the rest calm.

Tell the user the concept in a sentence or two, then build it. Ask only if the subject itself is unknown.

### 4. Build structure first, then dress it
Write semantic HTML with the real content and a sound responsive layout. Then assign materials with the kit and `references/components.md`. Decoration added to a working layout can't break it; a layout built around decoration usually breaks on phones.

### 5. Check and look
```bash
node <skill-dir>/scripts/check-page.mjs <url-or-file>... --out <temp-dir>
```
Fix every error and consider each warning. Then open the 320, 768 and 1440 screenshots yourself, since the script can't judge looks: check for tape over text, decoration that hides content, shadows on the wrong side, awkward gaps, unreadable script. Fix and rerun. Also check what screenshots miss: keyboard order, open menus and dialogs, form errors, long content.

If no browser is available, say the page wasn't visually checked.

## What makes it look handmade

**Objects obey physics.** Light comes from one direction. Flat paper has a tight shadow; only lifted corners have a deeper one. Tape, pins and clips hold something to something, at an edge. Things overlap in a plausible order. A shape with no material explanation looks digital.

**Irregular, but on purpose.** Repeated items differ slightly in tilt, edge and tape. Set those values by hand or with `:nth-child`. `Math.random()` at render time causes hydration mismatches and layouts nobody has checked. Keep cards within about 3 degrees, and long text or forms at 0 to 1.

**Density with order.** A journal spread can be rich: six to nine keepsakes across two pages, as long as one is clearly largest, each belongs to the story, and the writing has clear paper around it. A paper site is calmer: about three materials per screen and one or two loose decorations per section. In both, if removing a piece loses nothing, remove it.

**Marks mean something.** A circle, arrow, underline or highlight points at what matters. Handwritten notes say something specific to the subject.

**Digital habits to drop.** Glassy blur, glossy gradients, neon glow, identical pill-shaped cards, emoji as stickers (draw them as SVG, since emoji look different on every device), and rows of three equal icon cards. They break the illusion at once.

**Real material beats CSS shapes.** Tape and torn paper alone still look like a website. For a diary or journal, layer in painted and drawn things: watercolour washes behind titles, ink splatter, coffee rings, public-domain botanical plates cut out as pressed flowers, pen-drawn dividers, doodles in the margins, and several ways of holding a photo (clip, pin, stitches, corners). Fill bare page bottoms with drawings, and look at the result.

**Type.** Use two or three faces: an expressive one for titles, a legible hand for text, and a second hand for labels and dates. In a diary, everything is handwritten, including labels, buttons, dates and form fields; typewriter faces read as machine text. Elsewhere a typewriter or plain face for labels and data is fine. To avoid flashes, self-host the fonts and either preload them or embed them in the stylesheet, with size-adjusted fallbacks. Suggestions, all open licensed on Fontsource:
- Titles: Homemade Apple (journal titles; add about .3em `word-spacing`), Caveat Brush, Gochi Hand, Covered By Your Grace, Reenie Beanie (large only)
- Text: Patrick Hand, Kalam, Gaegu, Caveat (from 22px)
- Labels and notes by hand: Shadows Into Light, Reenie Beanie (large)
- Labels on a paper site, not a diary: Courier Prime, Special Elite

Hand fonts look small, so body text starts around 19px. Set long articles, legal text and dense data in a plain readable face: the paper carries the style. Confirm the font covers the site's languages, and self-host it.

## Usability that must survive the style

- **Wobble outlines, never text.** An SVG displacement filter on text makes it blurry and hard to read. Put it on a pseudo-element.
- **Contrast.** Text needs 4.5:1 against the actual paper, including ruled lines or texture beneath it. Pencil grey and coloured pens often fail.
- **Controls look like controls.** A button has a consistent look unlike decorative labels. Give each control hover, focus, active and disabled states, and give forms error, loading and success states. Never show state by colour alone.
- **Targets** are at least 44px where possible; field text is at least 16px.
- **Familiar behaviour.** Use native `button`, `a`, `label`, `dialog` and `details`. Paper is the look; the interaction stays standard.
- **Decoration is silent.** Use `aria-hidden="true"` or empty `alt`, plus `pointer-events: none`. Reading order follows the DOM, not the scatter.
- **Zoom and text spacing**: the page still works at 200% zoom, so avoid fixed heights on anything holding text.
- **Motion** is brief and physical, such as a sheet settling or a pen stroke drawing. Respect `prefers-reduced-motion`, and keep content visible if scripts fail.

## Responsiveness

A scrapbook on a phone is a smaller notebook, not a shrunken poster.

- Start at 320px in one column. Add columns when the content has room.
- Build collages with grid and small offsets. Absolutely positioned content collides once text wraps; reserve it for tape and doodles anchored to a parent.
- Below about 640px, cut tilt by half or more (`--sb-tilt-scale`), drop decoration that competes with content, and keep the signature.
- Tilted boxes are wider than they measure. Leave a page gutter and use `overflow-x: clip` on the outer surface. Clipping can hide cut-off text, so check for it.
- Edges and textures repeat or slice; they never stretch. Test with long words, one item and many items.
- Hover-only details need a tap or always-visible equivalent.

## Make it or fetch it

Make it by default with CSS or inline SVG: papers, tape, torn edges, simple frames, arrows, doodles, stamps. These scale, recolour, weigh almost nothing and need no licence.

Fetch only when the real thing is clearly better and you can't draw it well: photographic paper grain, an ornate frame, pressed flowers, vintage ephemera, a large matching icon set. Then follow `references/sourcing.md`: name the exact object first, confirm its licence, view the file before using it, and self-host it. A near miss is worse than none. If nothing fits, make a simpler version.

## Using the kit

Copy `scrapbook.css` (and `journal.css` for a spread) into the project's styles, set the tokens to your concept, and delete unused parts. The kit sits in `@layer scrapbook`, so ordinary project CSS overrides it. That includes unlayered resets: declare `@layer reset, scrapbook;` before both stylesheets and put the reset in `reset`. With Tailwind, place the layer deliberately in its layer order.

Changing the tokens alone gives a recoloured example. Compose the layout and the signature object for this subject.

## Finish

Tell the user the concept, what was built, the widths checked, anything unverified, and any downloaded assets with their licences.
