export function createAudio(){
  let ctx,master,noise,recording,voices=0,muted=false;
  const last={};
  function wake(){
    if(!window.AudioContext)return;
    if(!ctx){
      ctx=new AudioContext();master=ctx.createGain();master.gain.value=muted?0:.45;
      const compressor=ctx.createDynamicsCompressor();master.connect(compressor).connect(ctx.destination);
      if(ctx.createMediaStreamDestination){recording=ctx.createMediaStreamDestination();compressor.connect(recording);}
      noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
      const samples=noise.getChannelData(0);for(let index=0;index<samples.length;index++)samples[index]=Math.random()*2-1;
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function play(kind){
    if(!ctx||muted||ctx.state!=='running'||voices>22)return;
    const now=ctx.currentTime;if(now-(last[kind]??-1)<.085)return;last[kind]=now;
    function tone(type,start,end,length,volume){
      const gain=ctx.createGain(),filter=ctx.createBiquadFilter();filter.type='bandpass';
      const source=type?ctx.createOscillator():ctx.createBufferSource();
      if(type){source.type=type;source.connect(gain);}else{source.buffer=noise;source.connect(filter).connect(gain);}
      const freq=type?source.frequency:filter.frequency;freq.setValueAtTime(start,now);freq.exponentialRampToValueAtTime(end,now+length);
      gain.gain.setValueAtTime(.001,now);gain.gain.linearRampToValueAtTime(volume,now+.012);gain.gain.exponentialRampToValueAtTime(.001,now+length);
      gain.connect(master);voices++;source.onended=()=>{voices--;source.disconnect();filter.disconnect();gain.disconnect();};source.start();source.stop(now+length);
    }
    if(kind==='burst'){tone('sawtooth',113,43,.14,.12);tone(null,2300,200,.19,.52);}
    else if(kind==='rise'){tone('triangle',430,1450,.6,.08);tone(null,400,3000,.7,.38);}
    else if(kind==='snap'){tone(null,4100,170,.42,.8);tone('sine',168,42,.45,.26);}
    else{tone(null,kind==='fall'?1250:420,65,2.7,1.6);tone('sine',99,26,1.9,.65);if(kind==='fall')tone('sawtooth',630,72,1.26,.1);}
  }
  return {wake,play,get stream(){return recording?.stream;},toggle(){muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.45,ctx.currentTime,.015);return muted;}};
}
