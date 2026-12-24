import {chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
mkdirSync('tools/.cache/athlete-stage',{recursive:true});mkdirSync('public/models',{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.route('**/src/controller/host.ts',r=>r.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 await page.goto('http://127.0.0.1:4178');await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();await page.waitForTimeout(2000);await page.keyboard.press('k');await page.waitForTimeout(800);
 const stats=await page.evaluate(async()=>{const r=window.__classico.renderer,frames=[];let previous=performance.now();await new Promise(resolve=>{const tick=now=>{frames.push(now-previous);previous=now;if(frames.length<360)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});const f=frames.slice(1).sort((a,b)=>a-b),mean=f.reduce((a,b)=>a+b)/f.length;return {phase:window.__classico.match.phase,fps:1000/mean,meanMs:mean,p95:f[Math.floor(f.length*.95)],calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles};});
 await page.evaluate(()=>document.querySelectorAll('.phone-pairing').forEach(e=>e.style.display='none'));await page.screenshot({path:'artifacts/authored-before.png'});writeFileSync('artifacts/authored-before.json',JSON.stringify(stats,null,2));
 const stage=await page.evaluate(async()=>{
  window.__classico.match.paused=true;
  const [{buildHuman},{ATHLETE_LOOKS},{TEAMS},{playerSurface,setSkinAlbedo},{createHair},{faceSource}]=await Promise.all([import('/src/render/human-geometry.ts'),import('/src/render/visual-config.ts'),import('/src/config.ts'),import('/src/render/player-surfaces.ts'),import('/src/render/hair-geometry.ts'),import('/tools/face-source.ts')]);
  const skin=new Image();skin.src='/assets/authored/skin-albedo.png';await skin.decode();setSkinAlbedo(skin);
  const full=await(await fetch('/assets/athlete-base.json')).json(),models=[];
  const serialize=g=>({attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,{size:a.itemSize,array:Array.from(a.array)}])),indices:Array.from(g.index.array),groups:g.groups});
  for(let team=0;team<2;team++)for(let slot=0;slot<5;slot++){
   const model=window.__classico.renderer.players[team*5+slot],athlete=TEAMS[team].players[slot],joints=Object.fromEntries(Object.entries(model.joints).map(([k,p])=>[k,p.toArray()])),boneNames=model.bones.map(b=>b.name),body=buildHuman(ATHLETE_LOOKS[team][slot],Object.fromEntries(boneNames.map((n,i)=>[n,i])),model.joints,athlete.build,full),hair=createHair(body,model.joints.neck,ATHLETE_LOOKS[team][slot],athlete.hair);
   const face=faceSource(team,slot,model.joints.neck);
   models.push({team,slot,name:athlete.name,height:athlete.height,joints,boneNames,look:ATHLETE_LOOKS[team][slot],body:serialize(body),hair:serialize(hair.geometries[0]),face:serialize(face)});
  }
  return {models,atlas:playerSurface(0,0).image.toDataURL('image/png')};
 });
 writeFileSync('tools/.cache/athlete-stage/source.json',JSON.stringify(stage.models));writeFileSync('assets/authored/athlete-source.json.gz',gzipSync(JSON.stringify(stage.models),{level:9}));writeFileSync('public/models/player-atlas.png',Buffer.from(stage.atlas.split(',')[1],'base64'));console.log(JSON.stringify({baseline:stats,models:stage.models.length}));
}finally{await browser.close();}
