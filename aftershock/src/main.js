import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {FXAAPass} from 'three/addons/postprocessing/FXAAPass.js';
import {createCity,vec} from './city.js';
import {createAudio} from './audio.js';
import {createEffects} from './destruction.js';
import {createWeapons} from './weapons.js';
import {createUI,director} from './ui.js';

const canvas=document.querySelector('#world');
const renderer=new THREE.WebGLRenderer({canvas,powerPreference:'high-performance'});
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.35,2300);
camera.layers.enable(1);
scene.fog=new THREE.FogExp2(0x193459,.00145);
scene.add(new THREE.HemisphereLight(0xaacfff,0x423052,1.45));
const moon=new THREE.DirectionalLight(0x9cdfff,2.2);moon.position.set(-90,130,55);scene.add(moon);
const composer=new EffectComposer(renderer),bloom=new UnrealBloomPass(new THREE.Vector2(640,360),.35,.25,1.05);
composer.addPass(new RenderPass(scene,camera));composer.addPass(bloom);composer.addPass(new OutputPass());composer.addPass(new FXAAPass());
let quality=1;
function resize(){
  const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight);
  camera.aspect=width/height;camera.updateProjectionMatrix();
  const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(2050000/(width*height)))*quality;
  renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);composer.setPixelRatio(ratio);composer.setSize(width,height);bloom.setSize(width*ratio*.62,height*ratio*.62);
}
resize();window.addEventListener('resize',resize);
const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.minDistance=32;controls.maxDistance=480;controls.maxPolarAngle=Math.PI*.495;
controls.mouseButtons.LEFT=null;controls.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;
const state={started:false,demo:false,demoTime:0,clean:false,bullet:false,slow:0,follow:null,shot:null,mode:'defense',kind:'heavy',cam:true,aim:vec(),held:false};
const city=createCity(scene),{buildings}=city,audio=createAudio(),effects=createEffects(scene,buildings,audio),weapons=createWeapons(scene,buildings,effects,audio,state);
let fps=0,elapsed=0,worldTime=0,nextWave=7,frames=0,sampleTime=0,frameNumber=0;
function lens(fov){if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}}
function view(pos,at,fov){camera.position.copy(pos);camera.lookAt(at);lens(fov);}
function home(){
  camera.position.set(26,60,231);controls.target.set(0,35,-16);lens(53);controls.autoRotate=false;controls.update();
}
home();
function startGame(){
  if(state.started)return;
  state.started=true;document.body.classList.add('playing');home();nextWave=worldTime+5;
}
function resetCity(){
  weapons.reset();effects.reset();Object.assign(state,{held:false,shot:null,slow:0,demo:false,demoTime:0,bullet:false});
  nextWave=worldTime+7;home();
}
function toggleDemo(on=!state.demo){
  if(on){startGame();resetCity();state.demo=true;state.mode='defense';}
  else {state.demo=false;state.follow=state.shot=null;state.slow=0;nextWave=worldTime+7;home();}
}
function triggerSalvo(){startGame();weapons.salvo();nextWave=worldTime+11;}
function launchStrike(buildingIndex=0,missileCam=true){
  startGame();return weapons.strike(buildings[buildingIndex],missileCam);
}
function toggleCleanHud(on=!state.clean){state.clean=!!on;document.body.classList.toggle('clean',state.clean);}
function setBulletTime(on){state.bullet=!!on;}
function getStats(){return {fps,activeMissiles:weapons.missiles.length,activeInterceptors:weapons.interceptors.length,...effects.stats(),totalBuildings:buildings.length,mode:state.mode,missileCamActive:!!state.follow,demoActive:state.demo,cleanHud:state.clean,started:state.started,elapsed};}
const api=window.__GAME__={startGame,triggerSalvo,launchStrike,toggleDemo,toggleCleanHud,resetCity,setBulletTime,getStats};
const hud=createUI(state,api,audio,weapons,buildings),direct=director(state,weapons,buildings,api);
const picker=new THREE.Raycaster(),ground=new THREE.Plane(vec(0,1,0),-3);
const meshes=buildings.map(building=>building.mesh);
function aim(event){
  picker.setFromCamera(new THREE.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2),camera);
  if(state.mode==='defense'){state.held=true;weapons.focus(picker.ray);return;}
  const hit=picker.intersectObjects(meshes,false).find(result=>!buildings[meshes.indexOf(result.object)].collapsed);
  const point=hit?.point??picker.ray.intersectPlane(ground,vec());
  if(point&&point.length()<600)weapons.strike(hit?buildings[meshes.indexOf(hit.object)]:null,state.cam,state.kind,point);
}
canvas.addEventListener('pointerdown',event=>{if(event.button===0&&state.started&&!state.demo&&!state.follow&&!state.shot)aim(event);});
canvas.addEventListener('pointermove',event=>{if(state.held&&state.mode==='defense')aim(event);});
for(const name of ['pointerup','blur','pointercancel'])window.addEventListener(name,()=>state.held=false);
for(const name of ['pointerdown','keydown'])window.addEventListener(name,audio.wake,{capture:true,once:true});
const smooth=THREE.MathUtils.smoothstep,lerp=THREE.MathUtils.lerp;
const right=vec(),vertical=vec(),worldUp=vec(0,1,0),eye=vec(),focus=vec();
const streaks=[];
for(let index=0;index<92;index++){
  const angle=index*2.39996,phase=(index*.3587)%1;
  for(const side of [0,1])streaks.push(Math.cos(angle),Math.sin(angle),phase+side*2);
}
const rushShape=new THREE.BufferGeometry();rushShape.setAttribute('position',new THREE.Float32BufferAttribute(streaks,3));
const rush=new THREE.LineSegments(rushShape,new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,
  uniforms:{phase:{value:0},strength:{value:0}},
  vertexShader:`uniform float phase,strength;varying float alpha;
    void main(){float outer=step(2.,position.z);float seed=fract(position.z);
      float flight=fract(phase*(.85+seed*.6)+seed*9.3);
      float radial=.71+flight*.66+outer*(.06+seed*.21);
      alpha=strength*mix(.22,1.,outer)*sin(flight*3.14159);
      gl_Position=vec4(position.xy*radial,0.,1.);}`,
  fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.44,.76,1.,alpha);}` }));
rush.layers.set(1);rush.frustumCulled=false;rush.renderOrder=10;scene.add(rush);

function chase(item){
  const {pos,forward,curve,age,duration}=item;
  const speed=smooth(age/duration,.02,.98),distance=pos.distanceTo(curve.v2);
  right.crossVectors(forward,worldUp).normalize();vertical.crossVectors(right,forward).normalize();
  const vibration=.003+.009*speed;
  eye.copy(pos).addScaledVector(forward,-4.83).addScaledVector(right,-Math.min(1,camera.aspect/1.45)*(1.36+.39*speed))
    .addScaledVector(vertical,1.12+.36*speed).addScaledVector(right,vibration*Math.sin(age*93)).addScaledVector(vertical,vibration*Math.sin(age*117));
  focus.copy(pos).addScaledVector(forward,Math.max(42,distance)).lerp(curve.v2,smooth(distance,18,67)*.83);
  view(eye,focus,66+20*speed);camera.rotateZ(.0025*Math.sin(age*72)+.009*Math.sin(age*4.1));
  rush.material.uniforms.phase.value=age*2.05;rush.material.uniforms.strength.value=(.038+.105*speed)*(state.clean?.58:1);
}

function chooseOrbit(shot,radius){
  let best=0,minimum=Infinity;
  for(let sector=0;sector<20;sector++){
    const center=sector*Math.PI/10;
    let cost=1-Math.cos(center);
    for(const step of [-.29,-.145,0,.145,.29]){
      const angle=center+step,across=Math.sin(angle),back=Math.cos(angle);
      const left=shot.pos.x+across*radius,depth=shot.pos.z+back*radius;
      if(depth<-115||Math.abs(left)>94&&Math.abs(left)<170&&depth>27&&depth<152)cost+=1000;
      for(const building of buildings){
        if(building===shot.building||building.collapsed)continue;
        const dx=building.origin.x-shot.pos.x,dz=building.origin.z-shot.pos.z;
        const along=dx*across+dz*back,side=Math.abs(dx*back-dz*across);
        if(Math.hypot(along-radius,side)<building.width*.71+18)cost+=1000;
        if(along>0&&along<radius&&side<building.width*.72+3){
          const sight=lerp(shot.height*.44,12,along/radius);
          cost+=building.height>sight?15:1;
        }
      }
    }
    if(cost<minimum){minimum=cost;best=center;}
  }
  return best;
}
function orbit(shot,dt){
  const age=shot.age+=dt,progress=Math.min(1,age/shot.hold),height=shot.height;
  const radius=Math.max(76,height*1.16)*Math.max(1,.74/camera.aspect);
  shot.angle??=chooseOrbit(shot,radius);
  const angle=shot.angle+.29-progress*.58,lean=shot.building?.sign??0;
  const pullback=smooth(age,shot.hold+.33,shot.hold+1.45),fall=smooth(progress,.09,1);
  eye.set(shot.pos.x+Math.sin(angle)*radius,11+progress*14,shot.pos.z+Math.cos(angle)*radius);
  focus.set(shot.pos.x-lean*height*.23*Math.sin(progress*2.73),Math.max(10,height*(.47-fall*.38)),shot.pos.z);
  let fov=lerp(74,61,smooth(age,0,.66));
  if(pullback>0){
    if(!state.demo)home();
    const exit=camera.getWorldDirection(vec()).multiplyScalar(240).add(camera.position);
    eye.lerp(camera.position,pullback);focus.lerp(exit,pullback);fov=lerp(fov,camera.fov,pullback);
    if(Math.cos(shot.angle)<.72)eye.y+=Math.sin(pullback*Math.PI)*123;
  }
  view(eye,focus,fov);
  if(pullback===1)state.shot=null;
}
function cameraStep(dt){
  controls.enabled=!state.demo&&!state.follow&&!state.shot;
  rush.visible=!!state.follow;
  if(state.follow)chase(state.follow);
  else if(state.shot)orbit(state.shot,dt);
  else if(!state.demo){
    if(!state.started)camera.position.x+=Math.cos(worldTime*.15)*dt*1.2;
    if(camera.fov>65)home();
    controls.update(dt);
  }
}
let previous=performance.now();
function frame(now){
  const real=Math.max(0,(now-previous)/1000);previous=now;
  const dt=Math.min(real,state.demo?1:.5);elapsed+=dt;frames++;sampleTime+=real;
  if(sampleTime>=1){
    fps=Math.round(frames/sampleTime);frames=sampleTime=0;
    if(elapsed>2&&fps<42&&quality>.65){quality=Math.max(.65,quality-.12);resize();}
  }
  direct(dt,view);
  const scaled=dt*(state.slow>0?.25:state.bullet?.22:1);state.slow=Math.max(0,state.slow-dt);worldTime+=scaled;
  if(state.started&&!state.demo&&state.mode==='defense'&&worldTime>=nextWave){weapons.salvo(12);nextWave=worldTime+10;}
  weapons.update(scaled);
  const physics=state.shot?.age===0?dt*.25:scaled;
  const steps=Math.max(1,Math.ceil(physics/.032));for(let step=0;step<steps;step++)effects.update(physics/steps);
  cameraStep(dt);const base=camera.position.clone();
  if(state.started&&!state.follow)camera.position.addScaledVector(vec(Math.random()-.5,Math.random()-.5,0),effects.shake);
  city.update(worldTime);city.reflect(renderer,camera,worldTime,frameNumber++%2===0||state.shot?.age===dt);
  hud(elapsed);composer.render();camera.position.copy(base);requestAnimationFrame(frame);
}
frame(previous);
