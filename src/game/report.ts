import type {TeamId} from '../config.ts';
import type {Player} from './types.ts';
export type TimelineKind='goal'|'save'|'foul'|'penalty';
export interface TimelineEvent {id:number;kind:TimelineKind;elapsed:number;team:TeamId;player:number;other?:number;score?:[number,number];}
export interface Scorer {player:number;team:TeamId;goals:number;rank:number;}
export class MatchReport {
 events:TimelineEvent[]=[];
 shotsOnTarget=[0,0];saves=[0,0];completedPasses=[0,0];tackles=[0,0];interceptions=[0,0];fouls=[0,0];penalties=[0,0];
 add(event:Omit<TimelineEvent,'id'>){this.events.push({...event,id:this.events.length});}
 scorers(players:readonly Pick<Player,'id'|'team'>[]):Scorer[]{
  const teams=new Map(players.map(p=>[p.id,p.team])),totals=new Map<number,{player:number;team:TeamId;goals:number}>();
  for(const event of this.events){if(event.kind!=='goal'||teams.get(event.player)!==event.team)continue;const item=totals.get(event.player);if(item)item.goals++;else totals.set(event.player,{player:event.player,team:event.team,goals:1});}
  const sorted=[...totals.values()].sort((a,b)=>b.goals-a.goals||a.player-b.player);let rank=0,lastGoals=-1;
  return sorted.map((item,index)=>{if(item.goals!==lastGoals){rank=index+1;lastGoals=item.goals;}return {...item,rank};});
 }
}
