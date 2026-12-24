import type {Action,Dribble} from '../game/types.ts';
export const BUTTON={a:1,b:2,x:4,y:8,run:16,switch:32,technique:64,body:128} as const;
export const BUTTON_MASK=255;
export const SKILL_KINDS:readonly Dribble[]=['touch','cutLeft','cutRight','cutForward','cutBack','stepoverLeft','stepoverRight'];
export type ButtonName=keyof typeof BUTTON;
export type Screen='home'|'select'|'play'|'end';
export type ControllerCommand='start'|'single-player'|'two-player'|'real'|'barcelona'|'pause'|'resume'|'exit'|'again'|'skip-replay';
export interface RemoteFrame {type:'input';seat?:0|1;seq:number;x:number;z:number;buttons:number;cancelled?:boolean;cancelledButtons?:number;released?:{button:number;duration:number};skill?:Dribble;skillOwner?:number;}
export interface GameState {screen:Screen;playerCount?:1|2;paused:boolean;attacking:boolean;phase:string;player:string;club:string;homeScore:number;awayScore:number;remaining:number;half?:1|2;maxChargeMs:number;canSwitch?:boolean;restartKind?:string;penaltyRole?:'shooter'|'keeper';keeperHands?:boolean;keeperSeconds?:number;controlledId?:number;hasPossession?:boolean;duelAllowed?:boolean;seat?:0|1;twoPlayer?:boolean;connectedPlayers?:number;canResume?:boolean;}
export const ATTACK_ACTIONS:ReadonlyArray<readonly [number,Action]>=[[BUTTON.a,'pass'],[BUTTON.b,'shot'],[BUTTON.x,'cross'],[BUTTON.y,'through']];
export const DEFENCE_ACTIONS:ReadonlyArray<readonly [number,Action]>=[[BUTTON.b,'tackle'],[BUTTON.x,'slide']];
