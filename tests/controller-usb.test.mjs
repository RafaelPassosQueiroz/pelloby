import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {findAdb,prepareUsbLink,usbHelp} from '../scripts/controller-usb.mjs';
import {startControllerServer} from '../scripts/controller-server.mjs';

test('localiza o ADB do SDK já instalado sem baixar outra cópia',()=>{
 const expected=path.join('C:/Users/jogador/AppData/Local','Android','Sdk','platform-tools','adb.exe');
 assert.equal(findAdb({env:{LOCALAPPDATA:'C:/Users/jogador/AppData/Local'},platform:'win32',exists:file=>file===expected}),expected);
});
test('aceita caminho explícito e informa ausência do ADB',()=>{
 assert.equal(findAdb({env:{FUTEBOL_ADB:'C:/android/adb.exe'},platform:'win32',exists:file=>file==='C:/android/adb.exe'}),'C:/android/adb.exe');
 assert.equal(findAdb({env:{},platform:'win32',exists:()=>false}),null);
});
test('seleciona USB físico e encaminha apenas a porta do controle',async()=>{
 const commands=[],url='http://127.0.0.1:4176/controle?chave='+'a'.repeat(24);
 const serial=await prepareUsbLink({port:4176,phoneUrl:url,run:async args=>{commands.push(args);return{stdout:args.includes('get-serialno')?'ANDROID123\r\n':'',stderr:''};}});
 assert.equal(serial,'ANDROID123');assert.deepEqual(commands,[['-d','get-serialno'],['-s','ANDROID123','reverse','tcp:4176','tcp:4176'],['-s','ANDROID123','shell','am','start','-a','android.intent.action.VIEW','-d',url]]);
});
test('não abre o navegador se o encaminhamento USB falhar',async()=>{
 const commands=[];await assert.rejects(prepareUsbLink({port:4176,phoneUrl:'http://127.0.0.1:4176/controle?chave='+'b'.repeat(24),run:async args=>{commands.push(args);if(args.includes('reverse'))throw new Error('cabo desconectado');return{stdout:'ANDROID123'};}}),/cabo desconectado/);
 assert.equal(commands.length,2);assert.equal(commands.some(args=>args.includes('shell')),false);
});
test('recusa um endereço externo antes de chamar o ADB',async()=>{
 let called=false;await assert.rejects(prepareUsbLink({port:4176,phoneUrl:'https://example.com/',run:async()=>{called=true;}}),/inválido/);assert.equal(called,false);
});
test('erros do ADB explicam autorização, cabo, múltiplos aparelhos e modo offline',()=>{
 assert.match(usbHelp(new Error('device unauthorized')),/aceite/);assert.match(usbHelp(new Error('no devices\/emulators found')),/cabo de dados/);assert.match(usbHelp(new Error('more than one device')),/somente um/);assert.match(usbHelp(new Error('device offline')),/Reconecte/);
});
test('servidor USB atende apenas localhost e identifica o modo no pareamento',async t=>{
 const app=await startControllerServer({host:'127.0.0.1',port:0,mode:'usb',addresses:[{name:'USB Android',address:'127.0.0.1'}]});t.after(()=>app.close());
 assert.equal(app.server.address().address,'127.0.0.1');const info=await fetch(`http://127.0.0.1:${app.port}/api/controller-info`).then(response=>response.json());
 assert.equal(info.mode,'usb');assert.equal(info.links[0].address,'127.0.0.1');assert.equal(app.connected,false);
});
