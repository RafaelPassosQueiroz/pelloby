import test from 'node:test';
import assert from 'node:assert/strict';
import {CONFIG as C} from '../src/config.ts';
import {Match} from '../src/game/match.ts';
import {profileFor} from '../src/ratings.ts';
import {staminaSpeed,updateStamina} from '../src/game/stamina.ts';
import type {InputFrame,Player} from '../src/game/types.ts';

function exercise(p:Player,seconds:number,sprint:boolean,ball=true,moving=1,dt:number=C.match.step){
 const physical=profileFor(p).physical;for(let i=0;i<Math.round(seconds/dt);i++)updateStamina(p,dt,sprint,ball,moving,false,physical);
}
const move=(m:Match,p:Player,input:InputFrame)=>(m as unknown as {movePlayer(p:Player,dt:number,input:InputFrame,human:boolean,actions:boolean):void}).movePlayer(p,C.match.step,input,true,false);

test('pique curto consome pouco fôlego e mantém a velocidade sem queda extrema',()=>{
 const p=new Match(0).players[2];exercise(p,5,true);
 assert.ok(p.stamina>.8&&p.stamina<1);assert.ok(staminaSpeed(p)>.98);assert.equal(p.endurance.capacity,1);
});

test('andar sem bola recupera fôlego mesmo com a disputa de corpo habilitada pelo movimento',()=>{
 const m=new Match(0),p=m.players[2];m.phase='live';m.restart=null;m.ball.owner=4;p.stamina=.55;
 for(let i=0;i<240;i++)move(m,p,{x:1,z:0,sprint:false});
 assert.equal(p.duel.bracing,true);assert.ok(p.stamina>.59);assert.equal(p.endurance.capacity,1);
});

test('sem bola recupera mais e o pique gasta menos, mas não recarrega enquanto corre',()=>{
 const a=new Match(0).players[2],b=new Match(0).players[2];a.stamina=b.stamina=.5;
 exercise(a,5,false,false);exercise(b,5,false,true);assert.ok(a.stamina>b.stamina);
 const beforeA=a.stamina,beforeB=b.stamina;exercise(a,5,true,false);exercise(b,5,true,true);
 assert.ok(a.stamina<beforeA);assert.ok(beforeA-a.stamina<beforeB-b.stamina);
});

test('esforço repetido reduz gradualmente o teto e o descanso respeita o piso',()=>{
 const p=new Match(0).players[2];exercise(p,25,true);const first=p.endurance.capacity;
 assert.ok(first>.85&&first<1);exercise(p,75,false,false,0);assert.ok(Math.abs(p.stamina-first)<1e-8);
 exercise(p,30,true);assert.ok(p.endurance.capacity<first);exercise(p,300,true);
 assert.ok(Math.abs(p.endurance.capacity-C.stamina.capacityFloor)<1e-8);exercise(p,120,false,false,0);
 assert.equal(p.stamina,p.endurance.capacity);assert.ok(p.stamina<1);
});

test('segurar corrida com pouco fôlego não alterna automaticamente para andar e recarregar',()=>{
 const m=new Match(0),p=m.players[2];m.phase='live';m.restart=null;m.ball.owner=4;p.stamina=.015;
 for(let i=0;i<600;i++)move(m,p,{x:1,z:0,sprint:true});
 assert.equal(p.stamina,0);assert.ok(p.vx>profileFor(p).physical.walk+1.5);
});

test('esforço fica com o atleta após saída de bola e zera ao iniciar outra partida',()=>{
 const m=new Match(0),p=m.players[2];exercise(p,25,true);const capacity=p.endurance.capacity;
 m.setupKickoff(1);assert.equal(p.endurance.capacity,capacity);assert.equal(new Match(0).players[2].endurance.capacity,1);
});

test('gasto e recuperação têm o mesmo resultado em passos de 60 e 120 Hz',()=>{
 const a=new Match(0).players[2],b=new Match(0).players[2];
 for(const [p,dt] of [[a,1/120],[b,1/60]] as const){exercise(p,20,true,true,1,dt);exercise(p,12,false,false,1,dt);}
 assert.ok(Math.abs(a.stamina-b.stamina)<.001);assert.ok(Math.abs(a.endurance.capacity-b.endurance.capacity)<1e-8);
});
