import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,TEAMS,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {matchReportHTML} from '../src/match-report.ts';

function live(team:TeamId=0){
 const m=new Match(team);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===0?-16:16,z:p.slot%2?10:-10,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0});return m;
}

for(const team of [0,1] as const){
 const dir=team===0?1:-1;
 test(`time ${team}: enfiada permite alcançar a bola correndo sem parar o recebedor`,()=>{
  const m=live(team),passer=m.players[team*5+4],receiver=m.players[team*5+2];Object.assign(passer,{x:0,z:0,angle:dir*Math.PI/2});Object.assign(receiver,{x:8*dir,z:0,vx:C.player.sprintSpeed*dir,angle:dir*Math.PI/2});
  Object.assign(m.ball,{x:dir*.5,z:0,owner:passer.id,lastTouch:passer.id});m.selected=passer.id;m.perform(passer,'through',0,{x:dir,z:0},true);assert.equal(m.ball.receiver,receiver.id);
  let steps=0;while(m.ball.owner===null&&m.phase==='live'&&steps++<180)m.step(C.match.step,{x:dir,z:0,sprint:true});
  assert.equal(m.ball.owner,receiver.id);assert.ok(Math.abs(receiver.vx)>C.player.walkSpeed);assert.ok(receiver.x*dir>8);assert.equal(m.passes[team],1);
 });

 test(`time ${team}: escanteio permanece parado por mais de 9 s, mesmo com movimento e corrida`,()=>{
  const m=new Match(team);m.setRestart('ESCANTEIO',team,19.65*dir,12.2*dir);const taker=m.restart!.taker,ball={x:m.ball.x,z:m.ball.z},start={x:m.controlled.x,z:m.controlled.z};
  for(let i=0;i<1450;i++)m.step(C.match.step,{x:-dir,z:-dir,sprint:true,switchPlayer:true});
  assert.equal(m.phase,'restart');assert.equal(m.ball.owner,taker);assert.equal(m.selected,taker);assert.equal(m.remaining,C.match.halfDuration);assert.equal(m.ball.x,ball.x);assert.equal(m.ball.z,ball.z);assert.equal(m.controlled.x,start.x);assert.equal(m.controlled.z,start.z);assert.equal(m.passes[team],0);assert.equal(m.shots[team],0);
 });

 for(const action of ['pass','cross','through','shot'] as const)test(`time ${team}: ${action} libera escanteio uma única vez`,()=>{
  const m=new Match(team);m.setRestart('ESCANTEIO',team,19.65*dir,12.2*dir);m.phaseTime=0;
  m.step(C.match.step,{x:-dir,z:-dir,sprint:false,action,power:.5});assert.equal(m.phase,'live');assert.equal(m.restart,null);assert.equal(m.ball.owner,null);
  assert.equal(m.passes[team]+m.shots[team],1);
 });

 test(`time ${team}: toque na preparação do escanteio é executado quando a bola estiver liberada`,()=>{
  const m=new Match(team);m.setRestart('ESCANTEIO',team,19.65*dir,12.2*dir);m.step(C.match.step,{x:-dir,z:-dir,sprint:false,action:'cross'});assert.equal(m.phase,'restart');assert.equal(m.passes[team],0);
  for(let i=0;i<220&&m.phase==='restart';i++)m.step(C.match.step);assert.equal(m.phase,'live');assert.equal(m.passes[team],1);assert.equal(m.ball.delivery,'cross');m.step(C.match.step);assert.equal(m.passes[team],1);
 });

 test(`defesa ${team}: cobertura recompõe correndo e continua entre seu marcador e o gol`,()=>{
  const m=live(team),base=team*5,other=(1-team)*5,plan=new TacticalPlanner();
  Object.assign(m.players[base+1],{x:6*dir,z:0});Object.assign(m.players[base+2],{x:9*dir,z:7*dir});Object.assign(m.players[base+3],{x:7*dir,z:-7*dir});Object.assign(m.players[base+4],{x:-3*dir,z:0});
  Object.assign(m.players[other+1],{x:-8*dir,z:0,vx:-6*dir});Object.assign(m.players[other+2],{x:-6*dir,z:7*dir,vx:-6*dir});Object.assign(m.players[other+3],{x:-5*dir,z:-7*dir,vx:-6*dir});Object.assign(m.players[other+4],{x:-2*dir,z:0,vx:-6*dir});
  Object.assign(m.ball,{owner:other+4,lastTouch:other+4,x:-2.5*dir,z:0});plan.update(m.players,m.ball,1);assert.equal(plan.chaser[team],base+4);
  for(const slot of [1,2,3]){const p=m.players[base+slot],mark=m.players[plan.marks[p.id]],target=plan.targets[p.id],movement=plan.movement(p,m.players);assert.ok(movement.sprint);assert.ok(movement.x*dir<0);assert.ok(target.x*dir<mark.x*dir);}
 });

 test(`defesa ${team}: pressionador antecipa a corrida do portador, com um só jogador pressionando`,()=>{
  const m=live(team),base=team*5,owner=m.players[(1-team)*5+4],plan=new TacticalPlanner();Object.assign(owner,{x:5*dir,z:0,vx:-6.9*dir,vz:2});
  Object.assign(m.players[base+4],{x:8*dir,z:0});Object.assign(m.ball,{owner:owner.id,lastTouch:owner.id,x:owner.x-dir*.5,z:0});plan.update(m.players,m.ball,1);const id=plan.chaser[team];
  assert.equal(id,base+4);assert.ok(plan.targets[id].x*dir<owner.x*dir-C.defending.pressStandOff-.5);assert.ok(plan.targets[id].z>owner.z);assert.equal(m.players.filter(p=>p.team===team&&p.id===id).length,1);
 });

 test(`defesa ${team}: alas acompanham marcador que corta para o centro`,()=>{
  const m=live(team),base=team*5,other=(1-team)*5,plan=new TacticalPlanner();
  Object.assign(m.players[base+1],{x:-8*dir,z:0});Object.assign(m.players[base+2],{x:-4*dir,z:-7*dir});Object.assign(m.players[base+3],{x:-4*dir,z:7*dir});Object.assign(m.players[base+4],{x:-2*dir,z:0});
  Object.assign(m.players[other+1],{x:3*dir,z:0});Object.assign(m.players[other+2],{x:-4*dir,z:dir,vx:-5*dir,vz:-2*dir});Object.assign(m.players[other+3],{x:1*dir,z:-7*dir});Object.assign(m.players[other+4],{x:-1*dir,z:0});
  Object.assign(m.ball,{owner:other+4,lastTouch:other+4,x:-1.5*dir,z:0});plan.update(m.players,m.ball,1);
  const wing=m.players[base+3],mark=m.players[plan.marks[wing.id]];assert.ok(Math.abs(mark.z)<2);assert.ok(Math.abs(plan.targets[wing.id].z)<3);assert.ok(plan.targets[wing.id].x*dir<mark.x*dir);
 });
}

test('pausar cancela cobrança de escanteio ainda guardada durante a preparação',()=>{
 const m=new Match(0);m.setRestart('ESCANTEIO',0,19.65,12.2);m.step(C.match.step,{x:-1,z:-1,sprint:false,action:'pass'});m.cancelQueuedKick();m.paused=true;m.step(3);m.paused=false;
 for(let i=0;i<220;i++)m.step(C.match.step);assert.equal(m.phase,'restart');assert.equal(m.passes[0],0);
});

function scoredMatch(){
 const m=live();const goal=(team:TeamId,player:number)=>{m.phase='live';m.ball.lastTouch=player;m.goal(team);};
 goal(0,4);goal(1,7);goal(0,2);goal(1,8);goal(1,7);goal(0,4);goal(1,7);m.phase='live';m.remaining=31;return m;
}

test('artilheiros somam gols dos dois times, ordenam por quantidade e compartilham posição em empates',()=>{
 const m=scoredMatch(),ranking=m.report.scorers(m.players);assert.deepEqual(m.score,[3,4]);assert.deepEqual(ranking.map(p=>[p.player,p.goals,p.rank]),[[7,3,1],[4,2,2],[2,1,3],[8,1,3]]);
 const html=matchReportHTML(m,['r.svg','b.svg']);assert.match(html,/Artilheiros/);assert.match(html,/<strong>7<\/strong> gols na partida/);assert.doesNotMatch(html,/Timeline|report-timeline|report-event/);assert.ok(html.indexOf('report-statistics')<html.indexOf('report-scorers'));
 const names=ranking.map(item=>{const p=m.players[item.player];return TEAMS[p.team].players[p.slot].name;});for(let i=1;i<names.length;i++)assert.ok(html.indexOf(names[i-1])<html.indexOf(names[i]));assert.equal((html.match(/<li class="report-scorer /g)||[]).length,4);
});

test('pausa mostra mesmos gols, estatísticas e ranking, com continuar/sair e relógio congelado',()=>{
 const m=scoredMatch();m.shots=[8,9];m.passes=[12,14];m.report.completedPasses=[10,11];m.paused=true;
 const before=JSON.stringify({score:m.score,shots:m.shots,passes:m.passes,players:m.players,ranking:m.report.scorers(m.players),remaining:m.remaining}),html=matchReportHTML(m,['r.svg','b.svg'],'pause');
 assert.match(html,/Partida pausada/);assert.match(html,/01:29 JOGADOS/);assert.match(html,/Artilheiros/);assert.match(html,/Estatísticas/);assert.match(html,/Precisão de passe/);assert.match(html,/id="resume"/);assert.match(html,/id="exit"/);assert.doesNotMatch(html,/id="again"|id="home"|APITO FINAL|Timeline/);
 m.step(2,{x:1,z:0,sprint:true});assert.equal(JSON.stringify({score:m.score,shots:m.shots,passes:m.passes,players:m.players,ranking:m.report.scorers(m.players),remaining:m.remaining}),before);
 m.paused=false;m.step(C.match.step);assert.ok(m.remaining<31);assert.deepEqual(m.score,[3,4]);
});

test('gols contra entram no placar total sem creditar artilharia; partidas novas começam sem ranking',()=>{
 const m=live();m.ball.lastTouch=6;m.goal(0);assert.equal(m.score[0],1);assert.deepEqual(m.report.scorers(m.players),[]);assert.match(matchReportHTML(m,['r.svg','b.svg']),/1<\/strong> gol na partida/);
 const fresh=live();assert.deepEqual(fresh.report.scorers(fresh.players),[]);assert.match(matchReportHTML(fresh,['r.svg','b.svg'],'pause'),/Nenhum gol até o momento/);
});
