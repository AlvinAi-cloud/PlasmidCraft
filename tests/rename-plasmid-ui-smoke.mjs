import assert from 'node:assert/strict';
import {chromium} from './ui-browser.mjs';
const browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});
async function editMapName() {
 const target=page.locator('#plasmid-map [data-rename-plasmid]').first();
 const box=await target.boundingBox(); await target.click();
 const input=page.getByRole('textbox',{name:'Plasmid name',exact:true});
 const field=await input.boundingBox();
 const centerX=await target.evaluate(el=>{const label=el.closest('svg').querySelector('text[data-rename-plasmid]');return new DOMPoint(label.x.baseVal.getItem(0).value,label.y.baseVal.getItem(0).value).matrixTransform(label.getScreenCTM()).x;});
 assert.ok(Math.abs(field.x+field.width/2-centerX)<1,'Edit box uses the exact displayed text anchor');
 assert.ok(Math.abs(field.y+field.height/2-box.y-box.height/2)<4,'Edit field is centered on the map name');
 assert.equal(await page.locator('#document-name input').count(),0,'Map editing does not move to the heading');
 assert.equal(await input.evaluate(el=>document.activeElement===el),true);
}
try{
await page.goto(process.env.PLASMIDCRAFT_URL||'http://127.0.0.1:4317');
const heading=page.locator('#document-name');await heading.waitFor();const original=await heading.textContent();
await editMapName();
const input=page.getByRole('textbox',{name:'Plasmid name',exact:true});await input.fill('Map renamed plasmid');await input.press('Enter');assert.equal(await heading.textContent(),'Map renamed plasmid');
await page.locator('#undo-button').click();assert.equal(await heading.textContent(),original);await page.locator('#redo-button').click();assert.equal(await heading.textContent(),'Map renamed plasmid');
await heading.click();await input.fill('Canceled');await input.press('Escape');assert.equal(await heading.textContent(),'Map renamed plasmid');
await page.locator('#map-tight').check();
await editMapName();await input.fill('Tight map renamed');await input.press('Enter');assert.equal(await heading.textContent(),'Tight map renamed');
await page.getByRole('button',{name:'Linear',exact:true}).click();
await editMapName();await input.fill('Linear map renamed');await input.press('Enter');assert.equal(await heading.textContent(),'Linear map renamed');
console.log('Heading/circular/tight/linear map rename and Undo/Redo/Cancel passed.');
}finally{await browser.close();}
