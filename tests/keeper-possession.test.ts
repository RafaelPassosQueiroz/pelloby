import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {CONFIG as C,TEAMS,type TeamId} from '../src/config.ts';
import {Match,EMPTY_INPUT} from '../src/game/match.ts';
import {canTackle} from '../src/game/defending.ts';
import {startReception} from '../src/game/ball-control.ts';
import {integrateBall} from '../src/game/physics.ts';
import {Input} from '../src/input.ts';
import {BUTTON} from '../src/controller/protocol.ts';
import {keeperHoldPose} from '../src/render/keeper-poses.ts';
import {profileFor} from '../src/ratings.ts';

function scene(team:TeamId=0){
 const m=new Match(team),dir=team===0?1:-1;m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:(p.team===team?-4:6)*dir,z:p.slot%2?9:-9,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0});
 const keeper=m.players[team*5];Object.assign(keeper,{x:-18*dir,z:0,angle:dir*Math.PI/2});
 return {m,keeper,dir};
}

function savedShot(team:TeamId=0){
 const s=scene(team),{m,dir}=s,shooter=m.players[(1-team)*5+4];Object.assign(shooter,{x:-10*dir,z:0,angle:-dir*Math.PI/2});
 Object.assign(m.ball,{x:shooter.x-dir*.5,z:0,y:C.ball.radius,owner:shooter.id,lastTouch:shooter.id});m.selected=team*5+1;
 m.perform(shooter,'shot',.5,{x:-dir,z:0});
 for(let i=0;i<300&&m.ball.heldBy===null&&m.phase==='live';i++)m.step(C.match.step);
 assert.equal(m.ball.heldBy,s.keeper.id,'Chute precisa chegar às mãos do goleiro.');return {...s,shooter};
}

for(const team of [0,1] as const)test(`time ${team}: rebote forte retém 30% da velocidade de impacto, não da velocidade de lançamento`,()=>{
 const {m,keeper,dir}=scene(team),shooter=m.players[(1-team)*5+4];Object.assign(shooter,{x:-12*dir,z:0,angle:-dir*Math.PI/2});
 Object.assign(m.ball,{x:shooter.x-dir*.5,z:0,y:C.ball.radius,owner:shooter.id,lastTouch:shooter.id});m.perform(shooter,'shot',1,{x:-dir,z:0});
 Object.assign(m.ball,{vx:-dir*25,vy:-4,vz:3});const incoming=Math.hypot(m.ball.vx,m.ball.vy,m.ball.vz);
 const contact=m as unknown as {catchShot(k:typeof keeper,p:{x:number;y:number;z:number}):void};contact.catchShot(keeper,{x:keeper.x,y:.9,z:.1});
 assert.ok(Math.abs(Math.hypot(m.ball.vx,m.ball.vy,m.ball.vz)-incoming*.30)<1e-9);
 assert.ok(m.ball.vx*dir>0);assert.equal(m.ball.heldBy,null);assert.equal(m.ball.owner,null);assert.equal(m.report.saves[team],1);
});

for(const team of [0,1] as const){
 test(`time ${team}: recuo apontado chega aos pés, transfere controle e permite condução/corrida`,()=>{
  const {m,keeper,dir}=scene(team),passer=m.players[team*5+1];Object.assign(passer,{x:-10*dir,z:0,angle:-dir*Math.PI/2});
  Object.assign(m.ball,{x:passer.x-dir*.5,z:0,owner:passer.id,lastTouch:passer.id});m.selected=passer.id;m.perform(passer,'pass',.75,{x:-dir,z:0},true);
  assert.equal(m.ball.receiver,keeper.id);
  for(let i=0;i<300&&m.ball.owner!==keeper.id;i++)m.step(C.match.step);
  assert.equal(m.ball.owner,keeper.id);assert.equal(m.selected,keeper.id);assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);assert.equal(m.report.saves[team],0);assert.equal(m.report.completedPasses[team],1);
  const start=keeper.x;for(let i=0;i<100;i++)m.step(C.match.step,{x:dir,z:0,sprint:true});
  assert.equal(m.ball.owner,keeper.id);assert.equal(m.selected,keeper.id);assert.ok((keeper.x-start)*dir>2);assert.ok(Math.hypot(keeper.vx,keeper.vz)>profileFor(keeper).physical.walk);assert.ok(keeper.stamina<1);
 });

 test(`time ${team}: chute defendido fica nas mãos, com cinco segundos e sem queda pela gravidade`,()=>{
  const {m,keeper}=savedShot(team);assert.equal(m.selected,keeper.id);assert.equal(m.keeperHoldRemaining,5);assert.equal(keeper.anim,'hold');assert.equal(m.report.saves[team],1);
  const height=TEAMS[team].players[0].height*C.goalkeeping.handHeightFactor;assert.equal(m.ball.y,height);
  integrateBall(m.ball,.5,[]);assert.equal(m.ball.y,height);
  for(let i=0;i<60;i++)m.step(C.match.step);
  assert.equal(m.ball.owner,keeper.id);assert.equal(m.ball.heldBy,keeper.id);assert.equal(keeper.anim,'hold');assert.ok(Math.abs(m.keeperHoldRemaining-4.5)<1e-6);assert.equal(m.report.saves[team],1);
 });

 test(`time ${team}: ninguém desarma nem toma posse nas mãos, pela frente ou por trás`,()=>{
  const {m,keeper,dir,shooter}=savedShot(team);
  for(const behind of [false,true]){
   Object.assign(shooter,{x:keeper.x+(behind?-.8:.8)*dir,z:keeper.z,angle:(behind?1:-1)*dir*Math.PI/2,cooldown:0});
   assert.equal(canTackle(shooter,keeper,m.ball),false);m.perform(shooter,'tackle',0,{x:dir,z:0});m.perform(shooter,'slide',0,{x:dir,z:0});
   assert.equal(startReception(shooter,m.ball),false);m.controlBall(.1);m.ballPlayerCollisions();assert.equal(m.ball.owner,keeper.id);assert.equal(m.ball.heldBy,keeper.id);assert.equal(m.phase,'live');
  }
 });

 test(`time ${team}: Y/I põe a bola nos pés sem passe e permite sair conduzindo`,()=>{
  const {m,keeper,dir}=savedShot(team),passes=m.passes[team],shots=m.shots[team];m.perform(keeper,'through',.75,{x:dir,z:0},true);
  assert.equal(m.ball.owner,keeper.id);assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);assert.equal(m.ball.y,C.ball.radius);assert.equal(m.passes[team],passes);assert.equal(m.shots[team],shots);assert.equal(m.ball.receiver,null);
  for(const opponent of m.players)if(opponent.team!==team)opponent.cooldown=5;
  const start=keeper.x;for(let i=0;i<90;i++)m.step(C.match.step,{x:dir,z:0,sprint:true});assert.equal(m.ball.owner,keeper.id);assert.ok((keeper.x-start)*dir>2);
 });

 for(const action of ['pass','cross','shot'] as const)test(`time ${team}: ${action} repõe das mãos sem esperar fim de animação`,()=>{
  const {m,keeper,dir}=savedShot(team);m.perform(keeper,action,.5,{x:dir,z:0},true);
  assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);assert.equal(m.ball.owner,null);assert.ok(Math.hypot(m.ball.vx,m.ball.vz)>5);
  if(action==='shot'){assert.equal(m.shots[team],1);assert.equal(m.ball.receiver,null);assert.equal(keeper.anim,'kick');}
  else {assert.equal(m.players[m.ball.receiver!].team,team);assert.notEqual(m.ball.receiver,keeper.id);assert.equal(m.ball.delivery,action);assert.equal(keeper.anim,'distribute');assert.equal(m.passes[team],1);}
  if(action==='cross')assert.ok(m.ball.y>1);else assert.equal(m.ball.y,C.ball.radius);
 });
}

test('contador e posse nas mãos congelam durante pausa; cinco segundos sem comando geram passe automático',()=>{
 const {m,keeper}=savedShot();for(let i=0;i<540;i++)m.step(C.match.step);assert.equal(m.ball.heldBy,keeper.id);assert.ok(Math.abs(m.keeperHoldRemaining-.5)<1e-6);
 m.paused=true;const time=m.keeperHoldRemaining,remaining=m.remaining;for(let i=0;i<240;i++)m.step(C.match.step);assert.equal(m.keeperHoldRemaining,time);assert.equal(m.remaining,remaining);m.paused=false;
 for(let i=0;i<62&&m.ball.heldBy!==null;i++)m.step(C.match.step);assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);assert.equal(m.passes[0],1);assert.equal(m.ball.delivery,'pass');assert.notEqual(m.ball.receiver,keeper.id);
});

test('goleiro da IA também segura o chute e repõe antes do limite',()=>{
 const {m,keeper}=savedShot();m.human=1;m.selected=9;
 for(let i=0;i<150&&m.ball.heldBy!==null;i++)m.step(C.match.step);assert.equal(m.ball.heldBy,null);assert.equal(m.passes[keeper.team],1);assert.equal(m.keeperHoldRemaining,0);
});

test('nas mãos, direção orienta o corpo; condução só começa ao usar Y/I',()=>{
 const {m,keeper}=savedShot(),x=keeper.x,z=keeper.z,angle=keeper.angle;
 for(let i=0;i<40;i++)m.step(C.match.step,{x:0,z:1,sprint:true});assert.equal(keeper.x,x);assert.equal(keeper.z,z);assert.notEqual(keeper.angle,angle);assert.equal(m.ball.heldBy,keeper.id);
});

test('reinício e nova saída limpam posse nas mãos e contador',()=>{
 const {m}=savedShot();m.setRestart('TIRO DE META',0,-17.7,0);assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);
 const next=savedShot().m;next.setupKickoff(0);assert.equal(next.ball.heldBy,null);assert.equal(next.keeperHoldRemaining,0);
});

test('depois de soltar nos pés, o goleiro pode voltar a ser desarmado pelas regras normais',()=>{
 const {m,keeper,shooter,dir}=savedShot();keeper.angle=dir*Math.PI/2;m.perform(keeper,'through',.75,{x:dir,z:0},true);Object.assign(shooter,{x:keeper.x+dir*.9,z:keeper.z,angle:-dir*Math.PI/2,cooldown:0});
 assert.equal(canTackle(shooter,keeper,m.ball),true);m.perform(shooter,'tackle',0,{x:-dir,z:0});assert.equal(m.ball.owner,shooter.id);
});

test('pose calculada coloca as duas luvas ao redor da bola para as duas alturas de goleiro',()=>{
 const data=JSON.parse(readFileSync(new URL('../assets/athlete-gameplay.json',import.meta.url),'utf8')),joints:Record<string,T.Vector3>={};for(const [name,p] of Object.entries(data.joints))joints[name]=new T.Vector3(...p as [number,number,number]);
 for(const team of [0,1]){
  const height=TEAMS[team].players[0].height,scale=height/1.8,pose=keeperHoldPose(joints,scale);
  for(const side of ['r','l']){
   const upper=new T.Quaternion().setFromEuler(pose[side+'-arm']),fore=new T.Quaternion().setFromEuler(pose[side+'-forearm']);
   const hand=joints[side+'-shoulder'].clone().add(joints[side+'-elbow'].clone().sub(joints[side+'-shoulder']).applyQuaternion(upper)).add(joints[side+'-hand'].clone().sub(joints[side+'-elbow']).applyQuaternion(fore).applyQuaternion(upper));hand.y-=.025;hand.multiplyScalar(scale);
   assert.ok(Math.abs(hand.y-height*C.goalkeeping.handHeightFactor)<1e-5);assert.ok(Math.abs(hand.z-C.goalkeeping.handOffset)<1e-5);assert.ok(Math.abs(hand.x)<.13);
  }
 }
});

test('controle móvel: Y solta nos pés, A/X repõem ao tocar e B aceita chute curto',t=>{
 const previous=globalThis.window;Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()});t.after(()=>{if(previous===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:previous});});
 for(const button of [BUTTON.a,BUTTON.x,BUTTON.y,BUTTON.b]){
  const {m,keeper}=savedShot(),input=new Input();input.enabled=true;input.hasPossession=()=>m.ball.owner===m.selected;input.isAttacking=()=>m.attackingPlay;input.canSwitch=()=>m.canSwitch;
  input.acceptRemote({type:'input',seq:0,x:0,z:0,buttons:button});const first=input.sample();
  if(button===BUTTON.b){assert.ok(input.charge);assert.equal(first.action,undefined);input.acceptRemote({type:'input',seq:1,x:0,z:0,buttons:0,released:{button,duration:30}});m.step(C.match.step,input.sample());assert.equal(m.shots[0],1);}
  else m.step(C.match.step,first);
  assert.equal(m.ball.heldBy,null);assert.equal(m.keeperHoldRemaining,0);if(button===BUTTON.y){assert.equal(m.ball.owner,keeper.id);assert.equal(m.passes[0],0);}else assert.equal(m.ball.owner,null);
 }
});
