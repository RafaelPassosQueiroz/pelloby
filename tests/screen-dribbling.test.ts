import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {beginDribble,tickDuel} from '../src/game/duels.ts';
import {canTackle} from '../src/game/defending.ts';
import {Input} from '../src/input.ts';
import {BUTTON} from '../src/controller/protocol.ts';
import {screenCutDirection} from '../src/controller/skill-gesture.ts';
import {BroadcastCamera} from '../src/render/camera.ts';

function scene(slot=2,team:TeamId=0){
 const m=new Match(team);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===team?-17:17,z:p.slot%2?10:-10,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0,anim:'run',animTime:0,possessionGuard:0});
 const p=m.players[team*5+slot];Object.assign(p,{x:0,z:0,angle:Math.PI/2});m.selected=p.id;
 Object.assign(m.ball,{x:.5,z:0,y:C.ball.radius,vx:0,vy:0,vz:0,owner:p.id,lastTouch:p.id,receiver:null,delivery:null});return {m,p};
}
test('corte do celular segue esquerda/direita/cima/baixo da imagem para diferentes câmeras e posições',()=>{
 const view=new BroadcastCamera();view.resize(1280,720);
 for(const position of [[0,14,30],[23,12,8],[-20,13,8]]){
  view.camera.position.set(...position as [number,number,number]);view.camera.lookAt(0,0,0);view.camera.updateMatrixWorld();
  for(const at of [{x:-5,z:4},{x:7,z:-3}])for(const kind of ['cutLeft','cutRight','cutForward','cutBack'] as const){
   const screen=screenCutDirection(kind)!,world=view.screenToPitch(screen.x,screen.z,at),before=new T.Vector3(at.x,0,at.z).project(view.camera),after=new T.Vector3(at.x+world.x*.2,0,at.z+world.z*.2).project(view.camera);
   const dx=(after.x-before.x)*view.camera.aspect,dy=-(after.y-before.y);
   assert.ok(dx*screen.x+dy*screen.z>0);assert.ok(Math.abs(dx*screen.z-dy*screen.x)<1e-7);assert.ok(Math.abs(Math.hypot(world.x,world.z)-1)<1e-9);
  }
 }
});
test('entrada remota converte o corte pela câmera sem usar orientação do corpo',t=>{
 const old=globalThis.window;Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()});t.after(()=>{if(old===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:old});});
 const input=new Input();input.enabled=true;input.controlledPlayer=()=>2;let sequence=0;
 input.screenToPitch=(x,z)=>({x:-z,z:x});
 for(const facing of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const kind of ['cutLeft','cutRight','cutForward','cutBack'] as const){
  input.facing=()=>facing;input.acceptRemote({type:'input',seq:sequence++,x:0,z:0,buttons:BUTTON.technique,skill:kind,skillOwner:2});const frame=input.sample(),direction=screenCutDirection(kind)!;
  assert.equal(frame.skillX,-direction.z);assert.equal(frame.skillZ,direction.x);assert.equal(frame.skill,kind);assert.equal(input.sample().skill,undefined);
 }
});
for(const team of [0,1] as const)test(`time ${team}: direção recebida do joystick prevalece sobre qualquer direção do corpo`,()=>{
 for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const {m,p}=scene(2,team);p.angle=angle;Object.assign(m.ball,{x:Math.sin(angle)*.5,z:Math.cos(angle)*.5});
  for(let i=0;i<20;i++)m.step(C.match.step,{x:0,z:0,sprint:false,...(i===0?{skill:'cutLeft' as const,skillX:-1,skillZ:0}:{})});
  assert.ok(p.x<-.25);assert.ok(Math.abs(p.z)<1e-8);assert.equal(m.ball.owner,p.id);
 }
});
test('corte após pedalada também obedece ao sentido da imagem',()=>{
 const {m,p}=scene();p.angle=-Math.PI/2;m.ball.x=-.5;assert.ok(beginDribble(p,m.ball,'stepoverRight'));
 assert.ok(beginDribble(p,m.ball,'cutRight',{x:1,z:0}));assert.equal(p.duel.skill?.exitX,1);assert.equal(p.duel.skill?.exitZ,0);
});
test('corte contrário à corrida freia e muda de sentido sem teletransportar o atleta',()=>{
 const {m,p}=scene();Object.assign(p,{angle:-Math.PI/2,vx:-7});Object.assign(m.ball,{x:-.5,vx:-7});
 for(let i=0;i<32;i++){const before={x:p.x,z:p.z};m.step(C.match.step,{x:0,z:0,sprint:false,...(i===0?{skill:'cutRight' as const,skillX:1,skillZ:0}:{})});assert.ok(Math.hypot(p.x-before.x,p.z-before.z)<.09);}
 assert.ok(p.x>.05);assert.ok(p.vx>3);assert.equal(m.ball.owner,p.id);
});
test('toque para frente sai mais forte e adianta a bola mantendo física e posse',()=>{
 const {m,p}=scene(),before=m.ball.x;assert.ok(beginDribble(p,m.ball,'touch'));assert.equal(m.ball.x,before);assert.ok(m.ball.vx>=6);
 for(let i=0;i<20;i++)m.step(C.match.step,{x:0,z:0,sprint:false});assert.ok(m.ball.x>before+.6);assert.equal(m.ball.owner,p.id);assert.equal(m.ball.receiver,null);
});
test('mesmo bote exige mais precisão contra o driblador habilidoso',()=>{
 function challenge(slot:number){const {m,p}=scene(slot),defender=m.players[6];Object.assign(defender,{x:1.45,z:0,angle:-Math.PI/2});beginDribble(p,m.ball,'stepoverRight');p.duel.skill!.age=p.duel.skill!.duration*.5;return canTackle(defender,p,m.ball);}
 assert.equal(challenge(2),false);assert.equal(challenge(1),true);
});
test('habilidade não dá invulnerabilidade: contato preciso, momento certo e bola exposta permitem desarme',()=>{
 const {m,p}=scene(),defender=m.players[6];Object.assign(defender,{x:.97,z:0,angle:-Math.PI/2});beginDribble(p,m.ball,'stepoverRight');
 assert.ok(canTackle(defender,p,m.ball));p.duel.skill!.age=p.duel.skill!.duration*.5;assert.equal(canTackle(defender,p,m.ball),false);
 defender.x=.85;assert.ok(canTackle(defender,p,m.ball));defender.x=2.4;m.ball.x=1.45;assert.ok(canTackle(defender,p,m.ball));
});
test('controle após o drible tem proteção breve e termina; perde proteção ao perder a bola',()=>{
 const {m,p}=scene(),defender=m.players[6];Object.assign(defender,{x:1.45,z:0,angle:-Math.PI/2});beginDribble(p,m.ball,'stepoverRight');tickDuel(p,m.ball,p.duel.skill!.duration+.01);
 assert.equal(p.duel.skill,null);assert.ok(p.duel.dribbleGuard>0);assert.equal(canTackle(defender,p,m.ball),false);tickDuel(p,m.ball,.5);assert.ok(canTackle(defender,p,m.ball));
 p.duel.skillCooldown=0;beginDribble(p,m.ball,'touch');m.ball.owner=defender.id;tickDuel(p,m.ball,C.match.step);assert.equal(p.duel.dribbleGuard,0);
});
