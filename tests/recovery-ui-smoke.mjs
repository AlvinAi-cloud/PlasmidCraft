import assert from "node:assert/strict";
import { chromium, fixturePage } from "./ui-browser.mjs";

const browser = await chromium.launch({ headless:true });
const context = await browser.newContext({ viewport:{ width:1250, height:820 } });
const errors = [];
async function windowPage(desktop) {
  const page = await fixturePage(context, {});
  page.setDefaultTimeout(10000);
  page.on("pageerror", err => errors.push(err.message));
  if (desktop) await page.addInitScript(() => {
    window.__TAURI_INTERNALS__={};
    window.__TAURI__={
      core:{invoke:async command=>command==="take_open_documents"?[]:command==="chatgpt_status"?{accounts:[]}:null},
      dialog:{open:async()=>null, save:async()=>null}, fs:{},
      window:{ getCurrentWindow:()=>({
        setTitle:async()=>{},
        onCloseRequested:async fn=>{
          window.closeRequest=()=>fn({preventDefault(){}});
          return ()=>{};
        },
        destroy:async()=>{
          if(window.blockClose) throw new Error("Native close failed");
          window.destroyed=true;
        }
      })},
      event:{listen:async(name,fn)=>{
        if(name==="plasmidcraft-menu")window.menu=action=>fn({payload:action});
        return ()=>{};
      }}
    };
  });
  await page.goto(process.env.PLASMIDCRAFT_URL||"http://127.0.0.1:4317");
  await page.locator("#plasmid-map").waitFor();
  if (desktop) await page.waitForFunction(()=>typeof window.menu==="function");
  return page;
}
const sessions = page => page.evaluate(()=>new Promise((resolve,reject)=>{
  const open = indexedDB.open("plasmidcraft.recovery");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db=open.result, query=db.transaction("sessions").objectStore("sessions").getAll();
    query.onsuccess=()=>{db.close(); resolve(query.result);};
    query.onerror=()=>reject(query.error);
  };
}));
const recover = page => page.locator('.application-menus [data-command="recover"]').first().evaluate(el=>el.click());
const decision = (page,id) => page.locator('[data-decision="'+id+'"]');
const close = page => page.evaluate(()=>{void window.closeRequest();});
try {
  const p = await windowPage(true);
  await p.locator("#document-name").click();
  const edit = p.locator("[data-plasmid-name-editor]");
  await edit.fill("Unfinished draft");
  await edit.press("Enter");
  await p.locator("#recovery-status").waitFor();
  const [copy] = await sessions(p);
  assert.equal(copy.records.length, 1);
  assert.match(copy.records[0].project,/Unfinished draft/);
  await p.evaluate(async()=>{
    const {storeSession}=await import("./recovery.mjs");
    await storeSession({id:"outdated",version:1,records:[],proteins:[],time:Date.now()-15*86400000});
  });
  const q = await windowPage(false);
  await recover(q);
  if (await q.evaluate(()=>!!navigator.locks?.request)) {
    await decision(q,"ok").click();
  } else {
    await decision(q,"cancel").click();
  }
  assert.deepEqual((await sessions(q)).map(s=>s.id),[copy.id]);
  // Force an IndexedDB deletion failure. Toggling recovery and quitting
  // should both allow returning to the editor with the backup still enabled.
  await p.bringToFront();
  await p.evaluate(()=>{
    window.originalDelete=IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete=function(key){
      if(this.name==="sessions") throw new Error("Test storage unavailable");
      return window.originalDelete.call(this,key);
    };
    window.menu("preferences");
  });
  await p.locator("#auto-recovery").evaluate(el=>el.click());
  await p.locator("#auto-recovery:enabled").waitFor();
  assert.ok(await p.locator("#auto-recovery").isChecked());
  assert.equal(await p.evaluate(()=>localStorage.getItem("pcraft.recovery")),"on");
  await p.keyboard.press("Escape");
  await close(p);
  await decision(p,"discard").click();
  await decision(p,"quit").waitFor();
  await decision(p,"cancel").click();
  assert.equal(await p.evaluate(()=>!!window.destroyed),false);
  assert.equal((await sessions(p)).length,1);
  await p.evaluate(()=>{
    IDBObjectStore.prototype.delete=window.originalDelete;
    window.blockClose=true;
  });
  await close(p);
  await decision(p,"discard").click();
  await p.waitForFunction(()=>document.querySelector("#toast").textContent.includes("Native close failed"));
  await p.locator("#recovery-status").waitFor();
  assert.equal((await sessions(p))[0].id,copy.id);
  await p.close();
  await q.bringToFront();
  await q.evaluate(async()=>{
    const {storeSession}=await import("./recovery.mjs");
    await storeSession({id:"unreadable",version:1,records:[{project:"broken"}],proteins:[],time:Date.now()+500});
  });
  await recover(q);
  await decision(q,"next").click();
  assert.match(await q.locator("#file-decision").textContent(),/Unfinished draft/);
  await decision(q,"cancel").click();
  assert.equal((await sessions(q)).length,2);
  await recover(q);
  await decision(q,"delete").click();
  await decision(q,"cancel").click();
  assert.equal((await sessions(q)).length,2);
  await recover(q);
  await decision(q,"delete").click();
  await decision(q,"discard").click();
  await decision(q,"cancel").click();
  assert.equal((await sessions(q)).length,1);
  const r = await windowPage(true);
  await decision(r,"restore").click();
  await r.waitForFunction(()=>document.querySelector("#document-name").textContent==="Unfinished draft");
  await r.locator("#recovery-status").waitFor();
  assert.ok(await r.locator(".file-tab.active .unsaved-dot").isVisible());
  await close(r);
  await decision(r,"discard").click();
  await r.waitForFunction(()=>window.destroyed===true);
  assert.equal((await sessions(r)).length,0);
  assert.deepEqual(errors,[]);
  console.log("Recovery checks passed for automatic saves, live sessions, expiry, storage and close failures, multiple backups, discard and restart.");
} finally {await browser.close();}

