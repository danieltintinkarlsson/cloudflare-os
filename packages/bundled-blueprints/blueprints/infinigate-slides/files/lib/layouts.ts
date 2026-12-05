// The slide layouts: the on-brand templates a new slide starts from. The editor's "New slide"
// menu (client.ts) and an agent's `addSlide(atIndex, { layout })` (server.ts) both build slides
// from these, and a new deck's cover is the title layout, so every path makes the same slide.
// Blocks carry no ids; the server mints them.
//
// The design follows the Infinigate PowerPoint master (Brand Hub, "Infinigate_PPT_Master-Template"):
// a navy or off-white page, a thin edge strip with a coral tab at the top left, a hairline above the
// footer, the Infinigate logo bottom right, Outfit throughout (Light for body text), coral accents,
// and white rounded frames on the dark slides. Rectangles and lines are `shape` blocks, so the
// PowerPoint export draws them as real shapes; only the frames, which are open paths, are SVG.

import type { BlockInput, SlideBackground, SlideLayout } from "./protocol.ts";
import { LOGO_ASPECT, LOGO_NEGATIVE, LOGO_POSITIVE } from "./brand-logos.ts";
import { COVER_TEXTURE } from "./brand-cover.ts";

/** A slide as a template makes it: its background and its blocks, without ids. */
export interface SlideTemplate {
  background: SlideBackground;
  blocks: BlockInput[];
}

/** The Infinigate palette, from the master template's theme. */
export const BRAND = {
  navy: "#153447",
  ink: "#050C0F",
  paper: "#FCFCFC",
  coral: "#ED5740",
  teal: "#26BDBD",
  cyan: "#00A5CF",
  green: "#09AD6C",
  amber: "#EBA800",
  /** Column headings and card text on light slides. */
  blue: "#1D5169",
} as const;

const NAVY_PAGE: SlideBackground = { color: BRAND.navy, inset: false, dotGrid: 0 };
const PAPER_PAGE: SlideBackground = { color: BRAND.paper, inset: false, dotGrid: 0 };

// ── building blocks ──────────────────────────────────────────────────────────────────────────

function title(text: string, x: number, y: number, w: number, fontSize: number, color: string, weight = 400, highlight = "", lineHeight = 1.15): BlockInput {
  return { type: "title", x, y, w, props: { text, fontSize, weight, color, letterSpacing: "-0.02em", lineHeight, highlight } };
}

function text(value: string, x: number, y: number, w: number, fontSize: number, color: string, weight: number | string = 300, extra: Record<string, string | number> = {}): BlockInput {
  return { type: "text", x, y, w, props: { text: value, fontSize, weight, color, family: "sans", align: "left", lineHeight: 1.45, ...extra } };
}

function rect(x: number, y: number, w: number, h: number, fill: string, stroke = "", strokeWidth = 0, radius = 0, opacity = 1): BlockInput {
  return { type: "shape", x, y, w, h, props: { kind: "rect", fill, stroke, strokeWidth, radius, opacity } };
}

function logo(dark: boolean, x: number, y: number, w: number): BlockInput {
  return {
    type: "logo", x, y, w, h: Math.round(w / LOGO_ASPECT),
    props: { src: dark ? LOGO_NEGATIVE : LOGO_POSITIVE, text: "", alt: "Infinigate", variant: dark ? "light" : "dark", scale: 1, align: "right" },
  };
}

function svgBlock(x: number, y: number, w: number, h: number, markup: string): BlockInput {
  return { type: "svg", x, y, w, h, props: { markup, fit: "stretch", background: "" } };
}

/** An L-shaped white frame: up from the bottom edge, around a rounded corner, out to the right edge. */
function frameBottomRight(x: number, y: number, w: number, h: number, thickness = 27, radius = 30): BlockInput {
  const c = thickness / 2;
  const d = `M${c} ${h} V${c + radius} a${radius} ${radius} 0 0 1 ${radius} -${radius} H${w}`;
  return svgBlock(x, y, w, h, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${BRAND.paper}" stroke-width="${thickness}"/></svg>`);
}

/** The mirror image: down from the top edge, around a rounded corner, back to the left edge. */
function frameTopRight(x: number, y: number, w: number, h: number, thickness = 20, radius = 30): BlockInput {
  const c = thickness / 2;
  const d = `M${w - c} 0 V${h - c - radius} a${radius} ${radius} 0 0 1 -${radius} ${radius} H0`;
  return svgBlock(x, y, w, h, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${BRAND.paper}" stroke-width="${thickness}"/></svg>`);
}

/** The edge strip down the left side with the coral tab at the top. */
function edge(dark: boolean): BlockInput[] {
  return [rect(0, 0, 14, 675, dark ? BRAND.paper : BRAND.navy), rect(0, 0, 14, 75, BRAND.coral)];
}

/** The footer: a hairline above the logo, which sits bottom right. */
function footer(dark: boolean, ruleFrom = 57, ruleTo = 1156, logoOnDark = dark): BlockInput[] {
  return [
    rect(ruleFrom, 616, ruleTo - ruleFrom, 1.5, dark ? BRAND.paper : BRAND.coral, "", 0, 0, dark ? 0.35 : 0.8),
    logo(logoOnDark, 992, 635, 122),
  ];
}

// ── the layouts ──────────────────────────────────────────────────────────────────────────────

/** The cover: textured navy, the logo top left, the title in a white frame. */
function makeTitleSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      { type: "image", x: 0, y: 0, w: 1200, h: 675, props: { src: COVER_TEXTURE, fit: "cover", radius: 0, alt: "" } },
      logo(true, 75, 70, 250),
      frameBottomRight(77, 212, 1123, 463),
      title("Presentation title", 187, 296, 900, 76, "#FFFFFF", 300, "", 1.15),
      text("Subtitle, date or presenter", 187, 540, 700, 18, "#FFFFFF", 300),
    ],
  };
}

/** A big bold statement, with the words to stress in coral. */
function makeStatementSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      frameTopRight(0, 0, 1000, 570, 20),
      ...edge(true),
      title("You might just want a really bold slide with a big header", 86, 130, 840, 88, "#FFFFFF", 400, "really,big header", 1.1),
      ...footer(true),
    ],
  };
}

/** A chapter divider: the chapter number in coral, the heading in a white frame. */
function makeChapterSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      frameBottomRight(399, 209, 801, 466),
      ...edge(true),
      text("01", 75, 250, 330, 210, BRAND.coral, 300, { lineHeight: 1, letterSpacing: "-0.02em" }),
      title("Chapter heading", 506, 318, 640, 60, "#FFFFFF", 500, "", 1.17),
      text("Subtitle text goes here, underneath the main heading", 506, 525, 620, 21, "#FFFFFF", 300),
      ...footer(true),
    ],
  };
}

/** The standard content slide: title, coral sub heading, body text. */
function makeContentSlide(): SlideTemplate {
  return {
    background: PAPER_PAGE,
    blocks: [
      ...edge(false),
      title("Main title goes here", 58, 26, 1040, 45, BRAND.navy, 400, "", 1.15),
      text("Sub heading", 58, 96, 1040, 28, BRAND.coral, 400, { lineHeight: 1.2 }),
      text("Replace this with one or two short paragraphs of supporting text. Keep it to roughly 40 to 60 words and leave white space on the right.", 58, 190, 760, 20, BRAND.navy, 300, { lineHeight: 1.55 }),
      ...footer(false),
    ],
  };
}

/** A content slide on navy, for charts and tables that read well on dark. */
function makeContentDarkSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      ...edge(true),
      title("Main title goes here", 58, 26, 1040, 45, "#FFFFFF", 400, "", 1.15),
      text("Sub heading", 58, 96, 1040, 28, BRAND.coral, 400, { lineHeight: 1.2 }),
      text("Replace this with one or two short paragraphs of supporting text. Keep it to roughly 40 to 60 words and leave white space on the right.", 58, 190, 760, 20, "#FFFFFF", 300, { lineHeight: 1.55 }),
      ...footer(true),
    ],
  };
}

/** Three columns, each a heading over a coral-outlined card. */
function makeColumnsSlide(): SlideTemplate {
  const blocks: BlockInput[] = [
    ...edge(false),
    title("Main title goes here", 58, 26, 1040, 45, BRAND.navy, 400, "", 1.15),
    text("Sub heading", 58, 96, 1040, 28, BRAND.coral, 400, { lineHeight: 1.2 }),
  ];
  [57, 468, 877].forEach((x, i) => {
    blocks.push(
      text(`Column ${i + 1}`, x, 232, 278, 26, BRAND.blue, 500, { lineHeight: 1.2 }),
      rect(x, 282, 278, 250, "transparent", BRAND.coral, 1.5, 9),
      text("Short supporting text for this column. One clear idea.", x + 18, 300, 242, 18, BRAND.navy, 300, { lineHeight: 1.4 }),
    );
  });
  blocks.push(...footer(false));
  return { background: PAPER_PAGE, blocks };
}

/** A picture on the left, the story on the right. */
function makeImageSlide(): SlideTemplate {
  return {
    background: PAPER_PAGE,
    blocks: [
      { type: "image", x: 14, y: 0, w: 570, h: 675, props: { src: "", fit: "cover", radius: 0, alt: "" } },
      ...edge(false),
      title("Title goes here", 640, 80, 500, 45, BRAND.navy, 400, "", 1.15),
      text("Sub heading", 640, 150, 500, 28, BRAND.coral, 400, { lineHeight: 1.2 }),
      text("Replace this with one or two short paragraphs of supporting text.", 640, 240, 480, 20, BRAND.navy, 300, { lineHeight: 1.55 }),
      ...footer(false, 640),
    ],
  };
}

/** Text on the left, up to three big numbers on a navy panel on the right. */
function makeStatsSlide(): SlideTemplate {
  const blocks: BlockInput[] = [
    rect(800, 0, 400, 675, BRAND.navy),
    ...edge(false),
    title("Main title goes here", 58, 26, 700, 45, BRAND.navy, 400, "", 1.15),
    text("Sub heading", 58, 96, 700, 28, BRAND.coral, 400, { lineHeight: 1.2 }),
    text("Replace this with a short paragraph that explains what the numbers show.", 58, 190, 640, 20, BRAND.navy, 300, { lineHeight: 1.55 }),
  ];
  [["00%", "What the first number measures"], ["00x", "What the second number measures"], ["00", "What the third number measures"]].forEach(([n, caption], i) => {
    const y = 110 + i * 150;
    blocks.push(
      text(n, 840, y, 320, 64, BRAND.coral, 300, { lineHeight: 1 }),
      text(caption, 840, y + 78, 320, 16, "#FFFFFF", 300),
    );
  });
  // The hairline stops at the navy panel, whose corner holds the white logo.
  blocks.push(rect(57, 616, 699, 1.5, BRAND.coral, "", 0, 0, 0.8), logo(true, 992, 635, 122));
  return { background: PAPER_PAGE, blocks };
}

/** A customer or partner quote. */
function makeQuoteSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      ...edge(true),
      text("“", 110, 40, 200, 180, BRAND.coral, 700, { lineHeight: 1 }),
      text("Write the quote here, in the speaker's own words, in two or three lines.", 120, 220, 940, 38, "#FFFFFF", 300, { lineHeight: 1.3 }),
      text("Name Surname", 120, 500, 700, 22, BRAND.coral, 500, { lineHeight: 1.2 }),
      text("Role, company", 120, 534, 700, 16, "#FFFFFF", 300),
      ...footer(true),
    ],
  };
}

/** The closing slide. */
function makeClosingSlide(): SlideTemplate {
  return {
    background: NAVY_PAGE,
    blocks: [
      text("Thank you!", 0, 250, 1200, 56, "#FFFFFF", 400, { align: "center", lineHeight: 1.2 }),
      { ...logo(true, 475, 370, 250), props: { src: LOGO_NEGATIVE, text: "", alt: "Infinigate", variant: "light", scale: 1, align: "left" } },
    ],
  };
}

/** Each layout's template, by the id `addSlide` takes. Each call builds a fresh copy. */
export const SLIDE_LAYOUTS: Record<SlideLayout, () => SlideTemplate> = {
  title: makeTitleSlide,
  statement: makeStatementSlide,
  chapter: makeChapterSlide,
  content: makeContentSlide,
  contentDark: makeContentDarkSlide,
  columns: makeColumnsSlide,
  image: makeImageSlide,
  stats: makeStatsSlide,
  quote: makeQuoteSlide,
  closing: makeClosingSlide,
};

/** The layout ids, in the order the editor offers them. */
export const SLIDE_LAYOUT_IDS = Object.keys(SLIDE_LAYOUTS) as SlideLayout[];

/** Whether `v` names a layout. */
export function isSlideLayout(v: unknown): v is SlideLayout {
  return typeof v === "string" && Object.hasOwn(SLIDE_LAYOUTS, v);
}
