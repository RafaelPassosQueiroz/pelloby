import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {assistedTeammate,brakeThroughBall} from '../src/game/passing.ts';
import {integrateBall} from '../src/game/physics.ts';
import {aiIntent} from '../src/game/ai.ts';
import {shootingChance} from '../src/game/attacking.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {dist,norm} from '../src/game/math.ts';

function scene(team:TeamId=0){
 const m=new Match((1-team) as TeamId),dir=team===0?1:-1;m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:(p.team===team?-5:0)*dir,z:p.slot%2?10:-10,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0,stamina:1});
 Object.assign(m.players[team*5],{x:-18*dir,z:0});Object.assign(m.players[(1-team)*5],{x:18.5*dir,z:0});
 const p=m.players[team*5+4];Object.assign(p,{x:12*dir,z:0,angle:dir*Math.PI/2,possessionTime:.3});
 Object.assign(m.ball,{x:p.x+dir*.5,z:0,owner:p.id,lastTouch:p.id,heldBy:null});return {m,p,dir};
}

test('Y freia progressivamente perto do recebedor, mantém a direção e não acelera bolas lentas',()=>{
 const {m}=scene();Object.assign(m.players[2],{x:10,z:1});Object.assign(m.ball,{owner:null,x:8,z:0,vx:18,vz:6,vy:0,receiver:2,delivery:'through',targetX:10,targetZ:1});
 const speed=Math.hypot(m.ball.vx,m.ball.vz),ratio=m.ball.vx/m.ball.vz;brakeThroughBall(m.ball,m.players,C.match.step);
 assert.ok(Math.hypot(m.ball.vx,m.ball.vz)<speed);assert.ok(speed-Math.hypot(m.ball.vx,m.ball.vz)<=C.passing.throughBrakeAcceleration*C.match.step+1e-8);assert.ok(Math.abs(m.ball.vx/m.ball.vz-ratio)<1e-9);
 m.ball.vx=2;m.ball.vz=0;brakeThroughBall(m.ball,m.players,.1);assert.equal(m.ball.vx,2);
});

test('Y passa do ponto de recepção sem frenagem extra, parada ou retorno para o recebedor',()=>{
 const {m}=scene();Object.assign(m.players[2],{x:10,z:0});Object.assign(m.ball,{owner:null,x:10.4,z:0,vx:14,vz:2,receiver:2,delivery:'through',targetX:10,targetZ:0});
 for(let i=0;i<30;i++)brakeThroughBall(m.ball,m.players,C.match.step);assert.equal(m.ball.vx,14);assert.equal(m.ball.vz,2);
});

test('enfiada não recebida cruza a lateral e aciona reposição, em vez de parar no campo',()=>{
 const {m}=scene();for(const p of m.players){p.x=p.team===0?-18:18;p.z=p.slot%2?9:-9;}
 Object.assign(m.ball,{owner:null,x:0,z:10.8,y:C.ball.radius,vx:0,vz:14,vy:0,lastTouch:4,receiver:2,delivery:'through',targetX:0,targetZ:11.7,passTime:.1});
 let speed=0;for(let i=0;i<80&&m.phase==='live';i++){speed=Math.hypot(m.ball.vx,m.ball.vz);m.step(C.match.step);}
 assert.equal(m.phase,'restart');assert.equal(m.restart?.kind,'LATERAL');assert.equal(m.restart?.team,1);assert.ok(speed>10);
});

for(const team of [0,1] as const){
 test(`time ${team}: X escolhe companheiro distante apontado e entrega cruzamento acima de 35 m`,()=>{
  const {m,p,dir}=scene(team);m.human=team;Object.assign(p,{x:-17*dir,z:-8*dir});
  const near=m.players[team*5+1],far=m.players[team*5+2];Object.assign(near,{x:-12*dir,z:-3*dir});Object.assign(far,{x:17*dir,z:8*dir});
  const aim=norm(far.x-p.x,far.z-p.z);p.angle=Math.atan2(aim.x,aim.z);Object.assign(m.ball,{x:p.x+aim.x*.5,z:p.z+aim.z*.5,owner:p.id,lastTouch:p.id});m.selected=p.id;
  assert.equal(assistedTeammate(p,m.players,aim,false,'pass')?.id,near.id);assert.equal(assistedTeammate(p,m.players,aim,false,'cross')?.id,far.id);
  m.perform(p,'cross',0,aim,true);assert.equal(m.ball.receiver,far.id);const endpoint={x:m.ball.targetX,z:m.ball.targetZ},flight=m.ball.passTime;assert.ok(dist(m.ball,endpoint)>35);
  for(let i=0;i<Math.round(flight/C.match.step);i++)integrateBall(m.ball,C.match.step,[]);
  assert.ok(dist(m.ball,endpoint)<.5);assert.ok(m.ball.y<.5);
 });

 test(`time ${team}: X alcança jogador mais distante no mesmo alinhamento, mas passe neutro mantém apoio próximo`,()=>{
  const {m,p,dir}=scene(team);p.x=0;p.z=0;const near=m.players[team*5+1],far=m.players[team*5+2];Object.assign(near,{x:5*dir,z:0});Object.assign(far,{x:18*dir,z:0});
  assert.equal(assistedTeammate(p,m.players,{x:dir,z:0},false,'cross')?.id,far.id);assert.equal(assistedTeammate(p,m.players,{x:dir,z:0},true,'cross')?.id,near.id);
 });

 test(`time ${team}: goleiro nas mãos não recebe pressão; quatro adversários marcam quatro jogadores de linha`,()=>{
  const {m,dir}=scene(team),keeper=m.players[team*5],opponent=(1-team)*5,plan=new TacticalPlanner();
  const positions=[[-9,0],[-2,8],[0,-7],[6,1]];for(let i=0;i<4;i++)Object.assign(m.players[team*5+i+1],{x:positions[i][0]*dir,z:positions[i][1]*dir});
  Object.assign(m.players[opponent+4],{x:-16*dir,z:0});Object.assign(m.ball,{owner:keeper.id,lastTouch:keeper.id,heldBy:keeper.id,x:keeper.x,z:keeper.z,y:1.2});plan.update(m.players,m.ball,1);
  assert.equal(plan.chaser[1-team],-1);const marks=[];
  for(let slot=1;slot<=4;slot++){const player=m.players[opponent+slot],mark=plan.marks[player.id];assert.equal(m.players[mark].team,team);assert.notEqual(m.players[mark].slot,0);marks.push(mark);}
  assert.equal(new Set(marks).size,4);assert.ok(dist(plan.targets[opponent+4],keeper)>5);
  m.ball.heldBy=null;m.ball.y=C.ball.radius;plan.update(m.players,m.ball,1.01);assert.equal(plan.chaser[1-team],opponent+4);
 });

 test(`time ${team}: bot finaliza mais cedo em chance limpa e escolhe canto afastado do goleiro`,()=>{
  const {m,p,dir}=scene(team),keeper=m.players[(1-team)*5],plan=new TacticalPlanner();keeper.z=1.4;p.possessionTime=.25;
  const chance=shootingChance(p,m.players);assert.equal(chance.good,true);assert.ok(chance.targetZ< -1.7);plan.update(m.players,m.ball,1);
  const intent=aiIntent(p,m.players,m.ball,1,plan);assert.equal(intent.action,'shot');m.perform(p,'shot',intent.power!,intent,false);
  assert.ok(m.ball.vz<0);assert.ok(m.ball.vx*dir>0);
 });

 test(`time ${team}: bot escolhe passe para companheiro central com chance melhor`,()=>{
  const {m,p,dir}=scene(team),plan=new TacticalPlanner();Object.assign(p,{x:13*dir,z:7*dir});const receiver=m.players[team*5+2];Object.assign(receiver,{x:16*dir,z:0});Object.assign(m.ball,{x:p.x+dir*.5,z:p.z});
  plan.update(m.players,m.ball,1);const intent=aiIntent(p,m.players,m.ball,1,plan);assert.equal(intent.action,'pass');assert.ok((intent.x*(receiver.x-p.x)+intent.z*(receiver.z-p.z))>0);
 });

 test(`time ${team}: defensor fechando todas as linhas de chute leva o bot a construir outra opção`,()=>{
  const {m,p,dir}=scene(team),plan=new TacticalPlanner();Object.assign(m.players[(1-team)*5+1],{x:14*dir,z:0});plan.update(m.players,m.ball,1);
  assert.equal(shootingChance(p,m.players).good,false);assert.notEqual(aiIntent(p,m.players,m.ball,1,plan).action,'shot');
 });

 test(`time ${team}: ala oposto entra na área e acelera apoio, mantendo fixo em cobertura`,()=>{
  const {m,dir}=scene(team),plan=new TacticalPlanner(),wing=m.players[team*5+3],far=m.players[team*5+2];Object.assign(wing,{x:12*dir,z:8*dir});Object.assign(far,{x:0,z:-8*dir});Object.assign(m.ball,{x:wing.x+dir*.5,z:wing.z,owner:wing.id,lastTouch:wing.id});
  plan.update(m.players,m.ball,1);const run=plan.targets[far.id];assert.ok(run.x*dir>=12);assert.ok(run.z*dir<0&&Math.abs(run.z)<=6);assert.ok(plan.movement(far,m.players).sprint);assert.ok(plan.targets[team*5+1].x*dir<m.ball.x*dir-3);
 });
}
