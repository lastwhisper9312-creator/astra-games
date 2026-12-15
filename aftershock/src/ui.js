import {vec} from './city.js';

export function director(state,weapons,buildings,api){
  const events=[[0,()=>weapons.salvo(32,8.4,true)],[2.35,()=>weapons.salvo(12,6,true)],[4.6,()=>weapons.salvo(12,6)],
    [8,()=>weapons.salvo(34,8.1)],[13,()=>weapons.salvo(20,5)],
    [18,()=>{state.mode='strike';state.kind='heavy';weapons.strike(buildings[0],true,'heavy',null,4.4);}],
    ...[30,32,34.6,36,38,40,41.5].map((time,index)=>[time,()=>{
      state.kind='cluster';const live=buildings.filter(item=>!item.collapsed);
      weapons.strike(live[(index*5+1)%live.length],false,'cluster',vec(Math.sin(index*2)*66,10,-29));
    }])];
  let cursor=0;
  return (dt,view)=>{
    if(!state.demo)return;
    if(!state.demoTime)cursor=0;
    const time=state.demoTime+=dt;
    while(cursor<events.length&&time>=events[cursor][0])events[cursor++][1]();
    if(time<8){
      const travel=1-(1-time/8)**1.65;
      view(vec(-25+travel*46,9+travel*23,294-146*travel),vec(0,45+travel*22,-22),57+travel*11);
    }
    else if(time<18)view(vec(-64+(time-8)*13,55+14*Math.sin(time*.53),159+13*Math.cos(time*.55)),vec(0,59,-8),69);
    else if(time<30){const angle=(time-28)*.104-.29;view(vec(Math.sin(angle)*186,50+(time-27)*6,Math.cos(angle)*186-12),vec(0,26,-23),61);}
    else if(time<45){const angle=(time-37)*.092;view(vec(Math.sin(angle)*231,81+(time-30)*2,Math.cos(angle)*231),vec(0,26,-25),60);}
    else api.toggleDemo(false);
  };
}

export function createUI(state,api,audio,weapons,buildings){
  const select=selector=>document.querySelector(selector),buttons=[...document.querySelectorAll('[data-key]')];
  const radar=select('#radar canvas').getContext('2d'),stats=select('#stats'),label=select('output');
  const total=buildings.reduce((sum,building)=>sum+building.blocks.length,0);
  function sound(mute){select('#sound').innerHTML=`<svg viewBox='0 0 24 24' stroke='currentColor' stroke-width='1.8' fill='none'><path d='M2 9H6L12 4V20L6 15H2Z M16 8 ${mute?'L23 16M16 16L23 8':'Q20 12 16 16M19 4Q27 12 19 20'}'/></svg>`;}
  sound(false);select('#sound').onclick=()=>sound(audio.toggle());
  select('#start').onclick=api.startGame;select('#demo').onclick=()=>api.toggleDemo(true);
  let recorder=null,notice='';
  function record(){
    if(recorder){recorder.stop();return;}
    const canvas=select('#world');
    if(!canvas.captureStream||!window.MediaRecorder){notice='Recording unsupported';return;}
    const stream=canvas.captureStream(60),chunks=[];
    for(const track of audio.stream?.getAudioTracks()??[])stream.addTrack(track);
    const release=()=>{for(const track of stream.getVideoTracks())track.stop();recorder=null;};
    try{
      recorder=new MediaRecorder(stream,{videoBitsPerSecond:12000000});
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onstop=()=>{
        const type=chunks[0]?.type||recorder.mimeType;release();if(!chunks.length)return;
        const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(chunks,{type}));
        link.download=`Aftershock-${Date.now()}.${type.includes('mp4')?'mp4':'webm'}`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      };
      recorder.start(1000);api.toggleDemo(true);notice='';
    }catch{release();notice='Recorder unavailable';}
  }
  function command(key){
    if(key==='v'){if(recorder?.state!=='inactive')record();return;}
    if(key==='h')return api.toggleCleanHud(!state.clean);
    if(key==='d')return api.toggleDemo(!state.demo);
    if(key==='r')return api.resetCity();
    if(state.demo)return;
    api.startGame();
    if(key===' ')api.triggerSalvo();
    if(key==='t')api.setBulletTime(!state.bullet);
    if(key==='m'){state.cam=!state.cam;if(!state.cam)state.follow=null;}
    if(key==='1'||key==='2')state.mode=key==='1'?'defense':'strike';
    if(['3','4','5'].includes(key)){state.kind=['heavy','drill','cluster'][Number(key)-3];state.mode='strike';}
  }
  buttons.forEach(button=>button.onclick=()=>command(button.dataset.key));
  window.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();if(!['1','2','3','4','5','m','d','r','t',' ','h','v'].includes(key))return;
    event.preventDefault();if(!event.repeat)command(key);
  });
  let last=-1;
  return time=>{
    if(!state.demo&&recorder?.state==='recording')recorder.stop();
    document.body.classList.toggle('tracking',!!state.follow);
    if(state.clean||!state.started||time-last<.095)return;last=time;
    const data=api.getStats(),rate=weapons.arrivals?Math.round(100*weapons.kills/weapons.arrivals):0;
    stats.innerHTML=`<b>${data.fps} FPS</b>　 INCOMING ${data.activeMissiles}　INTERCEPTED ${weapons.kills}<br>RATE ${rate}%　 DAMAGE ${Math.round(data.destroyedBlocks/total*100)}%`;
    const active=[state.mode==='strike'?'2':'1',String(['heavy','drill','cluster'].indexOf(state.kind)+3),state.cam?'m':'',state.bullet?'t':'',state.demo?'d':''];
    buttons.forEach(button=>button.classList.toggle('on',active.includes(button.dataset.key)));
    label.textContent=[notice,recorder?'● REC':'',state.demo?`CINEMATIC　${Math.floor(state.demoTime)} / 45s`:'',state.follow?'MISSILE CAM':'',state.slow>0?'0.25×':state.bullet?'0.22×':''].filter(Boolean).join('　');
    radar.clearRect(0,0,150,150);radar.strokeStyle='#58e3ff55';
    for(const radius of [23,46,70]){radar.beginPath();radar.arc(75,75,radius,0,Math.PI*2);radar.stroke();}
    radar.beginPath();radar.moveTo(75,75);radar.lineTo(75+70*Math.cos(time),75+70*Math.sin(time));radar.stroke();
    function dot(pos,color,size){radar.fillStyle=color;radar.fillRect(75+pos.x*.3-size/2,75+pos.z*.3-size/2,size,size);}
    for(const building of buildings)dot(building.origin,building.collapsed?'#764437':building.index?'#518294':'#ffcd66',building.index?3:7);
    for(const item of weapons.missiles)dot(item.pos,'#ff5643',5);
    for(const item of weapons.interceptors)dot(item.pos,'#5affff',4);
  };
}
