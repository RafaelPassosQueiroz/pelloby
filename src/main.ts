import './style.css';
import {CONFIG as C,TEAMS,type TeamId} from './config.ts';
import {Match} from './game/match.ts';
import {Input} from './input.ts';
import {StadiumAudio} from './audio.ts';
import {GameRenderer} from './render/renderer.ts';
import {Interface} from './ui.ts';
import type {PhoneHost} from './controller/host.ts';
import type {ControllerCommand,GameState} from './controller/protocol.ts';

const app=document.querySelector<HTMLElement>('#app')!;
const ui=new Interface(app),input=new Input(),audio=new StadiumAudio();
let renderer:GameRenderer,match:Match|null=null,screen:'home'|'select'|'play'|'end'='home',last=performance.now(),accumulator=0,hudElapsed=1,lastTeam:TeamId=0;
let phoneHost:PhoneHost|null=null;
try{renderer=new GameRenderer(app);ui.home();}catch(error){console.error(error);ui.error('Este jogo precisa de WebGL 2 com aceleração gráfica. Abra em um navegador atualizado. '+String(error));throw error;}
function begin(team:TeamId){lastTeam=team;match=new Match(team);accumulator=0;hudElapsed=1;input.clear();input.enabled=true;screen='play';ui.playing();audio.pause(false);audio.enter();}
function pause(){if(!match||screen!=='play')return;match.paused=!match.paused;match.cancelQueuedKick();input.clear();accumulator=0;audio.pause(match.paused);if(match.paused)ui.pause(match);else ui.resume();}
function home(){match=null;input.clear();input.enabled=false;screen='home';ui.home();audio.pause(false);audio.stop();}
function skipReplay(){if(screen!=='play'||!match?.skipReplay())return false;input.clear();accumulator=0;hudElapsed=1;return true;}
ui.onStart=()=>{void audio.start();screen='select';ui.selection();};ui.onTeam=begin;ui.onPause=pause;ui.onResume=()=>{if(match?.paused)pause();};ui.onExit=home;ui.onAgain=()=>begin(lastTeam);input.onPause=pause;
ui.onSkipReplay=skipReplay;input.onSkipReplay=skipReplay;
input.isAttacking=()=>!!match&&match.attackingPlay;
input.hasPossession=()=>!!match&&match.ball.owner===match.selected;
input.canSwitch=()=>!!match&&match.canSwitch;
input.facing=()=>match?.controlled.angle??0;
input.screenToPitch=(x,z)=>renderer.camera.screenToPitch(x,z,match?.controlled??renderer.camera.look);
input.controlledPlayer=()=>match?.selected??-1;
input.canDuel=()=>!!match&&match.phase==='live'&&!match.paused&&match.ball.heldBy===null;
input.onSwitchPlayer=()=>{if(match&&screen==='play'&&match.canSwitch){match.switchPlayer();hudElapsed=1;}};
input.isGameplayActive=()=>screen==='play'&&!!match&&!match.paused&&['live','restart','kickoff'].includes(match.phase);
if(new URLSearchParams(location.search).get('controle')==='1')void import('./controller/host.ts').then(({PhoneHost})=>{
 phoneHost=new PhoneHost({
  getState:():GameState=>({screen,paused:!!match?.paused,attacking:input.isAttacking(),phase:match?.phase??'',player:match?TEAMS[match.controlled.team].players[match.controlled.slot].short:'',club:match?TEAMS[match.human].short:'',homeScore:match?.score[0]??0,awayScore:match?.score[1]??0,remaining:match?.remaining??300,maxChargeMs:C.action.maxCharge*1000,canSwitch:match?.canSwitch??false,restartKind:match?.restart?.kind??'',keeperHands:!!match&&match.keeperHolding?.team===match.human,keeperSeconds:match?.keeperHoldRemaining??0,controlledId:match?.selected??-1,hasPossession:input.hasPossession(),duelAllowed:input.canDuel()}),
  onInput:frame=>input.acceptRemote(frame),
  onDisconnect:()=>{input.remote.disconnect();if(match&&!match.paused&&screen==='play')pause();},
  onEnableAudio:()=>{void audio.start();},
  onCommand:(command:ControllerCommand)=>{
   if(command==='start'&&screen==='home')ui.onStart();
   else if(command==='real'&&screen==='select')begin(0);
   else if(command==='barcelona'&&screen==='select')begin(1);
   else if(command==='pause'&&match&&!match.paused&&screen==='play')pause();
   else if(command==='resume'&&match?.paused&&screen==='play')pause();
   else if(command==='exit')home();
   else if(command==='again'&&screen==='end')begin(lastTeam);
   else if(command==='skip-replay')skipReplay();
  }
 });
});
window.addEventListener('blur',()=>{if(match&&!match.paused&&screen==='play')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&match&&!match.paused&&screen==='play')pause();});
function loop(now:number){
 const dt=Math.min((now-last)/1000,.15);last=now;
 phoneHost?.tick(now);
 if(match&&screen==='play'&&!match.paused){accumulator+=dt;let command=accumulator>=C.match.step?input.sample():{x:0,z:0,sprint:false};while(accumulator>=C.match.step){match.step(C.match.step,command);command={...command,action:undefined,skill:undefined,switchPlayer:false};accumulator-=C.match.step;}
  for(const e of match.drainEvents())audio.event(e);
  if(match.phase==='ended'){screen='end';input.enabled=false;ui.end(match);audio.stop();}
 }
 if(match&&screen==='play'&&!match.paused){hudElapsed+=dt;if(hudElapsed>=1/30){ui.update(match,input);hudElapsed%=1/30;}}
 const pointing=input.charge&&input.charge.action!=='shot'&&match?.ball.owner===match?.selected?match?.pointedReceiver?.id??null:null;
 renderer.render(match,dt,screen==='home'||screen==='select',pointing);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// Diagnóstico local, somente no modo de desenvolvimento; não participa da versão distribuída.
if(import.meta.env.DEV)Object.defineProperty(window,'__classico',{get:()=>({match,renderer,input,begin,home})});
