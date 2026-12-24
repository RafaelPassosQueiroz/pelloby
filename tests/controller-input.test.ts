import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG} from '../src/config.ts';
import {Input} from '../src/input.ts';
import {RemoteInput} from '../src/controller/remote-input.ts';
import {TouchButtons} from '../src/controller/touch-buttons.ts';
import {presetPassPower} from '../src/game/passing.ts';
import {BUTTON,type RemoteFrame} from '../src/controller/protocol.ts';

const frame=(seq:number,buttons=0,x=0,z=0):RemoteFrame=>({type:'input',seq,x,z,buttons});

test('joystick mantém intensidade parcial e limita a velocidade nas diagonais',()=>{
 const input=new RemoteInput();input.accept(frame(0,0,.2,-.4),true,true,0);
 assert.equal(input.x,.2);assert.equal(input.z,-.4);
 input.accept(frame(1,0,1,1),true,true,1);assert.ok(Math.abs(Math.hypot(input.x,input.z)-1)<1e-9);assert.equal(input.x,input.z);
});

for(const [button,action] of [[BUTTON.a,'pass'],[BUTTON.b,'shot'],[BUTTON.x,'cross'],[BUTTON.y,'through']] as const){
 test(`${action}: joystick, corrida e botão funcionam simultaneamente`,()=>{
  const input=new RemoteInput();input.accept(frame(0,button|BUTTON.run,.6,-.8),true,true,1000);
  assert.equal(input.x,.6);assert.equal(input.z,-.8);assert.ok(input.sprint);const preset=presetPassPower(action);
  if(preset!==null){assert.deepEqual(input.pending,{action,power:preset});assert.equal(input.charge,null);input.pending=null;}else{assert.equal(input.pending,null);assert.equal(input.charge?.action,action);}
  input.accept({...frame(1,BUTTON.run,.6,-.8),released:{button,duration:CONFIG.action.maxCharge*500}},true,true,1800);
  if(preset!==null)assert.equal(input.pending,null);else{assert.equal(input.pending?.action,action);assert.equal(input.pending?.power,.5);}assert.equal(input.charge,null);assert.ok(input.sprint);
 });
}

for(const [button,action] of [[BUTTON.b,'tackle'],[BUTTON.x,'slide']] as const){
 test(`defesa: ${action} acontece ao tocar, sem carregar`,()=>{
  const input=new RemoteInput();input.accept(frame(0,button),true,false,50);assert.deepEqual(input.pending,{action,power:0});assert.equal(input.charge,null);
  input.pending=null;input.accept(frame(1,0),true,false,100);assert.equal(input.pending,null);
 });
}

for(const button of [BUTTON.a,BUTTON.y])test(`${button}: botão de passe não executa desarme na defesa`,()=>{
 const input=new RemoteInput();input.accept(frame(0,button),true,false,0);input.accept(frame(1),true,false,900);assert.equal(input.pending,null);assert.equal(input.charge,null);
});
test('soltar B após ganhar a posse com desarme não dispara chute',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.b),true,false,0);assert.equal(input.pending?.action,'tackle');input.pending=null;input.accept(frame(1),true,true,150);assert.equal(input.pending,null);assert.equal(input.charge,null);
});
test('B apertado antes da posse ou durante perda da bola não arma chute posterior',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.b),true,true,0,false);assert.equal(input.charge,null);input.accept(frame(1,BUTTON.b),true,true,200,true);input.accept(frame(2),true,true,300,true);assert.equal(input.pending,null);
 input.accept(frame(3,BUTTON.b),true,true,400,true);assert.ok(input.charge);input.accept(frame(4,BUTTON.b),true,true,500,false);input.accept(frame(5),true,true,600,true);assert.equal(input.pending,null);assert.equal(input.charge,null);
});

for(const [button,action] of [[BUTTON.a,'pass'],[BUTTON.x,'cross'],[BUTTON.y,'through']] as const)test(`${action}: toque e pressão longa executam uma vez, imediatamente, com a mesma força`,()=>{
 for(const duration of [0,900,3000]){
  const input=new RemoteInput();input.accept(frame(0,button|BUTTON.run,.6,.8),true,true,10);
  assert.deepEqual(input.pending,{action,power:presetPassPower(action)});assert.equal(input.charge,null);input.pending=null;
  input.accept(frame(1,button|BUTTON.run,.6,.8),true,true,10+duration);assert.equal(input.pending,null);
  input.accept({...frame(2,BUTTON.run,.6,.8),released:{button,duration}},true,true,10+duration);assert.equal(input.pending,null);assert.ok(input.sprint);assert.equal(input.x,.6);assert.equal(input.z,.8);
 }
});
for(const [button,action] of [[BUTTON.a,'pass'],[BUTTON.x,'cross'],[BUTTON.y,'through']] as const)test(`${action}: pressionar antes da posse exige soltar e dar um novo comando após receber`,()=>{
 const input=new RemoteInput();input.accept(frame(0,button),true,true,10,false);assert.equal(input.pending,null);
 input.accept(frame(1,button),true,true,500,true);assert.equal(input.pending,null);
 input.accept(frame(2),true,true,600,true);assert.equal(input.pending,null);
 input.accept(frame(3,button),true,true,700,true);assert.equal(input.pending?.action,action);
});

test('corrida exige um dedo pressionado; tocar no passe não cancela movimento nem corrida',()=>{
 const touches=new TouchButtons(),input=new RemoteInput();let seq=0;
 const send=(released?:{button:number;duration:number},cancelledButtons?:number)=>input.accept({...frame(seq++,touches.mask,.6,.8),released,cancelledButtons},true,true,seq*40);
 touches.press(10,BUTTON.run,0);send();assert.ok(input.sprint);
 touches.press(11,BUTTON.a,50);send();const pass=touches.release(11,95)!;send(pass);assert.equal(input.pending?.action,'pass');assert.ok(input.sprint);assert.equal(input.x,.6);assert.equal(input.z,.8);
 touches.release(10,120);send();assert.equal(input.sprint,false);assert.equal(input.x,.6);assert.equal(input.z,.8);
});

test('cancelar somente o dedo do chute preserva o joystick e o dedo da corrida',()=>{
 const touches=new TouchButtons(),input=new RemoteInput();touches.press(1,BUTTON.run,0);touches.press(2,BUTTON.b,5);input.accept(frame(0,touches.mask,.8,-.6),true,true,5);
 const cancelled=touches.release(2,150,true)!;input.accept({...frame(1,touches.mask,.8,-.6),cancelledButtons:cancelled.button},true,true,150);
 assert.equal(input.charge,null);assert.equal(input.pending,null);assert.ok(input.sprint);assert.equal(input.x,.8);assert.equal(input.z,-.6);
 assert.equal(touches.release(2,160),null);assert.ok(touches.mask&BUTTON.run);
});

test('a força usa a duração no celular mesmo se o intervalo entre pacotes variar',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.b),true,true,10);
 input.accept({...frame(1),released:{button:BUTTON.b,duration:5000}},true,true,20);assert.equal(input.pending?.power,1);
 input.pending=null;input.accept(frame(2,BUTTON.b),true,true,1000);input.accept({...frame(3),released:{button:BUTTON.b,duration:25}},true,true,2500);
 assert.ok(input.pending!.power<.04);
});

test('A troca na defesa uma única vez até soltar e tocar novamente',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.a|BUTTON.run,.5,0),true,false,0);assert.ok(input.switchPending);assert.equal(input.pending,null);
 input.switchPending=false;input.accept(frame(1,BUTTON.a|BUTTON.run,.6,0),true,false,100);assert.equal(input.switchPending,false);
 input.accept(frame(2),true,false,200);input.accept(frame(3,BUTTON.a),true,false,300);assert.ok(input.switchPending);
});

test('A não troca no ataque ou em bola parada; botão antigo é ignorado',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.a),true,true,0,true,true);assert.equal(input.pending?.action,'pass');assert.equal(input.switchPending,false);
 input.pending=null;input.accept(frame(1),true,false,20,true,false);input.accept(frame(2,BUTTON.a),true,false,40,true,false);assert.equal(input.switchPending,false);assert.equal(input.pending,null);
 input.accept(frame(3,BUTTON.switch),true,false,60,true,true);assert.equal(input.switchPending,false);
});

test('cancelar um toque não dispara o chute nem deixa corrida ou movimento presos',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.b|BUTTON.run|BUTTON.switch,1,0),true,true,0);
 input.accept({...frame(1),cancelled:true},true,true,800);assert.equal(input.charge,null);assert.equal(input.pending,null);assert.equal(input.switchPending,false);assert.equal(input.sprint,false);assert.equal(input.x,0);assert.equal(input.z,0);
});

test('perda do canal neutraliza tudo e aceita a sequência reiniciada do novo celular',()=>{
 const input=new RemoteInput();input.accept(frame(900,BUTTON.a|BUTTON.run,0,1),true,true,10);input.disconnect();
 assert.equal(input.connected,false);assert.equal(input.pending,null);assert.equal(input.charge,null);assert.equal(input.sprint,false);assert.equal(input.z,0);
 input.accept(frame(0,0,-.7,0),true,true,20);assert.ok(input.connected);assert.equal(input.x,-.7);
});

test('pacotes antigos ou inválidos não alteram movimento nem disparam ações',()=>{
 const input=new RemoteInput();input.accept(frame(20,0,.3,0),true,true,0);
 for(const packet of [frame(20,BUTTON.b,1,0),frame(19,BUTTON.a,1,0),frame(21,256,1,0),frame(21,0,NaN,0)])input.accept(packet,true,true,1000);
 assert.equal(input.x,.3);assert.equal(input.charge,null);assert.equal(input.pending,null);
 input.accept(frame(21,0,-.4,0),true,true,1100);assert.equal(input.x,-.4);
});

test('pausa e menus descartam ações sem criar um passe ao voltar',()=>{
 const input=new RemoteInput();input.accept(frame(0,BUTTON.a,1,0),false,true,0);assert.equal(input.x,0);assert.equal(input.charge,null);
 input.accept(frame(1),true,true,800);assert.equal(input.pending,null);
});

test('entrada do jogo combina celular e teclado e consome ações uma única vez',t=>{
 const previous=globalThis.window,target=new EventTarget();Object.defineProperty(globalThis,'window',{configurable:true,value:target});
 t.after(()=>{if(previous===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:previous});});
 const key=(type:string,code:string)=>{const event=new Event(type,{cancelable:true});Object.defineProperties(event,{code:{value:code},repeat:{value:false}});target.dispatchEvent(event);};
 const input=new Input();input.enabled=true;
 key('keydown','KeyW');assert.equal(input.sample().z,-1);
 input.acceptRemote(frame(0,BUTTON.run|BUTTON.switch|BUTTON.a,.6,.8));let command=input.sample();assert.equal(command.x,.6);assert.equal(command.z,.8);assert.ok(command.sprint);assert.equal(command.charging,false);assert.equal(command.action,'pass');assert.equal(command.power,presetPassPower('pass'));assert.equal(command.switchPlayer,false);
 assert.equal(input.sample().switchPlayer,false);
 input.acceptRemote({...frame(1,BUTTON.run,.6,.8),released:{button:BUTTON.a,duration:100}});command=input.sample();assert.equal(command.action,undefined);assert.equal(input.sample().action,undefined);
 key('keyup','KeyW');input.remote.disconnect();key('keydown','KeyJ');key('keyup','KeyJ');assert.equal(input.sample().action,'cross');
 input.clear();assert.deepEqual(input.sample(),{x:0,z:0,sprint:false,action:undefined,power:undefined,switchPlayer:false,charging:false});
 for(const [code,action] of [['KeyK','pass'],['KeyJ','cross'],['KeyI','through']] as const){
  key('keydown','KeyW');key('keydown','ShiftLeft');key('keydown',code);const first=input.sample();assert.equal(first.action,action);assert.equal(first.power,presetPassPower(action));assert.ok(first.sprint);assert.equal(first.z,-1);assert.equal(first.charging,false);
  assert.equal(input.sample().action,undefined);key('keyup',code);assert.equal(input.sample().action,undefined);input.clear();
 }
 input.hasPossession=()=>false;key('keydown','KeyK');input.hasPossession=()=>true;assert.equal(input.sample().action,undefined);key('keyup','KeyK');assert.equal(input.sample().action,undefined);key('keydown','KeyK');assert.equal(input.sample().action,'pass');input.clear();
 let skips=0;input.onSkipReplay=()=>{skips++;return true;};key('keydown','Space');key('keydown','Enter');assert.equal(skips,2);assert.equal(input.sample().action,undefined);
 input.onSkipReplay=()=>false;input.isAttacking=()=>false;key('keydown','Space');assert.equal(input.sample().action,undefined);key('keyup','Space');key('keydown','KeyL');assert.equal(input.sample().action,'tackle');key('keydown','KeyQ');assert.ok(input.sample().switchPlayer);key('keyup','KeyQ');input.isAttacking=()=>true;key('keyup','KeyL');assert.equal(input.sample().action,undefined);key('keydown','KeyQ');assert.equal(input.sample().switchPlayer,false);
});
