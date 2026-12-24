import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../src/game/match.ts';
import {CONFIG as C} from '../src/config.ts';
import {profileFor} from '../src/ratings.ts';
import {assistedTeammate,pointedTeammate} from '../src/game/passing.ts';
import {brakeThroughBall} from '../src/game/passing.ts';
import {integrateBall} from '../src/game/physics.ts';

function scene(team:0|1,distance=10){
 const m=new Match(team),dir=team===0?1:-1;m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:-18*dir,z:p.slot%2?11:-11,vx:0,vz:0,cooldown:0,anim:'fall',animTime:-100});
 const p=m.players[team*5+4],q=m.players[team*5+2];Object.assign(p,{x:-15*dir,z:0,angle:dir*Math.PI/2,anim:'run',animTime:0});Object.assign(q,{x:(-15+distance)*dir,z:0,angle:dir*Math.PI/2,anim:'run',animTime:0});
 Object.assign(m.ball,{x:p.x+dir*.5,z:0,y:C.ball.radius,owner:p.id,lastTouch:p.id});m.selected=p.id;return {m,p,q,dir};
}
test('dois controles: a enfiada do jogador 2 entrega o controle ao recebedor do jogador 2',()=>{
 const {m,p,q,dir}=scene(1);m.human=0;m.twoPlayer=true;m.selected=4;m.selected2=p.id;const input={x:dir,z:0,sprint:true};
 m.perform(p,'through',0,input,true);assert.equal(m.selected,4);assert.equal(m.selected2,q.id);
 for(let i=0;i<600&&m.ball.owner!==q.id&&m.phase==='live';i++)m.step(C.match.step,{x:0,z:0,sprint:false},input);assert.equal(m.ball.owner,q.id);
});
test('aproximação assistida humana não ativa o pique sem o botão de corrida',()=>{
 const {m,p,q}=scene(0,25);p.anim='fall';p.animTime=-100;m.selected=q.id;
 Object.assign(m.ball,{owner:null,receiver:q.id,lastTouch:p.id,lock:.22,vx:10,vy:0,vz:0,delivery:'through',targetX:q.x+6,targetZ:0,passTime:3});
 let max=0;for(let i=0;i<70;i++){m.step(C.match.step);max=Math.max(max,Math.hypot(q.vx,q.vz));}
 assert.ok(max>1);assert.ok(max<=profileFor(q).physical.walk+.001);
});
for(const team of [0,1] as const){
 test(`time ${team}: enfiada ignora apoio atrás e goleiro, mesmo com o corpo virado para trás`,()=>{
  const {m,p,q,dir}=scene(team);p.angle=-dir*Math.PI/2;Object.assign(m.players[team*5+1],{x:p.x-dir*2,z:0});Object.assign(m.players[team*5],{x:p.x+dir*3,z:0});
  assert.equal(assistedTeammate(p,m.players,{x:-dir,z:0},false,'through')?.id,q.id);assert.equal(pointedTeammate(p,m.players,{x:-dir,z:0},'through')?.id,q.id);
  m.perform(p,'through',0,{x:-dir,z:0},true);assert.equal(m.ball.receiver,q.id);assert.ok(m.ball.vx*dir>0);
 });
 test(`time ${team}: sem companheiro à frente, mantém a posse em vez de dar enfiada para trás`,()=>{
  const {m,p,q,dir}=scene(team);q.x=p.x-dir*3;m.perform(p,'through',0,{x:-dir,z:0},true);assert.equal(m.ball.owner,p.id);assert.equal(m.passes[team],0);
 });
 test(`time ${team}: um adversário na trajetória ainda pode interceptar a enfiada`,()=>{
  const {m,p,dir}=scene(team),opponent=m.players[(1-team)*5+1];Object.assign(opponent,{x:p.x+dir*5,z:0,anim:'run',vx:0,vz:0});m.perform(p,'through',0,{x:0,z:0},true);
  for(let i=0;i<240&&m.ball.owner===null;i++){brakeThroughBall(m.ball,m.players,C.match.step);integrateBall(m.ball,C.match.step,[]);m.controlBall(C.match.step);}
  assert.equal(m.ball.owner,opponent.id);
 });
 for(const z of [-4,4])test(`time ${team}: corredor em diagonal recebe no corredor ${z}`,()=>{
  const {m,p,q,dir}=scene(team);q.z=z;const input={x:dir*.92,z:Math.sign(z)*.3,sprint:true};m.perform(p,'through',0,input,true);
  for(let i=0;i<600&&m.ball.owner!==q.id&&m.phase==='live';i++)m.step(C.match.step,input);assert.equal(m.ball.owner,q.id);
 });
 for(const distance of [4,10,18,25])for(const mode of ['neutral','walk','sprint'] as const)test(`time ${team}: enfiada a ${distance} m chega ao recebedor (${mode})`,()=>{
  const {m,p,q,dir}=scene(team,distance),input={x:mode==='neutral'?0:dir,z:0,sprint:mode==='sprint'};
  if(mode==='sprint')q.vx=dir*profileFor(q).physical.sprint*.8;
  m.perform(p,'through',0,input,true);assert.equal(m.ball.receiver,q.id);assert.ok(m.ball.vx*dir>0);
  let gap=Infinity;for(let i=0;i<600&&m.ball.owner!==q.id&&m.phase==='live';i++){m.step(C.match.step,input);gap=Math.min(gap,Math.hypot(m.ball.x-q.x,m.ball.z-q.z));}
  assert.equal(m.ball.owner,q.id,JSON.stringify({phase:m.phase,gap,ball:{x:m.ball.x,z:m.ball.z,speed:Math.hypot(m.ball.vx,m.ball.vz)},receiver:{x:q.x,z:q.z},target:m.ball.targetX}));
 });
}
