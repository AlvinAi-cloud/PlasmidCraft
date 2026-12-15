// The shipping desktop layout uses the OS menu. Exercise it independently
// of file simulations, with the same unedited example as a new app profile.
import assert from "node:assert/strict";
import {chromium,testOutput} from "./ui-browser.mjs";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:945}});
const errors=[];
page.setDefaultTimeout(8000);
page.on("pageerror",error=>errors.push(error.message));
const loc = s=>page.locator(s);
const capture = async name=>{
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
  await page.screenshot({path:testOutput("desktop-"+name+".png")});
};
try {
  await page.addInitScript(()=>{
    window.__TAURI_INTERNALS__={};
    window.__TAURI__={
      core:{invoke:async command=>command==="take_open_documents"?[]:command==="chatgpt_status"?{accounts:[]}:null},
      dialog:{open:async()=>null,save:async()=>null},fs:{},
      window:{getCurrentWindow:()=>({setTitle:async title=>{window.windowTitle=title;},onCloseRequested:async()=>()=>{}})},
      event:{listen:async(name,handler)=>{if(name==="plasmidcraft-menu")window.menu=action=>handler({payload:action});return()=>{};}}
    };
  });
  await page.goto(process.env.PLASMIDCRAFT_URL||"http://127.0.0.1:4317");
  await page.waitForFunction(()=>typeof window.menu==="function" && window.windowTitle);
  await loc("#plasmid-map").waitFor();
  assert.ok(await loc(".application-bar").isHidden());
  assert.ok(await loc(".statusbar #version-label").isVisible());
  assert.equal(await loc('#view-tabs [data-view="history"], #view-tabs [data-view="changes"]').count(),0);
  await capture("map");
  async function verifyGuides(){
    const svg=loc("#plasmid-map");
    const labels=svg.locator("[data-guide]");
    const lines=svg.locator("[data-guide-line]");
    assert.ok(await labels.count()>0);
    assert.equal(await labels.count(),await lines.count());
    const sample=svg.locator("[data-guide][data-feature]").first();
    await sample.locator("rect[aria-hidden=true]").hover();
    const i=await sample.getAttribute("data-guide");
    const line=svg.locator('[data-guide-line="'+i+'"]');
    assert.equal(await line.evaluate(n=>getComputedStyle(n).strokeWidth),"2px");
    await page.mouse.move(10,10);
    await sample.focus();
    assert.equal(await line.evaluate(n=>getComputedStyle(n).strokeWidth),"2px");
    await page.keyboard.press("Enter");
    assert.equal(await sample.getAttribute("aria-pressed"),"true");
    assert.ok(await sample.evaluate(n=>document.activeElement===n));
    await page.keyboard.press("Space");
    assert.equal(await sample.getAttribute("aria-pressed"),"false");
    assert.equal(await svg.locator(".map-chosen").count(),0);
    await loc("#workspace-search").focus();
    assert.equal(await svg.locator(".map-highlight").count(),0);
  }
  await verifyGuides();
  await page.evaluate(()=>window.menu("workspace-search"));
  await loc("#workspace-query").fill("promoter");
  await capture("search");
  await page.keyboard.press("Escape");
  await page.evaluate(()=>window.menu("export-figure"));
  await loc("#figure-format").selectOption("png");
  await loc("#figure-size").selectOption("1800");
  await loc("#figure-enzymes").uncheck();
  await page.waitForFunction(()=>document.querySelector("#figure-preview")?.naturalWidth===1800);
  await capture("figure");
  await page.keyboard.press("Escape");
  for(const key of ["view-changes","view-history"]){
    await page.evaluate(key=>window.menu(key),key);
    await loc('[data-action="return-editor"]').click();
    await loc("#plasmid-map").waitFor();
  }
  await page.evaluate(()=>window.menu("view-sequence"));
  await loc("#sequence-editor").waitFor();
  await capture("sequence");
  assert.ok(await loc(".sequence-legend").isHidden());
  assert.ok(await loc("#sequence-frame-code").isHidden());
  await loc("#sequence-editor").evaluate(el=>{el.scrollTop=1750;});
  await loc("#direct-base-edit").check();
  const pos=Number(await loc(".sequence-caret[data-position]").first().getAttribute("data-position"));
  assert.ok(pos>0, "starting Edit bases should keep the current reading position");
  await loc("#direct-base-edit").uncheck();
  await loc('[data-layer="showFeatures"]').uncheck();
  assert.equal(await loc(".sequence-annotation").count(),0);
  await loc('[data-layer="showFeatures"]').check();
  await page.evaluate(()=>window.menu("view-map"));
  await loc("#plasmid-map").waitFor();
  await loc('[data-layout="linear"]').click();
  await verifyGuides();
  await loc("#undo-button").click();
  await loc("#plasmid-map .feature-label").first().waitFor();
  await loc("#map-tight").check();
  await loc("#tight-choose").click();
  assert.equal(await loc("#plasmid-map circle").count(),1);
  assert.equal(await loc(".tight-row").count(),14);
  await capture("tight-choices");
  for(const [width,height] of [[1140,760],[900,660],[760,600]]){
    await page.setViewportSize({width,height});
    await capture("tight-"+width);
    for (const selector of [".map-toolbar", "#tight-choices", ".tight-rows", ".tight-frame"]) {
      assert.ok(await loc(selector).evaluate(el=>el.clientHeight>0 && el.scrollWidth<=el.clientWidth+2),
        selector+" fits at "+width);
    }
    assert.ok(await loc(".map-canvas").evaluate(el=>el.clientHeight>100));
  }
  await loc("#tight-close").click();
  await loc("#map-tight").uncheck();
  for(const [width,height] of [[1140,760],[900,660],[760,600]]){
    await page.setViewportSize({width,height});
    await capture(width);
    assert.ok(await loc(".commandbar").evaluate(el=>el.scrollWidth<=el.clientWidth+2),"Toolbar should fit at "+width);
    assert.ok(await loc("#focus-editor").isVisible());
    assert.ok(await loc("#plasmid-map").isVisible());
  }
  await page.evaluate(()=>window.menu("focus-editor"));
  await capture("focus");
  assert.ok(await loc(".commandbar").isHidden());
  await loc("#focus-editor").click();
  assert.ok(await loc(".commandbar").isVisible());
  assert.deepEqual(errors,[]);
  console.log("Desktop layout, native menu actions, review navigation, search, figure preview and compact windows passed.");
} finally {await browser.close();}

