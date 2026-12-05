# Infinigate Slides

A composable, multiplayer slide deck builder in the Infinigate look, taken from the Infinigate PowerPoint
master (Brand Hub): navy and off-white slides, coral accents, Outfit, a thin edge strip with a coral tab,
and the Infinigate logo bottom right. The deck is data: an ordered list of slides, each a background plus
typed blocks placed on a 1200 × 675 canvas. People edit it in the browser; agents edit it through the RPC
API below, and open editors show each agent change landing as it is saved. It exports to PowerPoint, HTML
and PDF.

## Files

- `server.js` — Durable Object that owns the deck, broadcasts changes to open
  editors, keeps shared undo, and writes the PowerPoint export. It doesn't
  know what any component does. Changes run one at a time, so internal code
  calls the private helpers, never the public methods (that deadlocks).
- `client.js` — Slide theme, component registry (`COMPONENTS`), renderer,
  block interactions (drag, resize, inline edit), and the editor shell. The
  slide theme is what's presented and exported; don't restyle it to match
  the app. A new component also needs `PALETTE_ORDER`, `COMPONENT_CATEGORIES`,
  `COMP_DESC` and `COMP_ICON` entries.

## How agents should edit (read this first)

1. **Build new slides from a layout.** `addSlide(atIndex, { layout })`
   creates an on-brand slide with placeholder blocks; then fill them in with
   `updateBlock`, one block per call. Layouts: `title` (cover), `statement`,
   `chapter`, `content`, `contentDark`, `columns`, `image`, `stats`, `quote`,
   `closing` (see "Layouts"). Only assemble a slide from raw blocks when no
   layout fits, and then copy its look: edge strip, hairline, logo.
2. **Keep the furniture.** Every layout starts with the slide's furniture: the
   edge strip and coral tab (two `shape` blocks at x 0), the footer hairline
   (a `shape` at y 616) and the logo (a `logo` block bottom right). Don't
   remove or move them. Fill in the text blocks, and add blocks between the
   sub heading and the footer.
3. **Never set `background.inset`**: Infinigate slides are flat. `addSlide`
   stores `inset: false`.
4. **Highlights are for the statement.** Leave `highlight` empty except on the
   `statement` layout, or when the user asks for particular words in coral.
5. **Read before you write.** `listSlides()` gives every slide's id, index,
   label and background, and each block's id, type, position and readable
   text. `getSlide(id)` gives one slide with every prop (big media as `"asset:<hash>"` refs).
6. **One change per call, patch only what changes.** `updateBlock` merges
   `props`, so send just `{ props: { text } }`. Pause about 150 ms between
   calls and work top to bottom, so each change reads as its own moment.
   Prefer the single-block calls over `addBlocks` / `updateBlocks`.
7. **Never replace the deck.** Don't call `setDeck` or `resetAll` on a deck
   with content unless the user asked for a full reset: nothing animates and
   undo can't recover it piece by piece.
8. **Logos are the user's own image.** Use `setLogo({ src })` with the image
   they gave you. Don't invent one or type a company name as a logo.

Every change is one step on the shared undo history, so the person watching
can step back through your edits with Ctrl+Z (⌘Z on a Mac).

```js
const deck = env.MY_DECK.rpc; // use this gadget's binding name
const pause = () => new Promise((r) => setTimeout(r, 150));
const slides = await deck.listSlides();

const id = await deck.addSlide(slides.length, { layout: "content" });
const blocks = (await deck.getSlide(id)).blocks;
const title = blocks.find((b) => b.type === "title");
const [sub, body] = blocks.filter((b) => b.type === "text"); // sub heading, body text
await deck.updateBlock(id, title.id, { props: { text: "Workers cut p95 latency by 38%" } });
await pause();
await deck.updateBlock(id, sub.id, { props: { text: "Results from the first quarter" } });
await pause();
await deck.updateBlock(id, body.id, { props: { text: "Three teams moved their APIs in a week. Median latency fell by a third." } });
```

Don't need a placeholder? Remove it with `removeBlock`. Need a bullet list
instead of body text? Remove the body `text` block and `addBlock` a
`bulletList` at the same position.

## Layouts

`addSlide(atIndex, { layout })` builds these, the same templates the editor's
**New slide** menu uses, from the Infinigate PowerPoint master. Block order is
as listed (the first blocks are behind the later ones); each placeholder text
is meant to be replaced. Fonts are Outfit: Light (300) for body text, Regular
(400) for titles, Medium (500) for headings.

| Layout | Look | Blocks (besides the furniture) |
| --- | --- | --- |
| `title` | navy, textured cover image, white rounded frame | `logo` (white) at 75,70; `title` at 187,296, 76px/300 white; `text` subtitle at 187,540 |
| `statement` | navy, white frame top right | `title` at 86,130 w840, 88px/400 white, `highlight` words in coral |
| `chapter` | navy, white frame bottom right | `text` number "01" at 75,250, 210px/300 coral; `title` at 506,318, 60px/500; `text` subtitle at 506,525 |
| `content` | off-white | `title` at 58,26, 45px/400 navy; `text` sub heading at 58,96, 28px coral; `text` body at 58,190 w760, 20px/300 |
| `contentDark` | navy | as `content`, white text |
| `columns` | off-white | title, sub heading; per column (x 57, 468, 877; w 278): heading `text` at y232 (26px/500), outlined `shape` card at y282 (h250), body `text` at y300 |
| `image` | off-white | empty `image` at 14,0 w570 h675; `title` at 640,80; sub heading at 640,150; body at 640,240 |
| `stats` | off-white, navy panel x800-1200 | title, sub heading, body; per figure (y 110, 260, 410): number `text` 64px/300 coral at x840, caption 16px/300 white; white `logo` |
| `quote` | navy | coral quote mark; quote `text` at 120,220, 38px/300 white; name (coral) and role |
| `closing` | navy, no furniture | "Thank you!" centred; white `logo` centred |

The furniture is `shape` blocks (edge strip `x 0, w 14, h 675` in navy, or
off-white on navy slides; coral tab `h 75`; hairline `y 616, h 1.5` from
x 57 to 1156) and a `logo` block at `x 992, y 635, w 122`. The frames on the
dark slides are `svg` blocks (open paths, white, rounded corner).

With `layout`, `blocks` must be absent (passing both is an error), an
`id` is kept if free, and a `background` is merged over the layout's. An
unknown layout is refused with an error listing the valid ones.

**Brand style** for anything you add by hand: Outfit throughout (the font is
built in). Navy `#153447`, off-white `#FCFCFC`, ink `#050C0F` for text on
light, coral `#ED5740` for accents and sub headings; cyan `#00A5CF`, teal
`#26BDBD`, green `#09AD6C` and amber `#EBA800` for charts and tags, used
sparingly. Headlines are specific assertions, at most two lines; body copy
roughly 40–60 words with white space on the right. Cards are an outline in
coral with a small corner radius, never a filled box.

## API

All methods are on the binding's `.rpc` stub. Generated ids are 8-character strings.

**Read**
- `listSlides()` → `[{ id, index, label, background, blocks: [{ id, type, x, y, w?, h?, text }] }]`
- `getSlide(slideId)` → the slide `{ id, background, blocks }` with every
  prop (big media as `"asset:<hash>"` refs, read with `getAsset`), or `null`
- `getDeck()` → `{ themeVersion, rev, slides, logo }`; big media appears as
  `"asset:<hash>"` refs (while an editor of the previous version is open,
  it inlines them unless called as `getDeck({ refs: true })`).
  `getDeckInlined()` is the same with refs replaced
  by their data; `getAsset(ref)` → one asset's data, or `null`.
- `getUndoState()` → `{ canUndo, canRedo }`

**Slides**
- `addSlide(atIndex?, slide?)` → id. `atIndex` null/omitted appends.
  `slide` is `{ layout }` (above) or `{ id?, background?, blocks? }`. A
  slide given without a layout is stored with `inset: false` unless its
  background says `inset: true`, and white unless it names a `color`. No
  `slide` at all adds a title cover.
- `updateSlide(slideId, { background?, blocks? })`: `background` is merged
  key by key; `blocks` replaces the whole list.
- `removeSlide(slideId)` (removing the last slide leaves a fresh cover),
  `duplicateSlide(slideId)` → id or `null`, `moveSlide(slideId, toIndex)`

**Blocks**
- `addBlock(slideId, block, atIndex?)` → id, or `null` if the slide is gone
  or the input isn't a block. `atIndex` is the z-order position (default:
  on top).
- `updateBlock(slideId, blockId, patch)`: `props` merged key by key, other
  fields (`x`, `y`, `w`, `h`, `type`) replaced. A patch can't change `id`.
- `removeBlock(slideId, blockId)`, `reorderBlock(slideId, blockId, toIndex)`
- `addBlocks(slideId, blocks)` → ids, `updateBlocks(slideId, [{ id, patch }])`,
  `removeBlocks(slideId, ids)`: one save and one undo step each.

**Deck logo**
- `setLogo(patch | null)` → the logo as stored, or `null` (see "Logos").

**History**: `undo()`, `redo()` → `false` when there was nothing to do.

**Destructive (avoid)**: `setDeck({ slides, logo? })` replaces every slide
(and the logo when `logo` is given); `resetAll()` returns to a new deck (one
cover, no logo).

The editor also calls `getBrandAssets()`, `subscribe(...)` and the SVG
raster methods (`missingSvgRasters`, `saveSvgRaster`, `getSvgRasters`);
agents don't need them.

**Rules and limits**
- Ids stay unique: a supplied slide or block `id` is kept only if it isn't
  taken.
- Blocks are normalized: a missing or invalid `type` becomes `text` and a
  missing or non-numeric `x`/`y` becomes 0, so always send them; `w`/`h` are
  positive numbers or absent, `props` an object; numeric strings in geometry
  and numeric props become numbers. Anything that isn't an object is dropped.
  A non-numeric `x`/`y`/`w`/`h` in a patch (including `null` for `x`/`y`) is
  ignored; `null` clears `w`/`h`.
- An edit that would take the deck past 500 slides, a slide past 1000
  blocks, or one slide's JSON past about 900,000 characters (media already
  moved to assets) throws and changes nothing. Logo alt text is cut to 500
  characters.
- Media: any `src`/`markup` prop or `data:` string of 2 KB or more is stored
  once by hash and replaced by an `"asset:<hash>"` ref. Pass raw data URIs;
  the server converts them.
- A call that changes nothing adds no undo step. History keeps 50 steps.

## Blocks

Every block is `{ id, type, x, y, w?, h?, props }` in slide coordinates
(top-left origin). Types and the props they use:

| Type | Props (defaults) | Notes |
| --- | --- | --- |
| `sectionLabel` | `text` | A small label: always coral, 10px, 600, uppercase. Not used by the layouts. |
| `title` | `text`, `fontSize` (58), `weight` (700), `color`, `letterSpacing`, `lineHeight`, `highlight` ("") | Resizable width. |
| `subtitle` | `text`, `fontSize` (17), `weight` (600), `color`, `lineHeight` | |
| `text` | `text`, `fontSize` (19), `weight` (400), `color` (#000000), `align` (left/center/right), `lineHeight` (1.6), `family` ("sans") | Body copy; `\n` breaks lines. |
| `bulletList` | `text` (one item per line), `treatment` (`primary` 19px / `compact` 17px) | Coral dots; shows at most 6 items. |
| `card` | `eyebrow`, `title`, `body`, `tone`, `topStripe` | Needs `w`, `h`. Tone and stripe currently draw nothing different. |
| `box` | `title`, `body`, `dashed`, `tone` | Diagram box; needs `w`, `h`. |
| `tonePill` | `text`, `tone` (`neutral`/`tangerine`/`ruby`) | |
| `divider` | `color`, `opacity` | A rule; `w`, `h` (e.g. h 2). |
| `shape` | `kind` (`rect`/`ellipse`), `fill`, `stroke`, `strokeWidth` (1), `radius` (2), `opacity` | |
| `arrow` | `x1`, `y1`, `x2`, `y2`, `color` (`muted`/`tangerine`/`ruby`), `width` (2), `dashed`, `label` | Full-bleed: `x`/`y` ignored, endpoints are in props. |
| `image` | `src` (data: URI), `fit` (`contain`/`cover`/`fill`), `radius`, `alt` | Needs `w`, `h`. The gadget frame only shows `data:` images, so inline the bytes. |
| `svg` | `markup`, `fit` (`contain`/`stretch`), `background` | Needs `w`, `h`. Markup is sanitised (scripts, `on*`, external links removed). |
| `logo` | `src`, `alt`, `scale`, `align` (`right` pins the right edge); without `src`: `text` wordmark, `variant` (`dark` black / `light` white) | A logo on one slide; see "Logos". |

**Title highlights.** `highlight` is a comma-separated list of exact,
case-sensitive phrases (`"Workers, 38%"`); each occurrence in the title is
recoloured: the accent `#ED5740` on off-white or navy slides, otherwise black or
white, whichever reads against the background. Only use it when asked, or on
the `statement` layout.

**Slide background**: `{ color, inset, dotGrid }`. `color` is the fill (navy
`#153447` or off-white `#FCFCFC` for Infinigate slides); `inset: true` draws a
rounded panel 16px in from the edges (and `inset` missing on an older stored
slide also draws it; don't use it); `dotGrid` is a dot pattern's opacity (0 =
off). `coverOrange` is left from Workspace Slides and unused here.

## Logos

The layouts already carry the Infinigate logo as a `logo` block, so don't set a deck
logo for Infinigate decks (it would be drawn twice). For a different logo, e.g. a
customer's on a pitch deck, add a `logo` block. The deck logo, if you do want
one, is one image drawn at the same corner and size on every slide
(above the background, below every block; not selectable):

```js
await deck.setLogo({ src: "data:image/png;base64,...", position: "top-right", onCover: true, alt: "Acme" });
await deck.setLogo({ position: "bottom-left" }); // merged into the current logo
await deck.setLogo(null);                         // removes it (so does { src: "" })
```

- `src`: a PNG, JPEG or SVG `data:` URI; anything else throws.
- `position`: `top-left`, `top-right` (default), `bottom-left`,
  `bottom-right`. Fitted, aspect kept, into a 140 × 40 box 36px from the
  side and 28px from the top or bottom, clear of the headline.
- `onCover` (default `true`): whether `coverOrange` slides show it (none do here).
- `alt` (default "Logo"): alt text in HTML, PDF and PowerPoint.

For a logo on one slide only, add a `logo` block with `src` (fitted into its
box; 140 × 40 × `scale` without `w`/`h`). A `logo` block with `text: ""` and
no image is an empty "Add your logo" slot that draws nothing outside the
editor.

## Export formats

- **PowerPoint (.pptx)**, built on the server: text, cards, boxes, pills,
  shapes, dividers, arrows and the brand bar become native objects; images
  and the cover art are pictures; SVG embeds with a PNG fallback that an open
  editor renders (until one has, the fallback is transparent). Each slide's
  first `title` is its title placeholder. **Text is set in Arial, not Outfit**:
  the shared PowerPoint writer has one font, so the file looks close to the
  browser but not identical, and may wrap slightly differently. Anyone who needs
  the exact master look should move the content into the official template in
  PowerPoint. A deck of more than 10,000
  blocks in all can't be exported.
- **HTML** and **PDF**, rendered in the browser: every slide at 1200 × 675
  without the app chrome, exact to the screen.

## Limitations

- No speaker notes, transitions, charts or tables; build charts as `svg`
  blocks.
- External image URLs don't display; images must be `data:` URIs.
- Bullet lists show at most 6 items.
- The sandbox allows no external fetches or modal dialogs.
