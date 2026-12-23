import './controller.css';
import './layout.css';
import {BUTTON,type ButtonName,type ControllerCommand,type GameState,type RemoteFrame} from './protocol.ts';
import {TouchButtons} from './touch-buttons.ts';

const root=document.querySelector<HTMLElement>('#controller')!;
root.innerHTML=`
 <header class="pad-header"><span class="pad-brand">CLÁSICO <i>/</i> FIVE</span><span id="pad-context">CONTROLE</span><button id="pad-pause" aria-label="Pausar partida">Ⅱ</button></header>
 <section class="pad-shoulders"><span id="pad-player">Conectando…</span></section>
 <section class="pad-deck"><div class="pad-stick-area"><div id="pad-stick" role="application" aria-label="Joystick de movimentação"><div class="pad-stick-axis horizontal"></div><div class="pad-stick-axis vertical"></div><div class="pad-stick-limit"></div><div id="pad-knob"></div></div><span class="pad-stick-caption">MOVIMENTAÇÃO</span></div>
 <div class="pad-action-zone"><div class="pad-buttons"><button class="pad-action pad-y" data-control="y"><b>Y</b><span id="label-y">Profundidade</span><i></i></button><button class="pad-action pad-x" data-control="x"><b>X</b><span id="label-x">Passe alto</span><i></i></button><button class="pad-action pad-b" data-control="b"><b>B</b><span id="label-b">Chute</span><i></i></button><button class="pad-action pad-a" data-control="a"><b>A</b><span id="label-a">Passe</span><i></i></button></div><button id="pad-run" class="pad-run" data-control="run" aria-label="Segure para correr" aria-pressed="false"><b>↗</b><span>CORRER</span><small>SEGURE</small></button></div></section>
 <footer class="pad-footer"><span id="pad-status"><i></i> Conectando…</span><span id="pad-hint">A/X/Y: passe pronto · B: toque para chutar</span></footer>
 <section id="pad-menu" class="pad-menu"><div></div></section>
 <section id="pad-rotate"><div class="rotate-icon">▯</div><strong>Vire o celular</strong><p>Use o controle na horizontal.</p></section>`;

const token=new URLSearchParams(location.search).get('chave'),stick=document.querySelector<HTMLElement>('#pad-stick')!,knob=document.querySelector<HTMLElement>('#pad-knob')!,menu=document.querySelector<HTMLElement>('#pad-menu')!,status=document.querySelector<HTMLElement>('#pad-status')!;
const actionButtons=new Map<number,HTMLButtonElement>();root.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button=>actionButtons.set(BUTTON[button.dataset.control as ButtonName],button));
let socket:WebSocket|null=null,state:GameState|null=null,paired=false,hostConnected=false,sequence=0,x=0,z=0,joyPointer:number|null=null,lastSent=0,dirty=true,background=false,menuKey='',portrait=innerHeight>innerWidth;
let retry:ReturnType<typeof setTimeout>|null=null,retryDelay=500;
let connectionError:''|'expired'|'busy'|'unreachable'='';
const touches=new TouchButtons();
const canControl=()=>paired&&hostConnected&&!!state&&state.screen==='play'&&!state.paused&&['live','restart'].includes(state.phase)&&!portrait;
// A sempre chega ao PC: a posse real decide passe/troca, sem esperar o contexto móvel de 100 ms.
const canPress=(bit:number)=>canControl()&&!(state?.attacking&&state.restartKind==='SAÍDA DE BOLA'&&(bit===BUTTON.b||bit===BUTTON.x||bit===BUTTON.y));
function send(message:unknown){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message));}
function sendFrame(released?:RemoteFrame['released'],cancelled=false,cancelledButtons=0){
 if(socket?.readyState!==WebSocket.OPEN)return;if(socket.bufferedAmount>8192){socket.close();return;}
 send({type:'input',seq:sequence++,x:Math.round(x*1000)/1000,z:Math.round(z*1000)/1000,buttons:touches.mask,released,cancelled,cancelledButtons:cancelledButtons||undefined});lastSent=performance.now();dirty=false;
}
function resetControls(suspend=false){
 x=z=0;joyPointer=null;touches.reset();knob.style.transform='translate(-50%, -50%)';
 for(const button of actionButtons.values()){button.classList.remove('is-down');button.style.setProperty('--charge','0%');}
 document.querySelector('#pad-run')!.setAttribute('aria-pressed','false');sendFrame(undefined,true);if(suspend)send({type:'suspend'});
}
function command(value:ControllerCommand){resetControls();send({type:'command',command:value});}
async function immersive(){
 try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();}catch{}
 try{await (screen.orientation as ScreenOrientation&{lock?:(value:string)=>Promise<void>}).lock?.('landscape');}catch{}
}
function updateMenu(){
 const key=!token?'no-token':connectionError||(!paired?'connecting':!hostConnected?'no-host':!state?'sync':state.screen==='play'?(state.paused?'paused':['live','restart'].includes(state.phase)?'playing':state.phase):state.screen==='end'?`end:${state.homeScore}:${state.awayScore}`:state.screen);
 if(key===menuKey)return;menuKey=key;const content=menu.firstElementChild as HTMLElement;menu.hidden=key==='playing';if(menu.hidden)return;
 if(key==='no-token')content.innerHTML='<small>CLÁSICO / FIVE</small><h1>Abra o QR Code do jogo.</h1><p>No computador, inicie a versão com controle pelo celular.</p>';
 else if(key==='connecting')content.innerHTML='<small>CONTROLE NO CELULAR</small><h1>Conectando…</h1><p>Mantenha o celular e o computador na mesma rede.</p>';
 else if(key==='expired')content.innerHTML='<small>CONEXÃO ENCERRADA</small><h1>Este link expirou.</h1><p>Escaneie o QR Code atual do jogo no computador.</p>';
 else if(key==='busy')content.innerHTML='<small>CONTROLE EM USO</small><h1>Outro controle está conectado.</h1><p>Feche outras abas do controle, inclusive no leitor de QR Code.</p><button class="pad-primary" id="pad-retry">Tentar novamente</button>';
 else if(key==='unreachable')content.innerHTML='<small>CONEXÃO INTERROMPIDA</small><h1>Não consegui conectar ao PC.</h1><p>Reabra o jogo e escaneie o QR atual. Se a rede bloquear, use o modo USB.</p><button class="pad-primary" id="pad-retry">Tentar novamente</button>';
 else if(key==='no-host')content.innerHTML='<small>CELULAR CONECTADO</small><h1>Abra o jogo no computador.</h1><p>Use o endereço exibido no terminal do conector.</p>';
 else if(key==='sync')content.innerHTML='<h1>Preparando controle…</h1>';
 else if(key==='home')content.innerHTML='<small>CONTROLE CONECTADO</small><h1>Vamos ao clássico.</h1><button data-command="start" class="pad-primary">Começar <span>↗</span></button>';
 else if(key==='select')content.innerHTML='<small>ESCOLHA SEU LADO</small><h1>Defenda suas cores.</h1><div class="pad-menu-row"><button data-command="real" class="pad-primary">Real Madrid</button><button data-command="barcelona" class="pad-secondary">Barcelona</button></div>';
 else if(key==='paused')content.innerHTML='<small>CLÁSICO / FIVE</small><h1>Partida pausada.</h1><div class="pad-menu-row"><button data-command="resume" class="pad-primary">Continuar</button><button data-command="exit" class="pad-secondary">Sair da partida</button></div>';
 else if(key.startsWith('end:'))content.innerHTML=`<small>APITO FINAL</small><h1>RMA ${state!.homeScore} : ${state!.awayScore} BAR</h1><div class="pad-menu-row"><button data-command="again" class="pad-primary">Jogar novamente</button><button data-command="exit" class="pad-secondary">Voltar ao início</button></div>`;
 else if(key==='replay')content.innerHTML='<small>CLÁSICO / FIVE</small><h1>Replay</h1><button data-command="skip-replay" class="pad-primary">Pular replay ↗</button>';
 else content.innerHTML=`<small>CLÁSICO / FIVE</small><h1>${key==='replay'?'Replay':key==='celebration'?'GOOOL!':'Saída de bola'}</h1><p>Prepare-se para a próxima jogada.</p>`;
 content.querySelectorAll<HTMLButtonElement>('[data-command]').forEach(button=>button.onclick=()=>{void immersive();command(button.dataset.command as ControllerCommand);});
 content.querySelector<HTMLButtonElement>('#pad-retry')?.addEventListener('click',()=>{connectionError='';if(retry){clearTimeout(retry);retry=null;}socket?.close();socket=null;updateMenu();connect();});
}
function updateState(next:GameState){
 const active=canControl(),previousScreen=state?.screen,previousPause=state?.paused;state=next;
 if((active&&!canControl())||previousScreen!==state.screen||previousPause!==state.paused)resetControls();
 const hands=!!state.keeperHands,keeperSeconds=Math.ceil(state.keeperSeconds??0);
 document.querySelector('#pad-context')!.textContent=state.screen==='play'?(keeperSeconds>0?`${hands?'REPOR':'GOLEIRO ADV.'} · ${keeperSeconds}s`:state.attacking?'ATAQUE':'DEFESA'):'CONTROLE';
 document.querySelector('#pad-player')!.textContent=state.player||(state.screen==='select'?'Escolha seu time':'');
 const kickoff=state.attacking&&state.restartKind==='SAÍDA DE BOLA',corner=state.attacking&&state.restartKind==='ESCANTEIO',switching=state.canSwitch??(state.phase==='live'&&!state.attacking);
 const labels=hands?{a:'Passe',b:'Chute',x:'Lançamento',y:'Conduzir'}:state.attacking?kickoff?{a:'Saída',b:'Após a saída',x:'Após a saída',y:'Após a saída'}:{a:switching?'Trocar':'Passe',b:'Chute',x:'Passe alto',y:'Profundidade'}:{a:switching?'Trocar':'Sem ação',b:'Desarme',x:'Carrinho',y:'Só no ataque'};
 for(const name of ['a','b','x','y'] as const)document.querySelector('#label-'+name)!.textContent=labels[name];
 document.querySelector('.pad-a')!.classList.toggle('is-muted',!state.attacking&&!switching);document.querySelector('.pad-y')!.classList.toggle('is-muted',!state.attacking||kickoff);for(const name of ['b','x'])document.querySelector('.pad-'+name)!.classList.toggle('is-muted',kickoff);root.classList.toggle('pad-disabled',!canControl());
 document.querySelector('#pad-hint')!.textContent=hands?'Y: conduzir · A: passe · X: lançamento · B: chute':kickoff?'A: toque obrigatório para fixo ou alas':corner?'ESCANTEIO · A/B/X/Y: cobre a bola parada':switching?'A: trocar por proximidade · toque novamente para avançar':state.attacking?'A/X/Y: passe pronto · B: toque para chutar':'A: trocar · B: desarme · X: carrinho';
 updateMenu();
}
function connect(){
 if(!token||background||connectionError==='expired')return;if(socket&&socket.readyState<2)return;
 const scheme=location.protocol==='https:'?'wss':'ws',next=new WebSocket(`${scheme}://${location.host}/control-socket?role=controller&key=${encodeURIComponent(token)}`);socket=next;
 const timeout=setTimeout(()=>{if(socket===next&&!paired&&!background){connectionError='unreachable';updateMenu();next.close();}},5000);
 next.onopen=()=>{if(socket!==next)return;sequence=0;retryDelay=500;sendFrame(undefined,true);};
 next.onmessage=event=>{
  if(socket!==next)return;let message;try{message=JSON.parse(String(event.data));}catch{return;}
  if(message.type==='paired'){clearTimeout(timeout);connectionError='';paired=true;hostConnected=!!message.hostConnected;status.innerHTML='<i></i> Conectado';status.classList.add('connected');resetControls();}
  else if(message.type==='host-status'){hostConnected=!!message.connected;if(!hostConnected){state=null;resetControls();}}
  else if(message.type==='game-state')updateState(message.state as GameState);
  updateMenu();
 };
 next.onclose=()=>{clearTimeout(timeout);if(socket!==next)return;paired=hostConnected=false;state=null;resetControls();status.innerHTML='<i></i> Reconectando…';status.classList.remove('connected');updateMenu();if(!background){void diagnose(next);if(!retry){retry=setTimeout(()=>{retry=null;connect();},retryDelay);retryDelay=Math.min(3000,retryDelay*1.6);}}};
 next.onerror=()=>{};
}
async function diagnose(closed:WebSocket){
 try{
  const response=await fetch('/api/controller-check?key='+encodeURIComponent(token??''),{cache:'no-store',signal:AbortSignal.timeout(2500)}),info=await response.json();
  if(socket!==closed||paired)return;connectionError=response.status===410?'expired':info.controllerConnected?'busy':'unreachable';
 }catch{if(socket!==closed||paired)return;connectionError='unreachable';}
 updateMenu();
}

function moveStick(event:PointerEvent){
 const rect=stick.getBoundingClientRect(),radius=rect.width*.38,dx=event.clientX-rect.left-rect.width/2,dz=event.clientY-rect.top-rect.height/2,magnitude=Math.hypot(dx,dz),limit=Math.min(1,radius/(magnitude||1));
 knob.style.transform=`translate(calc(-50% + ${dx*limit}px), calc(-50% + ${dz*limit}px))`;
 const amount=Math.min(1,magnitude/radius),output=amount<.12?0:(amount-.12)/.88;x=dx/(magnitude||1)*output;z=dz/(magnitude||1)*output;dirty=true;
}
stick.addEventListener('pointerdown',event=>{if(!canControl()||joyPointer!==null)return;event.preventDefault();joyPointer=event.pointerId;stick.setPointerCapture(event.pointerId);moveStick(event);sendFrame();});
stick.addEventListener('pointermove',event=>{if(event.pointerId===joyPointer){event.preventDefault();moveStick(event);}});
function releaseStick(event:PointerEvent){if(event.pointerId!==joyPointer)return;joyPointer=null;x=z=0;knob.style.transform='translate(-50%, -50%)';sendFrame();}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);stick.addEventListener('lostpointercapture',releaseStick);

function releaseButton(event:PointerEvent,cancelled=false){
 const held=touches.release(event.pointerId,performance.now(),cancelled);if(!held)return;
 const button=actionButtons.get(held.button)!;button.classList.remove('is-down');button.style.setProperty('--charge','0%');
 if(held.button===BUTTON.run)button.setAttribute('aria-pressed','false');
 sendFrame(!cancelled&&held.button===BUTTON.b?{button:held.button,duration:held.duration}:undefined,false,cancelled?held.button:0);
}

for(const [bit,button] of actionButtons){
 button.addEventListener('pointerdown',event=>{
  if(!canPress(bit)||!touches.press(event.pointerId,bit,performance.now()))return;event.preventDefault();button.classList.add('is-down');if(bit===BUTTON.run)button.setAttribute('aria-pressed','true');button.setPointerCapture(event.pointerId);sendFrame();
 });
 button.addEventListener('pointerup',event=>releaseButton(event));
 button.addEventListener('pointercancel',event=>releaseButton(event,true));
 button.addEventListener('lostpointercapture',event=>releaseButton(event,true));
 // Ativação pelo teclado/leitor de tela também aceita click, sem duplicar o toque físico.
 button.addEventListener('click',event=>{
  if(bit===BUTTON.run||bit===BUTTON.switch||event.detail!==0||!canPress(bit))return;
  if(!touches.press(-bit,bit,performance.now()))return;sendFrame();const released=touches.release(-bit,performance.now());sendFrame(bit===BUTTON.b?{button:bit,duration:released!.duration}:undefined);
 });
}
root.addEventListener('touchmove',event=>{if(canControl())event.preventDefault();},{passive:false});
document.querySelector<HTMLButtonElement>('#pad-pause')!.onclick=()=>{if(state?.screen==='play')command(state.paused?'resume':'pause');};
function suspend(){background=true;resetControls(true);if(retry){clearTimeout(retry);retry=null;}}
window.addEventListener('blur',suspend);window.addEventListener('pagehide',()=>{suspend();socket?.close();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else{background=false;if(!socket||socket.readyState>=2)connect();else sendFrame(undefined,true);}});
window.addEventListener('focus',()=>{background=false;if(!socket||socket.readyState>=2)connect();});
window.addEventListener('pageshow',()=>{background=false;connect();});
function orientation(){const next=innerHeight>innerWidth;if(next!==portrait){portrait=next;resetControls(portrait&&state?.screen==='play');}document.querySelector<HTMLElement>('#pad-rotate')!.hidden=!portrait;root.classList.toggle('pad-disabled',!canControl());}
window.addEventListener('resize',orientation);window.addEventListener('contextmenu',event=>event.preventDefault());window.addEventListener('dragstart',event=>event.preventDefault());
function tick(now:number){
 if(!background&&socket?.readyState===WebSocket.OPEN&&((dirty&&now-lastSent>=1000/30)||now-lastSent>=100))sendFrame();
 for(const [bit,start] of touches.pressedAt){if(bit===BUTTON.b&&state?.attacking)actionButtons.get(bit)!.style.setProperty('--charge',Math.min(100,(now-start)/state.maxChargeMs*100)+'%');}
 requestAnimationFrame(tick);
}
orientation();updateMenu();connect();requestAnimationFrame(tick);
