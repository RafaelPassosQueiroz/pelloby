import {CONFIG} from './config.ts';
import type {Action,InputFrame} from './game/types.ts';
import {presetPassPower} from './game/passing.ts';
import {RemoteInput} from './controller/remote-input.ts';
import type {RemoteFrame} from './controller/protocol.ts';
const ACTIONS:Record<string,Action>={KeyK:'pass',KeyJ:'cross',KeyL:'shot',KeyI:'through'};
export class Input {
 keys=new Set<string>();private keyboardCharge:{code:string;start:number;action:Action}|null=null;remote=new RemoteInput();
 pending:{action:Action;power:number}|null=null;switchPending=false;
 onPause=()=>{};onSkipReplay=()=>false;onSwitchPlayer:(()=>void)|null=null;isAttacking=()=>true;hasPossession=()=>true;canSwitch=()=>!this.isAttacking();isGameplayActive=()=>true;enabled=false;
 constructor(){
  this.remote.onSwitchPlayer=()=>this.requestSwitch();
  window.addEventListener('keydown',e=>{
   if(!this.enabled)return;if(['Space','Tab','Escape','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyJ','KeyK','KeyL','KeyI','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
   if(e.repeat)return;
   if((e.code==='Enter'||e.code==='Space')&&this.onSkipReplay()){e.preventDefault();this.clear();return;}
   this.keys.add(e.code);
   if(e.code==='Escape'){this.clear();this.onPause();return;}
   if((e.code==='KeyQ'||(e.code==='KeyK'&&!this.hasPossession()))&&this.canSwitch()){this.requestSwitch();return;}
   if(ACTIONS[e.code]){
    if(this.isAttacking()){
     const action=ACTIONS[e.code],power=presetPassPower(action);
     if(power!==null){this.keyboardCharge=null;if(this.hasPossession())this.pending={action,power};}else if(this.hasPossession())this.keyboardCharge={code:e.code,start:performance.now(),action};
    }
    else if(e.code==='KeyJ'||e.code==='KeyL')this.pending={action:e.code==='KeyJ'?'slide':'tackle',power:0};
   }
  });
  window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(this.keyboardCharge?.code===e.code){this.pending={action:this.keyboardCharge.action,power:Math.min(1,(performance.now()-this.keyboardCharge.start)/(CONFIG.action.maxCharge*1000))};this.keyboardCharge=null;}});
  window.addEventListener('blur',()=>this.clear());
 }
 private requestSwitch(){if(this.onSwitchPlayer)this.onSwitchPlayer();else this.switchPending=true;}
 get charge(){return this.keyboardCharge??this.remote.charge;}
 acceptRemote(frame:RemoteFrame){this.remote.accept(frame,this.enabled&&this.isGameplayActive(),this.isAttacking(),performance.now(),this.hasPossession(),this.canSwitch());}
 get power(){return this.charge?Math.min(1,(performance.now()-this.charge.start)/(CONFIG.action.maxCharge*1000)):0;}
 clear(){this.keys.clear();this.keyboardCharge=null;this.pending=null;this.switchPending=false;this.remote.clear();}
 sample():InputFrame{
  if(!this.hasPossession())this.keyboardCharge=null;
  let x=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),z=Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW'));if(Math.hypot(this.remote.x,this.remote.z)>.01){x=this.remote.x;z=this.remote.z;}const d=Math.hypot(x,z);if(d>1){x/=d;z/=d;}
  const action=this.pending??this.remote.pending;
  const frame:InputFrame={x,z,sprint:this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.remote.sprint,action:action?.action,power:action?.power,switchPlayer:this.switchPending||this.remote.switchPending,charging:!!this.charge};
  this.pending=null;this.switchPending=false;this.remote.pending=null;this.remote.switchPending=false;return frame;
 }
}
