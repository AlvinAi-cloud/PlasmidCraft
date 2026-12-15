import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {chromium,testOutput} from "./ui-browser.mjs";
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
const errors=[];
page.on("pageerror",error=>errors.push(error.message));
const l=s=>page.locator(s);
const command=async id=>l('.application-menus [data-command="'+id+'"]').first().evaluate(el=>el.click());
const view=async id=>l('#view-tabs [data-view="'+id+'"]').click();
const capture=name=>page.screenshot({path:testOutput(name+".png")});
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
page.setDefaultTimeout(8500);
async function exported(selector) {
  const pending = page.waitForEvent("download");
  await l(selector).click();
  return fs.readFile(await (await pending).path());
}
async function mapCheck() {
  const overlap=await page.evaluate(()=>{
    const svg=document.querySelector("#plasmid-map"), box=svg.getBoundingClientRect();
    const labels=Array.from(svg.querySelectorAll(".feature-label text,.enzyme-map-label text,.feature-arc text"),element=>element.getBoundingClientRect());
    return labels.flatMap((r,i)=>[
      ...(r.top<box.top-1||r.bottom>box.bottom+1||r.left<box.left-1||r.right>box.right+1?["outside "+i]:[]),
      ...labels.slice(i+1).filter(q=>Math.min(q.right,r.right)>Math.max(q.left,r.left)+.5&&
        Math.min(q.bottom,r.bottom)>Math.max(q.top,r.top)+.5).map(()=>"overlap "+i)
    ]);
  });
  assert.deepEqual(overlap,[]);
}
try {
  await page.goto(process.env.PLASMIDCRAFT_URL||"http://127.0.0.1:4317");
  await l("#plasmid-map").waitFor();
  await mapCheck();
  await capture("workspace-map");
  await l("#focus-editor").click();
  assert.ok(await l(".commandbar").isHidden());
  assert.ok(await l("#inspector").isHidden());
  await page.keyboard.press("Escape");
  assert.ok(await l("#inspector").isVisible());
  assert.ok(await l(".commandbar").isVisible());
  await l('.inspector-toggle[data-section="annotations"]').click();
  assert.equal(await l(".annotation-list").isVisible(),false);
  await page.keyboard.press("Control+k");
  await l("#workspace-query").fill("promoter");
  await capture("search-workspace");
  await l("#workspace-query").press("ArrowDown");
  await l("#workspace-query").press("Enter");
  assert.match(await l("#inspector .inspector-name").textContent(), /promoter/i);
  assert.equal(await l(".annotation-list").isVisible(),false);
  await l('.inspector-toggle[data-section="annotations"]').click();
  await l('[data-action="zoom-in"]').click();
  await l('[data-action="zoom-in"]').click();
  assert.ok(await l(".map-canvas").evaluate(el=>el.scrollWidth>el.clientWidth && el.scrollLeft>0 && el.scrollTop>0));
  await l("#export-button").click();
  await l('#export-menu [data-command="export-figure"]').click();
  await l("#figure-transparent").check();
  await l("#figure-enzymes").uncheck();
  await l("#figure-title").uncheck();
  const svg=(await exported("#figure-save")).toString();
  assert.doesNotMatch(svg,/pET-21b|data-feature|data-guide|map-highlight|map-chosen|data-rename|role="button"|scale\(1\.2\)|fill="white"|enzyme-map-label/);
  assert.match(svg,/feature-label/);
  await command("export-figure");
  await l("#figure-format").selectOption("png");
  await l("#figure-size").selectOption("1800");
  await l("#figure-transparent").check();
  await page.waitForFunction(()=>document.querySelector("#figure-preview")?.naturalWidth===1800);
  await capture("export-figure");
  const png=await exported("#figure-save");
  assert.equal(png.readUInt32BE(16),1800);
  assert.equal(png.readUInt32BE(20),1128);
  assert.ok(png.byteLength>30000);
  assert.equal(await l('[data-layer="showEnzymes"]').isChecked(),true);
  assert.equal(await l('.zoom-controls > span').textContent(),"120%");
  await l('[data-action="zoom-reset"]').click();
  await l('[data-layout="linear"]').click();
  await mapCheck();
  await capture("workspace-linear");
  await l("#undo-button").click();
  await l("#workspace-search").click();
  await l("#workspace-query").fill("Edit history");
  await l("#workspace-query").press("Enter");
  await l("#edit-history").waitFor();
  await l('[data-action="return-editor"]').click();
  await l("#plasmid-map").waitFor();
  await view("features");
  const length=l('.workspace-table th').nth(4);
  await length.locator(".table-sort").click();
  const lengths=await l(".workspace-table tbody tr td:nth-child(5)").allTextContents();
  const sizes=lengths.map(t=>Number(t.replace(/\D/g,"")));
  assert.deepEqual(sizes,[...sizes].sort((a,b)=>a-b));
  const cell=l(".workspace-table th").nth(1);
  const before=(await cell.boundingBox()).width;
  await cell.locator(".table-resize").press("ArrowRight");
  assert.ok((await cell.boundingBox()).width>before+6);
  await l("#table-filter").fill("promoter");
  await view("sequence");
  await page.keyboard.press("Alt+ArrowLeft");
  assert.equal(await l("#table-filter").inputValue(),"promoter");
  assert.ok((await cell.boundingBox()).width>before+6);
  assert.equal(await length.getAttribute("aria-sort"),"ascending");
  await l("#table-filter").fill("");
  await capture("workspace-table");
  await command("add-feature");
  await l("#modal .modal-header").press("ArrowLeft");
  await l("#modal .dialog-resize-handle").press("Shift+ArrowLeft");
  await frames();
  const initial=await l("#modal").boundingBox();
  await l("#modal .modal-header").press("Escape");
  await command("add-feature");
  await frames();
  const returned=await l("#modal").boundingBox();
  assert.ok(Math.abs(initial.x-returned.x)<3 && Math.abs(initial.width-returned.width)<3);
  await l("#modal .modal-header").press("Escape");
  await command("preferences");
  await l("#update-channel").selectOption("preview");
  await l("#ui-scale").selectOption("115");
  assert.equal(await page.evaluate(()=>localStorage.getItem("pcraft.scale")),"115");
  await l("#auto-recovery").uncheck();
  await l("#auto-recovery:enabled").waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem("pcraft.recovery")),"off");
  await l("#auto-recovery").check();
  await l("#modal .modal-header").press("Escape");
  await page.keyboard.press("Control+0");
  assert.equal(await page.evaluate(()=>localStorage.getItem("pcraft.scale")),"100");
  await page.reload();
  await command("preferences");
  assert.equal(await l("#update-channel").inputValue(),"preview");
  await l("#modal .modal-header").press("Escape");
  for (const [width,height] of [[1280,800],[1024,768],[760,600]]) {
    await page.setViewportSize({width,height});
    await frames();
    await mapCheck();
    assert.ok(await l(".commandbar").evaluate(el=>el.scrollWidth <= el.clientWidth+1),"toolbar fits "+width);
    assert.ok((await l("#view-tabs").boundingBox()).y < height-15);
    if(width===760) {
      await capture("workspace-small");
      const h=(await l(".map-canvas").boundingBox()).height;
      await l("#focus-editor").click();
      await frames();
      assert.ok((await l(".map-canvas").boundingBox()).height>h+100);
      assert.equal(await l("#focus-editor").getAttribute("aria-pressed"),"true");
      await capture("workspace-focus");
      const plus=l('[data-action="zoom-in"]');
      for (let n=0;n<16;n++) await plus.click();
      assert.equal(await l(".zoom-controls > span").textContent(),"300%");
      const canvas=l(".map-canvas");
      const before=await canvas.evaluate(el=>[el.scrollLeft,el.scrollTop]);
      const start=await canvas.evaluate(el=>{
        const r=el.getBoundingClientRect();
        for(let y=25;y<r.height-68;y+=25) for(let x=25;x<r.width-81;x+=25) {
          const point={x:r.x+x,y:r.y+y};
          const target=document.elementFromPoint(point.x,point.y);
          if(target?.matches('svg,rect[fill="white"]')) return point;
        }
      });
      assert.ok(start,"visible blank space");
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      assert.equal(await canvas.evaluate(el=>el.classList.contains("panning")),true);
      await page.mouse.move(start.x+56,start.y+42,{steps:8});
      await page.mouse.up();
      const after=await canvas.evaluate(el=>[el.scrollLeft,el.scrollTop]);
      assert.ok(after[0] <= before[0]-40 && after[1] <= before[1]-32,"pan enlarged map "+[before,after]);
      assert.equal(await canvas.evaluate(el=>el.classList.contains("panning")),false);
      await l('[data-action="zoom-reset"]').click();
      await view("sequence");
      await l("#sequence-editor").waitFor();
      await l("#focus-editor").click();
      await frames();
      assert.equal(await l("#focus-editor").getAttribute("aria-pressed"),"false");
      assert.ok(await l(".commandbar").isVisible());
      assert.ok(await l("#sequence-editor").isVisible());
    }
  }
  assert.deepEqual(errors,[]);
  console.log("Workspace layout, map label bounds, figure controls/PNG/SVG, zoom, search, sorting, resizing, remembered positions and preferences passed.");
} finally {await browser.close();}

