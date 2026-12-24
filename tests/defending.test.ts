import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {canTackle} from '../src/game/defending.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {aiIntent} from '../src/game/ai.ts';
import {dist} from '../src/game/math.ts';
import {profileFor} from '../src/ratings.ts';

function duel(team:0|1=0){
 const m=new Match(team),dir=team===0?1:-1;m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===team?-17*dir:17*dir,z:p.slot%2?10:-10,vx:0,vz:0,cooldown:0,possessionGuard:0,controlTime:0,controlDuration:0,possessionTime:0,anim:'run',animTime:0,action:undefined});
 const p=m.players[team*5+4],owner=m.players[(1-team)*5+4];Object.assign(p,{x:0,z:0,angle:dir*Math.PI/2});Object.assign(owner,{x:1.1*dir,z:0,angle:-dir*Math.PI/2});
 Object.assign(m.ball,{x:.65*dir,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,owner:owner.id,lastTouch:owner.id,receiver:null,lock:0});m.selected=p.id;return {m,p,owner,dir};
}
for(const team of [0,1] as const){
 test(`time ${team}: contato passivo não rouba bola dominada`,()=>{
  const {m,p,owner}=duel(team);p.x=m.ball.x-.1;m.ball.vx=6;const before={...m.ball};m.ballPlayerCollisions();assert.deepEqual(m.ball,before);m.controlBall(C.match.step);assert.equal(m.ball.owner,owner.id);
 });
 test(`time ${team}: desarme frontal dá posse ao vencedor sem devolução automática`,()=>{
  const {m,p,owner,dir}=duel(team);assert.ok(canTackle(p,owner,m.ball));m.perform(p,'tackle',0,{x:dir,z:0},true);assert.equal(m.ball.owner,p.id);assert.ok(p.possessionGuard>0);
  for(let i=0;i<25;i++)m.step(C.match.step);assert.equal(m.ball.owner,p.id);
 });
 test(`time ${team}: tentativa por trás não altera posse, bola ou movimento da vítima`,()=>{
  const {m,p,owner,dir}=duel(team);owner.x=.7*dir;owner.angle=dir*Math.PI/2;m.ball.x=.95*dir;const before={...m.ball};
  assert.equal(canTackle(p,owner,m.ball),false);m.perform(p,'tackle',0,{x:dir,z:0},true);assert.deepEqual(m.ball,before);assert.equal(owner.vx,0);assert.equal(owner.vz,0);assert.equal(m.phase,'live');
 });
 test(`time ${team}: defensor de costas não desarma`,()=>{
  const {m,p,owner,dir}=duel(team);p.angle=-dir*Math.PI/2;m.perform(p,'tackle',0,{x:dir,z:0},true);assert.equal(m.ball.owner,owner.id);
 });
 test(`time ${team}: tentar desarmar já com a bola não entrega a posse`,()=>{
  const {m,p}=duel(team);m.ball.owner=p.id;m.ball.lastTouch=p.id;const before={...m.ball};m.perform(p,'tackle',0,{x:0,z:0},true);assert.deepEqual(m.ball,before);m.perform(p,'slide',0,{x:0,z:0},true);assert.deepEqual(m.ball,before);assert.notEqual(p.anim,'slide');
 });
}
for(const action of ['pass','cross','through','shot'] as const)test(`${action}: desarme após liberar a bola não cancela o toque`,()=>{
 const {m,p,owner,dir}=duel();Object.assign(m.players[7],{x:-9,z:0});m.perform(owner,action,.55,{x:-dir,z:0},false);assert.equal(m.ball.owner,null);const before={...m.ball};m.perform(p,'tackle',0,{x:dir,z:0},true);assert.deepEqual(m.ball,before);
});
test('domínio, início do gesto e proteção do vencedor impedem roubo',()=>{
 for(const mode of ['control','kick','guard']){const {m,p,owner}=duel();if(mode==='control')owner.controlTime=.25;else if(mode==='kick'){owner.anim='kick';owner.animTime=.05;}else owner.possessionGuard=.3;m.perform(p,'tackle',0,{x:1,z:0},true);assert.equal(m.ball.owner,owner.id);}
});
test('passe sai antes de desarme de IA no mesmo passo e escapa do alcance automático junto ao pé',()=>{
 const {m,p,owner}=duel();Object.assign(p,{x:0,angle:Math.PI/2});Object.assign(owner,{x:1.05,angle:-Math.PI/2});Object.assign(m.players[2],{x:9,z:0});Object.assign(m.ball,{x:.5,owner:p.id,lastTouch:p.id});
 for(let i=0;i<9;i++)m.step(C.match.step,{x:1,z:0,sprint:false,...(i===0?{action:'pass' as const,power:0}:{})});
 assert.equal(m.passes[0],1);assert.notEqual(m.ball.owner,owner.id);assert.equal(m.ball.receiver,2);assert.ok(m.ball.vx>10);
});
test('carrinho alcança mais longe que o desarme convencional',()=>{
 const {m,p,owner}=duel();owner.x=2.3;m.ball.x=1.85;assert.equal(canTackle(p,owner,m.ball),false);assert.ok(canTackle(p,owner,m.ball,C.player.slideReach));
});
test('carrinho exige preparação e preserva a recuperação após o contato',()=>{
 const {m,p,owner}=duel();owner.cooldown=2;m.perform(p,'slide',0,{x:1,z:0},true);assert.equal(m.ball.owner,owner.id);assert.equal(p.anim,'slide');
 for(let i=0;i<10;i++)m.step(C.match.step);assert.equal(m.ball.owner,owner.id);
 let steps=10;while(m.ball.owner!==p.id&&steps++<55)m.step(C.match.step);assert.equal(m.ball.owner,p.id);assert.ok(p.animTime>=profileFor(p).physical.slideWindup-C.match.step);assert.equal(p.anim,'slide');
 while(steps++<90)m.step(C.match.step);assert.equal(p.anim,'slide');assert.equal(m.ball.owner,p.id);const recoverySteps=Math.ceil(profileFor(p).physical.slideRecovery/C.match.step)+6;while(steps++<recoverySteps)m.step(C.match.step);assert.notEqual(p.anim,'slide');
});
test('desarme manual frontal acontece antes de uma nova decisão de passe da IA',()=>{
 const {m,p}=duel();m.step(C.match.step,{x:1,z:0,sprint:false,action:'tackle'});assert.equal(m.ball.owner,p.id);
});
test('carrinho não cancela passe liberado durante sua preparação',()=>{
 const {m,p,owner}=duel();Object.assign(m.players[7],{x:-9,z:0});m.perform(p,'slide',0,{x:1,z:0},true);m.perform(owner,'pass',.6,{x:-1,z:0},false);const before={...m.ball};
 (m as unknown as {updateSlides:(dt:number)=>void}).updateSlides(C.defending.slideWindup+.01);assert.deepEqual(m.ball,before);assert.equal(m.phase,'live');
});
test('carrinho por trás é falta após o atraso e não toma a posse',()=>{
 const {m,p,owner}=duel();owner.x=.85;owner.angle=Math.PI/2;m.ball.x=1.25;m.perform(p,'slide',0,{x:1,z:0},true);
 const advance=(dt:number)=>(m as unknown as {updateSlides:(dt:number)=>void}).updateSlides(dt);
 const windup=profileFor(p).physical.slideWindup;advance(windup*.5);assert.equal(m.phase,'live');assert.equal(m.ball.owner,owner.id);advance(windup*.5+.001);assert.equal(m.phase,'restart');assert.equal(m.restart?.kind,'FALTA');assert.equal(m.restart?.team,owner.team);assert.equal(p.anim,'slide');assert.equal(owner.anim,'fall');
 for(let i=0;i<165;i++)m.step(C.match.step);assert.equal(p.anim,'run');assert.equal(owner.anim,'run');
});
test('IA solicita desarme apenas frontal e com o pressionador designado',()=>{
 const {m,p,owner}=duel();m.human=1;m.selected=9;const plan=new TacticalPlanner();plan.update(m.players,m.ball,1);plan.chaser[p.team]=p.id;
 assert.equal(aiIntent(p,m.players,m.ball,1,plan).action,'tackle');owner.angle=Math.PI/2;assert.equal(aiIntent(p,m.players,m.ball,1,plan).action,undefined);owner.angle=-Math.PI/2;plan.chaser[p.team]=1;assert.equal(aiIntent(p,m.players,m.ball,1,plan).action,undefined);
});
for(const team of [0,1] as const)test(`defesa ${team}: um pressiona e três cobrem entre atacantes e gol, sem marcas duplicadas`,()=>{
 const {m,owner,dir}=duel(team),plan=new TacticalPlanner();Object.assign(owner,{x:3*dir,z:1});Object.assign(m.ball,{x:owner.x-.5*dir,z:owner.z});
 const attackers=m.players.filter(p=>p.team!==team&&p.id!==owner.id&&p.slot!==0);attackers.forEach((p,i)=>Object.assign(p,{x:(5-i*3)*dir,z:(i-1)*7}));plan.update(m.players,m.ball,1);const chaser=plan.chaser[team],marks=[];assert.ok(chaser>=0);assert.ok(plan.targets[chaser].x*dir<owner.x*dir);
 for(const p of m.players){if(p.team!==team||p.slot===0||p.id===chaser)continue;assert.ok(plan.targets[p.id].x*dir<=m.ball.x*dir-C.ai.positioning.defensiveBallGap+.001);const mark=plan.marks[p.id];assert.ok(mark>=0);marks.push(mark);assert.ok(plan.targets[p.id].x*dir<=m.players[mark].x*dir-C.ai.positioning.goalSideGap+.001);}
 assert.equal(new Set(marks).size,3);const nearest=m.players.filter(p=>p.team===team&&p.slot!==0).sort((a,b)=>dist(a,owner)-dist(b,owner))[0];assert.equal(chaser,nearest.id);
});
test('defesa acompanha o recebedor pelo lado do gol, sem caçar o meio da trajetória',()=>{
 const {m,p}=duel(),plan=new TacticalPlanner();Object.assign(m.players[7],{x:10,z:7});Object.assign(m.ball,{owner:null,receiver:7,lastTouch:9,vx:18,vz:3,passTime:.5,x:2,z:0});plan.update(m.players,m.ball,1);const target=plan.targets[plan.chaser[p.team]];assert.ok(target.x<10);assert.equal(target.z,7);
});
test('interceptação passiva funciona dentro de 1 m e não alcança a bola fora da margem',()=>{
 const {m,p,owner}=duel();Object.assign(owner,{x:5,z:0,action:'pass'});Object.assign(m.players[7],{x:10,z:0});Object.assign(p,{x:0,z:0});Object.assign(m.ball,{x:1.1,z:0,vx:15,owner:null,receiver:7,lastTouch:owner.id,lock:0});m.controlBall(0);assert.equal(m.ball.owner,null);m.ball.x=.9;m.controlBall(0);assert.equal(m.ball.owner,p.id);
});
