// Reproducible local renderer benchmark. Never opens user documents or accesses the network.
import { chromium, webkit } from "playwright";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = path.resolve(root, process.argv[2] || ".", "viewer");
const engine = process.env.PLASMIDCRAFT_BROWSER || "chromium";
const browser = await ({ chromium, webkit })[engine].launch({headless:true});
const measurements = [];
try {
  for (const length of [5400,12000,100000]) {
    const page = await browser.newPage({viewport:{width:1440,height:940}});
    const record = {
      name:"Synthetic benchmark", topology:"linear", originFormat:"FASTA",
      description:"", sequence:"ACGT".repeat(length/4), comments:[], warnings:[], primers:[],
      features:[], sourceFile:"benchmark.fasta",
    };
    const errors=[];
    page.on("pageerror", error=>errors.push(error.message));
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://localhost" || url.pathname.includes("..")) return route.abort();
      const name = url.pathname === "/" ? "/index.html" : url.pathname;
      if (name === "/default-example.mjs") return route.fulfill({
        contentType:"text/javascript",body:"export function defaultExampleRecord(){return "+JSON.stringify(record)+"}"
      });
      const type = {".mjs":"text/javascript",".css":"text/css",".html":"text/html",".svg":"image/svg+xml"}[path.extname(name)];
      if (!type) return route.abort();
      return route.fulfill({contentType:type,body:await readFile(base + name)});
    });
    await page.goto("http://localhost/");
    await page.locator("#plasmid-map").waitFor({timeout:12000});
    const result=await page.evaluate(async () => {
      const q=s=>document.querySelector(s);
      const editor=()=>q("#sequence-editor");
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const settle=async()=>{await raf();await raf();};
      function measure(action) {
        const begin=performance.now();
        action();
        // Include style/layout. The clock here excludes the display's paint/frame interval.
        editor().lastElementChild.getBoundingClientRect();
        return performance.now()-begin;
      }
      function samples(action) {
        measure(()=>action(0));
        const times = Array.from({length:12},(_,i)=>measure(()=>action(i+1))).sort((a,b)=>a-b);
        return {median:+((times[5]+times[6])/2).toFixed(1),p95:+times[11].toFixed(1)};
      }
      const open = measure(()=>q('#view-tabs [data-view="sequence"]').click());
      await settle();
      const selection=samples(i=>{
        const n=q('[data-position="'+(i+50)+'"]');
        n.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,button:0}));
        document.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,button:0}));
      });
      const visibleSelection=q('[data-position="62"]')?.classList.contains("selected");
      const scroller=editor(), intervals=[];
      let last;
      await settle();
      for(let i=0;i<26;i++) {
        const current=await raf();
        if (last!==undefined) intervals.push(current-last);
        last=current;
        scroller.scrollTop+=110;
      }
      const scrollFrame=+(intervals.reduce((n,x)=>n+x,0)/intervals.length).toFixed(1);
      const scrollP95=+intervals.sort((a,b)=>a-b)[Math.ceil(.95*intervals.length)-1].toFixed(1);
      scroller.scrollTop=0;
      await settle();
      q("#direct-base-edit").click();
      await settle();
      const press=key=>{
        const el=editor();
        el.focus({preventScroll:true});
        el.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true}));
      };
      const cursor=samples(()=>press("ArrowRight"));
      const typing=samples(()=>press("N"));
      const inserted=editor().querySelectorAll('[data-base="N"]').length;
      return {open:+open.toFixed(1),selection,cursor,typing,scrollFrame,scrollP95,visibleSelection,inserted};
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.visibleSelection,true);
    assert.equal(result.inserted,13);
    const {visibleSelection,inserted,...timings}=result;
    measurements.push({length,...timings});
    await page.close();
  }
  const {version}=JSON.parse(await readFile(path.join(base,"../package.json"),"utf8"));
  console.log(JSON.stringify({version,engine,engineVersion:browser.version(),unit:"ms",samples:12,measurements},null,2));
} finally {
  await browser.close();
}
