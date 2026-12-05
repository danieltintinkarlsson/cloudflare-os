// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Gadget } from "../files/server.ts";
import { DOCUMENT_TEMPLATES } from "../files/lib/templates.ts";

// The Infinigate starting points (infosheet, datasheet) over a real Durable Object on in-memory
// storage, the same way server.test.ts drives the stock editor.
function inMemoryGadget() {
  const stored = new Map<string, unknown>();
  const state = {
    storage: {
      get: async (key: string) => structuredClone(stored.get(key)),
      put: async (key: string | Record<string, unknown>, value?: unknown) => {
        const entries: [string, unknown][] = typeof key === "string" ? [[key, value]] : Object.entries(key);
        for (const [k, v] of entries) stored.set(k, structuredClone(v));
      },
    },
    blockConcurrencyWhile: (fn: () => Promise<unknown>) => fn(),
  } as unknown as DurableObjectState;
  return new Gadget(state, {});
}

describe("document templates", () => {
  it("lists the infosheet and the datasheet", async () => {
    const gadget = inMemoryGadget();
    const names = gadget.listTemplates().map((t) => t.name);
    expect(names).toEqual(["infosheet", "datasheet"]);
    for (const t of gadget.listTemplates()) expect(t.description.length).toBeGreaterThan(20);
  });

  it("fills an empty document with the infosheet structure", async () => {
    const gadget = inMemoryGadget();
    const result = await gadget.startFromTemplate({ template: "infosheet" });
    expect(result.status).toBe("applied");

    const { blocks } = await gadget.listBlocks();
    const types = blocks.map((b) => b.type);
    expect(types[0]).toBe("h1");
    expect(types.filter((t) => t === "h2").length).toBeGreaterThanOrEqual(5);
    // Key figures, business cases, package comparison, when-to-choose, pricing, add-ons.
    expect(types.filter((t) => t === "table").length).toBeGreaterThanOrEqual(5);

    const markdown = await gadget.getMarkdown();
    expect(markdown).toContain("Partner infosheet");
    expect(markdown).toContain("## Pricing");
    expect(markdown).toContain("Confidential. For partners only.");
  });

  it("fills the datasheet, and refuses to overwrite content unless told to", async () => {
    const gadget = inMemoryGadget();
    await gadget.startFromTemplate({ template: "datasheet" });
    expect(await gadget.getMarkdown()).toContain("## Specifications");

    await expect(gadget.startFromTemplate({ template: "infosheet" })).rejects.toThrow(/already has content/);
    await gadget.startFromTemplate({ template: "infosheet", replace: true });
    expect(await gadget.getMarkdown()).toContain("## Pricing");
  });

  it("rejects an unknown template and names the real ones", async () => {
    const gadget = inMemoryGadget();
    await expect(gadget.startFromTemplate({ template: "contract" })).rejects.toThrow(/Available: infosheet, datasheet/);
    await expect(gadget.startFromTemplate()).rejects.toThrow(/Unknown template/);
  });

  it("keeps to the brand voice: sentence-case headings, no emoji, no exclamation marks", () => {
    for (const { markdown } of DOCUMENT_TEMPLATES) {
      expect(markdown).not.toMatch(/!/);
      expect(markdown).not.toMatch(/\p{Extended_Pictographic}/u);
      for (const [, heading] of markdown.matchAll(/^#{2,3} (.+)$/gm)) {
        // Sentence case: no word after the first starts a capital, unless it is in [brackets] or an acronym.
        const words = heading!.split(/\s+/).slice(1).filter((w) => !w.startsWith("[") && !/^[A-Z]+$/.test(w));
        expect(words.filter((w) => /^[A-Z]/.test(w)), heading).toEqual([]);
      }
    }
  });
});
