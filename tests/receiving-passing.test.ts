import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {controlDuration,startReception,updateBallControl} from '../src/game/ball-control.ts';
import {assistedTeammate,pointedTeammate,presetPassPower,targetedDelivery} from '../src/game/passing.ts';
import {shotDelivery} from '../src/game/shooting.ts';
import {integrateBall} from '../src/game/physics.ts';
import {dist} from '../src/game/math.ts';

function scene(){
 const m=new Match(0);m.phase='live';m.restart=null;
 for(const p of m.players){p.x=p.team===0?-17:18;p.z=(p.slot%2?1:-1)*10;p.vx=p.vz=0;p.cooldown=0;p.controlTime=p.controlDuration=0;}
 Object.assign(m.players[4],{x:0,z:0,angle:Math.PI/2});Object.assign(m.players[2],{x:10,z:0});Object.assign(m.players[3],{x:8,z:9});Object.assign(m.players[1],{x:-14,z:0});
 Object.assign(m.ball,{x:.5,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,owner:4,lastTouch:4,lock:0,receiver:null});m.selected=4;return m;
}
test('domínio fica progressivamente mais demorado com a força recebida',()=>{
 assert.ok(controlDuration(7)<controlDuration(13));assert.ok(controlDuration(13)<controlDuration(21));assert.ok(controlDuration(21)<controlDuration(24));
});
for(const speed of [4,10,17,23.5])test(`recepção a ${speed} m/s segura a bola mesmo durante o intervalo do passe`,()=>{
 const m=scene(),p=m.players[4];Object.assign(m.ball,{x:-1,vx:speed,owner:null,lastTouch:1,lock:.2,receiver:p.id});
 updateBallControl(m.players,m.ball,C.match.step);assert.equal(m.ball.owner,p.id);assert.ok(p.controlTime>0);assert.ok(Math.abs(m.ball.vx)<speed*.4);
 for(let i=0;i<160;i++){updateBallControl(m.players,m.ball,C.match.step);integrateBall(m.ball,C.match.step,[]);}
 assert.equal(m.ball.owner,p.id);assert.equal(p.controlTime,0);assert.ok(dist(m.ball,p)<.7);
});
test('bola acima do limite de domínio continua podendo rebater',()=>{
 const m=scene();Object.assign(m.ball,{x:-.3,vx:29,owner:null,lastTouch:1,lock:0});m.controlBall(0);assert.equal(m.ball.owner,null);m.ballPlayerCollisions();assert.ok(m.ball.vx<0);
});
test('bola aérea controlável é amortecida até o chão sem perder a posse',()=>{
 const m=scene(),p=m.players[4];Object.assign(m.ball,{x:.5,y:1.5,vx:9,vy:-8,owner:null,lastTouch:1});assert.ok(startReception(p,m.ball));
 for(let i=0;i<180;i++){updateBallControl(m.players,m.ball,C.match.step);integrateBall(m.ball,C.match.step,[]);}
 assert.equal(m.ball.owner,p.id);assert.equal(p.controlTime,0);assert.ok(m.ball.y<.16);
});
test('o destinatário apontado permanece o mesmo mesmo quando está marcado',()=>{
 const m=scene();Object.assign(m.players[7],{x:9,z:0});assert.equal(pointedTeammate(m.players[4],m.players,{x:1,z:0})?.id,2);
});
test('passe humano usa o corpo e não a direção oposta do comando de movimento',()=>{
 const m=scene();m.perform(m.players[4],'pass',.6,{x:-1,z:0},true);assert.equal(m.ball.receiver,2);assert.ok(m.ball.vx>0);
});
test('sem companheiro no cone, passe do usuário procura um apoio em vez de ir para fora',()=>{
 const m=scene();m.players[4].angle=Math.PI;m.perform(m.players[4],'pass',.5,{x:0,z:-1},true);assert.equal(m.ball.receiver,2);assert.ok(m.ball.vx>0);
});
test('um toque sem direção procura o companheiro de linha mais próximo',()=>{
 const m=scene();m.players[1].x=-5;m.players[0].x=-2;m.players[0].z=0;m.perform(m.players[4],'pass',0,{x:0,z:0},true);assert.equal(m.ball.receiver,1);assert.ok(m.ball.vx< -15);
});
test('assistência aceita uma mira aproximada e favorece o apoio próximo',()=>{
 const m=scene();Object.assign(m.players[3],{x:4,z:4});m.players[2].x=19;
 assert.equal(assistedTeammate(m.players[4],m.players,{x:1,z:0})?.id,3);
});
test('sem alvo na direção, o adversário mantém seu passe livre original',()=>{
 const m=scene();m.human=1;m.players[4].angle=Math.PI;m.perform(m.players[4],'pass',.5,{x:0,z:-1},false);assert.equal(m.ball.receiver,null);assert.ok(m.ball.vz<0);
});
for(const kind of ['pass','through','cross'] as const)for(const distance of [4,12,25])test(`${kind}: trajetória chega à região calculada a ${distance} m`,()=>{
 const m=scene();m.players[2].x=distance;const delivery=targetedDelivery(m.players[4],m.players[2],m.ball,kind,.65);
 Object.assign(m.ball,{vx:delivery.vx,vy:delivery.vy,vz:delivery.vz,owner:null});
 for(let i=0;i<Math.round(delivery.time/C.match.step);i++)integrateBall(m.ball,C.match.step,[]);
 assert.ok(dist(m.ball,delivery)<.3,`erro ${dist(m.ball,delivery)}`);assert.ok(m.ball.y<.35);
});
test('alvos em movimento são antecipados e o ponto continua dentro do campo',()=>{
 const m=scene();Object.assign(m.players[2],{x:18.5,z:11,vx:4,vz:3});const d=targetedDelivery(m.players[4],m.players[2],m.ball,'cross',1);
 assert.ok(d.x<=C.pitch.length/2-C.passing.targetMargin);assert.ok(d.z<=C.pitch.width/2-C.passing.targetMargin);
});
test('comando dado durante o domínio aguarda a amortização para executar',()=>{
 const m=scene(),p=m.players[4];Object.assign(m.ball,{x:.3,vx:-21,owner:null});assert.ok(startReception(p,m.ball));const duration=p.controlTime;
 m.perform(p,'pass',.5,{x:0,z:0},true);assert.equal(m.passes[0],0);assert.equal(m.ball.owner,p.id);
 let steps=0;while(m.passes[0]===0&&steps<180){m.step(C.match.step);steps++;}
 assert.equal(m.passes[0],1);assert.ok(steps*C.match.step>=duration-.02);
});
for(const kind of ['pass','through'] as const){
 test(`${kind}: toque rápido do usuário sai firme e chega ao ponto de recepção`,()=>{
  const m=scene();m.perform(m.players[4],kind,0,{x:0,z:0},true);assert.equal(m.ball.receiver,2);assert.ok(m.ball.vx>10);
  const endpoint={x:m.ball.targetX,z:m.ball.targetZ},time=m.ball.passTime;
  for(let i=0;i<Math.round(time/C.match.step);i++)integrateBall(m.ball,C.match.step,[]);
  assert.ok(dist(m.ball,endpoint)<.3);assert.ok(Math.hypot(m.ball.vx,m.ball.vz)<C.control.maxRelativeSpeed);
 });
 test(`${kind}: força e trajetória do adversário permanecem iguais`,()=>{
  const m=scene();m.human=1;const original=targetedDelivery(m.players[4],m.players[2],m.ball,kind,.08);
  m.perform(m.players[4],kind,.08,{x:1,z:0},false);assert.equal(m.ball.receiver,2);
  assert.equal(m.ball.vx,original.vx);assert.equal(m.ball.vz,original.vz);assert.equal(m.ball.passTime,original.time);
 });
 test(`${kind}: companheiro automático do usuário também tem passe firme`,()=>{
  const m=scene();m.perform(m.players[4],kind,0,{x:1,z:0},false);assert.ok(m.ball.vx>10);assert.equal(m.ball.receiver,2);
 });
}
test('o reforço acompanha a escolha do Barcelona sem fortalecer o Real adversário',()=>{
 const m=scene();m.human=1;const p=m.players[9];Object.assign(p,{x:0,z:0,angle:-Math.PI/2});Object.assign(m.players[7],{x:-10,z:0});Object.assign(m.players[8],{x:-8,z:9});Object.assign(m.players[6],{x:8,z:0});Object.assign(m.ball,{x:-.5,z:0,owner:9,lastTouch:9});
 m.perform(p,'pass',0,{x:-1,z:0},true);assert.equal(m.ball.receiver,7);assert.ok(m.ball.vx< -10);
});

for(const kind of ['pass','through','cross'] as const)for(const distance of [4,12,25])test(`${kind}: passe assistido chega com precisão a ${distance} m`,()=>{
 const m=scene();m.players[2].x=distance;const delivery=targetedDelivery(m.players[4],m.players[2],m.ball,kind,presetPassPower(kind)!,true);
 Object.assign(m.ball,{vx:delivery.vx,vy:delivery.vy,vz:delivery.vz,owner:null});for(let i=0;i<Math.round(delivery.time/C.match.step);i++)integrateBall(m.ball,C.match.step,[]);
 assert.ok(dist(m.ball,delivery)<.35,`erro ${dist(m.ball,delivery)}`);assert.ok(m.ball.y<.4);
});
test('toque rápido do usuário chega ao pé em pouco mais da metade do tempo anterior',()=>{
 const m=scene();const before=targetedDelivery(m.players[4],m.players[2],m.ball,'pass',.65),after=targetedDelivery(m.players[4],m.players[2],m.ball,'pass',C.passing.userGroundPower,true);
 assert.ok(after.time<before.time*.65);assert.ok(after.vx>18);
});
test('recebedor correndo ao encontro do passe continua dentro da velocidade controlável',()=>{
 const m=scene(),target=m.players[2];target.vx=-C.player.sprintSpeed;const delivery=targetedDelivery(m.players[4],target,m.ball,'pass',1,true);
 Object.assign(m.ball,{vx:delivery.vx,vy:delivery.vy,vz:delivery.vz,owner:null});for(let i=0;i<Math.round(delivery.time/C.match.step);i++)integrateBall(m.ball,C.match.step,[]);
 assert.ok(Math.hypot(m.ball.vx-target.vx,m.ball.vz-target.vz,m.ball.vy)<C.control.maxRelativeSpeed);
});
test('devolução de um toque sai rápido sem exigir que o jogador pare de correr',()=>{
 const m=scene(),p=m.players[4];Object.assign(p,{vx:5.6,vz:0});Object.assign(m.ball,{x:.6,vx:18,owner:null,lastTouch:1,receiver:p.id,lock:.05});m.controlBall(0);
 const fullControl=p.controlTime;assert.equal(m.ball.owner,p.id);m.perform(p,'pass',0,{x:1,z:0},true);
 let steps=0;while(m.passes[0]===0&&steps<60){m.step(C.match.step,{x:1,z:0,sprint:true});steps++;}
 assert.equal(m.passes[0],1);assert.ok(steps*C.match.step<=.12);assert.ok(steps*C.match.step<fullControl);assert.ok(p.vx>C.player.walkSpeed);assert.ok(m.ball.vx>15);
});
test('passe destinado ao usuário tolera um pouco mais de distância na recepção',()=>{
 const m=scene(),p=m.players[4];Object.assign(m.ball,{x:1.45,vx:-17,owner:null,lastTouch:1,receiver:p.id});m.controlBall(0);assert.equal(m.ball.owner,p.id);
});
test('um toque no chute já finaliza mais rápido; carga máxima aumenta velocidade e altura',()=>{
 const m=scene();m.players[4].x=15;m.ball.x=15.5;m.perform(m.players[4],'shot',0,{x:1,z:0},true);assert.ok(Math.hypot(m.ball.vx,m.ball.vz)>20);
 const quick=shotDelivery(0,10,true),strong=shotDelivery(1,10,true);assert.ok(strong.speed>quick.speed*1.6);assert.ok(strong.vertical>quick.vertical*5);
});
test('chute bem dosado entra alto e chute excessivamente carregado pode passar do travessão',()=>{
 function atGoal(power:number){const m=scene(),shot=shotDelivery(power,10,true);Object.assign(m.ball,{x:10,z:0,vx:shot.speed,vy:shot.vertical,owner:null});let steps=0;while(m.ball.x<20.12&&steps++<600)integrateBall(m.ball,C.match.step,[]);assert.ok(m.ball.x>=20.12);return m.ball.y;}
 assert.ok(atGoal(.8)>1);assert.ok(atGoal(.8)<C.pitch.goalHeight-C.ball.radius);assert.ok(atGoal(1)>C.pitch.goalHeight+C.ball.radius);
});
test('chute adversário acompanha o ritmo da bola e preserva a curva de altura',()=>{
 assert.deepEqual(shotDelivery(.5,12),{speed:20*C.pace.ball,vertical:.8+.5*1.7+3*.16});
});
for(const kind of ['pass','cross','through'] as const)test(`${kind}: duração não altera alvo, velocidade, altura ou tempo do passe do usuário`,()=>{
 const deliveries=[0,.5,1].map(power=>{const m=scene();m.perform(m.players[4],kind,power,{x:1,z:0},true);return {vx:m.ball.vx,vz:m.ball.vz,vy:m.ball.vy,receiver:m.ball.receiver,time:m.ball.passTime};});
 assert.deepEqual(deliveries[0],deliveries[1]);assert.deepEqual(deliveries[0],deliveries[2]);
});
for(const team of [0,1] as const)test(`chute do time ${team} dentro da área busca o gol mesmo com direção lateral ou oposta`,()=>{
 const direction=team===0?1:-1;
 for(const aim of [{x:-direction,z:0},{x:0,z:1},{x:0,z:-1}]){
  const m=scene();m.human=team;const p=m.players[team*5+4];Object.assign(p,{x:16*direction,z:3,angle:-direction*Math.PI/2});m.selected=p.id;Object.assign(m.ball,{x:p.x+direction*.5,z:p.z,y:C.ball.radius,owner:p.id,lastTouch:p.id});
  m.perform(p,'shot',0,aim,true);assert.ok(m.ball.vx*direction>0);let steps=0;
  while(m.phase==='live'&&steps++<240){const before={...m.ball};integrateBall(m.ball,C.match.step,[]);m.checkRules(before);}
  assert.equal(m.score[team],1);assert.equal(m.phase,'celebration');
 }
});
for(const scorer of [0,1] as const)test(`pular replay do time ${scorer} mantém placar e relógio e devolve a saída ao adversário`,()=>{
 const m=scene();m.remaining=137;m.goal(scorer);while(m.phase!=='replay')m.step(C.match.step);const score=[...m.score];
 assert.ok(m.skipReplay());assert.equal(m.phase,'kickoff');assert.deepEqual(m.score,score);assert.equal(m.remaining,137);assert.equal(m.restart?.team,1-scorer);assert.equal(m.ball.x,0);assert.equal(m.ball.owner,(1-scorer)*5+4);assert.equal(m.skipReplay(),false);
});
test('atalho de pular replay respeita a pausa e não interfere na partida ao vivo',()=>{
 const m=scene();assert.equal(m.skipReplay(),false);m.phase='replay';m.paused=true;assert.equal(m.skipReplay(),false);m.paused=false;assert.ok(m.skipReplay());
});
for(const action of ['pass','cross','through'] as const)test(`${action}: toque antes da recepção é descartado e não gera devolução automática`,()=>{
 const m=scene();m.perform(m.players[4],'pass',0,{x:1,z:0},true);const receiver=m.players[m.ball.receiver!];assert.equal(m.passes[0],1);assert.equal(m.selected,receiver.id);
 m.perform(receiver,action,0,{x:0,z:0},true);assert.equal(m.passes[0],1);
 for(let i=0;i<150;i++)m.step(C.match.step);
 assert.equal(m.ball.owner,receiver.id);assert.equal(m.passes[0],1);
 if(action==='through')Object.assign(m.players[3],{x:receiver.x+3,z:receiver.z+1});
 m.perform(receiver,action,0,{x:0,z:0},true);assert.equal(m.passes[0],2);
});
