import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C,type TeamId} from '../src/config.ts';
import {PROFILES,profileFor} from '../src/ratings.ts';
import {attributesHTML,rosterHTML} from '../src/ratings-view.ts';
import {Match} from '../src/game/match.ts';
import {beginDribble,bodyContact,clearDuel,tickDuel} from '../src/game/duels.ts';
import {startReception} from '../src/game/ball-control.ts';
import {canTackle} from '../src/game/defending.ts';
import {targetedDelivery} from '../src/game/passing.ts';
import {shotDelivery} from '../src/game/shooting.ts';
import {aiIntent} from '../src/game/ai.ts';
import {TacticalPlanner} from '../src/game/tactics.ts';
import {assistedKeeperIntent,keeperCatchPoint,type ShotFlight} from '../src/game/goalkeeping.ts';
import {dist} from '../src/game/math.ts';
import type {Dribble,InputFrame,Player} from '../src/game/types.ts';

function scene(slot=2,team:TeamId=0){
 const m=new Match(team);m.phase='live';m.restart=null;
 for(const p of m.players)Object.assign(p,{x:p.team===team?-17:17,z:p.slot%2?10:-10,vx:0,vz:0,angle:p.team===0?Math.PI/2:-Math.PI/2,cooldown:0,controlTime:0,controlDuration:0,anim:'run',animTime:0,possessionGuard:0});
 const p=m.players[team*5+slot];Object.assign(p,{x:0,z:0,angle:Math.PI/2});m.selected=p.id;
 Object.assign(m.ball,{x:.49,z:0,y:C.ball.radius,owner:p.id,lastTouch:p.id,vx:0,vy:0,vz:0,receiver:null,lock:0});return {m,p};
}
const move=(m:Match,p:Player,input:InputFrame,dt:number)=>(m as unknown as {movePlayer(p:Player,dt:number,input:InputFrame,human:boolean,actions:boolean):void}).movePlayer(p,dt,input,true,false);

test('perfis preservam as notas e o overall de cada atleta',()=>{
 assert.deepEqual(PROFILES.map(team=>team.map(p=>p.overall)),[[93,85,87,87,90],[89,82,84,87,88]]);
 assert.deepEqual(PROFILES[0][2].ratings,{VEL:95,FIN:86,PAS:83,DRI:96,DEF:49,FIS:76});
 assert.deepEqual(PROFILES[1][2].ratings,{VEL:78,FIN:79,PAS:95,DRI:93,DEF:74,FIS:70});
 for(const team of PROFILES)for(const p of team)for(const value of Object.values(p.skills))assert.ok(value>=0&&value<=99);
});
test('seleção mostra seis notas por jogador; goleiros têm exclusivamente atributos de goleiro',()=>{
 for(const team of [0,1] as const){assert.equal((rosterHTML(team).match(/class="athlete-card"/g)??[]).length,5);
  const gk=attributesHTML(PROFILES[team][0]);for(const label of ['REF','POS','CAP','SAI','ALC','REP'])assert.ok(gk.includes(`>${label}<`));for(const label of ['VEL','FIN','PAS','DRI','DEF','FIS'])assert.ok(!gk.includes(`>${label}<`));
 }
});
test('velocidade, aceleração e condução diferenciam Mbappé de Pedri na física',()=>{
 const a=scene(4),b=scene(2,1);for(let i=0;i<120;i++){move(a.m,a.p,{x:1,z:0,sprint:true},C.match.step);move(b.m,b.p,{x:1,z:0,sprint:true},C.match.step);}
 assert.ok(a.p.x>b.p.x+.7);assert.ok(a.p.vx>b.p.vx+1.1);assert.ok(a.p.stamina<1&&b.p.stamina<1);
});
test('corrida depende da pressão contínua e energia se recupera ao soltar',()=>{
 const {m,p}=scene();for(let i=0;i<150;i++)move(m,p,{x:1,z:0,sprint:true},C.match.step);const sprint=p.vx,energy=p.stamina;
 for(let i=0;i<150;i++)move(m,p,{x:1,z:0,sprint:false},C.match.step);
 assert.ok(p.vx<sprint-1);assert.ok(p.stamina>energy);assert.ok(p.vx<=profileFor(p).physical.walk+.001);
});
test('bom domínio reduz o tempo de amortecimento da mesma bola forte',()=>{
 const a=scene(3,1),b=scene(1);a.m.ball.vx=b.m.ball.vx=18;assert.ok(startReception(a.p,a.m.ball));assert.ok(startReception(b.p,b.m.ball));assert.ok(a.p.controlDuration<b.p.controlDuration);
});
test('passe de melhor qualidade chega mais firme ao mesmo alvo sem mudar o destinatário',()=>{
 const a=scene(2,1),b=scene(1,0),target={...a.m.players[9],x:12,z:0,vx:0,vz:0};
 const one=targetedDelivery(a.p,target,a.m.ball,'pass',.75,true),two=targetedDelivery(b.p,target,b.m.ball,'pass',.75,true);assert.ok(Number.isFinite(one.time)&&Number.isFinite(two.time));assert.ok(one.vx>two.vx);assert.equal(one.x,two.x);assert.equal(one.z,two.z);
});
test('finalização altera força; carga continua aumentando altura e velocidade',()=>{
 const striker=scene(4).p,defender=scene(1).p,a=shotDelivery(.9,12,true,striker),b=shotDelivery(.9,12,true,defender),tap=shotDelivery(0,12,true,striker);
 assert.ok(a.speed>b.speed);assert.ok(a.speed>tap.speed);assert.ok(a.vertical>tap.vertical);
});
for(const kind of ['touch','cutLeft','cutRight','cutForward','cutBack','stepoverLeft','stepoverRight'] as Dribble[])test(`${kind}: drible físico não teleporta e a arrancada não vira corrida permanente`,()=>{
 const {m,p}=scene(),start={x:p.x,z:p.z},ball={x:m.ball.x,z:m.ball.z};assert.ok(beginDribble(p,m.ball,kind));assert.equal(dist(p,start),0);assert.equal(dist(m.ball,ball),0);assert.ok(p.stamina<1);
 assert.equal(m.ball.owner,p.id);
 for(let i=0;i<120;i++){const before={x:p.x,z:p.z};m.step(C.match.step,{x:0,z:0,sprint:false});assert.ok(dist(p,before)<.09);}
 assert.equal(p.duel.skill,null);assert.ok(Math.hypot(p.vx,p.vz)<=profileFor(p).physical.walk+.01);assert.equal(m.phase,'live');
 assert.equal(m.ball.owner,p.id);
});
test('cortes opostos deslocam o jogador para lados opostos do corpo',()=>{
 const a=scene(),b=scene();for(let i=0;i<30;i++){a.m.step(C.match.step,{x:0,z:0,sprint:false,...(i===0?{skill:'cutLeft' as const}:{})});b.m.step(C.match.step,{x:0,z:0,sprint:false,...(i===0?{skill:'cutRight' as const}:{})});}
 assert.ok(a.p.z>.2);assert.ok(b.p.z<-.2);
});
test('drible tem intervalo e não começa sem posse, no domínio ou nas mãos',()=>{
 const {m,p}=scene();assert.ok(beginDribble(p,m.ball,'cutLeft'));assert.equal(beginDribble(p,m.ball,'cutRight'),false);tickDuel(p,m.ball,.1);assert.ok(p.duel.skillCooldown>0);
 clearDuel(p);p.controlTime=.2;assert.equal(beginDribble(p,m.ball,'cutBack'),false);p.controlTime=0;m.ball.heldBy=0;assert.equal(beginDribble(p,m.ball,'cutBack'),false);m.ball.heldBy=null;m.ball.owner=null;assert.equal(beginDribble(p,m.ball,'touch'),false);
});
test('toque simples adianta pouco a bola e mantém controle físico, sem passe automático',()=>{
 const {m,p}=scene(),start=m.ball.x;beginDribble(p,m.ball,'touch');assert.equal(m.ball.owner,p.id);assert.equal(m.ball.receiver,null);for(let i=0;i<20;i++)m.step(C.match.step,{x:0,z:0,sprint:false});assert.ok(m.ball.x>start+.2);assert.ok(dist(p,m.ball)<1.4);assert.equal(m.ball.owner,p.id);
});
test('finta pode ser desarmada pela frente; virar de costas impede o roubo',()=>{
 const {m,p}=scene();beginDribble(p,m.ball,'stepoverRight');const defender=m.players[6];Object.assign(defender,{x:1,z:0,angle:-Math.PI/2});assert.ok(canTackle(defender,p,m.ball));p.angle=-Math.PI/2;assert.equal(canTackle(defender,p,m.ball),false);
});
test('contenção mantém o corpo voltado para o atacante ao andar de lado',()=>{
 const {m,p}=scene(1),opponent=m.players[9];Object.assign(opponent,{x:2,z:0});m.ball.owner=opponent.id;m.ball.lastTouch=opponent.id;m.ball.x=1.5;
 for(let i=0;i<35;i++)move(m,p,{x:0,z:1,sprint:true,marking:true},C.match.step);
 assert.ok(p.duel.marking);assert.ok(p.vz>0);const d=dist(p,opponent),alignment=(Math.sin(p.angle)*(opponent.x-p.x)+Math.cos(p.angle)*(opponent.z-p.z))/d;
 assert.ok(alignment>.98);assert.ok(Math.hypot(p.vx,p.vz)<4);assert.equal(m.ball.owner,opponent.id);
});
test('proteção reduz corrida, gasta energia e não paralisa a bola artificialmente',()=>{
 const {m,p}=scene();p.stamina=.8;const opponent=m.players[6];Object.assign(opponent,{x:-1,z:0,cooldown:5});
 for(let i=0;i<40;i++)m.step(C.match.step,{x:.4,z:.1,sprint:true,body:true});assert.ok(p.duel.shielding);assert.ok(p.stamina<.8);assert.ok(p.vx<3);assert.equal(m.ball.owner,p.id);assert.ok(m.ball.x>p.x);
});
test('corpo disputa espaço pela lateral sem transferir a posse ou mover posições instantaneamente',()=>{
 const {m,p}=scene(),defender=m.players[6];Object.assign(defender,{x:0,z:.7,angle:Math.PI,vx:0,vz:0});defender.duel.bracing=true;const before={x:p.x,z:p.z};
 assert.equal(bodyContact(defender,p,m.ball),'contact');assert.equal(m.ball.owner,p.id);assert.equal(dist(p,before),0);assert.ok(p.vz<0);assert.ok(defender.duel.bodyCooldown>0);assert.equal(bodyContact(defender,p,m.ball),'none');
});
test('proteção e físico reduzem o deslocamento sofrido no contato',()=>{
 function contact(slot:number,shield:boolean){const {m,p}=scene(slot),d=m.players[6];Object.assign(d,{x:0,z:.7,vx:0,vz:0});d.duel.bracing=true;p.duel.shielding=shield;bodyContact(d,p,m.ball);return Math.abs(p.vz);}
 assert.ok(contact(2,true)<contact(2,false));assert.ok(contact(1,false)<contact(2,false));
});
test('jogo de corpo por trás não gera falta nem rouba a bola',()=>{
 const {m,p}=scene(),defender=m.players[6];Object.assign(defender,{x:-.8,z:0,vx:1,vz:0});defender.duel.bracing=true;assert.equal(bodyContact(defender,p,m.ball),'contact');assert.equal(m.ball.owner,p.id);
 defender.duel.bodyCooldown=0;defender.vx=4;assert.equal(bodyContact(defender,p,m.ball),'contact');assert.equal(m.ball.owner,p.id);
});
test('contato e dribles respeitam o goleiro com a bola nas mãos',()=>{
 const {m,p}=scene(0),defender=m.players[6];m.ball.heldBy=p.id;Object.assign(defender,{x:.7,z:0});defender.duel.bracing=true;assert.equal(bodyContact(defender,p,m.ball),'none');assert.equal(canTackle(defender,p,m.ball),false);assert.equal(beginDribble(p,m.ball,'touch'),false);
});
test('bote errado tem recuperação; sua janela fecha quando a bola já foi passada',()=>{
 const {m,p}=scene(1),owner=m.players[9];Object.assign(owner,{x:1.85,z:0,angle:-Math.PI/2});Object.assign(m.ball,{x:1.4,owner:owner.id,lastTouch:owner.id});m.perform(p,'tackle',0,{x:1,z:0},true);assert.equal(m.ball.owner,owner.id);assert.ok(p.duel.tackleRecovery>0);
 m.perform(owner,'pass',.6,{x:-1,z:0});const before={...m.ball};(m as unknown as {updateTackles(dt:number):void}).updateTackles(.08);assert.deepEqual(m.ball,before);
});
test('bote pode completar contato frontal na janela ativa e mantém posse do vencedor',()=>{
 const {m,p}=scene(1),owner=m.players[9];Object.assign(owner,{x:1.85,z:0,angle:-Math.PI/2});Object.assign(m.ball,{x:1.4,owner:owner.id,lastTouch:owner.id});m.perform(p,'tackle',0,{x:1,z:0},true);assert.equal(m.ball.owner,owner.id);Object.assign(owner,{x:1,z:0});m.ball.x=.5;
 (m as unknown as {updateTackles(dt:number):void}).updateTackles(.05);assert.equal(m.ball.owner,p.id);assert.equal(p.duel.tackleRecovery,0);assert.ok(p.possessionGuard>0);
});
test('replay copia a pose do drible e reposições limpam o estado de x1',()=>{
 const {m,p}=scene();beginDribble(p,m.ball,'cutLeft');const snapshot=m.snapshot();assert.ok(snapshot.players[p.id].skill);tickDuel(p,m.ball,.1);assert.equal(snapshot.players[p.id].skill?.age,0);m.setRestart('ESCANTEIO',0,19.65,12.2);assert.equal(p.duel.skill,null);assert.equal(p.duel.shielding,false);assert.equal(p.duel.tackleRecovery,0);
});
test('IA usa habilidade no x1 e respeita intervalo antes de repetir a técnica',()=>{
 const {m,p}=scene(),defender=m.players[9];Object.assign(defender,{x:1.8,z:0,angle:-Math.PI/2});p.possessionTime=.8;
 const plan=new TacticalPlanner();plan.update(m.players,m.ball,.1);const first=aiIntent(p,m.players,m.ball,.1,plan);assert.equal(first.skill,'cutLeft');assert.equal(first.action,undefined);
 p.duel.nextSkillTime=3;const next=aiIntent(p,m.players,m.ball,.1,plan);assert.equal(next.skill,undefined);assert.equal(next.action,'pass');
});
test('pressionador usa contenção por trás e corpo pela lateral; cobertura não tenta o mesmo contato',()=>{
 const {m,p}=scene(1),owner=m.players[9];Object.assign(owner,{x:.8,z:0,angle:Math.PI/2});Object.assign(m.ball,{owner:owner.id,lastTouch:owner.id,x:1.3,z:0});const plan=new TacticalPlanner();plan.update(m.players,m.ball,1);plan.chaser[0]=p.id;
 let command=aiIntent(p,m.players,m.ball,1,plan);assert.ok(command.marking);assert.equal(command.body,false);assert.equal(command.action,undefined);
 Object.assign(p,{x:.8,z:.8});command=aiIntent(p,m.players,m.ball,1,plan);assert.ok(command.body&&command.marking);assert.equal(command.action,undefined);plan.chaser[0]=2;command=aiIntent(p,m.players,m.ball,1,plan);assert.equal(command.body,undefined);
});
test('reflexo e alcance dos goleiros têm efeitos distintos em chutes normais',()=>{
 const court=scene(0),joan=scene(0,1);Object.assign(court.p,{x:-18.5,z:0,cooldown:0});Object.assign(joan.p,{x:18.5,z:0,cooldown:0});
 const shot=(team:TeamId):ShotFlight=>({team,player:team*5+4,distance:10,speed:20,mandatory:false,boost:0,plane:team===0?19.2:-19.2,plan:{x:team===0?19.2:-19.2,y:1,z:1.25},onTargetCounted:false,age:.099});
 const a=shot(1),b=shot(0);Object.assign(court.m.ball,{owner:null,lastTouch:9,x:-18.6,z:1.25,vx:-20,y:1});Object.assign(joan.m.ball,{owner:null,lastTouch:4,x:18.6,z:1.25,vx:20,y:1});
 assert.ok(assistedKeeperIntent(a,court.p,court.m.ball));assert.equal(assistedKeeperIntent(b,joan.p,joan.m.ball),undefined);b.age=.2;assert.ok(assistedKeeperIntent(b,joan.p,joan.m.ball));
 assert.ok(keeperCatchPoint(a,court.p,{...court.m.ball,x:-18.2},court.m.ball));assert.equal(keeperCatchPoint(b,joan.p,{...joan.m.ball,x:18.2},joan.m.ball),null);
});
