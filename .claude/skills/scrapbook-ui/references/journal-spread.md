# Journal spread

An open handmade book on a desk. It should feel like finding someone's real journal: worn, layered, personal, and something you can touch. `assets/journal-example.html` shows working markup for every part here.

Contents: [Layers](#layers) · [Composition](#composition) · [Keepsakes](#keepsakes) · [Drawings](#drawings) · [Interaction](#interaction) · [Phones](#phones) · [Common failures](#common-failures)

## Layers

Depth comes from the stack, so build it from the bottom up:

1. **Desk** (`.jr-desk`): dark surface with grain and one pool of warm light. Wood is one option; slate, linen, a tiled café table or a train tray may suit better.
2. **Cover** (`.jr-cover`): a rim of leather, cloth or card around the pages. This is the easiest place for a distinctive colour.
3. **Spread and pages** (`.jr-spread`, `.jr-page`): aged paper with grain, darker edges, a shaded gutter, stitches, and page edges below.
4. **Wear**: one or two of a mug ring, dog-ear, smudge or faded patch. More looks dirty.
5. **Keepsakes**, taped or clipped on.
6. **Writing** in ink, over clear paper.
7. **Light and weather**, if the story has any.

## Composition

- Give the two pages different jobs. One is visual (title, date, main picture, keepsakes) and the other is for words (entry, list, seal). Two equally busy pages fight.
- Make one picture dominant, at roughly half the page's area. Everything else is clearly smaller.
- Group keepsakes so they touch or nearly touch something. Evenly spaced items look like a product grid.
- Let a few things break an edge: tape over a photo corner, a postmark across a stamp, a tab past the page.
- Alternate tilt directions, and keep the entry level.
- Tell one specific moment: a date, a place, a time, small true-sounding details. The receipt, stamp, list and photo should all belong to it. For a real person or business, use their facts and don't invent any.

For a site with several sections, treat each as another spread or page, with index tabs as real links to them. Don't squeeze a whole site into one spread.

## Keepsakes

Pick those that fit the story; don't use them all.

| Keepsake | Make it with |
|---|---|
| Photo with mixed washi tape | `.sb-photo` and `.sb-tape` with `--gingham`, `--dots`, `--stripe`, `--kraft` |
| Postage stamp and postmark | `.jr-postage` inside `.jr-lift`, plus an SVG postmark overlapping one corner |
| Receipt, ticket, boarding pass | `.jr-receipt` with `.sb-torn`, or `.sb-ticket` |
| Kraft memo, torn list | `.sb-torn.jr-kraft` |
| Pressed plant | SVG stem with tapered strokes, taped at the stem, in `.jr-lift` |
| Wax seal | SVG blob with an uneven rim, inner ring, simple emblem and one highlight |
| Paperclip, pin, button, thread | Small SVG; it must hold something |
| Map scrap, sheet music, old label | Good candidates for a public-domain scan (`sourcing.md`) |
| Fabric or lace scrap | Texture from `sourcing.md` with a frayed SVG edge |

## Drawings

The main picture carries the page, so spend real effort on it. Work like a small gouache sketch:

- Build a scene from back to front: sky, distance, middle, subject, foreground. Use flat shapes in five to seven colours from the page's palette.
- Give it one light source, and let that light touch other things.
- Outline only the subject, in dark ink around 2.5px. Leave the background without outlines.
- Extend shapes past the `viewBox` edges, or the wobble filter shows gaps there.
- Apply one displacement filter (scale 2 to 3) to the whole group. Keep text outside it.
- Give it `role="img"` and a real description.

If the user has photos, use them instead; matching the colour treatment helps a mixed set sit together.

## Interaction

Playfulness suits this style, but each toy should do something real. `assets/journal.js` has working versions:

- **Writing** (`rememberEntry`): a labelled `<textarea>`, saved as plain text on the device. Avoid `contenteditable` with saved `innerHTML`; it stores pasted markup and can run injected code.
- **Ink colours** (`rememberChoice`): a radio group that changes `--sb-ink` through `:has(:checked)`. Check contrast for every ink on the paper.
- **Stickers** (`stickers`): drawn as SVG symbols, draggable by mouse and touch, movable by arrow keys, removable with Delete, stored as percentages so they stay put on resize.
- **Weather** (`weather`): sparse snow or rain with an off button. It stays off for reduced motion and stops in hidden tabs. Keep it faint over text.
- **Sound**: only after a press, with a clear off control.

Say what is saved where ("Saved on this device"), and report failure when saving fails. Leave out toys on pages where people have a task to finish.

## Phones

- The two pages stack into one tall page with a stitched fold between them. Order: title, picture, writing, then extra keepsakes, if that reads better than page order.
- Shrink the desk to a thin border so paper gets the width. Keep the cover rim.
- Ink tabs become a row under the book. Nothing hangs off the side.
- Drop one or two keepsakes if the writing starts too far down.
- Draggable things need `touch-action: none` on the item only, never on the page, or people can't scroll.

## Common failures

- Text under 14px on stamps and receipts. Make it readable or treat it as drawing.
- Faded ink below 4.5:1. Age the paper, not the text.
- Grain or blur filters laid over live text, or a full-page filter. Bake grain into background images, as the kit does.
- Shadows missing on torn or perforated pieces because the mask cut them. Wrap in `.jr-lift`.
- Everything brown. The cover, tape, picture and one ink should bring in the subject's colours.
