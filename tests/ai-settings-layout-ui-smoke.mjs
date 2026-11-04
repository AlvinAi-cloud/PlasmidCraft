import assert from 'node:assert/strict';
import {fixturePage,chromium,testOutput} from './ui-browser.mjs';
const browser=await chromium.launch({headless:true});const page=await fixturePage(browser,{viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 await page.addInitScript(()=>{
  window.__TAURI_INTERNALS__={};window.__TAURI__={
   core:{invoke:async command=>command==='take_open_documents'?[]:command==='chatgpt_status'?{accounts:[]}:null},
   dialog:{open:async()=>null,save:async()=>null,confirm:async()=>false},
   fs:{stat:async()=>({size:0}),readFile:async()=>new Uint8Array(),writeFile:async()=>{}},
   window:{getCurrentWindow:()=>({setTitle:async()=>{},onCloseRequested:async()=>()=>{},close:async()=>{}})},
   event:{listen:async(name,handler)=>{if(name==='plasmidcraft-menu')window.settingsMenu=action=>handler({payload:action});return()=>{};}},
   clipboardManager:{writeText:async()=>{}}
  };
 });
 await page.goto(process.env.PLASMIDCRAFT_URL||'http://127.0.0.1:4317');
 await page.waitForFunction(()=>typeof window.settingsMenu==='function');
 await page.evaluate(()=>window.settingsMenu('ai-settings'));
 const dialog=page.locator('#ai-settings-dialog');await dialog.waitFor();
 assert.equal(await page.locator('#ai-api-section').isVisible(),true);
 assert.equal(await page.locator('#ai-chatgpt-section').isVisible(),false);
 assert.equal(await page.locator('#ai-endpoint').isVisible(),false);
 await page.locator('#ai-provider').selectOption('compatible');assert.equal(await page.locator('#ai-endpoint').isVisible(),true);
 assert.ok(await page.locator('#ai-api-section').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('.ai-settings-models'))&Node.DOCUMENT_POSITION_FOLLOWING)));
 await page.screenshot({path:testOutput('ai-settings-api-rdatacraft.png')});
 await page.locator('input[name="ai-connection-type"][value="chatgpt"]').check();
 assert.equal(await page.locator('#ai-chatgpt-section').isVisible(),true);
 assert.equal(await page.locator('#ai-api-section').isVisible(),false);
 assert.equal(await page.locator('#chatgpt-account-panel [data-ai="chatgpt-new"]').isVisible(),true);
 assert.equal(await page.locator('#ai-settings-dialog details').count(),0,'No nested disclosure panels');
 await page.screenshot({path:testOutput('ai-settings-chatgpt-rdatacraft.png')});
 await page.setViewportSize({width:760,height:600});
 assert.ok(await page.locator('#ai_connection_dialog').evaluate(el=>el.clientHeight>100&&el.scrollWidth<=el.clientWidth+1));
 await page.locator('input[name="ai-connection-type"][value="api"]').check();
 await page.locator('#ai-key').fill('synthetic-layout-key');
 await page.locator('[data-ai="connect"]').click();
 assert.equal(await page.locator('#ai-key').inputValue(),'synthetic-layout-key','Missing model does not discard the entered key');
 assert.match(await page.locator('#ai-settings-dialog .modal-error').textContent(),/Choose an available model/);
 await page.locator('[data-ai="settings-close"]').click();assert.equal(await dialog.evaluate(el=>el.open),false);
 assert.deepEqual(errors,[]);
 console.log('RDataCraft settings layout passed: mode sections, provider URL, ordered models, account controls, narrow scroll and close.');
}finally{await browser.close();}
