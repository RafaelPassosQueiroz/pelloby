import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {canTackle} from '../src/game/defending.ts';
import {aiIntent} from '../src/game/ai.ts';

function breakaway(defence:TeamId){
 const attack=(1-defence) as TeamId,dir=defence===0?1:-1,m=new Match(attack);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:0,z:p.team===defence?11:-11,vx:0,vz:0,cooldown:0,controlTime:0,controlDuration:0,possessionGuard:0,anim:'run',animTime:0});
 const owner=m.players[attack*5+4],cover=m.players[defence*5+1],keeper=m.players[defence*5];
 Object.assign(owner,{x:-17.8*dir,z:0,angle:-dir*Math.PI/2});
 Object.assign(cover,{x:-19.4*dir,z:.7,angle:dir*Math.PI/2});
 Object.assign(m.players[defence*5+4],{x:owner.x+dir*.8,z:0,angle:-dir*Math.PI/2});
 Object.assign(keeper,{x:-12*dir,z:5,angle:dir*Math.PI/2});
 Object.assign(m.ball,{x:owner.x-dir*.5,z:0,y:C.ball.radius,vx:0,vy:0,vz:0,owner:owner.id,lastTouch:owner.id,heldBy:null,lock:0});m.selected=owner.id;
 return {m,owner,cover,keeper,dir,defence};
}

for(const defence of [0,1] as const){
 test(`defesa ${defence}: cobertura fecha a bola diante do gol vazio`,()=>{
  const {m,cover,dir}=breakaway(defence),plan=new TacticalPlanner();plan.update(m.players,m.ball,1);
  assert.equal(plan.chaser[defence],cover.id);
  assert.ok(Math.abs(plan.targets[cover.id].x-m.ball.x)<.3,'Cobertura precisa atacar a bola, sem recuar para uma distância de espera.');
  assert.ok(plan.targets[cover.id].x*dir<m.players[m.ball.owner!].x*dir);
 });
 test(`defesa ${defence}: zagueiro impede entrada conduzida e conquista a posse`,()=>{
  const {m,cover,dir}=breakaway(defence);let won=false;
  for(let i=0;i<240&&m.phase==='live';i++){m.step(C.match.step,{x:-dir,z:0,sprint:true});if(m.ball.owner===cover.id){won=true;break;}}
  assert.ok(won,'Zagueiro na cobertura deve executar um desarme real antes do gol.');assert.equal(m.score[1-defence],0);
 });
 test(`defesa ${defence}: goleiro recupera o lado do gol após ser driblado`,()=>{
  const {m,owner,cover,keeper,dir}=breakaway(defence);Object.assign(cover,{x:0,z:10});Object.assign(m.players[defence*5+4],{x:0,z:9});Object.assign(owner,{x:-17*dir});Object.assign(keeper,{x:-16*dir,z:.8});m.ball.x=owner.x-dir*.5;
  let won=false;for(let i=0;i<240&&m.phase==='live';i++){m.step(C.match.step,{x:-dir*.35,z:0,sprint:false});if(m.ball.owner===keeper.id){won=true;break;}}
  assert.ok(won,'Goleiro deve recuperar uma posição frontal para disputar a bola.');assert.equal(m.score[1-defence],0);
 });
 test(`defesa ${defence}: proximidade do gol não permite desarme pelas costas`,()=>{
  const {m,owner,cover,dir}=breakaway(defence);Object.assign(cover,{x:owner.x+dir*.65,z:0,angle:-dir*Math.PI/2});
  assert.equal(canTackle(cover,owner,m.ball),false);m.perform(cover,'tackle',0,{x:-dir,z:0});assert.equal(m.ball.owner,owner.id);
 });
 test(`defesa ${defence}: goleiro frontal dá o bote e respeita proteção de domínio`,()=>{
  const {m,owner,keeper,dir}=breakaway(defence),plan=new TacticalPlanner();Object.assign(keeper,{x:owner.x-dir*.85,z:0});plan.update(m.players,m.ball,1);
  assert.equal(aiIntent(keeper,m.players,m.ball,1,plan).action,'tackle');
  owner.controlTime=.2;assert.equal(aiIntent(keeper,m.players,m.ball,1,plan).action,undefined);
  m.perform(keeper,'tackle',0,{x:dir,z:0});assert.equal(m.ball.owner,owner.id);
 });
}
