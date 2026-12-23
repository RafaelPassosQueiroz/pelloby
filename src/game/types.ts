import type {TeamId} from '../config.ts';
export type Action='pass'|'cross'|'shot'|'through'|'tackle'|'slide'|'body';
export type Animation='run'|'kick'|'slide'|'fall'|'jump'|'save'|'celebrate'|'throw'|'control'|'hold'|'distribute'|'dribble'|'tackle'|'shield'|'jockey'|'contact';
export type Dribble='touch'|'cutLeft'|'cutRight'|'cutForward'|'cutBack'|'stepoverLeft'|'stepoverRight';
export interface SkillState {kind:Dribble;age:number;duration:number;forwardX:number;forwardZ:number;exitX:number;exitZ:number;side:number;}
export interface DuelState {marking:boolean;shielding:boolean;bracing:boolean;skill:SkillState|null;skillCooldown:number;comboTime:number;dribbleGuard:number;tackleRecovery:number;bodyCooldown:number;nextSkillTime:number;}
export interface Player {id:number;team:TeamId;slot:number;x:number;z:number;vx:number;vz:number;angle:number;stamina:number;cooldown:number;anim:Animation;animTime:number;action?:Action;possessionTime:number;possessionGuard:number;intentX:number;intentZ:number;controlTime:number;controlDuration:number;duel:DuelState;}
export interface Ball {x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number;lastTouch:number;owner:number|null;heldBy:number|null;lock:number;receiver:number|null;targetX:number;targetZ:number;passTime:number;delivery:'pass'|'cross'|'through'|null;}
export type Phase='kickoff'|'live'|'restart'|'celebration'|'replay'|'ended';
export type RestartKind='LATERAL'|'ESCANTEIO'|'TIRO DE META'|'FALTA'|'PÊNALTI'|'SAÍDA DE BOLA';
export interface Restart {kind:RestartKind;team:TeamId;x:number;z:number;taker:number;wait:number;}
export interface InputFrame {x:number;z:number;sprint:boolean;action?:Action;power?:number;switchPlayer?:boolean;charging?:boolean;faceX?:number;faceZ?:number;keeperPace?:number;skill?:Dribble;skillX?:number;skillZ?:number;marking?:boolean;body?:boolean;}
export interface MatchEvent {type:'kick'|'whistle'|'goal'|'post'|'collision'|'save'|'restart'|'end';power?:number;team?:TeamId;text?:string;}
export interface Snapshot {players:{x:number;z:number;angle:number;anim:Player['anim'];animTime:number;speed:number;action?:Action;vx:number;vz:number;controlDuration:number;skill?:SkillState|null;marking?:boolean;shielding?:boolean;}[];ball:{x:number;y:number;z:number};}
