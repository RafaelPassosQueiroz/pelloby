import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match,EMPTY_INPUT} from '../src/game/match.ts';
import {Input} from '../src/input.ts';
import {BUTTON} from '../src/controller/protocol.ts';

function defence(team:TeamId=0){
 const m=new Match(team),dir=team===0?1:-1;m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:(p.team===team?-18:18)*dir,z:p.slot===0?0:10,vx:0,vz:0,cooldown:10,controlTime:0,controlDuration:0});
 for(const [slot,x] of [[1,-3],[2,-6],[3,-10],[4,-14]])Object.assign(m.players[team*5+slot],{x:x*dir,z:0});
 const opponent=(1-team)*5+4;Object.assign(m.players[opponent],{x:.5*dir,z:0});Object.assign(m.ball,{x:0,z:0,y:C.ball.radius,vx:0,vz:0,vy:0,owner:opponent,lastTouch:opponent,receiver:null,delivery:null,lock:0});m.selected=team*5+4;return m;
}

for(const team of [0,1] as const){
 test(`time ${team}: toques percorrem os quatro por proximidade e repetem o ciclo sem direção do joystick`,()=>{
  const m=defence(team);for(const slot of [1,2,3,4,1,2,3,4]){
   m.switchPlayer({x:-1,z:1,sprint:true});assert.equal(m.selected,team*5+slot);
  }
 });

 test(`time ${team}: se o mais próximo já está selecionado, primeiro toque avança para o segundo`,()=>{
  const m=defence(team);m.selected=team*5+1;m.switchPlayer();assert.equal(m.selected,team*5+2);m.switchPlayer();assert.equal(m.selected,team*5+3);
 });
}

test('troca não espera cooldown ou animação; próximo passo usa movimento do novo jogador',()=>{
 const m=defence();m.players[4].anim='kick';m.players[4].cooldown=1;m.switchPlayer();assert.equal(m.selected,1);
 const before=m.players[1].z;m.step(C.match.step,{x:0,z:1,sprint:false});assert.equal(m.selected,1);assert.ok(m.players[1].z>before);
});

test('escolha manual não é desfeita pela seleção automática de jogador próximo',()=>{
 const m=defence();for(let i=0;i<4;i++)m.switchPlayer();assert.equal(m.selected,4);m.idleTime=2;m.step(C.match.step);assert.equal(m.selected,4);
});

test('sequência mantém ordem para alcançar o terceiro/quarto mesmo com deslocamento da bola',()=>{
 const m=defence();m.switchPlayer();m.ball.x=-14;m.switchPlayer();assert.equal(m.selected,2);m.switchPlayer();assert.equal(m.selected,3);m.switchPlayer();assert.equal(m.selected,4);
});

test('intervalo entre toques não reinicia ciclo nem impede chegar ao terceiro jogador',()=>{
 const m=defence();m.switchPlayer();m.time+=5;m.switchPlayer();assert.equal(m.selected,2);m.time+=5;m.switchPlayer();assert.equal(m.selected,3);
});

test('ao completar ciclo ou começar novo passe, proximidade é recalculada pela bola atual',()=>{
 const m=defence();for(let i=0;i<4;i++)m.switchPlayer();m.ball.x=-7;m.switchPlayer();assert.equal(m.selected,2);
 m.ball.x=-13;m.ball.lastTouch=7;m.switchPlayer();assert.equal(m.selected,4);
});

test('lançamento do adversário reinicia proximidade mesmo quando lastTouch continua sendo o passador',()=>{
 const m=defence();m.switchPlayer();assert.equal(m.selected,1);
 Object.assign(m.ball,{x:-13,owner:null,lastTouch:9,receiver:7,delivery:'pass'});m.switchPlayer();assert.equal(m.selected,4);
});

test('bola em viagem permite troca e não impõe novamente o receptor do passe do próprio time',()=>{
 const m=defence();Object.assign(m.ball,{owner:null,lastTouch:4,receiver:3,delivery:'pass',passTime:1,targetX:-10,targetZ:0,vx:-8});m.selected=3;
 assert.equal(m.attackingPlay,true);assert.equal(m.canSwitch,true);m.switchPlayer();assert.equal(m.selected,1);m.step(C.match.step,EMPTY_INPUT);assert.equal(m.selected,1);
});

test('receber a bola restabelece controle do dono e reinicia a sequência de troca',()=>{
 const m=defence();m.switchPlayer();m.switchPlayer();Object.assign(m.ball,{owner:null,x:-10,z:0,vx:-8,lastTouch:9});m.controlBall(0);assert.equal(m.ball.owner,3);assert.equal(m.selected,3);assert.equal(m.canSwitch,false);
 Object.assign(m.ball,{x:0,z:0,owner:9,lastTouch:9});m.switchPlayer();assert.equal(m.selected,1);
});

test('posse do time, bolas paradas, pausa e replay continuam bloqueando troca',()=>{
 const m=defence();m.ball.owner=2;m.switchPlayer();assert.equal(m.selected,2);assert.equal(m.canSwitch,false);
 m.ball.owner=9;m.paused=true;m.switchPlayer();assert.equal(m.selected,2);m.paused=false;
 m.setRestart('LATERAL',0,-4,12.3);const taker=m.restart!.taker;m.switchPlayer();assert.equal(m.selected,taker);assert.equal(m.canSwitch,false);
 m.phase='replay';m.ball.owner=9;assert.equal(m.canSwitch,false);m.switchPlayer();assert.equal(m.selected,taker);
});

function wireInput(t:{after:(fn:()=>void)=>void},m:Match){
 const previous=globalThis.window,target=new EventTarget();Object.defineProperty(globalThis,'window',{configurable:true,value:target});
 t.after(()=>{if(previous===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:previous});});
 const input=new Input();input.enabled=true;input.isAttacking=()=>m.attackingPlay;input.hasPossession=()=>m.ball.owner===m.selected;input.canSwitch=()=>m.canSwitch;input.onSwitchPlayer=()=>m.switchPlayer();
 const key=(type:string,code:string,repeat=false)=>{const event=new Event(type,{cancelable:true});Object.defineProperties(event,{code:{value:code},repeat:{value:repeat}});target.dispatchEvent(event);};
 return {input,key};
}

test('K muda seleção no keydown; vários toques antes do próximo frame não se perdem',t=>{
 const m=defence(),{input,key}=wireInput(t,m);
 for(const slot of [1,2,3,4]){key('keydown','KeyK');assert.equal(m.selected,slot);key('keydown','KeyK',true);assert.equal(m.selected,slot);key('keyup','KeyK');assert.equal(m.selected,slot);}
 assert.equal(input.sample().switchPlayer,false);assert.equal(input.sample().action,undefined);key('keydown','KeyQ');assert.equal(m.selected,1);
});

test('A muda seleção na chegada de cada pacote, sem esperar sample, soltura ou física',t=>{
 const m=defence(),{input}=wireInput(t,m);let seq=0;
 for(const slot of [1,2,3,4]){
  input.acceptRemote({type:'input',seq:seq++,x:1,z:0,buttons:BUTTON.a|BUTTON.run});assert.equal(m.selected,slot);
  input.acceptRemote({type:'input',seq:seq++,x:1,z:0,buttons:BUTTON.a|BUTTON.run});assert.equal(m.selected,slot);
  input.acceptRemote({type:'input',seq:seq++,x:1,z:0,buttons:BUTTON.run});assert.equal(m.selected,slot);
 }
 const frame=input.sample();assert.equal(frame.switchPlayer,false);assert.equal(frame.action,undefined);assert.equal(frame.x,1);assert.ok(frame.sprint);
});

for(const button of ['K','A'])test(`${button}: passe do próprio time em viagem permite troca sem armar passe antecipado`,t=>{
 const m=defence(),{input,key}=wireInput(t,m);Object.assign(m.ball,{owner:null,lastTouch:4,receiver:3,delivery:'pass',passTime:1});m.selected=3;
 if(button==='K')key('keydown','KeyK');else input.acceptRemote({type:'input',seq:0,x:0,z:0,buttons:BUTTON.a});
 assert.equal(m.selected,1);assert.equal(input.sample().action,undefined);assert.equal(input.sample().switchPlayer,false);
});

test('K e A continuam dando passe com posse e não trocam quem está com a bola',t=>{
 const m=defence(),{input,key}=wireInput(t,m);m.ball.owner=m.selected;
 key('keydown','KeyK');assert.equal(input.sample().action,'pass');assert.equal(m.selected,4);key('keyup','KeyK');
 input.acceptRemote({type:'input',seq:0,x:0,z:0,buttons:BUTTON.a});assert.equal(input.sample().action,'pass');assert.equal(m.selected,4);
});
