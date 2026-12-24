import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../src/game/match.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {dist} from '../src/game/math.ts';
import type {RestartKind} from '../src/game/types.ts';

const dt=C.match.step;
for(const team of [0,1] as const){
 const dir=team===0?1:-1;
 test(`time ${team}: alas em corredores opostos e pivô à frente do fixo`,()=>{
  const m=new Match(team),plan=new TacticalPlanner();
  for(const x of [-8,0,10]){
   Object.assign(m.ball,{x:x*dir,z:0,owner:team*5+1});Object.assign(m.players[team*5+1],{x:x*dir,z:0});plan.update(m.players,m.ball,x+30);
   assert.ok(plan.targets[team*5+3].z*dir>=5.6);assert.ok(plan.targets[team*5+2].z*dir<=-5.6);
   assert.ok(plan.targets[team*5+4].x*dir>x+1.9);
   assert.ok(dist(plan.targets[team*5+2],plan.targets[team*5+3])>11);
  }
 });
 test(`time ${team}: apenas um jogador recebe a pressão da bola`,()=>{
  const m=new Match(team),plan=new TacticalPlanner();m.ball.owner=(1-team)*5+4;m.ball.x=5*dir;m.players[m.ball.owner].x=m.ball.x;plan.update(m.players,m.ball,1);
  assert.equal(m.players.filter(p=>p.team===team&&p.slot!==0&&plan.movement(p,m.players).sprint).length,1);
 });
 const restarts:[RestartKind,number,number][]=[['LATERAL',2,12.3],['ESCANTEIO',19.65,12.2],['TIRO DE META',-17.7,0],['FALTA',4,2],['PÊNALTI',14,0],['SAÍDA DE BOLA',0,0]];
 for(const [kind,x,z] of restarts){
  test(`time ${team}: ${kind} movimenta apoios e mantém bola/relógio parados`,()=>{
   const m=new Match(team);m.setRestart(kind,team,x*dir,z*dir);const r=m.restart!,start=m.players.map(p=>({x:p.x,z:p.z})),clock=m.remaining;
   for(let i=0;i<300;i++)m.step(dt);
   assert.equal(m.phase,'restart');assert.equal(m.remaining,clock);assert.equal(m.ball.x,r.x);assert.equal(m.ball.z,r.z);assert.equal(m.ball.y,C.ball.radius);
   assert.ok(m.players.filter(p=>p.team===team&&p.slot!==0&&p.id!==r.taker&&dist(p,start[p.id])>.25).length>=2);
   if(kind==='PÊNALTI')for(const p of m.players){if(p.slot!==0&&p.id!==r.taker)assert.ok(p.x*dir<=r.x*dir-3+.001);}
   m.step(dt,{x:dir,z:-z*.1,sprint:false,action:kind==='PÊNALTI'?'shot':'pass',power:.5});assert.equal(m.phase,'live');assert.equal(m.restart,null);assert.equal(m.ball.owner,null);
  });
  test(`time ${team}: IA consegue cobrar ${kind} depois de organizar os apoios`,()=>{
   const m=new Match((1-team) as TeamId);m.setRestart(kind,team,x*dir,z*dir);let steps=0;
   while(m.phase==='restart'&&steps<800){m.step(dt);steps++;}
   assert.equal(m.phase,'live');assert.ok(steps<800);
  });
 }
}
test('alas escolhem espaço lateral livre em vez de ficar sobre um marcador',()=>{
 const m=new Match(0),plan=new TacticalPlanner();Object.assign(m.ball,{x:0,z:0,owner:1});Object.assign(m.players[1],{x:0,z:0});Object.assign(m.players[7],{x:3.3,z:8.5});plan.update(m.players,m.ball,1);assert.ok(dist(plan.targets[2],m.players[7])>1.5);
});
test('saída de bola mantém todos no próprio campo antes do apito',()=>{
 const m=new Match(0);for(let i=0;i<100;i++)m.step(dt);assert.equal(m.phase,'kickoff');assert.equal(m.remaining,C.match.halfDuration);
 for(const p of m.players)assert.ok(p.x*(p.team===0?1:-1)<0);
});
