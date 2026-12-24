import {chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
const label=process.argv[2]??'after';
mkdirSync('artifacts',{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/src/controller/host.ts',route=>route.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} update(){} show(){} hide(){} setMode(){} }'}));
 await page.goto('http://127.0.0.1:4178');
 try{await page.locator('.start-button').waitFor({timeout:15000});}catch(e){console.log(JSON.stringify({errors,body:await page.locator('body').innerText()}));throw e;}
 await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();
 await page.waitForTimeout(2200);
 await page.screenshot({path:`artifacts/players-${label}-gameplay.png`});
 const stats=await page.evaluate(async()=>{
  const {renderer:r,match:m}=window.__classico;m.paused=true;
  const info=r.renderer.info;
  const result={calls:info.render.calls,triangles:info.render.triangles,textures:info.memory.textures,geometries:info.memory.geometries,hairLods:r.players.map(p=>p.hair.geometries.map(g=>g.index.count/3))};
  document.querySelectorAll('body > :not(canvas)').forEach(e=>{if(!e.contains(r.renderer.domElement))e.style.visibility='hidden';});
  document.querySelectorAll('.hud,.screen,.phone-pairing').forEach(e=>e.style.visibility='hidden');
  for(let i=0;i<r.players.length;i++){const p=r.players[i];p.root.visible=i<5;p.update({x:(i%5-2)*.8,z:0,angle:0,speed:0,anim:'run',animTime:0},.05,160);for(let j=0;j<30;j++)p.update({x:(i%5-2)*.8,z:0,angle:0,speed:0,anim:'run',animTime:0},.05,160);}
  r.camera.camera.position.set(0,1.25,5.3);r.camera.camera.lookAt(0,1,0);r.camera.camera.updateMatrixWorld();
  r.ring.visible=r.pointer.visible=false;for(let i=0;i<10;i++)r.contactShadows.update(r.players[i],i);r.contactShadows.commit();r.renderer.render(r.scene,r.camera.camera);
  return result;
 });
 await page.screenshot({path:`artifacts/players-${label}-lineup.png`});
 await page.evaluate(()=>{const r=window.__classico.renderer;for(let i=0;i<10;i++)r.players[i].root.visible=i>=5;r.renderer.render(r.scene,r.camera.camera);});
 await page.screenshot({path:`artifacts/players-${label}-barcelona.png`});
 // Close view uses the same real game meshes and materials.
 await page.evaluate(()=>{const r=window.__classico.renderer;for(let i=0;i<10;i++)r.players[i].root.visible=i===1;r.camera.camera.position.set(-.65,1.65,.95);r.camera.camera.lookAt(-.8,1.65,0);r.renderer.render(r.scene,r.camera.camera);});
 await page.screenshot({path:`artifacts/players-${label}-face.png`});
 await page.evaluate(()=>{const r=window.__classico.renderer;for(let i=0;i<10;i++){const p=r.players[i];p.root.visible=i<5;for(let n=0;n<25;n++)p.update({x:(i%5-2)*.8,z:0,angle:.45,speed:4.2,anim:'run',animTime:n*.016},.016,150);}r.camera.camera.position.set(0,1.25,5.3);r.camera.camera.lookAt(0,1,0);r.renderer.render(r.scene,r.camera.camera);});
 await page.screenshot({path:`artifacts/players-${label}-running.png`});
 writeFileSync(`artifacts/players-${label}.json`,JSON.stringify({errors,stats},null,2));console.log(JSON.stringify({errors,stats}));if(errors.length)process.exitCode=1;
}finally{await browser.close();}
