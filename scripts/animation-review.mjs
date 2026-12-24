import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/controller/host.ts',route=>route.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 await page.goto('http://127.0.0.1:4178');await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();await page.waitForTimeout(1000);
 const result=await page.evaluate(()=>{
  const r=window.__classico.renderer,m=window.__classico.match;m.paused=true;
  document.querySelectorAll('.hud,.screen,.phone-pairing').forEach(e=>e.style.visibility='hidden');
  r.ring.visible=r.pointer.visible=false;
  const cases=[{label:'Caminhada',speed:1.8,anim:'run'},{label:'Corrida',speed:4.2,anim:'run'},{label:'Pique',speed:5.3,anim:'run'},{label:'Marcação lateral',speed:2.7,anim:'jockey',lateral:true},{label:'Frenagem',speed:4,anim:'run'}];
  let invalid=0,plantedSamples=0,maxPlantDrift=0,sumPlantDrift=0;const samples=[];
  for(let i=0;i<10;i++)r.players[i].root.visible=i<5;
  for(let i=0;i<5;i++){
   const model=r.players[i],c=cases[i],p={x:(i-2)*.9,z:0,angle:0,speed:0,anim:c.anim,animTime:0,vx:0,vz:0},previous=[null,null];
   for(let n=0;n<180;n++){
    const speed=c.label==='Frenagem'?n<100?4:Math.max(0,4-(n-100)*.12):c.speed*Math.min(1,n/30);
    p.speed=speed;p.vx=c.lateral?speed:0;p.vz=c.lateral?0:speed;p.x+=p.vx/60;p.z+=p.vz/60;p.animTime=n/60;
    model.update(p,1/60,160);model.root.updateMatrixWorld(true);
    for(let f=0;f<2;f++){
     const bone=model.rig[f===0?'r-foot':'l-foot'],e=bone.matrixWorld.elements,point={x:e[12],y:e[13],z:e[14]},state=model.animator.feet[f],last=previous[f];
     if(state.planted&&last?.planted&&state.phase>last.phase){const d=Math.hypot(point.x-last.x,point.z-last.z);maxPlantDrift=Math.max(maxPlantDrift,d);sumPlantDrift+=d;plantedSamples++;}
     previous[f]={...point,planted:state.planted,phase:state.phase};
    }
    for(const bone of model.bones)if(!bone.matrixWorld.elements.every(Number.isFinite))invalid++;
   }
   samples.push({label:c.label,finalSpeed:p.speed,pelvisY:model.rig.pelvis.position.y});
   model.root.position.set((i-2)*.9,0,0);
  }
  const turning=r.players[0],turnResults=[];
  for(const backward of [false,true]){
   let x=0,z=0;for(let n=0;n<240;n++){const angle=n*.008,speed=backward?2.2:4.2,dir=backward?-1:1;x+=Math.sin(angle)*speed*dir/60;z+=Math.cos(angle)*speed*dir/60;turning.update({x,z,angle,speed,vx:Math.sin(angle)*speed*dir,vz:Math.cos(angle)*speed*dir,anim:backward?'jockey':'run',animTime:n/60},1/60,160);turning.root.updateMatrixWorld(true);for(const bone of turning.bones)if(!bone.matrixWorld.elements.every(Number.isFinite))invalid++;}
   turnResults.push({backward,lean:turning.animator.lean,finite:turning.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite))});
  }
  turning.root.position.set(-1.8,0,0);r.camera.camera.position.set(0,1.5,6);r.camera.camera.lookAt(0,1,0);r.renderer.render(r.scene,r.camera.camera);
  return {invalid,plantedSamples,meanPlantDriftMeters:sumPlantDrift/plantedSamples,maxPlantDriftMeters:maxPlantDrift,samples,turnResults,calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles};
 });
 await page.screenshot({path:'artifacts/animation-locomotion.png'});
 const actions=await page.evaluate(()=>{
  const r=window.__classico.renderer,cases=[{anim:'control',controlDuration:.3,animTime:.04,foot:'right'},{anim:'kick',action:'pass',animTime:.04,foot:'left'},{anim:'kick',action:'cross',animTime:.06,foot:'right'},{anim:'kick',action:'shot',animTime:.08,foot:'right'},{anim:'run',animTime:0}],samples=[];
  for(let i=0;i<5;i++){
   const model=r.players[i],p={x:(i-2)*.9,z:0,angle:0,speed:0,...cases[i]};
   for(let n=0;n<12;n++)model.update(p,1/120,160);model.root.updateMatrixWorld(true);
   samples.push({anim:p.anim,action:p.action,leg:Math.abs(model.rig[(p.foot==='left'?'l':'r')+'-thigh'].rotation.x)});
  }r.renderer.render(r.scene,r.camera.camera);return samples;
 });
 await page.screenshot({path:'artifacts/animation-actions.png'});
 writeFileSync('artifacts/animation-review.json',JSON.stringify({errors,...result,actions},null,2));console.log(JSON.stringify({errors,...result,actions}));
 if(errors.length||result.invalid||result.meanPlantDriftMeters>.06)process.exitCode=1;
}finally{await browser.close();}
