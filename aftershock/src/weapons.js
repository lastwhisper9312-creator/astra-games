import * as THREE from 'three';
import {cube,vec} from './city.js';

const random=Math.random,axis=vec(0,0,1);
const color=(red,green,blue)=>new THREE.Color(red,green,blue);
const hot=color(4.6,.58,.055),ice=color(.32,2.76,4.2),white=color(4.4,3.1,1.49),smoke=color(.17,.74,1.04);
const amber=color(3.6,1.22,.09),red=color(1.92,.19,.033),silver=color(1.24,2.64,3.32);

function chaseModel(scene){
  const body=new THREE.Group();scene.add(body);body.visible=false;
  const pearl=new THREE.MeshStandardMaterial({color:0xdbe6ef,metalness:.29,roughness:.36});
  const graphite=new THREE.MeshStandardMaterial({color:0x303a48,metalness:.48,roughness:.52});
  const steel=new THREE.MeshStandardMaterial({color:0x78889b,metalness:.37,roughness:.32});
  const band=new THREE.MeshBasicMaterial({color:0xe33421});
  function shell(material,front,back,length,center){
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(front,back,length,32).rotateX(Math.PI/2),material);
    mesh.position.z=center;body.add(mesh);
  }
  shell(pearl,.207,.207,2.38,.03);
  shell(graphite,.207,.191,.39,-1.355);
  shell(steel,.19,.218,.16,-1.63);
  shell(graphite,.219,.192,.12,-1.75);
  shell(new THREE.MeshBasicMaterial({color:color(3.4,2.1,.71)}),.157,.157,.027,-1.815);
  shell(pearl,.075,.207,.66,1.55);shell(graphite,.006,.076,.25,2.005);
  shell(band,.21,.21,.112,1.134);shell(band,.211,.211,.048,-.56);
  for(const center of [-1.12,-.46,.87])shell(graphite,.209,.209,.033,center);
  const profile=new THREE.Shape();
  profile.moveTo(.17,-.67);profile.lineTo(.635,-1.39);profile.lineTo(.635,-1.68);profile.lineTo(.17,-1.5);profile.closePath();
  const swept=new THREE.ExtrudeGeometry(profile,{depth:.045,bevelEnabled:false}).translate(0,0,-.0225).rotateX(Math.PI/2);
  for(let index=0;index<4;index++){
    const vane=new THREE.Group();vane.rotation.z=index*Math.PI/2+.52;body.add(vane);
    vane.add(new THREE.Mesh(swept,steel));
    const edge=new THREE.Mesh(cube,band);edge.scale.set(.035,.051,.27);edge.position.set(.625,0,-1.53);vane.add(edge);
    const rail=new THREE.Mesh(cube,graphite);rail.position.set(.202,0,-.11);rail.scale.set(.019,.041,1.78);vane.add(rail);
  }
  const jet=new THREE.Mesh(new THREE.ConeGeometry(.17,1,32,1,true).rotateX(-Math.PI/2).translate(0,0,-.5),
    new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{clock:{value:0}},
      vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float clock;varying vec2 coord;
        void main(){float axial=coord.y;float pulse=sin(34.*axial-47.*clock+sin(18.85*coord.x))*.11;
          vec3 flame=mix(vec3(3.4,2.08,.84),vec3(2.78,.29,.021),smoothstep(.01,.49,axial+pulse));
          gl_FragColor=vec4(flame,(1.-smoothstep(.38,1.,axial))*.87);}` }));
  jet.material.forceSinglePass=true;jet.position.z=-1.827;jet.renderOrder=2;body.add(jet);
  body.traverse(part=>part.layers.set(1));
  const ahead=vec();
  return (item,time)=>{
    body.visible=!!item;if(!item)return;
    body.position.copy(item.pos);body.lookAt(ahead.copy(item.pos).add(item.forward));body.rotateZ(Math.sin(time*3.4)*.12);
    jet.material.uniforms.clock.value=time;jet.scale.z=1.11+Math.sin(time*53)*.12+Math.sin(time*81)*.067;
  };
}

export function createWeapons(scene,buildings,effects,audio,state){
  const missiles=[],interceptors=[],guns=[],flashes=[];
  const lines=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial(),6500);
  lines.setColorAt(0,white);lines.count=0;lines.frustumCulled=false;scene.add(lines);
  for(const attr of [lines.instanceColor,lines.instanceMatrix])attr.setUsage(THREE.DynamicDrawUsage);
  const dummy=new THREE.Object3D(),delta=vec(),shade=new THREE.Color();
  function line(from,to,width,tint){
    if(lines.count>=6500)return;
    delta.subVectors(to,from);const length=delta.length();if(length<.001)return;
    dummy.position.lerpVectors(from,to,.5);dummy.scale.set(width,width,length+.06);
    dummy.quaternion.setFromUnitVectors(axis,delta.normalize());dummy.updateMatrix();
    lines.setMatrixAt(lines.count,dummy.matrix);lines.setColorAt(lines.count++,tint);
  }
  const armor=new THREE.MeshStandardMaterial({color:0x758599,metalness:.46}),glow=new THREE.MeshBasicMaterial({color:0x53dcff});
  const flame=new THREE.MeshBasicMaterial({color:amber}),spark=new THREE.MeshBasicMaterial({color:white});
  function part(parent,material,x,y,z,width,height,depth){
    const mesh=new THREE.Mesh(cube,material);mesh.position.set(x,y,z);mesh.scale.set(width,height,depth);parent.add(mesh);return mesh;
  }
  for(const x of [-80,-48,0,48,80,19,-19]){
    const station=new THREE.Group();station.position.set(x,3,39);scene.add(station);
    part(station,armor,0,1,0,11,2,9);part(station,glow,0,2,4.5,10,.19,.22);
    if(Math.abs(x)===48){for(const side of [-1,1])part(station,glow,side*2,2.2,0,2,.3,5);continue;}
    const head=new THREE.Group();head.position.y=4;station.add(head);
    part(head,armor,0,0,0,4,3.8,4);part(head,glow,0,1.1,2,3,.29,.2);
    for(const side of [-1,1])part(head,armor,side*.38,0,4,.49,.49,6);
    const flare=new THREE.Group();flare.position.z=7.25;head.add(flare);flare.visible=false;
    flare.add(new THREE.Mesh(new THREE.OctahedronGeometry(1.06),spark));
    for(let spoke=0;spoke<5;spoke++){
      const petal=part(flare,flame,0,0,.93,.36,.36,3.6);
      petal.rotation.set(Math.sin(spoke*2.51)*.77,Math.cos(spoke*2.51)*.77,0);
    }
    guns.push({head,flare,pos:station.position.clone().add(vec(0,4,0)),muzzle:vec()});
  }
  const showBody=chaseModel(scene);
  let clock=0,next=0,laser=0,burst=0,priority=null,side=1,arrivals=0,kills=0;
  function add(start,end,control,duration,kind,building=null){
    const curve=new THREE.QuadraticBezierCurve3(start,control,end);
    const item={curve,pos:start.clone(),age:0,duration,kind,building};missiles.push(item);return item;
  }
  function salvo(count=32,duration=5.4,opening=false){
    const live=buildings.filter(item=>!item.collapsed&&item.index>3);
    for(let index=0;index<count&&missiles.length<100;index++){
      const building=live[Math.floor(random()*live.length)];
      const end=building?building.origin.clone().add(vec(0,building.height*.4,0)):vec(random()*180-90,3,12);
      const sign=index%2?1:-1;
      const start=opening?vec(sign*(153+random()*112),9+random()*24,-130+random()*150):vec(sign*(112+random()*110),40+random()*91,random()*100-60);
      const control=opening?vec(sign*(104+random()*88),168+random()*92,-53+random()*91):vec(sign*random()*70,95+random()*93,random()*100-28);
      const item=add(start,end,control,duration*(.77+random()*.55),'wave',building);
      if(opening)item.age=item.duration*(.035+random()*.125);
      arrivals++;
    }
    audio.play('boom');
  }
  function scenicApproach(start,end,building){
    const radius=Math.hypot(start.x-end.x,start.z-end.z),bearing=Math.atan2(start.x-end.x,start.z-end.z);
    const curve=new THREE.QuadraticBezierCurve3(start,vec(),end);
    let best=Infinity,choice;
    for(let index=0;index<32;index++){
      const angle=bearing+Math.ceil(index/2)*(index%2?1:-1)*Math.PI/16;
      start.set(Math.sin(angle)*radius,155,Math.cos(angle)*radius).add(end);
      curve.v1.lerpVectors(end,start,.63).add(vec(-4,9,0));
      let blocked=0;
      for(let step=4;step<=51;step++){
        const point=curve.getPoint(1-step/52,sample);
        if(point.y>119)break;
        for(const other of buildings){
          if(other===building||other.collapsed||point.y>other.height+10)continue;
          const margin=other.width*.5+6;
          if(Math.abs(other.origin.x-point.x)<margin&&Math.abs(other.origin.z-point.z)<margin)blocked++;
        }
        if(point.y<43&&Math.abs(point.x)>100&&Math.abs(point.x)<155&&point.z>44&&point.z<128)blocked++;
      }
      if(blocked<best){best=blocked;choice=start.clone();}
      if(!blocked)break;
    }
    start.copy(choice);return curve.v1.lerpVectors(end,start,.63).add(vec(-4,9,0));
  }
  function prepareChase(item){
    const {curve,building}=item;
    item.forward=vec();item.limit=1;
    if(building){
      const margin=building.width*.5+2.6;
      while(item.limit>.35){
        const point=curve.getPoint(item.limit,sample);
        if(Math.abs(point.x-building.origin.x)>margin||Math.abs(point.z-building.origin.z)>margin||point.y>building.height+6)break;
        item.limit-=.004;
      }
    }
    curve.getTangent(0,item.forward);state.follow=item;state.shot=null;
  }
  function strike(building,cam=true,kind='heavy',point=null,duration=2.25){
    if(missiles.length>=100||(!building&&!point)||building?.collapsed)return false;
    const end=point?.clone()??building.origin.clone().add(vec(0,building.height*.39,0));
    if(building){end.x=building.origin.x;end.z=building.origin.z;end.y=Math.max(6,Math.min(end.y,building.height*.67+2));}
    const start=end.clone().add(vec(65+random()*45,155,172));
    const control=cam?scenicApproach(start,end,building):end.clone().add(vec(32,108,62));
    const item=add(start,end,control,duration,kind,building);
    if(cam)prepareChase(item);audio.play('rise');return true;
  }
  function intercept(item){
    if(!item||item.dead||item.age>=item.duration)return;
    item.dead=true;kills++;effects.blast(item.pos,5+random()*3);
  }
  function defend(target){
    if(!target||target.dead||target.paired||interceptors.length>=60)return;
    target.paired=true;side*=-1;
    const start=vec(side*48,6,39),duration=Math.min(1.45+random()*.84,target.duration-target.age);
    const end=target.curve.getPoint((target.age+duration)/target.duration);
    const curve=new THREE.QuadraticBezierCurve3(start,vec(side*(35+random()*85),end.y+30+random()*46,30+random()*56),end);
    interceptors.push({curve,target,pos:start.clone(),age:0,duration});audio.play('rise');
  }
  const previous=vec(),sample=vec(),tracerEnd=vec(),tracerStart=vec(),tip=vec();
  const tests=[-1,1].map(sign=>new THREE.QuadraticBezierCurve3(vec(48*sign,6,39),vec(46*sign,85,39),vec(117*sign,76,-20)));
  let testCycle=-1;
  function preview(){
    const cycle=Math.floor(clock/2.85),phase=clock%2.85,curve=tests[cycle%2];
    if(phase<1.8)draw({curve,pos:sample.clone(),age:phase,duration:1.8},true);
    else if(testCycle!==cycle){testCycle=cycle;effects.blast(curve.v2,4);}
  }
  function draw(item,blue){
    const progress=Math.min(1,item.age/item.duration);
    if(item===state.follow){
      const position=progress*item.limit;
      item.curve.getPoint(position,item.pos);item.curve.getTangent(position,item.forward);
      const aft=sample.copy(item.pos).addScaledVector(item.forward,-2.68);
      item.lastSmoke??=aft.clone();
      const samples=Math.min(10,Math.ceil(item.lastSmoke.distanceTo(aft)/.54));
      for(let index=1;index<=samples;index++)effects.exhaust(previous.lerpVectors(item.lastSmoke,aft,index/samples),item.forward);
      item.lastSmoke.copy(aft);
      return;
    }
    item.curve.getPoint(progress,item.pos);previous.copy(item.pos);
    const length=blue?.61:.31;
    for(let index=1;index<=26;index++){
      const ratio=index/26,at=Math.max(0,progress-length*ratio);item.curve.getPoint(at,sample);
      shade.copy(blue?ice:hot).lerp(blue?smoke:red,ratio**.69).multiplyScalar(1-ratio*.84);
      if(state.shot)shade.multiplyScalar(blue?.34:.62);
      line(previous,sample,(blue?.77:.82)*(state.shot?.73:1)*(1-ratio*.84),shade);previous.copy(sample);if(!at)break;
    }
    line(item.pos,item.curve.getPoint(Math.max(0,progress-.012),sample),state.shot?.81:1.15,blue?silver:white);
  }
  function impact(item){
    const {kind,pos,building}=item;
    pos.copy(item.curve.v2);
    if(kind==='drill'&&building)pos.y=Math.max(5,pos.y-17);
    effects.hit(pos,kind==='wave'?10:kind==='child'?13:17);
    if(state.follow===item){
      state.follow=null;state.slow=building?.falling?4.32:1.8;
      state.shot={pos:pos.clone(),age:0,height:building?.height??50,building,hold:state.slow};
    }
    item.dead=true;
  }
  function update(dt){
    clock+=dt;lines.count=0;if(!state.started)preview();
    for(let index=interceptors.length-1;index>=0;index--){
      const item=interceptors[index];item.age+=dt;draw(item,true);
      if(item.age>=item.duration||item.target.dead){intercept(item.target);interceptors.splice(index,1);}
    }
    for(let index=missiles.length-1;index>=0;index--){
      const item=missiles[index];item.age+=dt;
      if(!item.dead){
        draw(item,false);
        if(item.kind==='cluster'&&item.age>=item.duration*.49){
          const end=item.curve.v2;
          const nearby=buildings.filter(building=>!building.collapsed&&building.origin.distanceTo(end)<56);
          for(let child=0;child<7&&missiles.length<100;child++){
            const building=nearby[child];const point=building?building.origin.clone().add(vec(0,building.height*.32,0)):end.clone().add(vec(random()*54-27,0,random()*54-27));
            const sub=add(item.pos.clone(),point,item.pos.clone().add(vec(random()*70-35,-22,random()*50-25)),1+random()*.65,'child',building);
            if(!child&&state.follow===item)prepareChase(sub);
          }
          if(state.follow===item)state.follow=null;item.dead=true;effects.blast(item.pos,4);
        }else if(item.age>=item.duration)impact(item);
      }
      if(item.dead)missiles.splice(index,1);
    }
    const incoming=missiles.filter(item=>item.kind==='wave');
    if(priority?.dead||!state.held)priority=null;
    if(incoming.length&&clock>=next){
      const available=incoming.filter(item=>!item.paired);
      if(priority)defend(priority);
      const opening=state.demo&&state.demoTime<3;
      for(let index=0;index<(opening?4:2);index++)defend(available[index]);next=clock+(opening?.24:.32);
    }
    guns.forEach(({head,flare,muzzle},index)=>{
      const target=priority??incoming[(index*5+Math.floor(clock*1.3))%incoming.length];
      if(!target&&!state.held){head.rotation.y=Math.sin(clock+index);flare.visible=false;return;}
      const aim=target?.pos??state.aim;head.lookAt(aim);
      flare.getWorldPosition(muzzle);
      const pulse=.5+.5*Math.sin(clock*89+index*2.87);
      flare.visible=true;flare.rotation.z=clock*13;flare.scale.setScalar((.64+pulse*.82)*(state.shot?.62:1));
      if(index===3&&clock>=laser&&target&&target.age>1.7){
        laser=clock+3;flashes.push({pos:muzzle.clone(),end:aim.clone(),life:.1});intercept(target);
      }
      for(let tracer=0;tracer<23;tracer++){
        const phase=(clock*1.74+tracer/23+index*.2)%1,twist=tracer*2.4+clock*5;
        const bright=tracer%4===0;
        tip.set(Math.sin(twist)*2.2,Math.cos(twist)*1.68,Math.cos(twist*1.7)*1.3).add(aim);
        tracerStart.lerpVectors(muzzle,tip,phase);
        tracerEnd.lerpVectors(muzzle,tip,Math.min(1,phase+(bright?.029:.019)));
        shade.copy(bright?white:tracer%2?amber:hot).multiplyScalar((.67+pulse*.33)*(state.shot?.46:1));
        line(tracerStart,tracerEnd,bright?.47:.34,shade);
      }
      if(clock>=burst)audio.play('burst');
      if(target&&!target.paired&&target.age>2.6&&random()<dt*(priority?3:.22))intercept(target);
    });
    if(clock>=burst)burst=clock+.115;
    for(let index=flashes.length-1;index>=0;index--){const flash=flashes[index];line(flash.pos,flash.end,.67,ice);if((flash.life-=dt)<0)flashes.splice(index,1);}
    if(lines.count)for(const attr of [lines.instanceColor,lines.instanceMatrix]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,lines.count*attr.itemSize);attr.needsUpdate=true;
    }
    showBody(state.follow,clock);
  }
  function focus(ray){
    let best=-1;priority=null;state.aim.copy(ray.at(260,vec()));
    for(const item of missiles)if(item.kind==='wave'){
      const score=item.pos.clone().sub(ray.origin).normalize().dot(ray.direction);
      if(score>best){priority=item;best=score;}
    }
  }
  function reset(){
    missiles.length=interceptors.length=flashes.length=lines.count=arrivals=kills=clock=laser=next=burst=0;
    priority=state.follow=null;showBody(null);for(const gun of guns)gun.flare.visible=false;
  }
  return {update,focus,reset,salvo,strike,missiles,interceptors,get arrivals(){return arrivals;},get kills(){return kills;}};
}
