import * as THREE from 'three';
import {cube,vec} from './city.js';

const random=Math.random,spread=()=>random()*2-1,up=vec(0,1,0);
const zero=new THREE.Matrix4().makeScale(0,0,0),matrix=new THREE.Matrix4(),dummy=new THREE.Object3D();
const fallTime=1.08;

function sootTexture(){
  const size=128,values=new Uint8Array(size*size);
  for(let cells=4;cells<=size;cells*=2){
    const grid=Float32Array.from({length:cells*cells},random);
    const sample=(left,top)=>grid[(left%cells)+(top%cells)*cells];
    for(let index=0;index<values.length;index++){
      const col=index%size*cells/size,row=Math.floor(index/size)*cells/size;
      const left=Math.floor(col),top=Math.floor(row),dx=col-left,dy=row-top;
      const low=sample(left,top)*(1-dx)+sample(left+1,top)*dx;
      const high=sample(left,top+1)*(1-dx)+sample(left+1,top+1)*dx;
      values[index]+=(low*(1-dy)+high*dy)*164/Math.sqrt(cells);
    }
  }
  const texture=new THREE.DataTexture(values,size,size,THREE.RedFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

function plumeMaterial(noise){
  return new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{noiseMap:{value:noise}},
    vertexShader:`varying vec2 coord,flow;varying vec3 tint;varying float alpha,mode;
      void main(){
        coord=uv*2.-1.;tint=instanceColor;flow=instanceMatrix[0].yz;mode=instanceMatrix[2][2];
        vec4 center=modelViewMatrix*instanceMatrix[3];
        alpha=instanceMatrix[1][1]*smoothstep(.45,mode>2.5?1.92:5.,-center.z);
        center.xy+=position.xy*instanceMatrix[0][0];gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`uniform sampler2D noiseMap;varying vec2 coord,flow;varying vec3 tint;varying float alpha,mode;
      void main(){
        float radius=length(coord);if(radius>1.)discard;
        vec2 sampleUv=coord*.36+vec2(flow.x,flow.x*.39-flow.y*.2);
        float field=texture2D(noiseMap,sampleUv).r*.72+texture2D(noiseMap,sampleUv.yx*2.7+flow.y*.17).r*.28;
        float lobes=clamp((field-.45)*3.7,-.85,.9);
        float density=1.-smoothstep(.19,1.,radius-lobes*.28);
        vec3 light=tint*(.88+lobes*.65+coord.y*.24);
        if(mode>1.5&&mode<2.5){
          float heat=clamp(1.09-radius*.98+lobes*.72,.07,1.);
          light=tint*vec3(.56+heat*.44,.12+heat*heat*.88,heat*heat);
          density*=.53+.47*heat;
        }else{
          light+=vec3(.025,.031,.043)*max(0.,coord.y+lobes)*radius;
        }
        gl_FragColor=vec4(light,alpha*density*(1.-smoothstep(.81,1.,radius)));
      }`});
}

export function createEffects(scene,buildings,audio){
  const debris=[],clouds=[],rings=[],lights=[],noise=sootTexture();
  const tint=new THREE.Color(),direction=vec(),transform=new THREE.Matrix4(),offset=new THREE.Matrix4();
  const stone=new THREE.MeshStandardMaterial({roughness:.85,bumpMap:noise,bumpScale:.13});
  const luminous=new THREE.MeshBasicMaterial();
  function instances(shape,material,capacity){
    const mesh=new THREE.InstancedMesh(shape,material,capacity);
    mesh.setColorAt(0,tint);mesh.count=0;mesh.frustumCulled=false;
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor])attr.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);return mesh;
  }
  const chunks=instances(cube,stone,3200),sparks=instances(cube,luminous,3200);
  const torn=instances(cube,stone,buildings.length*24);
  const puffs=instances(new THREE.PlaneGeometry(),plumeMaterial(noise),1300);
  const ruins=instances(cube,stone,buildings.length*112),coals=instances(cube,luminous,buildings.length*16);
  const hoop=new THREE.RingGeometry(.68,1,96);
  for(let index=0;index<24;index++){
    const mesh=new THREE.Mesh(hoop,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending,uniforms:{opacity:{value:0}},
      vertexShader:`varying vec2 local;void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 local;uniform float opacity;
        void main(){float radius=length(local);float width=max(.012,fwidth(radius));
          float lip=1.-smoothstep(0.,width*1.6,abs(radius-.97));
          float wake=smoothstep(.69,.95,radius)*(1.-smoothstep(.94,.99,radius));
          gl_FragColor=vec4(1.8,.62,.16,(lip+.24*wake)*opacity);}` }));
    mesh.material.forceSinglePass=true;mesh.visible=false;scene.add(mesh);rings.push(mesh);
    if(index<4){const light=new THREE.PointLight(0xff641f,0,77);scene.add(light);lights.push(light);}
  }
  let shake=0,destroyed=0,collapsed=0,ringIndex=0,lightIndex=0;
  function particle(pos,velocity,size,life,kind){
    clouds.push({pos:pos.clone(),velocity,size,life,age:0,kind,seed:random()*9});
  }
  function fragments(pos,count,ember,large=false){
    for(let index=0;index<count;index++){
      const scale=ember?.08+random()*.13:large?3.1+random()*4.8:.45+random()*1.9;
      const velocity=vec(spread(),random()*(ember?1.25:1.1),spread()).multiplyScalar(9+random()*(ember?61:large?18:30));
      const rod=!ember&&index%7===0,glass=!ember&&!rod&&index%4===1;
      const shape=rod?vec(.19,scale*1.8,.19):vec(scale,scale*(glass?.067:large?.26:.63),scale*(.43+random()*.5));
      const color=ember?new THREE.Color(4.8,1.15+random()*1.3,.12):new THREE.Color(rod?0x423731:glass?0x4e89ab:0x535865).multiplyScalar(.47+random()*.74);
      debris.push({pos:pos.clone(),velocity,spin:spread()*(large?3.8:7),rot:random()*6,life:ember?.5+random()*.94:8+random()*6,
        scale:shape,color,ember});
    }
  }
  function shock(pos,radius,life,street){
    const ring=rings[ringIndex++%rings.length];
    Object.assign(ring,{visible:true,age:0,radius,life});ring.position.copy(pos);
    if(street)ring.position.y=3.2;
    ring.rotation.set(street?-Math.PI/2:-.81,street?0:spread()*.65,0);
  }
  function blast(pos,size=6,ground=false){
    audio.play(ground?'boom':'snap');shake=Math.max(shake,ground?1.13:.15);
    particle(pos,vec(),size*1.1,.08,'flash');fragments(pos,ground?126:38,true);
    const count=ground?30:8;
    for(let index=0;index<count;index++){
      const angle=index*2.4,radial=vec(Math.cos(angle),0,Math.sin(angle));
      const at=pos.clone().addScaledVector(radial,size*random()*.56);at.y+=size*spread()*.23;
      const velocity=radial.clone().multiplyScalar(3+random()*size*.65);velocity.y=4+random()*10;
      particle(at,velocity,size*(.47+random()*.57),ground?.52+random()*.64:.22+random()*.38,'fire');
    }
    const volume=ground?52:16;
    for(let index=0;index<volume;index++){
      const angle=index*Math.PI*2/volume,radial=vec(Math.cos(angle),ground?spread()*.3:Math.sin(angle)*.53,Math.sin(angle));
      const at=pos.clone().addScaledVector(radial,size*(ground?.35+random()*.54:.62));
      if(ground)at.y+=size*(.12+random()*.45);
      const velocity=radial.multiplyScalar(ground?5+random()*13:size*1.39);
      velocity.y+=ground?6+random()*14:3;velocity.x+=2.4;
      particle(at,velocity,size*(ground?.82+random()*.84:.61+random()*.52),ground?3.4+random()*3.9:1.45+random()*.95,'smoke');
    }
    if(ground){
      shock(pos,128,1.04,true);
      if(pos.y>12)shock(pos,size*2.7,.57,false);
      const light=lights[lightIndex++%lights.length];light.position.copy(pos);light.position.z+=size*.63;light.intensity=1180;
    }else shock(pos,size*2.8,.45,false);
  }
  function redraw(building,fall){
    const {mesh,core,blocks,levels,origin,crown,cut,trimParts}=building;
    const visible=level=>!building.collapsed||(fall&&level>=cut)||level<building.stump;
    let liveLevels=0;
    for(const [index,block] of blocks.entries()){
      const value=fall&&block.level>=cut?matrix.multiplyMatrices(fall,block.matrix):block.matrix;
      mesh.setMatrixAt(index,block.alive?value:zero);
      if(block.alive)liveLevels|=1<<block.level;
      const power=fall&&block.level>=cut?Math.max(.15,1-building.age*1.04-((index*7)%11)*.026):1;
      mesh.setColorAt(index,tint.setRGB(power,power,power));
    }
    for(let level=0;level<levels;level++){
      matrix.makeScale(1.7,8,1.7).setPosition(origin.x,origin.y+level*8+4,origin.z);
      if(fall&&level>=cut)matrix.premultiply(fall);
      core.setMatrixAt(level,visible(level)?matrix:zero);
    }
    trimParts.forEach((piece,index)=>{
      const attached=visible(piece.level)&&(liveLevels&(1<<piece.level));
      const value=fall&&piece.level>=cut?matrix.multiplyMatrices(fall,piece.matrix):piece.matrix;
      crown.setMatrixAt(index,attached?value:zero);
    });
    mesh.instanceColor.needsUpdate=true;
    for(const batch of [mesh,core,crown])batch.instanceMatrix.needsUpdate=true;
  }
  function remove(block){if(block.alive){block.alive=false;destroyed++;}}
  function hit(pos,radius){
    blast(pos,radius,true);
    for(const building of buildings){
      const {origin,blocks,levels}=building;
      if(building.collapsed||Math.hypot(origin.x-pos.x,origin.z-pos.z)>radius+13)continue;
      let changed=false;
      for(const block of blocks)if(block.alive&&pos.distanceTo(block.pos)<=radius){remove(block);changed=true;fragments(block.pos,5,false);}
      if(!changed)continue;
      let supported=15;
      for(let level=0;level<levels;level++){
        let mask=0;
        for(let slot=0;slot<4;slot++)if(blocks[level*4+slot].alive)mask|=1<<slot;
        const links=supported&mask;
        if((links&(links-1))===0){
          Object.assign(building,{cut:level,stump:level,collapsed:true,falling:true,age:0,shed:0,sign:spread()>0?1:-1});
          collapsed++;fragments(pos,15,false,true);audio.play('fall');break;
        }
        supported=mask;
      }
      redraw(building,building.falling?transform.identity():null);
    }
  }
  function wreckage(building){
    const {origin,width,sign}=building;
    function settle(batch,pos,scale,rotation,color){
      dummy.position.copy(pos);dummy.scale.copy(scale);dummy.rotation.set(...rotation);dummy.updateMatrix();
      batch.setMatrixAt(batch.count,dummy.matrix);batch.setColorAt(batch.count++,color);
    }
    const vents=[];
    for(let index=0;index<74;index++){
      const angle=index*2.4,radius=Math.sqrt(random());
      const pos=origin.clone().add(vec((Math.cos(angle)*.77-sign*.21)*radius*width,(1-radius)*width*.29,Math.sin(angle)*radius*width*.67));
      const span=width*(.15+random()*.25),beam=index%5===0;
      const color=new THREE.Color(beam?0x282832:0x393943).multiplyScalar(.25+random()*.66);
      settle(ruins,pos,vec(span,beam?.49:span*.32,beam?.48:span*.69),[spread()*.63,angle,spread()*.71],color);
      if(index%5===0){
        pos.y+=span*.12;
        settle(coals,pos,vec(span*.84,.18,.28),[0,angle,spread()*.42],tint.setRGB(1.78,.18,.016));
        if(vents.length<5)vents.push(pos.clone());
      }
    }
    for(let index=0;index<16;index++){
      const pos=origin.clone().add(vec(spread()*width*.46,0,spread()*width*.47));
      const lean=spread()*.62,length=3+random()*width*.32,thick=.12+random()*.23;
      tint.setHex(0x30282a);
      for(const [angle,span] of [[lean,length],[lean+spread()*1.35,length*.38]]){
        direction.set(-Math.sin(angle),Math.cos(angle),0);
        pos.addScaledVector(direction,span*.5);
        settle(ruins,pos,vec(thick,span,thick),[0,0,angle],tint);
        pos.addScaledVector(direction,span*.5);
      }
    }
    for(const batch of [ruins,coals])batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
    building.vents=vents;building.burn=0;building.nextPuff=0;
  }
  function fracture(building){
    const {origin,width,blocks,cut}=building;
    const upper=blocks.find(block=>block.alive&&block.level>=cut);
    if(!upper)return;
    for(let index=0;index<24;index++){
      const plate=index%4===0,angle=index*2.4,length=2+(index*7.23)%6;
      dummy.position.set(origin.x+Math.cos(angle)*width*.41,origin.y+upper.level*8-length*.38,origin.z+Math.sin(angle)*width*.41);
      dummy.rotation.set(.28*Math.sin(index),angle,.48*Math.cos(index*5));
      dummy.scale.set(plate?width*.18:.21,length,plate?.63:.21);dummy.updateMatrix();
      torn.setMatrixAt(torn.count,matrix.multiplyMatrices(transform,dummy.matrix));
      torn.setColorAt(torn.count++,tint.setHex(plate?0x595963:0x4c3831));
    }
  }
  function collapse(building,dt){
    const {origin,cut,sign,blocks,width,height}=building;
    const age=building.age+=dt,progress=Math.min(1,age/fallTime),pivot=origin.y+cut*8;
    const angle=sign*(progress*.96+progress*progress*.49);
    const drop=progress*progress*(cut*8+height*.14);
    transform.makeRotationZ(angle).multiply(offset.makeTranslation(-origin.x,-pivot,-origin.z));
    transform.premultiply(offset.makeTranslation(origin.x-sign*progress*4,pivot-drop,origin.z+progress*progress*3));
    building.stump=Math.max(0,cut-Math.floor(drop/8));
    for(const block of blocks)if(block.alive){
      if(block.level<cut?block.level>=building.stump:direction.copy(block.pos).applyMatrix4(transform).y<2.6)remove(block);
    }
    if(age>=building.shed){
      building.shed=age+.079;
      const at=vec(origin.x+spread()*width*.42,pivot+(height-cut*8)*(.1+progress*.72),origin.z+width*.44).applyMatrix4(transform);
      at.y=Math.max(4,at.y);
      fragments(at,4,false,true);fragments(at,9,true);
      particle(at,vec(spread()*6,5,spread()*4),10+random()*7,2,'dust');
    }
    if(progress>.76&&!building.vents)wreckage(building);
    if(progress>=1){
      building.falling=false;for(const block of blocks)remove(block);
      const impact=origin.clone().add(vec(-sign*width*.57,2,2));
      blast(impact,13,true);fragments(impact,88,false);fragments(impact,21,false,true);
      for(let index=0;index<24;index++){
        const drift=vec(Math.cos(index*2.4),.12,Math.sin(index*2.4)).multiplyScalar(16+random()*25);
        particle(impact,drift,13+random()*13,1.35+random()*1.5,'dust');
      }
    }else fracture(building);
    redraw(building,building.falling?transform:null);
  }
  function burn(building,dt){
    building.burn+=dt;building.nextPuff-=dt;
    if(building.nextPuff>0)return;
    const fresh=building.burn<11,at=building.vents[Math.floor(random()*building.vents.length)];
    building.nextPuff=(fresh?.11:.29)+random()*.08;
    particle(at,vec(spread()*2,4+random()*5,spread()*2),fresh?8:5,1.25,'fire');
    particle(at,vec(3+spread()*1.7,7+random()*6,spread()*2),10+random()*6,5.5+random()*2,'smoke');
    if(random()<.34)fragments(at,3,true);
  }
  function updateDebris(dt){
    if(debris.length>3200)debris.splice(0,debris.length-3200);
    chunks.count=sparks.count=0;
    let count=0;
    for(const bit of debris){
      if((bit.life-=dt)<=0)continue;
      const {pos,velocity,scale,ember,color}=bit;
      velocity.y-=(ember?42:68)*dt;pos.addScaledVector(velocity,dt);bit.rot+=bit.spin*dt;
      const floor=(pos.z>48||Math.abs(pos.x)>144?0:2.9)+(ember?.1:scale.y*.43);
      if(pos.y<floor){
        pos.y=floor;velocity.y=Math.abs(velocity.y)*.31;velocity.x*=.74;velocity.z*=.74;bit.spin*=.77;
      }
      const batch=ember?sparks:chunks;
      if(ember){
        const heat=Math.min(1,bit.life*3.1),length=velocity.length();
        dummy.quaternion.setFromUnitVectors(up,direction.copy(velocity).normalize());
        dummy.scale.set(scale.x,.21+length*.047,scale.x).multiplyScalar(.37+heat*.63);
        tint.setRGB(color.r*heat,color.g*heat**3,color.b*heat**4);
      }else{
        dummy.rotation.set(bit.rot,bit.rot*.42,bit.rot*.8);dummy.scale.copy(scale).multiplyScalar(Math.min(1,bit.life));
        tint.copy(color);
      }
      dummy.position.copy(pos);dummy.updateMatrix();
      batch.setMatrixAt(batch.count,dummy.matrix);batch.setColorAt(batch.count++,tint);debris[count++]=bit;
    }
    debris.length=count;
  }
  function updateClouds(dt){
    if(clouds.length>1300)clouds.splice(0,clouds.length-1300);
    let count=0,smokeCount=0;
    for(const puff of clouds){
      if((puff.age+=dt)>=puff.life)continue;
      puff.pos.addScaledVector(puff.velocity,dt);
      if(puff.kind!=='fire'&&puff.kind!=='flash')smokeCount++;
      clouds[count++]=puff;
    }
    puffs.count=clouds.length=count;
    let haze=0,flame=smokeCount;
    for(const {kind,pos,size,age,life,seed} of clouds){
      const progress=age/life,remaining=1-progress;
      let alpha=remaining,width=size*(.68+progress*1.45),mode=1;
      if(kind==='flash'){
        tint.setRGB(4.2,2.8,1.4);width=size;mode=2;
      }else if(kind==='fire'){
        const heat=remaining**1.45;
        tint.setRGB(.045+3.455*heat,.014+.886*heat**2,.008+.092*heat**3);
        width=size*(.62+Math.sin(progress*Math.PI)*.65);alpha=Math.min(1,remaining*2.45);mode=2;
      }else if(kind==='exhaust'){
        tint.setRGB(.2,.23,.29);width=size*(.61+progress*1.76);alpha*=.49;mode=3;
      }else{
        const dust=kind==='dust',shade=.48+seed*.12;
        if(dust)tint.setRGB(.13,.109,.092);
        else tint.setRGB(.012+progress*.019,.014+progress*.022,.019+progress*.029);
        tint.multiplyScalar(shade);alpha=Math.min(1,age*9+.24)*Math.min(1,remaining*1.76)*(dust?.61:.93);
      }
      matrix.makeScale(width,alpha,mode).setPosition(pos);
      matrix.elements[1]=seed;matrix.elements[2]=age*(mode===2?1.4:.42);
      const slot=mode===2?flame++:haze++;
      puffs.setMatrixAt(slot,matrix);puffs.setColorAt(slot,tint);
    }
  }
  function update(dt){
    shake*=Math.exp(-dt*5);
    torn.count=0;
    for(const building of buildings){
      if(building.falling)collapse(building,dt);
      if(building.vents)burn(building,dt);
    }
    for(const light of lights)light.intensity*=Math.exp(-dt*4.7);
    for(const ring of rings)if(ring.visible){
      const progress=(ring.age+=dt)/ring.life;
      ring.scale.setScalar(1.5+ring.radius*progress**.79);ring.material.uniforms.opacity.value=Math.max(0,1-progress);
      ring.visible=progress<1;
    }
    updateDebris(dt);updateClouds(dt);
    for(const mesh of [chunks,sparks,puffs,torn])if(mesh.count){
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true;}
    }
  }
  function reset(){
    shake=destroyed=collapsed=chunks.count=sparks.count=puffs.count=torn.count=ruins.count=coals.count=debris.length=clouds.length=0;
    for(const light of lights)light.intensity=0;for(const ring of rings)ring.visible=false;
    for(const building of buildings){
      building.falling=building.collapsed=false;building.vents=null;building.cut=building.levels;
      for(const block of building.blocks)block.alive=true;redraw(building);
    }
  }
  function exhaust(pos,direction){particle(pos,direction.clone().multiplyScalar(-3.6),1.49,.6,'exhaust');}
  reset();return {reset,hit,blast,update,fragments,exhaust,get shake(){return shake;},
    stats:()=>({activeDebris:debris.length,collapsedBuildings:collapsed,destroyedBlocks:destroyed})};
}
