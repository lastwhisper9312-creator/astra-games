import * as THREE from 'three';
export const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const cube=new THREE.BoxGeometry();
let seed=739;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
function facade(index){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=1024;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#071122';ctx.fillRect(0,0,512,1024);
  const columns=[8,7,9,6][index],pitch=256/columns;
  for(let row=0;row<32;row++){
    const occupancy=.08+rand()**2*.65,warm=rand()<[.26,.78,.48,.16][index];
    for(let col=0;col<columns*2;col++){
      const lit=rand()<occupancy,left=col*pitch+2,top=row*32+3;
      const width=pitch-(index===3?11:4),height=index===1?16:23;
      ctx.fillStyle=lit?((rand()<.78)===warm?'#ffc17b':'#86d8fb'):'#20405a';
      ctx.globalAlpha=lit?.55+rand()*.45:.26+rand()*.48;
      ctx.fillRect(left,top,width,height);
      ctx.globalAlpha=.64;ctx.fillStyle='#08162b';
      ctx.fillRect(left+width*.52,top,1.6,height);
      if(lit&&rand()<.4)ctx.fillRect(left,top,width,rand()*height*.6);
      ctx.fillStyle='#345372';ctx.globalAlpha=.45;ctx.fillRect(left,top+height,width,1.5);
    }
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({color:0x829ab6,map:texture,roughness:.53,metalness:.23,
    emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.63});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec2 tile=vec2(float(gl_InstanceID%2),float((gl_InstanceID/4+gl_InstanceID%4*3)%8));
      vMapUv=(uv+tile)/vec2(2.,8.);
      if(abs(normal.y)>.5)vMapUv=vec2(.001,.001);
      vEmissiveMapUv=vMapUv;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance*=vColor.rgb;`);
  };
  return material;
}
function atmosphere(scene){
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1600,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`varying vec3 dir;
    float hash(vec2 uv){return fract(sin(dot(uv,vec2(41.3,289.1)))*43758.54);}
    float noise(vec2 uv){vec2 cell=floor(uv),f=fract(uv);f=f*f*(3.-2.*f);return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y);}
    void main(){vec3 d=normalize(dir);float h=max(0.,d.y);vec2 uv=d.xz/(abs(d.y)+.32)*4.;
    float clouds=noise(uv)*.55+noise(uv*3.)*.28+noise(uv*8.)*.17;
    vec3 col=mix(vec3(.002,.006,.024),vec3(.029,.121,.257),exp(-h*5.));
    col*=.48+smoothstep(.31,.74,clouds)*.76;
    col+=vec3(.083,.026,.015)*exp(-h*15.);
    col=mix(vec3(.018,.042,.088),col,smoothstep(.0,.115,h));
    float moon=distance(d,normalize(vec3(-.61,.226,-1.)));
    col+=vec3(.48,.79,1.)*(1.28*(1.-smoothstep(.027,.029,moon))+.14*exp(-moon*11.)+.22*exp(-moon*47.));
    vec3 star=d*370.;vec3 cell=floor(star);
    col+=smoothstep(.09,.34,h)*step(.994,hash(cell.xy+cell.z*.173))*(1.-smoothstep(.0,.45,length(fract(star)-.5)))*.6;
    gl_FragColor=vec4(col,1.);}` }));scene.add(sky);
  sky.frustumCulled=false;
  for(const radius of [810,595]){
    const buffer=[],indices=[],colors=[],segments=640;
    for(let part=0;part<segments;part++){
      const angle=part*2*Math.PI/segments,id=part*2,next=(id+2)%(segments*2);
      const height=(radius===810?50:28)+13*Math.sin(angle*15+radius)+8*Math.cos(angle*31)+4*Math.sin(angle*97)+rand()*5;
      const foot=radius-85+26*Math.sin(angle*11)+31*Math.cos(angle*7+radius);
      buffer.push(Math.cos(angle)*foot,-1,Math.sin(angle)*foot,Math.cos(angle)*radius,height,Math.sin(angle)*radius);
      colors.push(.018,.042,.088,...(radius===810?[.012,.032,.073]:[.005,.016,.046]));
      indices.push(id,id+1,next,id+1,next+1,next);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(buffer,3));geo.setIndex(indices);
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    scene.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide})));
  }
}
function ocean(scene){
  const target=new THREE.WebGLRenderTarget(640,320,{type:THREE.HalfFloatType});
  const mirror=new THREE.PerspectiveCamera();
  const uniforms={clock:{value:0},reflection:{value:target.texture},projector:{value:new THREE.Matrix4()}};
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(4200,4200),new THREE.ShaderMaterial({uniforms,
    vertexShader:`varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`uniform sampler2D reflection;uniform float clock;uniform mat4 projector;varying vec3 world;
    float wave(vec2 point,float footprint){
      float swell=sin(dot(point,vec2(.076,.34))+sin(point.x*.24+clock*.5)-clock*.83);
      float ripple=sin(point.y*1.24+sin(point.x*.84+clock)+clock*1.7);
      float chop=sin(point.y*3.8+point.x*.34+sin(point.x*1.37)-clock*2.2);
      return swell*.6*(1.-smoothstep(2.,7.,footprint))+ripple*.61*(1.-smoothstep(.6,2.1,footprint))
        +chop*.28*(1.-smoothstep(.18,.65,footprint));
    }
    void main(){
      vec4 clip=projector*vec4(world,1.);vec2 uv=clip.xy/max(clip.w,.001)*.5+.5;
      vec3 eye=normalize(cameraPosition-world);float dist=length(cameraPosition-world);
      float detail=(1.-smoothstep(45.,480.,dist))*smoothstep(.03,.35,eye.y);
      vec2 point=world.xz;float footprint=length(fwidth(point));
      float height=wave(point,footprint)*detail;
      vec3 normal=normalize(vec3(.063*detail*wave(point.yx*.62,footprint*.62),1.,.12*height));
      float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      uv+=normal.xz*vec2(.084,.285);
      vec2 edge=smoothstep(vec2(0.),vec2(.04),min(uv,1.-uv));
      vec2 streak=vec2(0.,.005+detail*(.014+.012*abs(height)));
      vec3 shine=texture2D(reflection,uv).rgb*.44;
      shine+=(texture2D(reflection,uv-streak).rgb+texture2D(reflection,uv+streak).rgb)*.2;
      shine+=(texture2D(reflection,uv-2.6*streak).rgb+texture2D(reflection,uv+2.6*streak).rgb)*.08;
      shine+=max(shine-vec3(.16),0.)*vec3(.6,.21,.34)*detail;
      vec3 sea=vec3(.002,.018,.034)*(1.+height*.19)+vec3(.004,.014,.027)*fresnel;
      sea+=shine*(.42+.43*fresnel)*edge.x*edge.y;
      gl_FragColor=vec4(mix(sea,vec3(.018,.042,.088),smoothstep(240.,535.,dist)),1.);
    }` }));
  mesh.rotation.x=-Math.PI/2;scene.add(mesh);
  return (renderer,camera,time,refresh)=>{
    uniforms.clock.value=time;if(!refresh)return;
    mirror.copy(camera);mirror.layers.set(0);mirror.position.y*=-1;
    const direction=camera.getWorldDirection(vec());direction.y*=-1;
    mirror.lookAt(direction.add(mirror.position));mirror.updateMatrixWorld();
    uniforms.projector.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    mesh.visible=false;renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null);mesh.visible=true;
  };
}

export function createCity(scene){
  atmosphere(scene);
  const reflect=ocean(scene),buildings=[],beams=[];
  const glass=Array.from({length:4},(_,index)=>facade(index));
  const fixed=[],dark=0x101d30,cyan=0x29cdff,gold=0xff902c,red=0xff3316;
  const solid=new THREE.MeshBasicMaterial(),dummy=new THREE.Object3D();
  function batch(list,parent){
    const mesh=new THREE.InstancedMesh(cube,solid,list.length);
    list.forEach(([x,y,z,width,height,depth,color,glow=1,angle=0],id)=>{
      dummy.position.set(x,y,z);dummy.scale.set(width,height,depth);dummy.rotation.z=angle;dummy.updateMatrix();
      mesh.setMatrixAt(id,dummy.matrix);mesh.setColorAt(id,new THREE.Color(color).multiplyScalar(glow));
    });parent.add(mesh);return mesh;
  }
  const box=(...args)=>fixed.push(args);
  box(0,1,-39,288,3,174,dark);
  for(let lane=-4;lane<=4;lane++){
    const x=lane*32+15;
    for(const side of [-1,1])box(x+side*2,2.55,-40,.16,.1,170,gold,.78);
    for(let z=-120;z<45;z+=6)box(x,2.6,z,.17,.12,2,0xbbeeff);
  }
  for(const z of [-103,-70,-37,-4,30,46]){
    box(0,2.6,z,287,.12,4,0x24354a);
    for(const side of [-1,1])box(0,2.72,z+side*1.8,287,.1,.19,z===46?cyan:gold,.92);
    for(let x=-140;x<142;x+=9){box(x,4.3,z,.16,3.6,.16,dark);box(x,6,z,.52,.42,.5,0xffbd62,1.38);}
  }
  for(let x=-138;x<=138;x+=6){
    box(x,.94,48.1,5.5,1.55,.35,0x153249);box(x,1.82,48.3,4.8,.26,.25,cyan,.95);
    box(x-2.65,1.05,48.4,.52,2.5,.68,0x091220);
  }
  for(const side of [-1,1]){
    const x=side*134;
    box(x,1,91,28,3,88,dark);box(x,2.6,91,27,.2,87,0x233449);
    for(const edge of [-12,12])box(x+edge,2.8,91,.22,.16,88,gold,.91);
    for(let z=52;z<134;z+=6)box(x-side*14,1.65,z,.45,.41,5,cyan,1.14);
    for(const z of [54,87,119]){
      for(const sign of [-1,1]){
        box(x+sign*7,14,z,1.3,24,1.6,0x973c21,1,sign*.18);
        box(x+sign*7,14,z+1,.23,24,.3,gold,.9,sign*.18);
      }
      box(x,30,z,1.3,15,1.4,0x773724);box(x,37.5,z,.72,.72,.72,red,4.5);
      box(x-side*7,25.8,z,39,.71,2,0x964125);box(x-side*7,27.3,z,39,.25,1.9,0xcd753f,.85);
      for(let panel=0;panel<20;panel++)box(x+side*(11.5-panel*1.95),26.54,z,.21,2.38,.35,0xb9542d,.72,panel%2?.92:-.92);
      box(x+side*5,31.85,z,.18,13.7,.19,0xab8c72,1,side*.8);
      box(x-side*12,32,z,.19,26,.23,0xdab889,.82,-side*1.16);box(x-side*22,20,z,.15,12,.15,0xc59570);
      box(x-side*22,14,z,1.3,.85,1.4,0x49372f);box(x+side*9,24.3,z,5,2.3,3,0x3c4350);
      box(x+side*9,24.8,z+1.55,4.6,.64,.18,0xffbe72,.83);
      for(let count=0;count<10;count++)box(x-9+count%5*4,4,z-7-5*Math.floor(count/5),3.7,3,4.6,[0x882e26,0x345475,0x896337][count%3]);
    }
    box(side*174,10,-6,64,2,10,0x273a56);box(side*174,11,-1,64,.3,.4,cyan,.93);
    for(let lane=150;lane<210;lane+=14)box(side*lane,5,-6,2,10,5,dark);
  }
  const sites=[[0,-23,13],[26,-52,11],[-30,-51,9],[53,-21,8]];
  for(const [row,z] of [13,-21,-54,-87].entries())for(const x of [-122,-92,-62,-32,0,31,62,92,122]){
    if(sites.some(site=>Math.abs(site[0]-x)<20&&Math.abs(site[1]-z)<20)||row===0&&Math.abs(x)<40)continue;
    sites.push([x,z,Math.floor(2+rand()*[2,5,6,7][row])]);
  }
  sites.slice(0,32).forEach(([x,z,levels],index)=>{
    const width=index===0?24:14+rand()*8,step=8,height=levels*step;
    const origin=vec(x,2.8,z),blocks=[],trim=[],trimParts=[];
    const accent=[cyan,0xffa343,0x659bff,0xf66953,0x6fffee][index%5];
    const mesh=new THREE.InstancedMesh(cube,glass[index%4],levels*4);mesh.frustumCulled=false;
    scene.add(mesh);
    function detail(level,left,up,back,...shape){
      trim.push([x+left,origin.y+up,z+back,...shape]);trimParts.push({level,matrix:new THREE.Matrix4()});
    }
    for(let level=0;level<levels;level++){
      const span=width*(1-(index%3===0?Math.floor(level/4)*.09:0));
      for(let slot=0;slot<4;slot++){
        const pos=vec((slot%2-.5)*span/2,(level+.5)*step,(Math.floor(slot/2)-.5)*span/2).add(origin);
        const matrix=new THREE.Matrix4().makeScale(span/2-.11,step-.14,span/2-.11).setPosition(pos);
        mesh.setColorAt(blocks.length,new THREE.Color(1,1,1));
        mesh.setMatrixAt(blocks.length,matrix);blocks.push({pos,matrix,level,slot,alive:true});
      }
      const top=(level+1)*step;
      if(level===levels-1||level%4===3){
        detail(level,0,top,0,span+.22,.43,span+.22,0x14253a);
        for(const side of [-1,1]){
          detail(level,0,top+.08,side*span/2,span,.27,.36,accent,.9);
          detail(level,side*span/2,top+.08,0,.36,.27,span,accent,.82);
        }
      }
      if(index%2===0)for(const side of [-1,1])detail(level,side*(span/2-.15),top-step/2,span/2,.27,step,.28,accent,.78);
    }
    const core=new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({color:0x39343b,roughness:.91}),levels);
    core.frustumCulled=false;scene.add(core);
    const roof=levels-1,mast=index<3?12:5;
    detail(roof,0,height+1.4,0,width*.41,2.8,width*.38,0x193349);
    detail(roof,0,height+2.82,width*.19,width*.41,.19,.21,accent,.88);
    detail(roof,0,height+3.35,0,1.67,1.1,1.67,0x31455b);
    detail(roof,0,height+mast/2+3.7,0,.31,mast,.31,0x7090ad);
    detail(roof,0,height+mast+3.8,0,.69,.74,.69,red,4.6);
    for(const side of [-1,1])detail(roof,side*width*.27,height+.78,-width*.14,width*.098,1.32,width*.28,0x293852);
    const crown=batch(trim,scene);crown.frustumCulled=false;
    trimParts.forEach((piece,id)=>crown.getMatrixAt(id,piece.matrix));
    buildings.push({origin,blocks,mesh,levels,core,crown,trimParts,height,width,index});
  });
  box(0,.17,-177,630,1.4,103,0x0b192e);
  for(let row=0;row<4;row++){
    for(let col=-34;col<=34;col++)box(col*9,1,-135-row*25,6,.18,.27,(col+row)%3?0x407d9a:0xe1984a,.65);
  }
  for(let count=0;count<165;count++){
    const x=rand()*620-310,z=-140-rand()*80,height=4+rand()*27;
    box(x,height/2,z,10,height,10,0x12233b);box(x,height,z,1,.5,1,count%2?red:cyan,count%2?3.8:.78);
    for(let row=2;row<height;row+=3)box(x,row,z+5,rand()*8,.36,.2,row%2?gold:cyan,.58);
  }
  batch(fixed,scene);
  const beamShape=new THREE.ConeGeometry(12,148,40,1,true).translate(0,-74,0);
  const beamLight=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying float fade;varying vec3 vNormal,vView;
      void main(){vec4 point=modelViewMatrix*vec4(position,1.);fade=uv.y;vNormal=normalMatrix*normal;
        vView=-point.xyz;gl_Position=projectionMatrix*point;}`,
    fragmentShader:`varying float fade;varying vec3 vNormal,vView;
      void main(){float feather=pow(abs(dot(normalize(vNormal),normalize(vView))),2.6);
        gl_FragColor=vec4(.23,.55,1.,feather*smoothstep(.02,.95,fade)*.135);}`});
  for(const x of [-93,-42,42,93]){
    const beam=new THREE.Mesh(beamShape,beamLight);
    beam.position.set(x,4,39);scene.add(beam);beams.push(beam);
  }
  return {buildings,reflect,update(time){beams.forEach((beam,index)=>beam.rotation.set(2.89,.2,Math.sin(time*.48+index*2)*.85));}};
}
