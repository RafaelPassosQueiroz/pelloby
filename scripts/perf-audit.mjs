import {chromium} from '@playwright/test';

const url=process.argv[2]??'http://127.0.0.1:4173/?perf=1';
const seconds=Number(process.argv[3]??15);
const screenshot=process.argv[4];
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto(url);await page.waitForSelector('.start-button');
 await page.locator('.start-button').click();
 await page.locator('[data-team="0"]').click();
 await page.waitForFunction(()=>Boolean(window.__classico?.match?.phase==='live'));
 await page.waitForTimeout(2500);
 if(screenshot)await page.screenshot({path:screenshot});
 let gameplaySmoke={phase:'live',movementPassed:null};
 try{
  await page.waitForFunction(()=>window.__classico.match.canSwitch,{timeout:12000});
  await page.evaluate(()=>{const match=window.__classico.match;match.manualSelection=true;match.selected=1;});
  const selected=await page.evaluate(()=>{const match=window.__classico.match,player=match.players[match.selected];return {id:player.id,x:player.x,z:player.z,vx:player.vx,vz:player.vz,phase:match.phase};});
  await page.keyboard.down('w');
  const held=await page.evaluate(()=>({enabled:window.__classico.input.enabled,keys:[...window.__classico.input.keys],selected:window.__classico.match.selected}));
  await page.waitForTimeout(700);await page.keyboard.up('w');
  const moved=await page.evaluate(id=>{const player=window.__classico.match.players[id];return {x:player.x,z:player.z,vx:player.vx,vz:player.vz,phase:window.__classico.match.phase};},selected.id);
  const movedMeters=+Math.hypot(moved.x-selected.x,moved.z-selected.z).toFixed(3);
  gameplaySmoke={phase:selected.phase,held,selectedId:selected.id,initialVelocity:[selected.vx,selected.vz],finalVelocity:[moved.vx,moved.vz],movedMeters,movementPassed:movedMeters>.15};
 }catch(error){gameplaySmoke={phase:'live',movementPassed:null,note:'Nenhuma janela defensiva apareceu durante o smoke test.'};}
 const stats=await page.evaluate(async duration=>{
  const frames=[];let previous=performance.now(),start=previous;
  await new Promise(resolve=>{
   const tick=now=>{frames.push(now-previous);previous=now;if(now-start>=duration*1000)resolve();else requestAnimationFrame(tick);};
   requestAnimationFrame(tick);
  });
  const sorted=frames.slice(1).sort((a,b)=>a-b),sum=frames.slice(1).reduce((a,b)=>a+b,0);
  const percentile=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??0;
  const info=window.__classico.renderer.renderer.info;
  return {
   durationSeconds:duration,frames:frames.length-1,
   fpsAverage:+(1000/(sum/Math.max(1,frames.length-1))).toFixed(1),
   frameMsAverage:+(sum/Math.max(1,frames.length-1)).toFixed(2),
   frameMsP95:+percentile(.95).toFixed(2),frameMsP99:+percentile(.99).toFixed(2),
   frameMsMax:+(Math.max(...frames.slice(1))).toFixed(2),
   drawCalls:info.render.calls,triangles:info.render.triangles,
   geometries:info.memory.geometries,textures:info.memory.textures,
   playerLods:window.__classico.renderer.players.map(player=>({level:player.lodLevel,triangles:player.body.geometry.index.count/3})),
   heapUsedMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,
   renderSize:{width:window.__classico.renderer.renderer.domElement.width,height:window.__classico.renderer.renderer.domElement.height},
   devicePixelRatio
  };
 },seconds);
 console.log(JSON.stringify({url,viewport:'1440x900',errors,gameplaySmoke,stats},null,2));
}finally{await browser.close();}
