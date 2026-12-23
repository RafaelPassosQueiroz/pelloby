import type {MatchEvent} from './game/types.ts';
/** Áudio original sintetizado no dispositivo. Nenhum arquivo/serviço externo. */
export class StadiumAudio {
 context:AudioContext|null=null;master:GainNode|null=null;noise:AudioBuffer|null=null;
 async start(){
  if(this.context){await this.context.resume();return;}
  const ctx=this.context=new AudioContext();this.master=ctx.createGain();this.master.gain.value=.6;this.master.connect(ctx.destination);
  this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.5),ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 }
 pause(paused:boolean){if(!this.context)return;if(paused)void this.context.suspend();else void this.context.resume();}
 stop(){if(this.master&&this.context)this.master.gain.setTargetAtTime(.35,this.context.currentTime,.1);}
 enter(){if(this.master&&this.context)this.master.gain.setTargetAtTime(.6,this.context.currentTime,.1);}
 tone(freq:number,end:number,duration:number,volume:number,type:OscillatorType='sine'){
  if(!this.context||!this.master)return;const ctx=this.context,t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(end,1),t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g).connect(this.master);o.start(t);o.stop(t+duration);
 }
 hit(volume:number,duration=.09){if(!this.context||!this.noise||!this.master)return;const ctx=this.context,t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();s.buffer=this.noise;f.type='lowpass';f.frequency.value=1400;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);s.connect(f).connect(g).connect(this.master);s.start(t,Math.random()*Math.max(0,this.noise.duration-duration),duration);}
 event(e:MatchEvent){
  if(!this.context)return;
  switch(e.type){
   case 'kick':this.tone(115,42,.105,.07+(e.power??.2)*.14);this.hit(.05+(e.power??.2)*.12);break;
   case 'post':this.tone(620,480,.7,.2,'triangle');break;
   case 'collision':this.hit(.18,.12);this.tone(80,35,.14,.12);break;
   case 'save':this.hit(.2,.14);break;
   case 'whistle':this.tone(2850,2700,.28,.075);break;
   case 'end':this.tone(2800,2750,.8,.07);break;
   case 'goal':this.tone(430,610,.65,.06,'triangle');break;
  }
 }
}
