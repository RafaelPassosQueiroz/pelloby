import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import sharp from 'sharp';
const label=process.argv[2]??'after',browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/src/controller/host.ts',route=>route.fulfill({contentType:'application/javascript',body:'export class PhoneHost { constructor(){} tick(){} update(){} show(){} hide(){} setMode(){} }'}));
 await page.goto('http://127.0.0.1:4178');await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();await page.waitForTimeout(1800);
 await page.evaluate(()=>document.querySelectorAll('.phone-pairing').forEach(e=>e.style.display='none'));
 const stats=await page.evaluate(async()=>{
  const frames=[];let previous=performance.now();await new Promise(resolve=>{const step=now=>{frames.push(now-previous);previous=now;if(frames.length<240)requestAnimationFrame(step);else resolve();};requestAnimationFrame(step);});
  const info=window.__classico.renderer.renderer.info,values=frames.slice(1).sort((a,b)=>a-b),mean=values.reduce((a,b)=>a+b,0)/values.length;
  return {fps:1000/mean,meanMs:mean,p95Ms:values[Math.floor(values.length*.95)],calls:info.render.calls,triangles:info.render.triangles,textures:info.memory.textures,geometries:info.memory.geometries};
 });
 await page.screenshot({path:`artifacts/lighting-${label}-gameplay.png`});
 await page.evaluate(()=>{const r=window.__classico.renderer,m=window.__classico.match;m.paused=true;document.querySelectorAll('.hud,.screen').forEach(e=>e.style.visibility='hidden');for(let i=0;i<10;i++){const p=m.players[i];p.x=(i%5-2)*.85;p.z=0;p.angle=0;p.vx=p.vz=0;r.players[i].root.visible=i<5;}r.dirty=true;r.render(m,0);for(let i=0;i<5;i++)for(let j=0;j<30;j++)r.players[i].update({x:(i-2)*.85,z:0,angle:0,speed:0,anim:'run',animTime:0},1/60,160);if(r.contactShadows.update){for(let i=0;i<10;i++)r.contactShadows.update(r.players[i],i);r.contactShadows.commit();}r.pointer.visible=r.ring.visible=false;});
 // Freeze and reframe through the real renderer so animated shadows use the same poses.
 await page.evaluate(()=>{const r=window.__classico.renderer;r.camera.camera.position.set(-3,3,6);r.camera.camera.lookAt(0,1,0);r.renderer.render(r.scene,r.camera.camera);});
 await page.screenshot({path:`artifacts/lighting-${label}-players.png`});
 const withShadow=await page.screenshot();await page.evaluate(()=>{const r=window.__classico.renderer;r.contactShadows.mesh.visible=false;r.renderer.render(r.scene,r.camera.camera);});const withoutShadow=await page.screenshot();
 const a=await sharp(withShadow).removeAlpha().raw().toBuffer(),b=await sharp(withoutShadow).removeAlpha().raw().toBuffer();let changed=0,maxDelta=0;for(let i=0;i<a.length;i+=3){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>2)changed++;maxDelta=Math.max(maxDelta,d);}
 await page.evaluate(()=>window.__classico.renderer.contactShadows.mesh.visible=true);
 const shadow=await page.evaluate(()=>{const r=window.__classico.renderer,s=r.contactShadows,opacity=s.mesh.geometry.getAttribute('shadowOpacity');return {count:s.mesh.count,opacity:Array.from(opacity.array).slice(0,12),matrix:Array.from(s.mesh.instanceMatrix.array).slice(0,16),visible:s.mesh.visible};});
 writeFileSync(`artifacts/lighting-${label}.json`,JSON.stringify({errors,stats,shadow,changed,maxDelta},null,2));console.log(JSON.stringify({errors,stats,shadow,changed,maxDelta}));if(errors.length||!changed)process.exitCode=1;
}finally{await browser.close();}
