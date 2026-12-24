import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,TEAMS,type TeamId} from '../src/config.ts';
import {Match,EMPTY_INPUT} from '../src/game/match.ts';
import {attackDirection,positionSlot} from '../src/game/orientation.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {throughTeammate} from '../src/game/passing.ts';
import {shootingChance} from '../src/game/attacking.ts';
import {prepareShot} from '../src/game/goalkeeping.ts';
import type {Player} from '../src/game/types.ts';

function secondHalf(m:Match){
 m.phase='live';m.restart=null;m.remaining=0;m.lastPlay=true;
 Object.assign(m.ball,{x:0,z:C.pitch.width/2+.2,y:C.ball.radius,owner:null,heldBy:null});m.checkRules({...m.ball,z:12.4});
 assert.equal(m.phase,'halftime');
 for(let i=0;i<Math.ceil(C.match.halftime/C.match.step)+1;i++)m.step(C.match.step);
 assert.equal(m.half,2);assert.equal(m.phase,'kickoff');return m;
}
function isolate(m:Match,team:TeamId){
 m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:0,z:p.team===team?11:-11,vx:0,vz:0,anim:'fall',animTime:-1e6,cooldown:0});
 const p=m.players[team*5+4],dir=m.direction(team);Object.assign(p,{x:0,z:0,angle:dir*Math.PI/2,anim:'run',animTime:0,controlTime:0,possessionGuard:0});m.selected=p.id;
 Object.assign(m.ball,{x:dir*.5,z:0,y:C.ball.radius,vx:0,vz:0,vy:0,owner:p.id,lastTouch:p.id,heldBy:null,lock:0});return p;
}

test('cada tempo tem dois minutos reais; último lance aguarda a saída da bola',()=>{
 const m=new Match(0);isolate(m,0);assert.equal(m.remaining,120);assert.equal(C.match.duration,240);
 for(let i=0;i<120/C.match.step+1;i++)m.step(C.match.step);
 assert.equal(m.remaining,0);assert.equal(m.phase,'live');assert.equal(m.lastPlay,true);assert.equal(m.elapsed,120);
 for(let i=0;i<130;i++)m.step(C.match.step);assert.equal(m.phase,'live');assert.equal(m.lastPlayNoticeSeconds,0);
 m.ball.owner=null;m.ball.z=12.8;m.checkRules({...m.ball,z:12.4});assert.equal(m.phase,'halftime');assert.equal(m.lastPlay,false);
});

for(const human of [0,1] as const)for(const twoPlayer of [false,true])test(`modo ${twoPlayer?2:1}, time ${human}: troca real de lado preserva placar e dados`,()=>{
 const m=new Match(human,twoPlayer);m.score=[2,1];m.passes=[4,7];m.report.saves=[2,3];m.players[2].endurance.capacity=.8;
 const old=m.players.map(p=>({...p}));secondHalf(m);
 assert.equal(m.remaining,120);assert.equal(m.elapsed,120);assert.deepEqual(m.score,[2,1]);assert.deepEqual(m.passes,[4,7]);assert.deepEqual(m.report.saves,[2,3]);assert.equal(m.players[2].endurance.capacity,.8);
 assert.equal(m.restart?.team,1-human);assert.equal(m.restart?.kind,'SAÍDA DE BOLA');
 for(const p of m.players){assert.equal(attackDirection(p),-attackDirection(old[p.id]));if(p.slot!==4){assert.equal(p.x,-old[p.id].x);assert.equal(p.z,-old[p.id].z);}assert.equal(p.id,old[p.id].id);assert.equal(p.slot,old[p.id].slot);}
});

test('intervalo e pausa suspendem o cronômetro; segunda saída exige passe',()=>{
 const m=secondHalf(new Match(0,true));m.phase='restart';m.phaseTime=0;const taker=m.restart!.taker;
 for(let i=0;i<180;i++)m.step(C.match.step,EMPTY_INPUT,{x:1,z:0,sprint:true});
 assert.equal(m.remaining,120);assert.equal(m.phase,'restart');assert.equal(m.ball.owner,taker);
 m.step(C.match.step,EMPTY_INPUT,{...EMPTY_INPUT,action:'pass'});assert.equal(m.phase,'live');assert.equal(m.remaining,120);
 m.paused=true;for(let i=0;i<100;i++)m.step(C.match.step);assert.equal(m.remaining,120);m.paused=false;m.step(C.match.step);assert.ok(m.remaining<120);assert.ok(m.elapsed>120);
});

for(const team of [0,1] as const){
 test(`time ${team}: alas seguem a escalação nos dois tempos, sem trocar identidades`,()=>{
  const m=new Match(team);for(let half=1;half<=2;half++){
   const dir=m.direction(team),left=m.players[team*5+2],right=m.players[team*5+3];assert.equal(positionSlot(left),3);assert.equal(positionSlot(right),2);
   assert.equal(TEAMS[team].players[2].role,'Ala esquerda');assert.equal(TEAMS[team].players[3].role,'Ala direita');assert.ok(left.z*dir<0);assert.ok(right.z*dir>0);
   const plan=new TacticalPlanner();m.restart=null;Object.assign(m.ball,{x:0,z:0,owner:team*5+1});plan.update(m.players,m.ball,1);
   assert.ok(plan.targets[left.id].z*dir<0);assert.ok(plan.targets[right.id].z*dir>0);if(half===1)secondHalf(m);
  }
 });
 test(`time ${team}: enfiada, chute e goleiro usam o novo gol no segundo tempo`,()=>{
  const m=secondHalf(new Match(team)),p=isolate(m,team),dir=m.direction(team),forward=m.players[team*5+2],back=m.players[team*5+3],keeper=m.players[(1-team)*5];
  Object.assign(forward,{x:8*dir,z:0,anim:'run'});Object.assign(back,{x:-6*dir,z:0,anim:'run'});Object.assign(keeper,{x:19*dir,z:0,anim:'run'});
  assert.equal(throughTeammate(p,m.players,{x:dir,z:0})?.id,forward.id);
  assert.ok(Math.abs(shootingChance(forward,m.players).distance-12)<1e-6);
  m.perform(p,'through',.75,{x:dir,z:0},true);assert.equal(m.ball.receiver,forward.id);assert.ok(m.ball.vx*dir>0);
  Object.assign(m.ball,{x:10*dir,z:0,vx:25*dir,vy:1,vz:0,owner:null,lastTouch:p.id});p.x=10*dir;
  const shot=prepareShot(p,m.ball,keeper,team);assert.equal(shot.attackDirection,dir);assert.ok(shot.plane*dir>18);assert.ok(shot.plan);
  const plan=new TacticalPlanner();plan.update(m.players,m.ball,1);assert.ok(plan.targets[keeper.id].x*dir>17);
 });
 test(`time ${team}: gol, escanteio, tiro de meta e pênalti respeitam os lados invertidos`,()=>{
  for(const kind of ['goal','corner','goalKick','penalty']){
   const m=secondHalf(new Match(team)),dir=m.direction(team);m.phase='live';m.restart=null;m.ball.owner=null;
   if(kind==='penalty'){m.ball.owner=team*5+4;m.awardFoul(team,16*dir,0);assert.equal(m.restart?.kind,'PÊNALTI');assert.equal(m.restart?.x,14*dir);continue;}
   Object.assign(m.ball,{x:20.3*dir,z:kind==='goal'?0:5,y:C.ball.radius,lastTouch:kind==='corner'?(1-team)*5+1:team*5+4});m.checkRules({...m.ball,x:19.9*dir});
   if(kind==='goal'){assert.equal(m.score[team],1);assert.equal(m.score[1-team],0);}
   else{assert.equal(m.restart?.kind,kind==='corner'?'ESCANTEIO':'TIRO DE META');assert.equal(m.restart?.team,kind==='corner'?team:1-team);}
  }
 });
 test(`time ${team}: goleiro defende chute no campo invertido`,()=>{
  const m=secondHalf(new Match(team)),p=isolate(m,team),dir=m.direction(team),keeper=m.players[(1-team)*5];
  Object.assign(p,{x:-8*dir});Object.assign(keeper,{x:19*dir,z:0,angle:-dir*Math.PI/2,anim:'run',animTime:0});m.ball.x=p.x+dir*.5;
  m.perform(p,'shot',.5,{x:dir,z:0},true);assert.ok(m.ball.vx*dir>0);
  for(let i=0;i<700&&m.report.saves[1-team]===0&&m.phase==='live';i++)m.step(C.match.step);
  assert.equal(m.report.saves[1-team],1);assert.equal(m.ball.heldBy,keeper.id);assert.deepEqual(m.score,[0,0]);
 });
 test(`time ${team}: Y cobra escanteio no segundo tempo sem bloquear a reposição`,()=>{
  const m=secondHalf(new Match(team)),dir=m.direction(team);m.setRestart('ESCANTEIO',team,19.65*dir,12.2);m.phaseTime=0;
  m.step(C.match.step,{x:-dir,z:-1,sprint:false,action:'through'});assert.equal(m.phase,'live');assert.equal(m.ball.owner,null);assert.notEqual(m.ball.receiver,null);assert.equal(m.ball.delivery,'pass');
 });
}

test('somente o final do segundo tempo encerra a partida ou inicia os pênaltis',()=>{
 for(const tied of [false,true]){const m=secondHalf(new Match(0));m.score=tied?[1,1]:[2,1];m.phase='live';m.restart=null;m.remaining=0;m.lastPlay=true;Object.assign(m.ball,{owner:null,x:0,z:12.8});m.checkRules({...m.ball,z:12.4});assert.equal(m.phase,tied?'shootout':'ended');assert.equal(m.elapsed,240);}
});

test('gol no último lance do primeiro tempo conta antes do intervalo',()=>{
 const m=new Match(0);m.phase='live';m.restart=null;m.remaining=0;m.lastPlay=true;Object.assign(m.ball,{x:20.3,z:0,y:C.ball.radius,owner:null,lastTouch:4});m.checkRules({...m.ball,x:19.9});assert.equal(m.score[0],1);assert.equal(m.phase,'celebration');m.phase='replay';m.skipReplay();assert.equal(m.phase,'halftime');assert.equal(m.report.events[0].elapsed,120);
});

test('orientação de uma partida não vaza para outra partida ou treino',()=>{
 const changed=secondHalf(new Match(0)),fresh=new Match(0);assert.equal(changed.direction(0),-1);assert.equal(fresh.direction(0),1);changed.startPenaltyTraining('keep');assert.equal(changed.direction(0),1);assert.equal(changed.half,1);
});

test('cobrança e mergulho manual continuam orientados corretamente após trocar os lados',()=>{
 const m=secondHalf(new Match(0));m.phase='live';m.restart=null;m.remaining=0;m.lastPlay=true;Object.assign(m.ball,{x:0,z:12.8,owner:null});m.checkRules({...m.ball,z:12.4});
 const take=m as unknown as {takePenalty(p:Player,power:number,z:number,y:number):void;startKeeperDive(i:typeof EMPTY_INPUT):void};
 take.takePenalty(m.players[4],.72,1,0);assert.ok(m.ball.vx<0);assert.ok(m.penaltyCamera!.keeper.x<0);
 take.startKeeperDive({x:1,z:0,sprint:false});assert.equal(m.players[5].diveSide,1);
});
