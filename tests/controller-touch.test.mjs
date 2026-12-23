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
 const host=new WebSocket(`ws://127.0.0.1:${app.port}/control-socket?role=host&key=${info.hostKey}`),messages=[],actions=[],remote=new RemoteInput();
 host.on('message',data=>{const message=JSON.parse(String(data));messages.push(message);if(message.type==='input'){remote.accept(message,true,true,performance.now());if(remote.pending){actions.push({...remote.pending,x:remote.x,sprint:remote.sprint});remote.pending=null;}}});await new Promise((resolve,reject)=>{host.once('open',resolve);host.once('error',reject);});t.after(()=>host.terminate());
 const state={screen:'play',paused:false,attacking:true,phase:'live',player:'MBAPPÉ',club:'RMA',homeScore:0,awayScore:0,remaining:299,maxChargeMs:850};
 const publish=()=>host.send(JSON.stringify({type:'game-state',state}));const timer=setInterval(publish,100);t.after(()=>clearInterval(timer));publish();
 const browser=await chromium.launch({channel:process.env.FUTEBOL_TEST_BROWSER??'chrome',headless:true,args:['--disable-gpu'],timeout:10000});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await context.newPage();
 page.setDefaultTimeout(5000);await page.goto(info.links[0].url);await page.locator('#pad-menu[hidden]').waitFor({state:'attached'});
 await page.evaluate(()=>{window.__padTouchEvents=[];for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,event=>window.__padTouchEvents.push({type,id:event.pointerId,target:event.target.id||event.target.dataset?.control||event.target.tagName}),true);});
 const stick=await page.locator('#pad-stick').boundingBox(),run=await page.locator('#pad-run').boundingBox(),pass=await page.locator('.pad-a').boundingBox();assert.ok(stick&&run&&pass);
 const cluster=await page.locator('.pad-buttons').boundingBox();assert.ok(cluster);assert.ok(pass.width>=90);
 assert.ok(Math.abs(run.x+run.width/2-(cluster.x+cluster.width/2))<1);assert.ok(Math.abs(run.y+run.height/2-(cluster.y+cluster.height/2))<1);assert.ok(cluster.y>=0&&cluster.y+cluster.height<=390);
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
 messages.length=0;await touch('touchEnd',[running]);await waitFor(message=>message.type==='input'&&message.buttons===0&&message.x>.5);
 messages.length=0;await touch('touchEnd',[move]);await waitFor(message=>message.type==='input'&&message.buttons===0&&message.x===0&&message.z===0);

 state.phase='replay';publish();await page.locator('[data-command="skip-replay"]').click();await waitFor(message=>message.type==='command'&&message.command==='skip-replay');
});
