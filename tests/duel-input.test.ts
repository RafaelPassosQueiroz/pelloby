import test from 'node:test';
import assert from 'node:assert/strict';
import {SkillGesture,directedSkill} from '../src/controller/skill-gesture.ts';
import {BUTTON,type RemoteFrame} from '../src/controller/protocol.ts';
import {RemoteInput} from '../src/controller/remote-input.ts';
import {TouchButtons} from '../src/controller/touch-buttons.ts';
import {Input} from '../src/input.ts';

const frame=(seq:number,buttons=0):RemoteFrame=>({type:'input',seq,buttons,x:.6,z:.8});
test('toque de técnica gera toque curto para frente; pequenos movimentos não mudam o comando',()=>{
 const g=new SkillGesture();g.begin(1,100,100,4);assert.equal(g.move(1,105,105),null);assert.deepEqual(g.end(1),{skill:'touch',owner:4});assert.equal(g.end(1),null);
});
test('direção reta faz corte forte ao sustentar; soltar um flick executa sem esperar e não repete',()=>{
 for(const [x,y,skill] of [[75,100,'cutLeft'],[125,100,'cutRight'],[100,75,'cutForward'],[100,125,'cutBack']] as const){const g=new SkillGesture();g.begin(2,100,100,9,0);assert.equal(g.move(2,x,y,0),null);assert.equal(g.tick(80),null);assert.deepEqual(g.tick(90),{skill,owner:9});assert.equal(g.tick(500),null);assert.equal(g.end(2),null);g.begin(3,100,100,9,600);g.move(3,x,y,605);assert.deepEqual(g.end(3),{skill,owner:9});}
});
test('círculos fazem pedaladas, com movimento lento ou rápido, sem disparar um corte inicial',()=>{
 for(const direction of [1,-1])for(const interval of [8,40]){
  const g=new SkillGesture(),actions=[];g.begin(1,0,0,4,0);
  for(let i=0;i<=144;i++){const angle=i*Math.PI/36*direction,action=g.move(1,Math.cos(angle)*24,Math.sin(angle)*24,i*interval);if(action)actions.push(action.skill);assert.equal(g.tick(i*interval+7),null);}
  assert.deepEqual(actions,[direction>0?'stepoverRight':'stepoverLeft',direction>0?'stepoverRight':'stepoverLeft']);assert.equal(g.end(1),null);
 }
});
test('pedalada pode emendar um corte com o mesmo dedo, sem toque extra ao soltar',()=>{
 const g=new SkillGesture(),actions=[];g.begin(1,0,0,4,0);
 for(let i=0;i<=24;i++){const angle=i*Math.PI/12,action=g.move(1,Math.cos(angle)*24,Math.sin(angle)*24,i*12);if(action)actions.push(action.skill);}
 assert.deepEqual(actions,['stepoverRight']);assert.deepEqual(g.move(1,-48,0,300),{skill:'cutLeft',owner:4});assert.equal(g.end(1),null);
});
test('voltar ao centro sem completar círculo não inventa corte para trás',()=>{
 const g=new SkillGesture();g.begin(1,0,0,4,0);g.move(1,24,0,10);g.move(1,0,0,20);assert.equal(g.end(1),null);
});
test('outro dedo, cancelamento e gesto começado sem posse não produzem drible',()=>{
 const g=new SkillGesture();g.begin(1,0,0,2);assert.equal(g.move(2,40,0),null);assert.equal(g.end(2),null);assert.equal(g.end(1,true),null);g.begin(3,0,0,null);assert.equal(g.move(3,30,0),null);assert.equal(g.end(3),null);g.begin(4,0,0,4);g.clear();assert.equal(g.end(4),null);
});
test('teclado interpreta direção relativa ao corpo para os dois lados do campo',()=>{
 assert.equal(directedSkill(0,0,0),'touch');assert.equal(directedSkill(1,0,Math.PI/2),'cutForward');assert.equal(directedSkill(-1,0,Math.PI/2),'cutBack');assert.equal(directedSkill(0,1,Math.PI/2),'cutLeft');assert.equal(directedSkill(0,-1,Math.PI/2),'cutRight');assert.equal(directedSkill(-1,0,-Math.PI/2),'cutForward');assert.equal(directedSkill(0,1,-Math.PI/2),'cutRight');
});
test('celular combina corrida, proteção/marcação contextual, gesto e joystick',()=>{
 const r=new RemoteInput();r.accept({...frame(0,BUTTON.run|BUTTON.body|BUTTON.technique),skill:'cutLeft',skillOwner:4},true,true,0,true,false,{playerId:4,allowed:true});assert.equal(r.skill,'cutLeft');assert.ok(r.sprint&&r.body);assert.equal(r.marking,false);assert.equal(r.x,.6);assert.equal(r.z,.8);
 r.skill=undefined;r.accept(frame(1,BUTTON.run|BUTTON.body|BUTTON.technique),true,true,100,true,false,{playerId:4,allowed:true});assert.equal(r.skill,undefined);r.clear();assert.equal(r.body,false);assert.equal(r.marking,false);
});
test('gesto remoto não é guardado antes de receber, após troca, nas mãos ou em bola parada',()=>{
 for(const [possession,id,allowed,enabled] of [[false,4,true,true],[true,3,true,true],[true,4,false,true],[true,4,true,false]] as const){const r=new RemoteInput();r.accept({...frame(0,BUTTON.technique),skill:'touch',skillOwner:4},enabled,true,0,possession,false,{playerId:id,allowed});assert.equal(r.skill,undefined);r.accept(frame(1),true,true,20,true,false,{playerId:4,allowed:true});assert.equal(r.skill,undefined);}
});
test('cancelar técnica mantém corrida e marcação contextual até soltar o botão',()=>{
 const t=new TouchButtons(),r=new RemoteInput();t.press(1,BUTTON.run,0);t.press(2,BUTTON.body,0);t.press(3,BUTTON.technique,0);r.accept(frame(0,t.mask),true,false,0,false,true);t.release(3,10,true);r.accept({...frame(1,t.mask),cancelledButtons:BUTTON.technique},true,false,10,false,true);assert.ok(r.sprint&&r.marking);assert.equal(r.body,false);assert.equal(r.x,.6);t.release(2,15,true);r.accept(frame(2,t.mask),true,false,15,false,true);assert.ok(r.sprint);assert.equal(r.marking,false);
});
test('gesto de ataque não ativa marcação ao perder posse com Técnica pressionado',()=>{
 const r=new RemoteInput();r.accept({...frame(0,BUTTON.run|BUTTON.technique),skill:'cutForward',skillOwner:4},true,true,0,true,false,{playerId:4,allowed:true});assert.equal(r.skill,'cutForward');r.skill=undefined;
 r.accept(frame(1,BUTTON.run|BUTTON.technique),true,false,30,false,true,{playerId:4,allowed:true});assert.ok(r.sprint);assert.equal(r.marking,false);r.accept(frame(2,BUTTON.run),true,false,50,false,true);r.accept(frame(3,BUTTON.run|BUTTON.body),true,false,60,false,true);assert.ok(r.marking);
});
test('E marca na defesa, Espaço protege na posse e limpar entrada solta a marcação',t=>{
 const old=globalThis.window,target=new EventTarget();Object.defineProperty(globalThis,'window',{configurable:true,value:target});t.after(()=>{if(old===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:old});});
 const key=(type:string,code:string)=>{const e=new Event(type,{cancelable:true});Object.defineProperties(e,{code:{value:code},repeat:{value:false}});target.dispatchEvent(e);};
 const i=new Input();i.enabled=true;i.controlledPlayer=()=>4;i.facing=()=>Math.PI/2;key('keydown','KeyD');key('keydown','ShiftLeft');key('keydown','KeyE');let c=i.sample();assert.equal(c.skill,'cutForward');assert.ok(c.sprint);assert.equal(i.sample().skill,undefined);i.hasPossession=()=>false;i.isAttacking=()=>false;c=i.sample();assert.ok(c.sprint);assert.equal(c.marking,undefined);i.hasPossession=()=>true;i.isAttacking=()=>true;key('keydown','KeyR');assert.equal(i.sample().skill,'stepoverRight');key('keydown','Space');assert.ok(i.sample().body);key('keyup','Space');assert.equal(i.sample().body,undefined);i.clear();
 i.hasPossession=()=>false;i.isAttacking=()=>false;key('keydown','KeyE');key('keydown','Space');c=i.sample();assert.ok(c.marking);assert.equal(c.body,undefined);assert.equal(c.skill,undefined);i.hasPossession=()=>true;i.isAttacking=()=>true;assert.equal(i.sample().skill,undefined);i.clear();assert.equal(i.sample().marking,undefined);
});
test('pausa, replay e bola parada não executam técnica nem contato',t=>{
 const old=globalThis.window,target=new EventTarget();Object.defineProperty(globalThis,'window',{configurable:true,value:target});t.after(()=>{if(old===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:old});});
 const i=new Input();i.enabled=true;i.canDuel=()=>false;const e=new Event('keydown',{cancelable:true});Object.defineProperties(e,{code:{value:'KeyE'},repeat:{value:false}});target.dispatchEvent(e);assert.equal(i.sample().skill,undefined);assert.equal(i.sample().marking,undefined);
 let skip=0;i.onSkipReplay=()=>{skip++;return true;};const space=new Event('keydown',{cancelable:true});Object.defineProperties(space,{code:{value:'Space'},repeat:{value:false}});target.dispatchEvent(space);assert.equal(skip,1);assert.equal(i.sample().body,undefined);
});
