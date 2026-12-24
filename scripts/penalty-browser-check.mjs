import {chromium} from '@playwright/test';

const url=process.argv[2]??'http://127.0.0.1:5173/?perf=1';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],controllerWarnings=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error'){const text=message.text();if(text.includes('control-socket')||text.includes('ERR_CONNECTION_REFUSED'))controllerWarnings.push(text);else errors.push(text);}});
try{
 await page.goto(url);await page.locator('.training-entry').click();await page.locator('[data-training="keep"]').click();
 await page.waitForFunction(()=>window.__classico?.match?.penaltyRole==='keeper');
 await page.waitForTimeout(550);await page.keyboard.press('Space');
 await page.waitForFunction(()=>window.__classico.match.ball.owner===null,undefined,{timeout:4000});
 const keeperShot=await page.evaluate(()=>{const {match,renderer}=window.__classico,camera=renderer.camera.camera.position,s=match.penaltyCamera,internals=match;return {role:match.penaltyRole,visible:s.visible,phase:match.phase,keeperId:s.keeper.id,keeperZ:s.keeper.z,manualDiveActive:!!internals.manualDive,ball:{x:match.ball.x,y:match.ball.y,z:match.ball.z,vx:match.ball.vx,vy:match.ball.vy,vz:match.ball.vz},camera:{x:camera.x,y:camera.y,z:camera.z},cameraIsBehindKicker:(camera.x-s.shooter.x)*(s.team===0?-1:1)>4};});
 await page.waitForFunction(()=>window.__classico.match.shootoutAttempts[1]>0,undefined,{timeout:6000});
 const defenseAttempt=await page.evaluate(()=>({phase:window.__classico.match.phase,attempts:[...window.__classico.match.shootoutAttempts],role:window.__classico.match.penaltyRole}));
 await page.evaluate(()=>window.__classico.match.startPenaltyTraining('shoot'));
 await page.keyboard.press('l');
 await page.waitForFunction(()=>window.__classico.match.ball.owner===null,undefined,{timeout:2000});
 await page.waitForFunction(()=>window.__classico.match.shootoutAttempts[0]>0,undefined,{timeout:6000});
 const shootingAttempt=await page.evaluate(()=>({phase:window.__classico.match.phase,attempts:[...window.__classico.match.shootoutAttempts],role:window.__classico.match.penaltyRole,cameraVisible:window.__classico.match.penaltyCamera.visible}));
 console.log(JSON.stringify({url,keeperShot,defenseAttempt,shootingAttempt,errors,controllerWarnings},null,2));
 if(errors.length||!keeperShot.cameraIsBehindKicker||!keeperShot.manualDiveActive||defenseAttempt.phase!=='shootout'||shootingAttempt.phase!=='shootout')process.exitCode=1;
}finally{await browser.close();}
