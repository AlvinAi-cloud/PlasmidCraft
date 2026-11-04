import assert from 'node:assert/strict';
import {fixturePage,chromium,testOutput} from './ui-browser.mjs';
const browser=await chromium.launch({headless:true});const page=await fixturePage(browser,{viewport:{width:1440,height:1000}});
try{
 await page.goto(process.env.PLASMIDCRAFT_URL||'http://127.0.0.1:4317');
 await page.locator('#plasmid-map').waitFor();
 await page.getByRole('button',{name:'Tools',exact:true}).click();
 await page.locator('#app-tools-menu [data-command="assembly-workbench"]').click();
 await page.locator('#asm-method').selectOption('ligation');
 for(const width of[1440,1000,760]){
  await page.setViewportSize({width,height:850});
  const rows=page.locator('.assembly-end-options > label');assert.equal(await rows.count(),2);
  const a=await rows.nth(0).boundingBox(),b=await rows.nth(1).boundingBox();
  assert.ok(b.y>=a.y+a.height+10,'Two separate rows have clear spacing');
  const boxes=await page.locator('.assembly-end-options input').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,width:r.width};}));
  assert.ok(Math.abs(boxes[0].x-boxes[1].x)<1,'Checkboxes share the same column');
  const text=await rows.locator('span').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.x,overflow:n.scrollWidth>n.clientWidth+1};}));
  assert.ok(Math.abs(text[0].x-text[1].x)<1,'Text shares the same column');assert.ok(text.every(n=>!n.overflow),'Text wraps within each row');
  await page.locator('#asm-phosphorylate').check();await page.locator('#asm-blunt-ends').check();
  assert.equal(await page.locator('#asm-phosphorylate').isChecked(),true);assert.equal(await page.locator('#asm-blunt-ends').isChecked(),true);
  await page.locator('.assembly-end-options').screenshot({path:testOutput(`ligation-end-options-${width}.png`)});
 }
 await page.locator('#ai-assistant-button').click();
 const compactRows=page.locator('.assembly-end-options > label');
 const top=await compactRows.nth(0).boundingBox(),bottom=await compactRows.nth(1).boundingBox();
 assert.ok(bottom.y>=top.y+top.height+10,'Rows remain separated alongside AI');
 assert.ok(await compactRows.evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
 await page.locator('.assembly-end-options').screenshot({path:testOutput('ligation-end-options-760-with-ai.png')});
 console.log('Ligation layout passed at 1440/1000/760 px: separate rows, aligned columns, wrapping, clickable choices.');
}finally{await browser.close();}
