import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {prepareShot,type ShotFlight} from '../src/game/goalkeeping.ts';
import type {Player} from '../src/game/types.ts';
import {AthleteAnimator} from '../src/render/athlete-animator.ts';
import {BroadcastCamera} from '../src/render/camera.ts';

const data=JSON.parse(readFileSync(new URL('../assets/athlete-gameplay.json',import.meta.url),'utf8'));
function pose(keeper:Player){
 const names=['pelvis','lumbar','chest','head',...['r','l'].flatMap(s=>['arm','forearm','hand','thigh','shin','foot'].map(n=>s+'-'+n))];
 const rig=Object.fromEntries(names.map(n=>[n,new T.Bone()])),joints=Object.fromEntries(Object.entries(data.joints).map(([name,v])=>[name,new T.Vector3(...v as [number,number,number])]));
 const root=new T.Group(),animator=new AthleteAnimator(rig,joints,true);animator.update({...keeper,speed:0,anim:'save',animTime:.24},1/60,root);root.updateMatrixWorld(true);
 return new T.Vector3(0,1,0).applyMatrix4(root.matrixWorld);
}

for(const team of [0,1] as const){
 const attack=team===0?-1:1;
 for(const x of [-1,1])for(const z of [-1,0,1])test(`goleiro ${team}: joystick ${x}/${z} desloca e inclina para o mesmo lado da tela`,()=>{
  const m=new Match(team);m.startPenaltyTraining('keep');const keeper=m.players[team*5],shooter=m.players[(1-team)*5+4],initial=keeper.z;
  const take=m as unknown as {takePenalty(p:Player,power:number,z:number,y:number):void};take.takePenalty(shooter,.72,0,0);
  m.step(C.match.step,{x,z,sprint:false,action:'keeperDive'});
  for(let i=0;i<7;i++)m.step(C.match.step);
  assert.equal(keeper.diveSide,x);assert.equal(keeper.diveHeight,-z);assert.ok((keeper.z-initial)*attack*x>0);
  const top=pose(keeper);assert.ok((top.z-keeper.z)*attack*x>0,'Inclinação precisa acompanhar o deslocamento físico.');
  const camera=new BroadcastCamera();camera.resize(1280,720);camera.updatePenalty(shooter,keeper,shooter.team,'keeper',0,0,1);camera.camera.updateMatrixWorld();
  const upright=new T.Vector3(keeper.x,1+keeper.diveHeight!*.1,keeper.z).project(camera.camera),lean=top.project(camera.camera);
  assert.ok((lean.x-upright.x)*x>0,'Direita/esquerda precisam corresponder à perspectiva atrás do cobrador.');
  const snapshot=m.snapshot().players[keeper.id];assert.equal(snapshot.diveSide,x);assert.equal(snapshot.diveHeight,-z);
 });
 test(`goleiro ${team}: salto central não escolhe um lado arbitrário`,()=>{
  const m=new Match(team);m.startPenaltyTraining('keep');const keeper=m.players[team*5];
  const start=m as unknown as {startKeeperDive(input:{x:number;z:number;sprint:boolean}):void};start.startKeeperDive({x:0,z:-1,sprint:false});
  assert.equal(keeper.diveSide,0);const top=pose(keeper);assert.ok(Math.abs(top.z-keeper.z)<1e-8);
 });
 for(const side of [-1,1])test(`goleiro ${team}: defesa normal acompanha chute para o lado ${side} sem reutilizar mergulho anterior`,()=>{
  const m=new Match((1-team) as TeamId),keeper=m.players[team*5],shooter=m.players[(1-team)*5+4];m.phase='live';m.restart=null;
  Object.assign(keeper,{x:attack*19.2,z:0,angle:-attack*Math.PI/2,diveSide:side*attack*-1});Object.assign(shooter,{x:attack*14,z:0});
  Object.assign(m.ball,{x:attack*14.5,y:.4,z:0,vx:attack*25,vy:1,vz:side*4,owner:null,heldBy:null,lastTouch:shooter.id});
  const flight=prepareShot(shooter,m.ball,keeper,m.human);assert.ok(flight.plan);keeper.z=flight.plan!.z;
  const call=m as unknown as {parryShot(p:Player,point:{x:number;y:number;z:number},flight:ShotFlight):void};call.parryShot(keeper,{x:keeper.x,y:1.1,z:keeper.z},flight);
  assert.equal(keeper.anim,'save');assert.equal(keeper.diveSide,side*attack);const top=pose(keeper);assert.ok((top.z-keeper.z)*side>0);
  assert.equal(m.snapshot().players[keeper.id].diveSide,side*attack);
 });
}

test('contato durante o mergulho mantém direção e progresso da animação',()=>{
 const m=new Match(0);m.startPenaltyTraining('keep');const keeper=m.players[0];keeper.anim='save';keeper.animTime=.2;keeper.diveSide=-1;
 const before={...m.ball,x:keeper.x+.55,y:1.05,z:keeper.z,owner:null,heldBy:null,vx:-20,vy:0,vz:0},ball={...before,x:keeper.x-.25};
 const call=m as unknown as {shootoutKeeperContact(p:Player,a:typeof ball,b:typeof ball,dir:number):boolean};assert.ok(call.shootoutKeeperContact(keeper,before,ball,-1));
 assert.equal(keeper.animTime,.2);assert.equal(keeper.diveSide,-1);
});
