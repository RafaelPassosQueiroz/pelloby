import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {profileFor} from '../src/ratings.ts';
import {slideContact} from '../src/game/slide-interception.ts';
import {beginDribble,tickDuel} from '../src/game/duels.ts';
import {shotDelivery} from '../src/game/shooting.ts';
import {dist} from '../src/game/math.ts';

function scene(slot=1,team:TeamId=0){
 const m=new Match(team);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===team?-17:17,z:p.slot%2?10:-10,vx:0,vz:0,angle:p.team===0?Math.PI/2:-Math.PI/2,cooldown:0,controlTime:0,controlDuration:0,anim:'run',animTime:0,possessionGuard:0});
 const p=m.players[team*5+slot];Object.assign(p,{x:0,z:0,angle:0});m.selected=p.id;
 Object.assign(m.ball,{x:-4,y:C.ball.radius,z:.9,vx:18,vy:0,vz:0,owner:null,lastTouch:(1-team)*5+4,receiver:(1-team)*5+2,targetX:12,targetZ:.9,passTime:1,delivery:'pass',heldBy:null,lock:0});return {m,p};
}
const advanceSlide=(m:Match,dt:number)=>(m as unknown as {updateSlides(dt:number):void}).updateSlides(dt);
const intercept=(m:Match,before={...m.ball})=>(m as unknown as {interceptSlides(before:typeof m.ball):void}).interceptSlides(before);

for(const team of [0,1] as const)test(`time ${team}: carrinho intercepta passe rasteiro em viagem e mantém posse durante a recuperação`,()=>{
 const {m,p}=scene(1,team);m.perform(p,'slide',0,{x:0,z:1},true);
 for(let i=0;i<65&&m.ball.owner!==p.id;i++)m.step(C.match.step,{x:0,z:0,sprint:false});
 assert.equal(m.ball.owner,p.id);assert.equal(m.ball.lastTouch,p.id);assert.equal(m.ball.receiver,null);assert.equal(m.ball.delivery,null);assert.equal(p.anim,'slide');assert.equal(m.report.interceptions[team],1);assert.equal(m.selected,p.id);
 for(let i=0;i<12;i++)m.step(C.match.step);assert.equal(m.ball.owner,p.id);assert.equal(m.report.interceptions[team],1);
});
test('bola forte bloqueada pela perna desvia em vez de atravessar o carrinho',()=>{
 const {m,p}=scene();Object.assign(m.ball,{x:-7,vx:35});m.perform(p,'slide',0,{x:0,z:1},true);
 for(let i=0;i<65&&m.ball.lastTouch!==p.id;i++)m.step(C.match.step,{x:0,z:0,sprint:false});
 assert.equal(m.ball.lastTouch,p.id);assert.equal(m.ball.owner,null);assert.ok(Math.hypot(m.ball.vx,m.ball.vz)<22);assert.equal(m.ball.receiver,null);
});
test('contato varrido intercepta passe que cruza toda a perna entre dois passos',()=>{
 const {m,p}=scene(),before={...m.ball,x:-2,z:.8},after={...m.ball,x:2,z:.8};
 const point=slideContact(p,p,before,after);assert.ok(point);assert.ok(point.t>0&&point.t<1);assert.ok(point.x<0);assert.equal(point.z,.8);
});
test('a trajetória relativa inclui deslocamento do jogador, sem buscar bola fora do alcance físico',()=>{
 const {m,p}=scene();p.x=1.5;const before={...m.ball,x:0,z:.7},after={...before};assert.ok(slideContact(p,{x:-1.5,z:0},before,after));
 assert.equal(slideContact(p,p,{...before,x:4},{...after,x:4}),null);assert.equal(slideContact(p,p,{...before,x:1.5,z:-1},{...after,x:1.5,z:-1}),null);
});
test('carrinho alcança cruzamento baixo, mas a bola alta passa acima da perna',()=>{
 const {m,p}=scene();assert.ok(slideContact(p,p,{...m.ball,x:-2,z:.8,y:.4},{...m.ball,x:2,z:.8,y:.4}));assert.equal(slideContact(p,p,{...m.ball,x:-2,z:.8,y:1.2},{...m.ball,x:2,z:.8,y:1.1}),null);
});
test('preparação e fim da janela do carrinho impedem interceptação antecipada ou tardia',()=>{
 const {m,p}=scene();Object.assign(m.ball,{x:.1,z:.7,vx:8});m.perform(p,'slide',0,{x:0,z:1},true);const delay=profileFor(p).physical.slideWindup;
 advanceSlide(m,delay*.5);intercept(m);assert.equal(m.ball.owner,null);advanceSlide(m,delay*.5+.001);intercept(m);assert.equal(m.ball.owner,p.id);
 const second=scene();Object.assign(second.m.ball,{x:.1,z:.7,vx:8});second.m.perform(second.p,'slide',0,{x:0,z:1},true);advanceSlide(second.m,profileFor(second.p).physical.slideWindup+C.defending.slideWindow+.01);intercept(second.m);assert.equal(second.m.ball.owner,null);
});
test('proteção do instante de passe e goleiro nas mãos continuam respeitadas pelo carrinho',()=>{
 const {m,p}=scene(),source=m.players[9];Object.assign(source,{x:.1,z:.5,anim:'kick',animTime:.04,action:'pass'});Object.assign(m.ball,{x:.1,z:.7,lock:.22,vx:10});m.perform(p,'slide',0,{x:0,z:1},true);advanceSlide(m,profileFor(p).physical.slideWindup+.001);intercept(m);assert.equal(m.ball.owner,null);
 m.ball.heldBy=5;m.ball.owner=5;const before={...m.ball};intercept(m);assert.deepEqual(m.ball,before);
});
test('pedalada emenda corte e chute sem bloquear o comando durante a técnica',()=>{
 const {m,p}=scene(2);Object.assign(p,{x:10,z:0,angle:Math.PI/2});Object.assign(m.ball,{x:10.49,z:0,vx:0,owner:p.id,lastTouch:p.id,receiver:null,delivery:null});
 assert.ok(beginDribble(p,m.ball,'stepoverRight'));for(let i=0;i<8;i++)m.step(C.match.step,{x:0,z:0,sprint:false});const before={x:p.x,z:p.z};
 m.step(C.match.step,{x:0,z:0,sprint:false,skill:'cutLeft'});assert.equal(p.duel.skill?.kind,'cutLeft');assert.ok(dist(p,before)<.1);
 for(let i=0;i<18;i++)m.step(C.match.step,{x:0,z:0,sprint:false});assert.ok(p.z>.2);assert.equal(m.ball.owner,p.id);
 m.step(C.match.step,{x:1,z:0,sprint:false,action:'shot',power:.35});assert.equal(m.shots[0],1);assert.equal(m.ball.owner,null);assert.equal(p.duel.skill,null);assert.ok(m.ball.vx>15);
});
test('a saída da pedalada ainda pode ser cortada no breve intervalo após a animação',()=>{
 const {m,p}=scene(2);Object.assign(m.ball,{owner:p.id,x:0,z:.49});assert.ok(beginDribble(p,m.ball,'stepoverLeft'));tickDuel(p,m.ball,p.duel.skill!.duration+.01);assert.equal(p.duel.skill,null);assert.ok(p.duel.comboTime>0);assert.ok(beginDribble(p,m.ball,'cutRight'));
});
test('corte é uma arrancada mais forte que condução normal, com intensidade superior nos dribladores',()=>{
 function cut(slot:number){const {m,p}=scene(slot);Object.assign(p,{angle:Math.PI/2});Object.assign(m.ball,{owner:p.id,x:.49,z:0,vx:0,receiver:null,delivery:null,lastTouch:p.id});
  for(let i=0;i<28;i++)m.step(C.match.step,{x:0,z:0,sprint:false,...(i===0?{skill:'cutLeft' as const}:{})});return {distance:p.z,speed:Math.hypot(p.vx,p.vz)};
 }
 const vini=cut(2),rudiger=cut(1);assert.ok(vini.distance>rudiger.distance+.15);assert.ok(vini.speed>6);
});
test('diferença de nível amplia velocidade com bola, marcação, força de chute, domínio e resistência',()=>{
 const m=new Match(0),mb=profileFor(m.players[4]),pedri=profileFor(m.players[7]),rudiger=profileFor(m.players[1]),yamal=profileFor(m.players[8]),raph=profileFor(m.players[9]);
 assert.ok(mb.physical.sprint*mb.physical.ballPace>pedri.physical.sprint*pedri.physical.ballPace*1.18);
 assert.ok(rudiger.physical.markingSpeed>mb.physical.markingSpeed*1.4);assert.ok(rudiger.physical.tackleRecovery<mb.physical.tackleRecovery*.7);
 assert.ok(shotDelivery(.7,12,true,m.players[4]).speed>shotDelivery(.7,12,true,m.players[1]).speed*1.2);
 assert.ok(yamal.physical.skillDuration<rudiger.physical.skillDuration*.7);assert.ok(raph.physical.drain<yamal.physical.drain*.8);
});
