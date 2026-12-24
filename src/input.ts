import {CONFIG} from './config.ts';
import type {Action,Dribble,InputFrame} from './game/types.ts';
import {presetPassPower} from './game/passing.ts';
import {RemoteInput} from './controller/remote-input.ts';
import type {RemoteFrame} from './controller/protocol.ts';
import {directedSkill,screenCutDirection} from './controller/skill-gesture.ts';
const ACTIONS:Record<string,Action>={KeyK:'pass',KeyJ:'cross',KeyL:'shot',KeyI:'through'};
export class Input {
 keys=new Set<string>();private keyboardCharge:{code:string;start:number;action:Action}|null=null;remote=new RemoteInput();
 pending:{action:Action;power:number}|null=null;switchPending=false;
 private skillPending:{kind:Dribble;owner:number}|null=null;
 private keyboardMarking=false;
 facing=()=>0;controlledPlayer=()=>-1;canDuel=()=>true;isPenaltyKeeper=()=>false;isPenaltyShooter=()=>false;
 screenToPitch=(x:number,z:number)=>({x,z});
 onPause=()=>{};onSkipReplay=()=>false;onSwitchPlayer:(()=>void)|null=null;isAttacking=()=>true;hasPossession=()=>true;canSwitch=()=>!this.isAttacking();isGameplayActive=()=>true;enabled=false;keyboardEnabled=true;
 constructor(){
  this.remote.onSwitchPlayer=()=>this.requestSwitch();
  window.addEventListener('keydown',e=>{
   if(!this.enabled||!this.keyboardEnabled)return;if(['Space','Tab','Escape','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyR','KeyJ','KeyK','KeyL','KeyI','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
   if(e.repeat)return;
   if((e.code==='Enter'||e.code==='Space')&&this.onSkipReplay()){e.preventDefault();this.clear();return;}
   if(e.code==='Space'&&this.isPenaltyKeeper()){this.pending={action:'keeperDive',power:0};return;}
   this.keys.add(e.code);
   if(e.code==='Escape'){this.clear();this.onPause();return;}
   if(e.code==='KeyE')this.keyboardMarking=this.isGameplayActive()&&this.canDuel()&&!this.isAttacking()&&!this.hasPossession();
   if(e.code==='KeyE'&&this.isGameplayActive()&&this.canDuel()&&this.hasPossession()){
    const x=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),z=Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW'));
    this.skillPending={kind:directedSkill(x,z,this.facing()),owner:this.controlledPlayer()};return;
   }
   if(e.code==='KeyR'&&this.isGameplayActive()&&this.canDuel()&&this.hasPossession()){this.skillPending={kind:'stepoverRight',owner:this.controlledPlayer()};return;}
   if((e.code==='KeyQ'||(e.code==='KeyK'&&!this.hasPossession()))&&this.canSwitch()){this.requestSwitch();return;}
   if(ACTIONS[e.code]&&!this.isPenaltyKeeper()){
    if(this.isAttacking()&&(!this.isPenaltyShooter()||e.code==='KeyL')){
     const action=ACTIONS[e.code],power=presetPassPower(action);
     if(power!==null){this.keyboardCharge=null;if(this.hasPossession())this.pending={action,power};}else if(this.hasPossession())this.keyboardCharge={code:e.code,start:performance.now(),action};
    }
    else if(e.code==='KeyJ'||e.code==='KeyL')this.pending={action:e.code==='KeyJ'?'slide':'tackle',power:0};
   }
  });
  window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(!this.keyboardEnabled)return;if(e.code==='KeyE')this.keyboardMarking=false;if(this.keyboardCharge?.code===e.code){this.pending={action:this.keyboardCharge.action,power:Math.min(1,(performance.now()-this.keyboardCharge.start)/(CONFIG.action.maxCharge*1000))};this.keyboardCharge=null;}});
  window.addEventListener('blur',()=>this.clear());
 }
 private requestSwitch(){if(this.onSwitchPlayer)this.onSwitchPlayer();else this.switchPending=true;}
 get charge(){return this.keyboardCharge??this.remote.charge;}
 acceptRemote(frame:RemoteFrame){this.remote.accept(frame,this.enabled&&this.isGameplayActive(),this.isAttacking(),performance.now(),this.hasPossession(),this.canSwitch(),{playerId:this.controlledPlayer(),allowed:this.canDuel()},this.isPenaltyKeeper()?'keeper':this.isPenaltyShooter()?'shooter':null);}
 get power(){return this.charge?Math.min(1,(performance.now()-this.charge.start)/(CONFIG.action.maxCharge*1000)):0;}
 clear(){this.keys.clear();this.keyboardCharge=null;this.pending=null;this.switchPending=false;this.skillPending=null;this.keyboardMarking=false;this.remote.clear();}
 sample():InputFrame{
  if(!this.hasPossession())this.keyboardCharge=null;
  let x=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),z=Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW'));if(Math.hypot(this.remote.x,this.remote.z)>.01){x=this.remote.x;z=this.remote.z;}const d=Math.hypot(x,z);if(d>1){x/=d;z/=d;}
  const action=this.pending??this.remote.pending;
  const frame:InputFrame={x,z,sprint:this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.remote.sprint,action:action?.action,power:action?.power,switchPlayer:this.switchPending||this.remote.switchPending,charging:!!this.charge};
  if(this.canDuel()&&this.isGameplayActive()){
   const keyboard=this.skillPending?.owner===this.controlledPlayer()?this.skillPending:null,skill=keyboard?.kind??(this.remote.skillOwner===this.controlledPlayer()?this.remote.skill:undefined);
   if(this.hasPossession()&&skill){frame.skill=skill;if(!keyboard){const direction=screenCutDirection(skill);if(direction){const world=this.screenToPitch(direction.x,direction.z);frame.skillX=world.x;frame.skillZ=world.z;}}}
   if(!this.isAttacking()&&(this.keyboardMarking||this.remote.marking))frame.marking=true;
   if(this.hasPossession()&&(this.keys.has('Space')||this.remote.body))frame.body=true;
  }
  this.pending=null;this.switchPending=false;this.skillPending=null;this.remote.pending=null;this.remote.switchPending=false;this.remote.skill=undefined;return frame;
 }
}
