import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {findAdb,prepareUsbLink,ensureUsbLink,usbHelp} from '../scripts/controller-usb.mjs';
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
 assert.equal(serial,'ANDROID123');assert.deepEqual(commands,[['-d','get-serialno'],['-s','ANDROID123','reverse','tcp:4176','tcp:4176'],['-s','ANDROID123','shell','am','start','-W','-a','android.intent.action.VIEW','-c','android.intent.category.BROWSABLE','-d',`'${url}'`,'-p','com.android.chrome']]);
});

test('abre o link atual mesmo com um encaminhamento USB de sessão anterior',async()=>{
 const commands=[],url='http://127.0.0.1:4176/controle?chave='+'a'.repeat(24)+'&jogador=2';
 const run=async args=>{commands.push(args);return {stdout:args.includes('--list')?'UsbFfs tcp:4176 tcp:4176\n':'Status: ok',stderr:''};};
 await ensureUsbLink({run,port:4176,phoneUrl:url,serial:'ANDROID123'});
 assert.equal(commands.filter(args=>args.includes('start')).length,1);assert.ok(commands.at(-1).includes(`'${url}'`));
 commands.length=0;await ensureUsbLink({run,port:4176,phoneUrl:url,serial:'ANDROID123',opened:true});assert.equal(commands.length,1);assert.ok(commands[0].includes('--list'));
});

test('reabre o controle quando o encaminhamento USB desaparece',async()=>{
 const commands=[],url='http://127.0.0.1:4176/controle?chave='+'a'.repeat(24);
 await ensureUsbLink({port:4176,phoneUrl:url,serial:'ANDROID123',opened:true,run:async args=>{commands.push(args);return {stdout:'',stderr:''};}});
 assert.ok(commands.some(args=>args.includes('start')));assert.ok(commands.some(args=>args.includes('reverse')&&!args.includes('--list')));
});

test('usa navegador padrão se o Chrome não estiver disponível, inclusive erro com exit code zero',async()=>{
 const commands=[],url='http://127.0.0.1:4176/controle?chave='+'a'.repeat(24);
 await prepareUsbLink({port:4176,phoneUrl:url,serial:'ANDROID123',run:async args=>{commands.push(args);return {stdout:args.includes('com.android.chrome')?'Error: Activity not started, unable to resolve Intent':'Status: ok',stderr:''};}});
 assert.equal(commands.filter(args=>args.includes('start')).length,2);assert.equal(commands.at(-1).includes('-p'),false);
});

test('falha ao abrir pode ser tentada novamente sem perder a seleção do aparelho',async()=>{
 const url='http://127.0.0.1:4176/controle?chave='+'a'.repeat(24);
 await assert.rejects(ensureUsbLink({port:4176,phoneUrl:url,serial:'ANDROID123',run:async args=>({stdout:args.includes('start')?'Error: permission denied':'',stderr:''})}),error=>error.usbSerial==='ANDROID123');
 let launches=0;await ensureUsbLink({port:4176,phoneUrl:url,serial:'ANDROID123',run:async args=>{if(args.includes('start'))launches++;return {stdout:'',stderr:''};}});assert.equal(launches,1);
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
