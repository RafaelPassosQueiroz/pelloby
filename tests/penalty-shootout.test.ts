import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import type {Ball} from '../src/game/types.ts';

test('treino de cobrança repete com usuário cobrando e mantém câmera de pênalti',()=>{
 const m=new Match(0);m.startPenaltyTraining('shoot');
 assert.equal(m.penaltyRole,'shooter');assert.equal(m.penaltyCamera?.visible,true);
 m.step(C.match.step,{x:0,z:0,sprint:false,action:'shot',power:.76});
 for(let i=0;i<700&&(m.shootoutAttempts?.[0]??0)<1;i++)m.step(C.match.step);
 assert.equal(m.phase,'shootout');assert.equal(m.shootoutAttempts?.[0],1);
 for(let i=0;i<100;i++)m.step(C.match.step);
 assert.equal(m.penaltyRole,'shooter');assert.equal(m.penaltyCamera?.visible,true);
});

test('treino de defesa entrega cobrança da IA e permite reposicionar o goleiro',()=>{
 const m=new Match(0);m.startPenaltyTraining('keep');assert.equal(m.penaltyRole,'keeper');
 const keeper=m.players[0],initial=keeper.z;
 for(let i=0;i<30;i++)m.step(C.match.step,{x:1,z:0,sprint:false});
 assert.ok(keeper.z<initial);assert.equal(m.penaltyCamera?.visible,true);
 for(let i=0;i<500&&(m.shootoutAttempts?.[1]??0)<1;i++)m.step(C.match.step,{x:0,z:0,sprint:false,action:'keeperDive'});
 assert.equal(m.phase,'shootout');assert.equal(m.shootoutAttempts?.[1],1);
});

test('contato varrido do goleiro rebate a bola e não encerra a cobrança',()=>{
 const m=new Match(0);m.startPenaltyTraining('shoot');const keeper=m.players[5];
 const before:Ball={...m.ball,x:keeper.x-.55,y:1.05,z:keeper.z,owner:null,heldBy:null,vx:20,vy:0,vz:0};
 const ball:Ball={...before,x:keeper.x+.25};
 const call=(m as unknown as {shootoutKeeperContact:(p:typeof keeper,a:Ball,b:Ball,dir:number)=>boolean}).shootoutKeeperContact;
 assert.equal(call.call(m,keeper,before,ball,1),true);assert.equal(ball.lastTouch,keeper.id);assert.ok(ball.vx<0);assert.notEqual(Math.hypot(ball.vx,ball.vy,ball.vz),0);
});

test('treino alternado troca cobrança e defesa sem encerrar após uma tentativa',()=>{
 const m=new Match(0);m.startPenaltyTraining('alternate');assert.equal(m.penaltyRole,'shooter');
 m.step(C.match.step,{x:0,z:0,sprint:false,action:'shot',power:.72});
 for(let i=0;i<700&&(m.shootoutAttempts?.[0]??0)<1;i++)m.step(C.match.step);
 for(let i=0;i<130;i++)m.step(C.match.step);
 assert.equal(m.phase,'shootout');assert.equal(m.penaltyRole,'keeper');assert.equal(m.penaltyCamera?.visible,true);
});

test('força eleva a cobrança e a mira fora do alvo só erra pela trajetória',()=>{
 const launch=(power:number,targetZ:number,targetY:number)=>{const m=new Match(0);m.startPenaltyTraining('shoot');const kick=(m as unknown as {takePenalty:(p:typeof m.players[number],power:number,z:number,y:number)=>void}).takePenalty;kick.call(m,m.players[4],power,targetZ,targetY);const initialVy=m.ball.vy;for(let i=0;i<700&&(m.shootoutAttempts?.[0]??0)<1;i++)m.step(C.match.step);return {initialVy,score:m.shootoutScore?.[0],attempts:m.shootoutAttempts?.[0],result:m.shootoutResult};};
 const soft=launch(.25,0,0),strong=launch(1,0,0),wide=launch(.72,2.75,0);
 assert.ok(strong.initialVy>soft.initialVy);assert.equal(wide.score,0);assert.equal(wide.attempts,1);assert.ok(['PRA FORA','DEFESA / REBOTE','TRAVE'].includes(wide.result!));
});
