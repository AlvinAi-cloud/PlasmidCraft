// Shared engine selection: WebKit exercises the macOS renderer family;
// Chromium exercises the Windows WebView2 renderer family.
import { syntheticTestRecord } from "./fixtures/synthetic-plasmid.mjs";
import os from "node:os";
import path from "node:path";
const engines = await import(
  process.env.PLASMIDCRAFT_PLAYWRIGHT_PATH || "playwright"
);
const engine = process.env.PLASMIDCRAFT_BROWSER || "chromium";
if (!["chromium", "webkit"].includes(engine))
  throw new Error(`Unknown UI engine: ${engine}`);
export const chromium = engines[engine];
export const testOutput = (name) =>
  path.join(process.env.PLASMIDCRAFT_TEST_OUTPUT || os.tmpdir(), name);

// Regression suites explicitly use artificial test data, independent of the
// shipped biological example. default-example-ui-smoke uses an unmodified page.
export async function fixturePage(browser, options) {
  const page = await browser.newPage(options);
  await page.route("**/default-example.mjs", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `export function defaultExampleRecord() { return ${JSON.stringify(syntheticTestRecord())}; }`,
    }),
  );
  return page;
}

// Read what the user can scroll through, including off-screen rows that have
// been removed and mounted again. Check every repeated position for stale text.
export async function readDisplayedSequence(page) {
  return page.locator("#sequence-editor").evaluate(async editor=>{
    const top=editor.scrollTop, height=editor.scrollHeight;
    const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const bases=[], tracks=new Set();
    let peak=0;
    if(editor.clientHeight<=0) throw new Error("Missing sequence viewport");
    editor.scrollTop=0;
    for(let step=0;step<500;step++){
      await settle();
      const cells=editor.querySelectorAll("[data-position]");
      if (!cells.length) throw new Error("Blank sequence window");
      peak=Math.max(peak,cells.length);
      if(editor.scrollHeight!==height) throw new Error("Scroll height changed while reading");
      for(const cell of cells){
        const n=Number(cell.dataset.position);
        if(n>bases.length) throw new Error("Gap before "+n);
        if(n<bases.length && bases[n]!==cell.textContent) throw new Error("Stale base at "+n);
        bases[n]=cell.textContent;
      }
      for(const track of editor.querySelectorAll(".sequence-protein-track[aria-label]"))
        tracks.add(track.getAttribute("aria-label"));
      if(editor.scrollTop+editor.clientHeight>=height-1) break;
      editor.scrollTop+=Math.max(1,editor.clientHeight-30);
    }
    editor.scrollTop=top;
    await settle();
    return {sequence:bases.join(""),tracks:[...tracks],peak};
  });
}

