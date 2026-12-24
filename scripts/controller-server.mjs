import http from 'node:http';
import {networkInterfaces} from 'node:os';
import {randomBytes} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {WebSocket,WebSocketServer} from 'ws';
import QRCode from 'qrcode';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));
const COMMANDS=new Set(['start','single-player','two-player','real','barcelona','pause','resume','exit','again','skip-replay']);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2'};
const loopback=address=>address==='127.0.0.1'||address==='::1'||address==='::ffff:127.0.0.1';
const localBrowserOrigin=value=>{try{const url=new URL(value);return url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);}catch{return false;}};
function localAddresses(){
 const items=[];for(const [name,list] of Object.entries(networkInterfaces()))for(const address of list??[]){if(address.family!=='IPv4'||address.internal||address.address.startsWith('169.254.'))continue;items.push({name,address:address.address,virtual:/vEthernet|virtual|vmware|wsl|loopback|tailscale|vpn|docker/i.test(name)});}
 return items.sort((a,b)=>Number(a.virtual)-Number(b.virtual)||Number(!/wi-?fi|wlan/i.test(a.name))-Number(!/wi-?fi|wlan/i.test(b.name)));
}
function safeInput(value){
 if(!Number.isSafeInteger(value.seq)||value.seq<0||!Number.isFinite(value.x)||!Number.isFinite(value.z)||Math.abs(value.x)>1.01||Math.abs(value.z)>1.01||!Number.isInteger(value.buttons)||value.buttons<0||value.buttons>255)return null;
 const frame={type:'input',seq:value.seq,x:value.x,z:value.z,buttons:value.buttons};
 if(value.cancelled===true)frame.cancelled=true;
 if(Number.isInteger(value.cancelledButtons)&&value.cancelledButtons>0&&value.cancelledButtons<=255)frame.cancelledButtons=value.cancelledButtons;
 if(value.released&&[1,2,4,8].includes(value.released.button)&&Number.isFinite(value.released.duration))frame.released={button:value.released.button,duration:Math.max(0,Math.min(5000,value.released.duration))};
 if(['touch','cutLeft','cutRight','cutForward','cutBack','stepoverLeft','stepoverRight'].includes(value.skill)&&Number.isInteger(value.skillOwner)&&value.skillOwner>=0&&value.skillOwner<10){frame.skill=value.skill;frame.skillOwner=value.skillOwner;}
 return frame;
}
function safeGameState(value){
 if(!value||!['home','select','play','end'].includes(value.screen))return null;
 const duel={...([1,2].includes(value.playerCount)?{playerCount:value.playerCount}:{}),...(Number.isInteger(value.controlledId)&&value.controlledId>=-1&&value.controlledId<10?{controlledId:value.controlledId}:{}),...(typeof value.hasPossession==='boolean'?{hasPossession:value.hasPossession}:{}),...(typeof value.duelAllowed==='boolean'?{duelAllowed:value.duelAllowed}:{})};
 return {...duel,screen:value.screen,paused:!!value.paused,attacking:!!value.attacking,phase:String(value.phase??'').slice(0,24),player:String(value.player??'').slice(0,48),club:String(value.club??'').slice(0,24),homeScore:Math.max(0,Math.min(999,Number(value.homeScore)||0)),awayScore:Math.max(0,Math.min(999,Number(value.awayScore)||0)),remaining:Math.max(0,Math.min(300,Number(value.remaining)||0)),maxChargeMs:Math.max(100,Math.min(5000,Number(value.maxChargeMs)||850)),...(typeof value.canSwitch==='boolean'?{canSwitch:value.canSwitch}:{}),...(typeof value.restartKind==='string'?{restartKind:value.restartKind.slice(0,30)}:{}),...(['shooter','keeper'].includes(value.penaltyRole)?{penaltyRole:value.penaltyRole}:{}),...(typeof value.keeperHands==='boolean'?{keeperHands:value.keeperHands}:{}),...(Number.isFinite(value.keeperSeconds)?{keeperSeconds:Math.max(0,Math.min(5,value.keeperSeconds))}:{}),...(typeof value.twoPlayer==='boolean'?{twoPlayer:value.twoPlayer}:{}),...(Number.isInteger(value.connectedPlayers)?{connectedPlayers:Math.max(0,Math.min(2,value.connectedPlayers))}:{}),...(typeof value.canResume==='boolean'?{canResume:value.canResume}:{})};
}

/** Ponte local: não contém física, IA, renderização ou dados persistentes. */
export async function startControllerServer({port=4174,host='0.0.0.0',distRoot=path.join(projectRoot,'dist'),addresses=localAddresses,mode='wifi'}={}){
 const controllerKeys=[randomBytes(12).toString('hex'),randomBytes(12).toString('hex')],hostKey=randomBytes(24).toString('hex');
 const seats=Array.from({length:2},()=>({socket:null,lastInput:0,lastSequence:-1,suspended:false}));
 let hostSocket=null,lastGameState=null,actualPort=port;
 const links=()=>(typeof addresses==='function'?addresses():addresses).map(a=>({name:a.name,address:a.address,url:`http://${a.address}:${actualPort}/controle?chave=${controllerKeys[0]}&jogador=1`,players:controllerKeys.map((key,index)=>({seat:index,name:`Jogador ${index+1}`,url:`http://${a.address}:${actualPort}/controle?chave=${key}&jogador=${index+1}`}))}));
 const send=(socket,message)=>{if(socket?.readyState===WebSocket.OPEN){if(socket.bufferedAmount>65536){socket.close(1013,'Canal congestionado');return;}socket.send(JSON.stringify(message));}};
 const status=(seat,connected,reason='')=>send(hostSocket,{type:'controller-status',seat,connected,reason,players:seats.map(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended)});
 const root=path.resolve(distRoot);
 const server=http.createServer(async(req,res)=>{
  try{
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
   const url=new URL(req.url??'/',`http://127.0.0.1:${actualPort}`);res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
   if(url.pathname==='/api/controller-info'){
    if(!loopback(req.socket.remoteAddress)){res.writeHead(403);res.end();return;}
    if(localBrowserOrigin(req.headers.origin)){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');}
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({hostKey,port:actualPort,mode,links:links()}));return;
   }
   if(url.pathname==='/api/controller-check'){
    res.setHeader('Content-Type','application/json');
    const seatIndex=controllerKeys.indexOf(url.searchParams.get('key'));if(seatIndex<0){res.writeHead(410);res.end(JSON.stringify({code:'expired'}));return;}
    const playersConnected=seats.map(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended);res.end(JSON.stringify({hostConnected:hostSocket?.readyState===WebSocket.OPEN,controllerConnected:playersConnected[seatIndex],playersConnected,seat:seatIndex,mode}));return;
   }
   if(url.pathname==='/api/controller-qr'){
    if(!loopback(req.socket.remoteAddress)){res.writeHead(403);res.end();return;}
    if(localBrowserOrigin(req.headers.origin)){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');}
    const address=url.searchParams.get('address'),entries=links(),index=Number(url.searchParams.get('index')??0),seatIndex=Number(url.searchParams.get('seat')??0),entry=address?entries.find(item=>item.address===address):entries[index],qrUrl=entry?.players?.[seatIndex]?.url;if(!entry||!qrUrl){res.writeHead(404);res.end();return;}
    const svg=await QRCode.toString(qrUrl,{type:'svg',width:240,margin:2,errorCorrectionLevel:'M'});res.setHeader('Content-Type','image/svg+xml');res.end(svg);return;
   }
   const pathname=decodeURIComponent(url.pathname),file=pathname==='/'?'/index.html':pathname==='/controle'||pathname==='/controle/'?'/controle.html':pathname;
   const absolute=path.resolve(root,'.'+file);if(absolute!==root&&!absolute.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
   const info=await stat(absolute);if(!info.isFile()){res.writeHead(404);res.end();return;}
   const content=await readFile(absolute);res.setHeader('Content-Type',MIME[path.extname(absolute)]??'application/octet-stream');res.setHeader('Content-Length',content.length);
   if(pathname.startsWith('/assets/'))res.setHeader('Cache-Control','public, max-age=31536000, immutable');
   res.end(req.method==='HEAD'?undefined:content);
  }catch(error){res.writeHead(error?.code==='ENOENT'?404:500);res.end('Recurso indisponível. Execute npm run build para gerar o jogo.');}
 });
 const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
 server.on('upgrade',(req,socket,head)=>{
  let url;try{url=new URL(req.url??'/',`http://127.0.0.1:${actualPort}`);}catch{socket.destroy();return;}
  const role=url.searchParams.get('role'),key=url.searchParams.get('key'),seatIndex=controllerKeys.indexOf(key),seat=seats[seatIndex];
  const valid=url.pathname==='/control-socket'&&((role==='host'&&key===hostKey&&loopback(req.socket.remoteAddress))||(role==='controller'&&seatIndex>=0));
  if(!valid){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
  if(role==='host'&&hostSocket?.readyState===WebSocket.OPEN){socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');return;}
  if(role==='controller'&&seat.socket?.readyState===WebSocket.OPEN){
   if(Date.now()-seat.lastInput<1000){socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n');return;}
   status(seatIndex,false,'replace');seat.socket.terminate();seat.socket=null;
  }
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,role,seatIndex));
 });
 wss.on('connection',(ws,role,seatIndex=-1)=>{
  const seat=seats[seatIndex];
  ws.on('error',()=>{});let messages=0,windowStart=Date.now();
  if(role==='host'){
   hostSocket=ws;seats.forEach((item,index)=>{status(index,item.socket?.readyState===WebSocket.OPEN&&!item.suspended);send(item.socket,{type:'host-status',connected:true});});
  }else{
   seat.socket=ws;seat.lastInput=Date.now();seat.lastSequence=-1;seat.suspended=false;status(seatIndex,true);send(ws,{type:'paired',seat:seatIndex,hostConnected:!!hostSocket,players:seats.map(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended)});if(lastGameState)send(ws,{type:'game-state',state:{...lastGameState[seatIndex],seat:seatIndex,connectedPlayers:seats.filter(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended).length}});
  }
  ws.on('message',data=>{
   if(Date.now()-windowStart>1000){windowStart=Date.now();messages=0;}if(++messages>180){ws.close(1008,'Muitas mensagens');return;}
   let message;try{message=JSON.parse(String(data));}catch{return;}if(!message||typeof message!=='object'||Array.isArray(message))return;
   if(role==='host'&&ws===hostSocket){
    if(message.type==='game-state'){const states=Array.isArray(message.states)?message.states.map(safeGameState):null;if(states?.length===2){lastGameState=states;seats.forEach((item,index)=>send(item.socket,{type:'game-state',state:{...states[index],seat:index,connectedPlayers:seats.filter(s=>s.socket?.readyState===WebSocket.OPEN&&!s.suspended).length}}));}else{const state=safeGameState(message.state);if(state){lastGameState=[state,state];seats.forEach((item,index)=>send(item.socket,{type:'game-state',state:{...state,seat:index,connectedPlayers:seats.filter(s=>s.socket?.readyState===WebSocket.OPEN&&!s.suspended).length}}));}}}
    }else if(role==='controller'&&ws===seat.socket){
    if(message.type==='input'){
      const frame=safeInput(message);if(!frame||frame.seq<=seat.lastSequence)return;seat.lastSequence=frame.seq;seat.lastInput=Date.now();if(seat.suspended){seat.suspended=false;status(seatIndex,true);}frame.seat=seatIndex;send(hostSocket,frame);
     }else if(message.type==='command'&&COMMANDS.has(message.command))send(hostSocket,{type:'command',command:message.command,seat:seatIndex});
     else if(message.type==='suspend'){seat.suspended=true;status(seatIndex,false,'suspend');}
   }
  });
  ws.on('close',()=>{
   if(role==='host'&&hostSocket===ws){hostSocket=null;lastGameState=null;seats.forEach(item=>send(item.socket,{type:'host-status',connected:false}));}
   if(role==='controller'&&seat.socket===ws){seat.socket=null;status(seatIndex,false,'disconnect');}
  });
 });
 const watchdog=setInterval(()=>{seats.forEach((seat,index)=>{if(seat.socket&&!seat.suspended&&Date.now()-seat.lastInput>600){seat.suspended=true;status(index,false,'timeout');}});},150);watchdog.unref();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve();});});actualPort=server.address().port;
 return {server,wss,port:actualPort,hostUrl:`http://127.0.0.1:${actualPort}/?controle=1`,get links(){return links();},get connected(){return seats.some(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended);},get connectedPlayers(){return seats.map(item=>item.socket?.readyState===WebSocket.OPEN&&!item.suspended);},close:async()=>{clearInterval(watchdog);for(const socket of wss.clients)socket.terminate();await new Promise(resolve=>wss.close(resolve));await new Promise(resolve=>server.close(resolve));}};
}

export function openBrowser(url){
 const [command,args]=process.platform==='win32'?['rundll32.exe',['url.dll,FileProtocolHandler',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
 const child=spawn(command,args,{stdio:'ignore',windowsHide:true});child.on('error',()=>process.stdout.write('Abra manualmente o endereço acima no navegador.\n'));
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  if(!existsSync(path.join(projectRoot,'dist','controle.html')))throw new Error('Gere os arquivos primeiro: npm run build');
  const index=process.argv.indexOf('--port'),port=index>=0?Number(process.argv[index+1]):4174;if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Porta inválida.');
  const app=await startControllerServer({port});
  process.stdout.write(`\nCLÁSICO / FIVE — CONTROLE NO CELULAR\n\nNo computador: ${app.hostUrl}\n\nAbra o jogo nesse endereço e escaneie o QR Code com o celular.\nPC e celular precisam estar na mesma rede.\nMantenha este terminal aberto. Ctrl+C encerra.\n`);
  if(!app.links.length)process.stdout.write('\nNenhum endereço de rede foi encontrado. Conecte o computador ao Wi-Fi ou cabo de rede.\n');
  if(process.argv.includes('--open'))openBrowser(app.hostUrl);
  let closing=false;const stop=async()=>{if(closing)return;closing=true;await app.close();process.exit(0);};process.on('SIGINT',stop);process.on('SIGTERM',stop);
 }catch(error){process.stderr.write(`\nNão foi possível iniciar: ${error.code==='EADDRINUSE'?'a porta já está em uso. Feche a janela anterior ou use --port 4175.':error.message}\n`);process.exitCode=1;}
}
