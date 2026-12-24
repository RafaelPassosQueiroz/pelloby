import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,TEAMS,type TeamId} from '../src/config.ts';
import {Match,EMPTY_INPUT} from '../src/game/match.ts';
import {prepareShot} from '../src/game/goalkeeping.ts';
import {brakeThroughBall,targetedDelivery} from '../src/game/passing.ts';
import {integrateBall} from '../src/game/physics.ts';
import {matchReportHTML,reportTime} from '../src/match-report.ts';

function scene(team:TeamId=0){
 const m=new Match(team);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===0?-18:18,z:p.slot===0?0:11,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0});
 const p=m.players[team*5+4];Object.assign(p,{x:10*(team===0?1:-1),z:0});
 Object.assign(m.ball,{x:p.x+(team===0?.5:-.5),z:0,y:C.ball.radius,vx:0,vy:0,vz:0,owner:p.id,lastTouch:p.id,lock:0});m.selected=p.id;return m;
}

for(const team of [0,1] as const){
 for(const power of [.08,.7,1])test(`time ${team}: chute do próprio campo com força ${power} termina em defesa`,()=>{
  const m=scene(team),dir=team===0?1:-1,p=m.controlled,keeper=m.players[(1-team)*5];p.x=-8*dir;p.z=6;m.ball.x=p.x+dir*.5;m.ball.z=p.z;
  keeper.z=1.7;m.perform(p,'shot',power,{x:dir,z:0},true);
  for(let i=0;i<700&&m.report.saves[1-team]===0&&m.phase==='live';i++)m.step(C.match.step);
  assert.deepEqual(m.score,[0,0]);assert.equal(m.report.saves[1-team],1);assert.equal(m.ball.owner,keeper.id);assert.equal(m.report.shotsOnTarget[team],1);
  for(let i=0;i<30;i++)m.step(C.match.step);assert.equal(m.report.saves[1-team],1);
 });

 test(`time ${team}: assistência cresce com distância e preserva chutes da área e do adversário`,()=>{
  const m=scene(team),p=m.controlled,dir=team===0?1:-1,keeper=m.players[(1-team)*5];
  const shot=(x:number)=>{p.x=x*dir;Object.assign(m.ball,{x:p.x+dir*.5,vx:24*dir,vy:4,vz:1,spin:1});return prepareShot(p,m.ball,keeper,team);};
  assert.equal(shot(15).boost,0);assert.deepEqual([m.ball.vx,m.ball.vy,m.ball.vz,m.ball.spin],[24*dir,4,1,1]);
  const near=shot(8).boost,far=shot(3).boost;assert.ok(near>0&&far>near);assert.equal(shot(0).mandatory,true);
  p.team=(1-team) as TeamId;p.attackDirection=-dir;p.x=dir*8;Object.assign(m.ball,{vx:-24*dir,vy:4,vz:1,spin:1});const enemy=prepareShot(p,m.ball,m.players[team*5],team);
  assert.equal(enemy.boost,0);assert.equal(enemy.mandatory,false);assert.deepEqual([m.ball.vx,m.ball.vy,m.ball.vz,m.ball.spin],[-24*dir,4,1,1]);
 });

 test(`time ${team}: saída espera passe para fixo/alas e mantém relógio e bola parados`,()=>{
  const m=new Match(team),start=m.ball.x;
  for(let i=0;i<170;i++)m.step(C.match.step,{x:1,z:0,sprint:true,switchPlayer:true});
  assert.equal(m.phase,'restart');assert.equal(m.restart?.kind,'SAÍDA DE BOLA');assert.equal(m.remaining,C.match.halfDuration);assert.equal(m.ball.x,start);assert.equal(m.selected,team*5+4);
  for(const action of ['shot','cross','through'] as const)m.step(C.match.step,{x:1,z:0,sprint:true,action,power:1});
  assert.equal(m.phase,'restart');assert.equal(m.ball.owner,team*5+4);assert.equal(m.shots[team],0);
  m.step(C.match.step,{...EMPTY_INPUT,action:'pass'});assert.equal(m.phase,'live');assert.ok([team*5+1,team*5+2,team*5+3].includes(m.ball.receiver!));assert.equal(m.ball.delivery,'pass');
  m.step(C.match.step);assert.ok(m.remaining<C.match.halfDuration);
 });

 test(`time ${team}: controle acompanha dono, receptor e cobrador; troca apenas defendendo`,()=>{
  const m=scene(team),owner=m.ball.owner!;m.selected=team*5+1;m.switchPlayer();assert.equal(m.selected,owner);assert.equal(m.canSwitch,false);
  m.step(C.match.step,{...EMPTY_INPUT,switchPlayer:true});assert.equal(m.selected,owner);
  m.perform(m.controlled,'pass',.5,{x:0,z:0},true);const receiver=m.ball.receiver!;assert.notEqual(receiver,null);assert.equal(m.canSwitch,true);
  m.step(C.match.step);assert.equal(m.selected,receiver);
  Object.assign(m.ball,{owner:(1-team)*5+4,receiver:null,delivery:null});assert.equal(m.canSwitch,true);const old=m.selected;m.switchPlayer();assert.notEqual(m.selected,old);
  m.setRestart('LATERAL',team,4,12.3);m.selected=owner;m.switchPlayer();assert.equal(m.selected,m.restart!.taker);assert.equal(m.canSwitch,false);
 });
}

test('saída após gol também exige passe; IA conclui a reposição sem conduzir',()=>{
 const m=scene();m.goal(0);m.phase='replay';assert.ok(m.skipReplay());assert.equal(m.restart?.kind,'SAÍDA DE BOLA');assert.equal(m.restart?.team,1);
 for(let i=0;i<700&&m.phase!=='live';i++)m.step(C.match.step);
 assert.equal(m.phase,'live');assert.equal(m.ball.delivery,'pass');assert.ok([6,7,8].includes(m.ball.receiver!));assert.equal(m.remaining,C.match.halfDuration);
});

for(const height of [.8,1.3,2.2])test(`cruzamento a ${height} m não sofre domínio, desvio ou cabeceio de jogador de linha`,()=>{
 const m=scene(),p=m.players[2];p.x=4;p.z=0;Object.assign(m.ball,{x:4.2,z:0,y:height,vx:-12,vy:0,vz:0,owner:null,lastTouch:4,receiver:2,delivery:'cross',lock:0});
 m.controlBall(0);m.ballPlayerCollisions();assert.equal(m.ball.owner,null);assert.equal(m.ball.vx,-12);assert.equal(m.ball.delivery,'cross');assert.notEqual(p.anim,'jump');
});

test('cruzamento perto do chão pode ser dominado e goleiro ainda defende no alto',()=>{
 const m=scene(),p=m.players[2];p.x=4;p.z=0;Object.assign(m.ball,{x:4.2,z:0,y:.6,vx:-12,vy:-3,vz:0,owner:null,lastTouch:4,receiver:2,delivery:'cross',lock:0});
 m.controlBall(0);assert.equal(m.ball.owner,p.id);
 const keeper=m.players[5];Object.assign(m.ball,{x:keeper.x-.2,z:keeper.z,y:2,vx:20,vy:-2,vz:0,owner:null,lastTouch:4,receiver:2,delivery:'cross',lock:0});m.ballPlayerCollisions();assert.equal(keeper.anim,'save');assert.ok(m.ball.vx<0);
});

test('enfiada suaviza chegada sem curvar, continua além do alvo e pode atravessar a linha',()=>{
 const m=scene(),p=m.players[4],target=m.players[2];p.x=0;target.x=19;target.z=0;target.vx=6;m.ball.x=.5;
 const delivery=targetedDelivery(p,target,m.ball,'through',.75,true);assert.ok(delivery.x<=20-C.passing.throughTargetMargin);
 Object.assign(m.ball,{...delivery,x:.5,z:0,owner:null,delivery:'through',receiver:target.id,targetX:delivery.x,targetZ:delivery.z,passTime:delivery.time});
 const initial=Math.hypot(m.ball.vx,m.ball.vz);let arrival=0,maxX=0,lastSpeed=initial;
 for(let i=0;i<500;i++){
  brakeThroughBall(m.ball,m.players,C.match.step);integrateBall(m.ball,C.match.step,[]);const speed=Math.hypot(m.ball.vx,m.ball.vz);assert.ok(speed<=lastSpeed+1e-8);lastSpeed=speed;maxX=Math.max(maxX,m.ball.x);
  if(m.ball.x>=delivery.x&&arrival===0)arrival=speed;
 }
 assert.ok(arrival>0&&arrival<initial);assert.ok(maxX>20+C.ball.radius);assert.equal(m.ball.vz,0);
});

test('enfiada não freia outros tipos de passe nem bolas altas',()=>{
 const m=scene();Object.assign(m.ball,{owner:null,receiver:2,targetX:11,x:10,vx:20,vz:2,delivery:'pass'});brakeThroughBall(m.ball,m.players,.1);assert.equal(m.ball.vx,20);
 m.ball.delivery='through';m.ball.y=1;brakeThroughBall(m.ball,m.players,.1);assert.equal(m.ball.vx,20);
});

test('eventos contabilizam gol, falta e pênalti sem duplicar; tela mostra ranking em vez de timeline',()=>{
 const m=scene();m.remaining=89;m.goal(0);m.goal(0);assert.equal(m.report.events.length,1);assert.deepEqual(m.report.events[0],{id:0,kind:'goal',elapsed:31,team:0,player:4,score:[1,0]});
 m.phase='live';m.remaining=50;m.ball.owner=2;m.awardFoul(0,8,0,6);assert.equal(m.report.events[1].kind,'foul');assert.equal(m.report.events[1].player,6);assert.equal(m.report.events[1].elapsed,70);assert.equal(m.report.fouls[1],1);
 m.phase='live';m.remaining=18;m.ball.owner=2;m.awardFoul(0,16,0,7);assert.equal(m.report.events[2].kind,'penalty');assert.equal(m.report.events[2].player,2);assert.equal(m.report.events[2].other,7);assert.equal(m.report.penalties[0],1);assert.equal(m.report.fouls[1],2);
 const html=matchReportHTML(m,['real.svg','barca.svg']);assert.ok(html.includes(TEAMS[0].players[4].name));assert.ok(html.includes('Estatísticas'));assert.ok(html.includes('Jogar novamente'));assert.ok(html.includes('Artilheiros'));assert.equal((html.match(/<li class="report-scorer /g)||[]).length,1);assert.doesNotMatch(html,/Timeline|report-timeline|report-event/);
});

test('defesa difícil entra na timeline; reposição de goleiro não conta como defesa',()=>{
 const m=scene();m.players[4].x=10;m.ball.x=10.5;m.remaining=80;m.perform(m.players[4],'shot',.6,{x:1,z:0},true);
 for(let i=0;i<300&&m.report.saves[1]===0&&m.phase==='live';i++)m.step(C.match.step);
 assert.equal(m.report.saves[1],1);assert.equal(m.report.events[0]?.kind,'save');assert.equal(m.report.events[0].player,5);assert.equal(m.report.events[0].other,4);assert.ok(m.report.events[0].elapsed>=40);
 m.setRestart('TIRO DE META',1,17.7,0);m.controlBall(0);assert.equal(m.report.saves[1],1);
});

test('passe completo contabiliza uma vez e relógio da timeline usa minutos e segundos',()=>{
 const m=scene(),p=m.players[2];p.x=12;p.z=0;m.perform(m.players[4],'pass',.5,{x:1,z:0},true);assert.equal(m.ball.receiver,p.id);m.ball.x=p.x-.4;m.ball.vx=12;m.ball.vy=0;m.controlBall(0);m.controlBall(0);
 assert.equal(m.report.completedPasses[0],1);assert.equal(m.report.events.length,0);assert.equal(reportTime(122.8),'02:02');assert.equal(reportTime(300),'05:00');assert.equal(reportTime(-1),'00:00');
});
