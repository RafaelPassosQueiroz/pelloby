import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {WebSocket} from 'ws';
import {startControllerServer} from '../scripts/controller-server.mjs';
import {RemoteInput} from '../src/controller/remote-input.ts';
import {presetPassPower} from '../src/game/passing.ts';

/** Exercita somente o controle móvel compilado; não carrega os gráficos da partida. */
test('controle móvel: múltiplos dedos, corrida por pressão e pulo do replay',async t=>{
 const app=await startControllerServer({host:'127.0.0.1',port:0,addresses:[{name:'Teste',address:'127.0.0.1'}]});t.after(()=>app.close());
 const origin=`http://127.0.0.1:${app.port}`,info=await fetch(origin+'/api/controller-info').then(response=>response.json());
 const host=new WebSocket(`ws://127.0.0.1:${app.port}/control-socket?role=host&key=${info.hostKey}`),messages=[],actions=[],skills=[],remote=new RemoteInput();
 const state={screen:'play',paused:false,attacking:true,phase:'live',player:'MBAPPÉ',club:'RMA',homeScore:0,awayScore:0,remaining:299,maxChargeMs:850,controlledId:4,hasPossession:true,duelAllowed:true};
 host.on('message',data=>{const message=JSON.parse(String(data));messages.push(message);if(message.type==='input'){remote.accept(message,true,state.attacking,performance.now(),state.hasPossession,!state.attacking,{playerId:state.controlledId,allowed:state.duelAllowed});if(remote.pending){actions.push({...remote.pending,x:remote.x,sprint:remote.sprint});remote.pending=null;}if(remote.skill){skills.push(remote.skill);remote.skill=undefined;}}});await new Promise((resolve,reject)=>{host.once('open',resolve);host.once('error',reject);});t.after(()=>host.terminate());
 const publish=()=>host.send(JSON.stringify({type:'game-state',state}));const timer=setInterval(publish,100);t.after(()=>clearInterval(timer));publish();
 const browser=await chromium.launch({channel:process.env.FUTEBOL_TEST_BROWSER??'chrome',headless:true,args:['--disable-gpu'],timeout:10000});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await context.newPage();
 page.setDefaultTimeout(5000);await page.goto(info.links[0].url);await page.locator('#pad-menu[hidden]').waitFor({state:'attached'});
 await page.evaluate(()=>{window.__padTouchEvents=[];for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,event=>window.__padTouchEvents.push({type,id:event.pointerId,target:event.target.id||event.target.dataset?.control||event.target.tagName}),true);});
 const stick=await page.locator('#pad-stick').boundingBox(),run=await page.locator('#pad-run').boundingBox(),pass=await page.locator('.pad-a').boundingBox();assert.ok(stick&&run&&pass);
 const cluster=await page.locator('.pad-buttons').boundingBox();assert.ok(cluster);assert.ok(pass.width>=80);
 assert.ok(run.x>=cluster.x+cluster.width);assert.ok(Math.abs(run.y+run.height-(cluster.y+cluster.height))<1);assert.ok(cluster.y>=0&&cluster.y+cluster.height<=390);
 const client=await context.newCDPSession(page),finger=(id,box,dx=0)=>({id,x:box.x+box.width/2+dx,y:box.y+box.height/2,radiusX:6,radiusY:6,force:1});
 const move=finger(1,stick,stick.width*.28),running=finger(2,run);
 const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 async function waitFor(predicate){const stop=Date.now()+1500;while(Date.now()<stop){const found=messages.find(predicate);if(found)return found;await new Promise(resolve=>setTimeout(resolve,15));}assert.fail('O comando de toque esperado não chegou ao jogo. '+JSON.stringify({frames:messages.filter(message=>message.type==='input').slice(-4),events:await page.evaluate(()=>window.__padTouchEvents)}));}

 await touch('touchStart',[move]);await waitFor(message=>message.type==='input'&&message.x>.5&&message.buttons===0);
 await touch('touchStart',[move,running]);await waitFor(message=>message.type==='input'&&message.x>.5&&message.buttons===16);
 for(const [bit,selector,action] of [[1,'.pad-a','pass'],[4,'.pad-x','cross'],[8,'.pad-y','through']]){
  const box=await page.locator(selector).boundingBox(),held=finger(3,box);actions.length=0;messages.length=0;
  await touch('touchStart',[move,running,held]);await waitFor(message=>message.type==='input'&&message.buttons===(16|bit));
  assert.equal(actions.length,1);assert.equal(actions[0].action,action);assert.equal(actions[0].power,presetPassPower(action));assert.equal(remote.charge,null);
  await page.waitForTimeout(900);assert.equal(actions.length,1);assert.ok(remote.sprint);assert.ok(remote.x>.5);
  messages.length=0;await touch('touchEnd',[held]);await waitFor(message=>message.type==='input'&&message.buttons===16);assert.equal(actions.length,1);
  const tapped=finger(4,box);await touch('touchStart',[move,running,tapped]);await touch('touchEnd',[tapped]);await waitFor(()=>actions.length===2);
  await page.locator(selector).evaluate(button=>button.click());await waitFor(()=>actions.length===3);
  assert.ok(actions.every(item=>item.action===action&&item.power===presetPassPower(action)&&item.sprint&&item.x>.5));
 }
 const shot=finger(5,await page.locator('.pad-b').boundingBox());actions.length=0;await touch('touchStart',[move,running,shot]);await touch('touchEnd',[shot]);await waitFor(()=>actions.length===1);assert.equal(actions[0].action,'shot');assert.ok(actions[0].power<.25);assert.ok(actions[0].sprint);
 await page.locator('.pad-b').evaluate(button=>button.click());await waitFor(()=>actions.length===2);assert.equal(actions[1].action,'shot');assert.ok(actions[1].sprint);assert.ok(actions[1].x>.5);
 const tech=await page.locator('#pad-technique').boundingBox(),body=await page.locator('#pad-body').boundingBox();assert.ok(tech&&body);assert.ok(tech.x>=cluster.x+cluster.width);assert.ok(tech.y+tech.height<=body.y);assert.ok(body.y+body.height<=run.y);assert.ok(tech.width>=pass.width&&body.width>=pass.width&&run.width>=pass.width);
 let technical=finger(9,tech),bracing=finger(10,body);messages.length=0;await touch('touchStart',[move,running,technical,bracing]);await waitFor(message=>message.type==='input'&&message.buttons===208&&message.x>.5);assert.ok(remote.sprint&&remote.body);assert.equal(remote.marking,false);
 const cutting={...technical,x:technical.x-24};await touch('touchMove',[move,running,cutting,bracing]);await waitFor(()=>skills.length===1);assert.equal(skills[0],'cutLeft');
 assert.ok(Number.parseFloat(await page.locator('.pad-tech-knob').evaluate(knob=>knob.style.getPropertyValue('--stick-x')))<-5);
 await touch('touchEnd',[technical,bracing]);await waitFor(message=>message.type==='input'&&message.buttons===16);assert.equal(skills.length,1);
 technical=finger(11,tech);await touch('touchStart',[move,running,technical]);await touch('touchEnd',[technical]);await waitFor(()=>skills.length===2);assert.equal(skills[1],'touch');assert.ok(remote.sprint&&remote.x>.5);
 const circle=finger(13,tech);await touch('touchStart',[move,running,circle]);
 for(let i=0;i<=24;i++){const angle=i*Math.PI/12;await touch('touchMove',[move,running,{...circle,x:circle.x+Math.cos(angle)*22,y:circle.y+Math.sin(angle)*22}]);}
 await waitFor(()=>skills.length===3);assert.equal(skills[2],'stepoverRight');
 await touch('touchMove',[move,running,{...circle,x:circle.x-48}]);await waitFor(()=>skills.length===4);assert.equal(skills[3],'cutLeft');await touch('touchEnd',[circle]);
 assert.equal(Number.parseFloat(await page.locator('.pad-tech-knob').evaluate(knob=>knob.style.getPropertyValue('--stick-x'))),0);assert.ok(remote.sprint&&remote.x>.5);
 messages.length=0;await touch('touchEnd',[running]);await waitFor(message=>message.type==='input'&&message.buttons===0&&message.x>.5);
 messages.length=0;await touch('touchEnd',[move]);await waitFor(message=>message.type==='input'&&message.buttons===0&&message.x===0&&message.z===0);

 state.attacking=false;state.hasPossession=false;publish();await page.locator('#label-technique').filter({hasText:'MARCAR'}).waitFor();technical=finger(12,tech);messages.length=0;await touch('touchStart',[technical]);await waitFor(message=>message.type==='input'&&message.buttons===64);assert.ok(remote.marking);state.attacking=true;state.hasPossession=true;publish();await page.locator('#label-technique').filter({hasText:'TÉCNICA'}).waitFor();await touch('touchEnd',[technical]);assert.equal(skills.length,4);
 await page.setViewportSize({width:568,height:320});for(const selector of ['#pad-stick','#pad-technique','#pad-body','.pad-action-zone']){const box=await page.locator(selector).boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=568&&box.y+box.height<=320,selector+' precisa caber na tela menor.');}

 state.phase='replay';publish();await page.locator('[data-command="skip-replay"]').click();await waitFor(message=>message.type==='command'&&message.command==='skip-replay');
 state.screen='select';publish();await page.locator('.pad-rated-teams').waitFor();assert.equal(await page.locator('.athlete-card').count(),10);assert.equal(await page.locator('.athlete-overall').first().innerText(),'93\nGER');
});
