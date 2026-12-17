import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fixturePage, chromium, testOutput } from "./ui-browser.mjs";
import { syntheticTestRecord } from "./fixtures/synthetic-plasmid.mjs";
import { parseProject, serializeProject } from "../viewer/project.mjs";

const browser = await chromium.launch({headless:true});
const page = await fixturePage(browser,{viewport:{width:1350,height:930},acceptDownloads:true});
const errors = [];
page.on("pageerror", err => errors.push(err.message));
page.setDefaultTimeout(6500);
const loc = selector => page.locator(selector);
async function command(name) {
  await loc('.application-menus [data-command="'+name+'"]').first().evaluate(el=>el.click());
}
const tab = async name => loc("#document-tabs .name").filter({hasText:name}).first().click();
const view = async name => loc('#view-tabs [data-view="'+name+'"]').click();
async function load(name) {
  const source = { ...syntheticTestRecord(), name, assemblySource: {name:"Previous", length:4900,base1Offset:3} };
  await loc("#file-input").setInputFiles({name:name+".pcraft",mimeType:"application/json",buffer:Buffer.from(serializeProject(source))});
  await page.waitForFunction(n=>document.querySelector("#document-name").textContent===n,name);
}
async function download(selector) {
  const wait=page.waitForEvent("download");
  await loc(selector).click();
  return fs.readFile(await (await wait).path(),"utf8");
}
async function rename(name) {
  await loc("#document-name").click();
  const edit=loc("[data-plasmid-name-editor]");
  await edit.fill(name); await edit.press("Enter");
}
try {
  await page.goto(process.env.PLASMIDCRAFT_URL||"http://127.0.0.1:4317");
  await load("Alpha");
  await load("Beta");
  await command("set-origin");
  await loc("#dna-origin").fill("6");
  await page.getByRole("button",{name:"Preview changes",exact:true}).click();
  await loc("#apply-sequence-tool").click();
  assert.equal(parseProject(await download("#save-project-button")).assemblySource,undefined);
  await loc("#undo-button").click();
  assert.equal(parseProject(await download("#save-project-button")).assemblySource.base1Offset,3);
  await loc("#redo-button").click();
  assert.equal(parseProject(await download("#save-project-button")).assemblySource,undefined);
  await command("view-history");
  assert.equal(await loc('#view-tabs [data-view="history"],#view-tabs [data-view="changes"]').count(),0);
  await loc('[data-action="compare-state"][data-history-id="0"]').click();
  assert.match(await loc(".change-stats").textContent(), /Shifted origin/);
  assert.match(await loc(".changes-notice").first().textContent(), /base 6 /);
  await page.screenshot({path:testOutput("what-changed.png")});
  await loc("#compare-baseline").selectOption("saved");
  assert.match(await loc(".change-stats").textContent(),/SequenceUnchanged/);
  await view("map");
  await loc("#map-tight").check();
  await view("sequence");
  await loc("#sequence-search").fill("AAA");
  await page.waitForFunction(()=>document.querySelector("#search-status").textContent.length>0);
  await loc("#inspector .annotation-row").first().click();
  const selection=await loc("#selection-status").textContent();
  const top=await loc("#sequence-editor").evaluate(el=>{el.scrollTop=1600;return el.scrollTop;});
  await tab("Alpha");
  assert.equal(await loc("#map-tight").isChecked(),false);
  await tab("Beta");
  assert.equal(await loc("#sequence-search").inputValue(),"AAA");
  assert.equal(await loc("#selection-status").textContent(),selection);
  assert.ok(Math.abs((await loc("#sequence-editor").evaluate(el=>el.scrollTop))-top)<4);
  await loc("#navigate-back").click();
  assert.equal(await loc("#document-name").textContent(),"Alpha");
  await loc("#navigate-forward").click();
  assert.equal(await loc("#document-name").textContent(),"Beta");
  await view("map");
  assert.equal(await loc("#map-tight").isChecked(),true);
  await command("design-gibson");
  const sourceId = await loc("#document-tabs .file-tab").filter({hasText:"Alpha"}).getAttribute("data-document");
  await loc("#clone-name").fill("Design one");
  await loc("#clone-source").selectOption(sourceId);
  await loc('[data-wf-action="cloning-add"]').click();
  await loc('[data-new-tool]').click();
  await loc("#clone-name").fill("Design two");
  await loc('[data-wf-action="cloning-add"]').click();
  await loc('[data-tool-page="assembly"]').click();
  assert.equal(await loc("#clone-name").inputValue(),"Design one");
  await loc('[data-close-document="'+sourceId+'"]').click();
  assert.equal(await loc("#cloning-parts .wf-order-row").count(),1);
  assert.match(await loc("#main-panel").textContent(),/snapshot is included/);
  const draft = JSON.parse(await download('[data-wf-action="cloning-draft-save"]'));
  assert.equal(draft.sources[0].name,"Alpha");
  await load("Alpha");
  await loc('[data-tool-page="assembly"]').click();
  assert.doesNotMatch(await loc("#main-panel").textContent(),/snapshot is included/);
  await rename("Beta edited");
  await command("recover");
  await loc('[data-decision="now"]').click();
  await loc("#recovery-status").waitFor({state:"visible"});
  // Closing Alpha can leave the badge visible from a previous backup. Wait for this write.
  await loc("#toast").filter({hasText:"Saved a local recovery snapshot."}).waitFor({state:"visible"});
  await page.reload();
  await loc("#plasmid-map").waitFor();
  await command("recover");
  await loc('[data-decision="restore"]').waitFor();
  await page.screenshot({path:testOutput("workspace-recovery.png")});
  await loc('[data-decision="restore"]').click();
  await page.waitForFunction(()=>document.querySelector("#document-name").textContent==="Beta edited");
  assert.equal(await loc("#dirty-indicator").isVisible(),true);
  assert.equal(await loc("[data-tool-page]").count(),2);
  await loc('[data-tool-page="assembly"]').click();
  assert.equal(await loc("#clone-name").inputValue(),"Design one");
  await loc('[data-tool-page]').nth(1).click();
  assert.equal(await loc("#clone-name").inputValue(),"Design two");
  await loc(".file-tab.active .close-tab").click();
  await loc('[data-decision="cancel"]').click();
  assert.equal(await loc("#document-name").textContent(),"Beta edited");
  await loc(".file-tab.active .close-tab").click();
  await loc('[data-decision="discard"]').click();
  await loc("#file-input").setInputFiles([
    {name:"missing.pcraft",mimeType:"application/json",buffer:Buffer.from("bad")},
    {name:"Good.fa",mimeType:"text/plain",buffer:Buffer.from(">Good\nNNNN\n")}
  ]);
  await page.waitForFunction(()=>document.querySelector("#toast").textContent.includes("missing.pcraft"));
  assert.match(await loc("#toast").textContent(),/Opened 1 .*1 failed to open/);
  assert.deepEqual(errors,[]);
  console.log("Workspace navigation, origin metadata, independent tabs, saved snapshots, reconnect, crash recovery and mixed imports passed.");
} finally {await browser.close();}
