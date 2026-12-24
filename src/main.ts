import './style.css';
import {CONFIG as C,TEAMS,type TeamId} from './config.ts';
import {Match} from './game/match.ts';
import {Input} from './input.ts';
import {StadiumAudio} from './audio.ts';
import {GameRenderer} from './render/renderer.ts';
import {preloadAthletes} from './render/athlete-assets.ts';
import {Interface} from './ui.ts';
import type {PhoneHost} from './controller/host.ts';
import type {ControllerCommand,GameState,RemoteFrame} from './controller/protocol.ts';

const app=document.querySelector<HTMLElement>('#app')!,ui=new Interface(app),inputs=[new Input(),new Input()],audio=new StadiumAudio();
inputs[1].keyboardEnabled=false;
let renderer:GameRenderer,match:Match|null=null,screen:'home'|'select'|'play'|'end'='home',last=performance.now(),accumulator=0,hudElapsed=1,lastTeam:TeamId=0,connected=[false,false];
let phoneHost:PhoneHost|null=null;
let playerCount:1|2=1;
try{app.insertAdjacentHTML('beforeend','<div id="asset-loading" role="status">Preparando jogadores…</div>');await preloadAthletes();document.getElementById('asset-loading')?.remove();renderer=new GameRenderer(app);ui.home();}catch(error){document.getElementById('asset-loading')?.remove();console.error(error);ui.error('Não foi possível carregar os jogadores ou iniciar o WebGL. Atualize a página. '+String(error));throw error;}
function teamForSeat(seat:number):TeamId{return (seat===0?match?.human??lastTeam:((1-(match?.human??lastTeam)) as TeamId));}
function inputForSeat(seat:number){return inputs[seat];}
function configureInput(input:Input,seat:number){
 input.onPause=pause;input.onSkipReplay=skipReplay;input.isAttacking=()=>{if(!match)return true;const team=teamForSeat(seat);return match.attackingFor(team)||match.restart?.team===team||match.penaltyRoleFor(team)==='shooter';};
 input.hasPossession=()=>!!match&&match.ball.owner===match.controlledFor(teamForSeat(seat)).id;
 input.canSwitch=()=>!!match&&match.canSwitchFor(teamForSeat(seat));input.isPenaltyKeeper=()=>!!match&&match.penaltyRoleFor(teamForSeat(seat))==='keeper';input.isPenaltyShooter=()=>!!match&&match.penaltyRoleFor(teamForSeat(seat))==='shooter';
 input.facing=()=>match?.controlledFor(teamForSeat(seat)).angle??0;input.screenToPitch=(x,z)=>renderer.camera.screenToPitch(x,z,match?.controlledFor(teamForSeat(seat))??renderer.camera.look);input.controlledPlayer=()=>match?.controlledFor(teamForSeat(seat)).id??-1;
 input.canDuel=()=>!!match&&match.phase==='live'&&!match.paused&&match.ball.heldBy===null;input.isGameplayActive=()=>screen==='play'&&!!match&&!match.paused&&['live','restart','kickoff','shootout'].includes(match.phase);
 input.onSwitchPlayer=()=>{if(match&&screen==='play'&&match.canSwitchFor(teamForSeat(seat))){match.switchPlayer(undefined,teamForSeat(seat));hudElapsed=1;}};
}
configureInput(inputs[0],0);configureInput(inputs[1],1);
function begin(team:TeamId){if(playerCount===2&&!connected.every(Boolean))return;lastTeam=team;match=new Match(team,playerCount===2);accumulator=0;hudElapsed=1;inputs.forEach((input,seat)=>{input.clear();input.enabled=seat===0||playerCount===2;});screen='play';ui.playing();audio.pause(false);audio.enter();}
function pause(){if(!match||screen!=='play'||(match.twoPlayer&&match.paused&&!connected.every(Boolean)))return;match.paused=!match.paused;match.cancelQueuedKick();inputs.forEach(input=>input.clear());accumulator=0;audio.pause(match.paused);if(match.paused)ui.pause(match,!match.twoPlayer||connected.every(Boolean));else ui.resume();}
function disconnectSeat(seat:0|1){connected[seat]=false;inputs[seat].remote.disconnect();if(match?.twoPlayer&&!match.paused&&screen==='play')pause();if(match?.twoPlayer&&match.paused)ui.setResumeAvailable(connected.every(Boolean));if(screen==='select')ui.setSelectionReady(playerCount,connected.every(Boolean));}
function home(){match=null;playerCount=1;inputs.forEach(input=>{input.clear();input.enabled=false;});screen='home';ui.home();audio.pause(false);audio.stop();}
function skipReplay(){if(screen!=='play'||!match?.skipReplay())return false;inputs.forEach(input=>input.clear());accumulator=0;hudElapsed=1;return true;}
function beginTraining(mode:'shoot'|'keep'|'alternate'){playerCount=1;match=new Match(lastTeam);match.startPenaltyTraining(mode);accumulator=0;hudElapsed=1;inputs.forEach((input,seat)=>{input.clear();input.enabled=seat===0;});screen='play';ui.playing();audio.pause(false);audio.enter();}
ui.onStart=(players:1|2=1)=>{playerCount=players;void audio.start();screen='select';ui.selection(playerCount,connected.every(Boolean));};ui.onTraining=()=>ui.training();ui.onTrainingMode=mode=>{void audio.start();beginTraining(mode);};ui.onTeam=begin;ui.onPause=pause;ui.onResume=()=>{if(match?.paused&&(!match.twoPlayer||connected.every(Boolean)))pause();};ui.onExit=home;ui.onAgain=()=>begin(lastTeam);inputs.forEach(input=>{input.onPause=pause;input.onSkipReplay=skipReplay;});
function gameState(seat:0|1):GameState{
 const team=teamForSeat(seat),p=match?.controlledFor(team),data=p?TEAMS[p.team].players[p.slot]:null,attacking=!!match&&(match.attackingFor(team)||match.restart?.team===team||match.penaltyRoleFor(team)==='shooter');
 return {screen,playerCount,paused:!!match?.paused,attacking,phase:match?.phase??'',player:data?.short??'',club:TEAMS[team].short,homeScore:match?.score[0]??0,awayScore:match?.score[1]??0,remaining:match?.remaining??C.match.halfDuration,half:match?.half??1,maxChargeMs:C.action.maxCharge*1000,canSwitch:match?.canSwitchFor(team)??false,restartKind:match?.restart?.kind??'',penaltyRole:match?.penaltyRoleFor(team)??undefined,keeperHands:!!match&&match.keeperHolding?.team===team,keeperSeconds:match?.keeperHoldRemaining??0,controlledId:p?.id??-1,hasPossession:!!match&&match.ball.owner===p?.id,duelAllowed:!!match&&match.phase==='live'&&!match.paused&&match.ball.heldBy===null,twoPlayer:match?.twoPlayer??playerCount===2,connectedPlayers:connected.filter(Boolean).length,canResume:!match?.twoPlayer||connected.every(Boolean)};
}
void import('./controller/host.ts').then(({PhoneHost})=>{
 phoneHost=new PhoneHost({getState:(seat)=>gameState(seat),onInput:(frame:RemoteFrame)=>{const seat=frame.seat===1?1:0;if(seat===0||match?.twoPlayer)inputs[seat].acceptRemote(frame);},onStatus:players=>{connected=[!!players[0],!!players[1]];if(match?.twoPlayer&&match.paused)ui.setResumeAvailable(connected.every(Boolean));if(screen==='select')ui.setSelectionReady(playerCount,connected.every(Boolean));},onDisconnect:disconnectSeat,onEnableAudio:()=>{void audio.start();},onCommand:(command:ControllerCommand,seat:0|1)=>{
  if(seat===1&&!match?.twoPlayer)return;
  if((command==='start'||command==='single-player'||command==='two-player')&&screen==='home'&&seat===0)ui.onStart(command==='two-player'?2:1);else if(command==='real'&&screen==='select'&&seat===0)begin(0);else if(command==='barcelona'&&screen==='select'&&seat===0)begin(1);else if(command==='pause'&&match&&!match.paused&&screen==='play')pause();else if(command==='resume'&&match?.paused&&screen==='play'&&(!match.twoPlayer||connected.every(Boolean)))pause();else if(command==='exit')home();else if(command==='again'&&screen==='end')begin(lastTeam);else if(command==='skip-replay')skipReplay();
 }});
});
window.addEventListener('blur',()=>{if(match&&!match.paused&&screen==='play')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&match&&!match.paused&&screen==='play')pause();});
function loop(now:number){
 const dt=Math.min((now-last)/1000,.15);last=now;phoneHost?.tick(now);
 if(match&&screen==='play'&&!match.paused){accumulator+=dt;let command=accumulator>=C.match.step?inputs[0].sample():{x:0,z:0,sprint:false},command2=accumulator>=C.match.step?inputs[1].sample():{x:0,z:0,sprint:false};while(accumulator>=C.match.step){match.step(C.match.step,command,command2);command={...command,action:undefined,skill:undefined,switchPlayer:false};command2={...command2,action:undefined,skill:undefined,switchPlayer:false};accumulator-=C.match.step;}
  for(const e of match.drainEvents())audio.event(e);if(match.phase==='ended'){screen='end';inputs.forEach(input=>input.enabled=false);ui.end(match);audio.stop();}}
 if(match&&screen==='play'&&!match.paused){hudElapsed+=dt;if(hudElapsed>=1/30){ui.update(match,inputs[0]);hudElapsed%=1/30;}}
 const pointing=inputs[0].charge&&inputs[0].charge.action!=='shot'&&match?.ball.owner===match?.selected?match?.pointedReceiver?.id??null:null;renderer.render(match,dt,screen==='home'||screen==='select',pointing);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if(import.meta.env.DEV||new URLSearchParams(location.search).has('perf'))Object.defineProperty(window,'__classico',{get:()=>({match,renderer,input:inputs[0],inputs,begin,home})});
