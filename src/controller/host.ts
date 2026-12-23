import type {ControllerCommand,GameState,RemoteFrame} from './protocol.ts';
import './host.css';
interface Hooks {getState:()=>GameState;onInput:(frame:RemoteFrame)=>void;onDisconnect:()=>void;onCommand:(command:ControllerCommand)=>void;onEnableAudio:()=>void;}
interface PairingInfo {hostKey:string;port:number;mode?:'wifi'|'usb';links:{name:string;address:string;url:string}[];}

export class PhoneHost {
 private socket:WebSocket|null=null;private info:PairingInfo|null=null;private connected=false;private lastInput=0;private lastTick=0;private reconnect:ReturnType<typeof setTimeout>|null=null;
 private panel:HTMLElement;private status:HTMLElement;private code:HTMLImageElement;private link:HTMLInputElement;
 private refreshing=false;private lastRefresh=0;private networkSignature='';
 constructor(private hooks:Hooks){
  this.panel=document.createElement('aside');this.panel.className='phone-pairing';this.panel.innerHTML=`<span class="phone-pairing-kicker">CONTROLE NO CELULAR</span><strong>Escaneie e entre no jogo.</strong><img class="phone-pairing-qr" alt="QR Code para abrir o controle no celular"><p>Conecte o celular à mesma rede do computador.</p><select class="phone-pairing-network" aria-label="Rede do computador"></select><input class="phone-pairing-link" aria-label="Endereço do controle" readonly><span class="phone-pairing-status">Preparando conexão…</span><button class="phone-pairing-audio">Ativar áudio do jogo</button>`;
  document.body.append(this.panel);this.status=this.panel.querySelector('.phone-pairing-status')!;this.code=this.panel.querySelector('img')!;this.link=this.panel.querySelector('input')!;
  this.panel.querySelector('button')!.addEventListener('click',()=>{this.hooks.onEnableAudio();this.panel.querySelector('button')!.textContent='Áudio ativado';});
  void this.initialize();
 }
 private async initialize(){
  try{
   await this.refreshNetworks();this.connect();
  }catch{this.code.hidden=true;this.link.hidden=true;this.panel.querySelector('select')!.setAttribute('hidden','');this.status.textContent='Abra esta versão com npm run controller para conectar o celular.';}
 }
 private async refreshNetworks(){
  if(this.refreshing)return;this.refreshing=true;
  try{
   const response=await fetch('/api/controller-info',{cache:'no-store',signal:AbortSignal.timeout(3000)});if(!response.ok)throw new Error();
   const next=await response.json() as PairingInfo,previousKey=this.info?.hostKey;this.info=next;
   if(previousKey&&previousKey!==next.hostKey){this.socket?.close();}
   const signature=JSON.stringify([next.mode,next.links]);if(signature===this.networkSignature)return;this.networkSignature=signature;
   const select=this.panel.querySelector<HTMLSelectElement>('select')!,previousName=select.selectedOptions[0]?.dataset.name;
   select.replaceChildren();next.links.forEach((entry,i)=>{const option=document.createElement('option');option.value=String(i);option.dataset.name=entry.name;option.textContent=`${entry.name} · ${entry.address}`;option.selected=entry.name===previousName;select.append(option);});
   const usb=next.mode==='usb';this.panel.querySelector('.phone-pairing-kicker')!.textContent=usb?'CONTROLE POR USB':'CONTROLE NO CELULAR';
   this.panel.querySelector('strong')!.textContent=usb?'Conecte seu Android pelo cabo.':'Escaneie e entre no jogo.';
   this.panel.querySelector('p')!.textContent=usb?'Ative a depuração USB e autorize este PC no celular. O controle abrirá automaticamente.':'Conecte o celular à mesma rede do computador. O QR acompanha mudanças do endereço de rede.';
   const show=()=>{const entry=this.info!.links[Number(select.value)||0];this.code.hidden=usb||!entry;this.link.hidden=!entry;if(entry){if(!usb)this.code.src='/api/controller-qr?address='+encodeURIComponent(entry.address);this.link.value=entry.url;}};
   select.onchange=show;select.hidden=usb||next.links.length<2;show();
  }finally{this.refreshing=false;}
 }
 private connect(){
  if(!this.info)return;const scheme=location.protocol==='https:'?'wss':'ws',socket=new WebSocket(`${scheme}://${location.host}/control-socket?role=host&key=${this.info.hostKey}`);this.socket=socket;
  socket.onopen=()=>{if(this.socket!==socket)return;this.status.textContent='Aguardando o celular…';this.lastTick=0;};
  socket.onmessage=event=>{
   if(this.socket!==socket)return;let message;try{message=JSON.parse(String(event.data));}catch{return;}
   if(message.type==='input'){
    this.connected=true;this.lastInput=performance.now();this.hooks.onInput(message as RemoteFrame);
   }else if(message.type==='controller-status'){
    if(message.connected){this.connected=true;this.lastInput=performance.now();}
    else this.lost();
   }else if(message.type==='command')this.hooks.onCommand(message.command as ControllerCommand);
  };
  socket.onclose=()=>{if(this.socket!==socket)return;this.lost();this.status.textContent='Reconectando ao conector local…';if(!this.reconnect)this.reconnect=setTimeout(()=>{this.reconnect=null;this.connect();},1000);};
  socket.onerror=()=>{};
 }
 private lost(){const wasConnected=this.connected;this.connected=false;if(wasConnected)this.hooks.onDisconnect();}
 tick(now:number){
  if(!this.info||now-this.lastTick<100)return;this.lastTick=now;let state=this.hooks.getState();
  if(this.connected&&now-this.lastInput>450){this.lost();state=this.hooks.getState();}
  if(this.socket?.readyState===WebSocket.OPEN)this.socket.send(JSON.stringify({type:'game-state',state}));
  this.panel.hidden=state.screen==='play'&&!state.paused;
  if(!this.panel.hidden&&now-this.lastRefresh>2500){this.lastRefresh=now;void this.refreshNetworks().catch(()=>{});}
  this.panel.classList.toggle('phone-pairing-connected',this.connected);
  this.status.textContent=this.connected?'Celular conectado':this.info.mode==='usb'?'Aguardando o Android por USB…':this.info.links.length?'Aguardando o celular…':'Conecte o computador a uma rede Wi-Fi ou por cabo.';
 }
}
