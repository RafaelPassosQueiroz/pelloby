import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {startControllerServer} from '../scripts/controller-server.mjs';

class Peer {
 constructor(url){
  this.messages=[];this.waiters=[];this.ws=new WebSocket(url);
  this.opened=new Promise((resolve,reject)=>{this.ws.once('open',resolve);this.ws.once('error',reject);});
  this.ws.on('message',data=>{const message=JSON.parse(String(data)),index=this.waiters.findIndex(waiter=>waiter.predicate(message));if(index<0)this.messages.push(message);else{const waiter=this.waiters.splice(index,1)[0];clearTimeout(waiter.timer);waiter.resolve(message);}});
 }
 send(message){this.ws.send(JSON.stringify(message));}
 next(predicate){
  const index=this.messages.findIndex(predicate);if(index>=0)return Promise.resolve(this.messages.splice(index,1)[0]);
  return new Promise((resolve,reject)=>{const waiter={predicate,resolve,timer:null};waiter.timer=setTimeout(()=>{this.waiters=this.waiters.filter(item=>item!==waiter);reject(new Error('Mensagem esperada não chegou em 2 segundos.'));},2000);this.waiters.push(waiter);});
 }
 stop(){this.ws.terminate();}
}

test('ponte local do controle: arquivos, pareamento, comandos e recuperação',async t=>{
 let addresses=[{name:'Rede de teste',address:'127.0.0.1'}];
 const app=await startControllerServer({host:'127.0.0.1',port:0,addresses:()=>addresses});
 const peers=[];t.after(async()=>{peers.forEach(peer=>peer.stop());await app.close();});
 const origin=`http://127.0.0.1:${app.port}`,socketOrigin=`ws://127.0.0.1:${app.port}`;
 const info=await fetch(origin+'/api/controller-info').then(response=>response.json()),key=new URL(info.links[0].url).searchParams.get('chave');
 const hostUrl=`${socketOrigin}/control-socket?role=host&key=${info.hostKey}`,phoneUrl=`${socketOrigin}/control-socket?role=controller&key=${key}`;
 const open=async url=>{const peer=new Peer(url);peers.push(peer);await peer.opened;return peer;};
 let host,phone;

 await t.test('serve entradas compiladas separadas e QR Code gerado localmente',async()=>{
  const game=await fetch(app.hostUrl),mobile=await fetch(info.links[0].url),qr=await fetch(origin+'/api/controller-qr');
  assert.equal(game.status,200);assert.equal(mobile.status,200);assert.equal(qr.status,200);assert.match(qr.headers.get('content-type'),/image\/svg\+xml/);
  const gameHtml=await game.text(),phoneHtml=await mobile.text();assert.match(gameHtml,/id="app"/);assert.match(phoneHtml,/id="controller"/);assert.match(phoneHtml,/\/assets\//);assert.doesNotMatch(phoneHtml,/src\/controller\/controller\.ts/);assert.match(await qr.text(),/<svg/);
  const phoneScript=phoneHtml.match(/src="([^"]+\.js)"/)[1],code=await fetch(origin+phoneScript).then(response=>response.text());assert.doesNotMatch(code,/WebGLRenderer|THREE\.REVISION/);
 });

 await t.test('mudança do IP atualiza o endereço e o QR sem reiniciar o conector',async()=>{
  try{
   addresses=[{name:'Rede de teste',address:'10.151.40.143'}];
   const fresh=await fetch(origin+'/api/controller-info').then(response=>response.json());assert.equal(fresh.links[0].address,'10.151.40.143');assert.equal(fresh.mode,'wifi');assert.match(app.links[0].url,/10\.151\.40\.143/);
   assert.equal(new URL(fresh.links[0].url).searchParams.get('chave'),key);
   assert.equal((await fetch(origin+'/api/controller-qr?address=10.151.40.143')).status,200);
   assert.equal((await fetch(origin+'/api/controller-qr?address=127.0.0.1')).status,404);
  }finally{addresses=[{name:'Rede de teste',address:'127.0.0.1'}];}
 });

 await t.test('diagnóstico distingue link expirado de uma conexão ainda disponível',async()=>{
  const invalid=await fetch(origin+'/api/controller-check?key=antigo');assert.equal(invalid.status,410);assert.equal((await invalid.json()).code,'expired');
  const valid=await fetch(origin+'/api/controller-check?key='+key).then(response=>response.json());assert.equal(valid.controllerConnected,false);assert.equal(valid.hostConnected,false);
 });

 await t.test('rejeita pareamento com código incorreto',async()=>{
  const rejected=await new Promise((resolve,reject)=>{const socket=new WebSocket(`${socketOrigin}/control-socket?role=controller&key=invalido`);const timer=setTimeout(()=>{socket.terminate();reject(new Error('Pareamento inválido não foi rejeitado.'));},2000);socket.on('error',()=>{});socket.once('unexpected-response',(_request,response)=>{clearTimeout(timer);resolve(response.statusCode);response.destroy();socket.terminate();});socket.once('open',()=>{clearTimeout(timer);socket.terminate();reject(new Error('Código inválido foi aceito.'));});});
  assert.equal(rejected,403);
 });

 await t.test('pareia celular com PC e sincroniza ataque, jogador e tempo de carga',async()=>{
  host=await open(hostUrl);phone=await open(phoneUrl);
  assert.ok((await phone.next(message=>message.type==='paired')).hostConnected);await host.next(message=>message.type==='controller-status'&&message.connected);
  const state={screen:'play',paused:false,attacking:true,phase:'live',player:'Mbappé',club:'RMA',homeScore:1,awayScore:0,remaining:270,maxChargeMs:850};host.send({type:'game-state',state});
  assert.deepEqual((await phone.next(message=>message.type==='game-state')).state,{...state,seat:0,connectedPlayers:1});
 });

 await t.test('sincroniza troca defensiva e restrição de saída de bola sem perder o contexto',async()=>{
  for(const state of [
   {screen:'play',paused:false,attacking:false,phase:'live',player:'BELLINGHAM',club:'RMA',homeScore:1,awayScore:0,remaining:270,maxChargeMs:850,canSwitch:true,restartKind:''},
   {screen:'play',paused:false,attacking:true,phase:'restart',player:'MBAPPÉ',club:'RMA',homeScore:1,awayScore:0,remaining:270,maxChargeMs:850,canSwitch:false,restartKind:'SAÍDA DE BOLA'},
   {screen:'play',paused:false,attacking:true,phase:'live',player:'COURTOIS',club:'RMA',homeScore:1,awayScore:0,remaining:250,maxChargeMs:850,canSwitch:false,restartKind:'',keeperHands:true,keeperSeconds:4.25,controlledId:0,hasPossession:true,duelAllowed:false},
   {screen:'play',paused:false,attacking:true,phase:'live',player:'VINI JR.',club:'RMA',homeScore:1,awayScore:0,remaining:250,maxChargeMs:850,controlledId:2,hasPossession:true,duelAllowed:true}
  ]){host.send({type:'game-state',state});assert.deepEqual((await phone.next(message=>message.type==='game-state')).state,{...state,seat:0,connectedPlayers:1});}
 });

 await t.test('sincroniza os modos solo e dupla no menu do celular',async()=>{
  for(const playerCount of [1,2]){const state={screen:'select',playerCount,twoPlayer:playerCount===2,paused:false,attacking:false,phase:'',player:'',club:'RMA',homeScore:0,awayScore:0,remaining:300,maxChargeMs:850};host.send({type:'game-state',state});assert.deepEqual((await phone.next(message=>message.type==='game-state')).state,{...state,seat:0,connectedPlayers:1});}
 });

 await t.test('encaminha joystick, corrida e carga, ignorando mensagens inválidas ou repetidas',async()=>{
  const pressed={type:'input',seq:0,x:.6,z:-.8,buttons:17};phone.send(pressed);assert.deepEqual(await host.next(message=>message.type==='input'),{...pressed,seat:0});
  const released={type:'input',seq:1,x:.6,z:-.8,buttons:16,released:{button:1,duration:240}};phone.send(released);assert.deepEqual(await host.next(message=>message.type==='input'),{...released,seat:0});
  for(const value of [null,1,[],{type:'input',seq:2,x:9,z:0,buttons:0},pressed])phone.send(value);
  const valid={type:'input',seq:2,x:0,z:0,buttons:0};phone.send(valid);assert.deepEqual(await host.next(message=>message.type==='input'),{...valid,seat:0});
  assert.equal(host.messages.filter(message=>message.type==='input').length,0);
 });

 await t.test('encaminha somente comandos de menu conhecidos',async()=>{
  phone.send({type:'command',command:'executar'});
  for(const command of ['pause','resume','skip-replay','single-player','two-player']){phone.send({type:'command',command});assert.deepEqual(await host.next(message=>message.type==='command'),{type:'command',command,seat:0});}
 });

 await t.test('cancelamento e suspensão avisam o PC sem soltar uma ação carregada',async()=>{
  phone.send({type:'input',seq:3,x:0,z:0,buttons:0,cancelled:true});assert.ok((await host.next(message=>message.type==='input')).cancelled);
  phone.send({type:'input',seq:4,x:.6,z:.8,buttons:16,cancelledButtons:1});assert.deepEqual(await host.next(message=>message.type==='input'),{type:'input',seq:4,x:.6,z:.8,buttons:16,cancelledButtons:1,seat:0});
  phone.send({type:'suspend'});assert.equal((await host.next(message=>message.type==='controller-status'&&!message.connected&&message.reason==='suspend')).connected,false);
  phone.send({type:'input',seq:5,x:0,z:0,buttons:0});await host.next(message=>message.type==='controller-status'&&message.connected);await host.next(message=>message.type==='input');
 });

 await t.test('transporta gesto identificado e dois botões de x1 sem perder corrida ou cancelamento',async()=>{
  const skill={type:'input',seq:6,x:.6,z:.8,buttons:208,skill:'cutLeft',skillOwner:2};phone.send(skill);assert.deepEqual(await host.next(message=>message.type==='input'),{...skill,seat:0});
  const cancelled={type:'input',seq:7,x:.6,z:.8,buttons:16,cancelledButtons:192};phone.send(cancelled);assert.deepEqual(await host.next(message=>message.type==='input'),{...cancelled,seat:0});
  phone.send({type:'input',seq:8,x:0,z:0,buttons:256});phone.send({type:'input',seq:8,x:0,z:0,buttons:0,skill:'invalido',skillOwner:99});assert.deepEqual(await host.next(message=>message.type==='input'),{type:'input',seq:8,x:0,z:0,buttons:0,seat:0});
  for(const [index,kind] of ['stepoverRight','touch'].entries()){const input={type:'input',seq:9+index,x:0,z:0,buttons:64,skill:kind,skillOwner:2};phone.send(input);assert.deepEqual(await host.next(message=>message.type==='input'),{...input,seat:0});}
 });

 await t.test('silêncio do celular gera aviso de perda do canal',async()=>{
  const status=await host.next(message=>message.type==='controller-status'&&message.reason==='timeout');assert.equal(status.connected,false);
 });

 await t.test('substitui uma conexão abandonada e reinicia a sequência de comandos',async()=>{
  await delay(450);phone=await open(phoneUrl);await phone.next(message=>message.type==='paired');await host.next(message=>message.type==='controller-status'&&message.reason==='replace');await host.next(message=>message.type==='controller-status'&&message.connected);
  phone.send({type:'input',seq:0,x:-.5,z:0,buttons:0});assert.equal((await host.next(message=>message.type==='input')).seq,0);
 });

 await t.test('reabrir o jogo preserva o pareamento com o celular',async()=>{
  host.stop();assert.equal((await phone.next(message=>message.type==='host-status'&&!message.connected)).connected,false);
  host=await open(hostUrl);assert.ok((await phone.next(message=>message.type==='host-status'&&message.connected)).connected);
 });

 await t.test('desconectar o celular avisa o jogo imediatamente',async()=>{
  phone.stop();assert.equal((await host.next(message=>message.type==='controller-status'&&message.reason==='disconnect')).connected,false);
 });
});
