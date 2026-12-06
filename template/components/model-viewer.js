(() => {
"use strict";
const L=window.ReportModel3D;
function demo() {
  const positions=[], normals=[];
  const corners=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
  const faces=[[0,3,2,1,0,0,-1],[4,5,6,7,0,0,1],[0,4,7,3,-1,0,0],[1,2,6,5,1,0,0],[0,1,5,4,0,-1,0],[3,7,6,2,0,1,0]];
  for(const [a,b,c,d,...n] of faces) for(const i of [a,b,c,a,c,d]){positions.push(...corners[i]);normals.push(...n);}
  const floats=new Float32Array([...positions,...normals]), bytes=floats.byteLength, half=bytes/2;
  const nodes=[];
  function box(mesh,translation,scale){nodes.push({mesh,translation,scale});}
  box(0,[0,-.12,0],[5,.18,2.4]);
  box(1,[0,1.1,0],[4.3,.25,1.4]);
  for(const x of [-1.4,0,1.4]){
    box(0,[x,.48,-.38],[.23,1,.23]);box(0,[x,.48,.38],[.23,1,.23]);
    box(2,[x,1.4,0],[.1,.38,1.55]);
  }
  for(const z of [-.7,.7])box(2,[0,1.35,z],[4.3,.16,.08]);
  const colors=[[.26,.32,.4,1],[.16,.42,.62,1],[.12,.63,.62,1]];
  const doc={asset:{version:"2.0"},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,
    buffers:[{byteLength:bytes}],bufferViews:[{buffer:0,byteLength:half,target:34962},{buffer:0,byteOffset:half,byteLength:half,target:34962}],
    accessors:[{bufferView:0,componentType:5126,count:36,type:"VEC3",min:[-.5,-.5,-.5],max:[.5,.5,.5]},
      {bufferView:1,componentType:5126,count:36,type:"VEC3"}],
    meshes:colors.map((_,material)=>({primitives:[{attributes:{POSITION:0,NORMAL:1},material}]})),
    materials:colors.map(baseColorFactor=>({pbrMetallicRoughness:{baseColorFactor,metallicFactor:0,roughnessFactor:.85}}))};
  const encoded=new TextEncoder().encode(JSON.stringify(doc)), len=(encoded.length+3)&~3;
  const out=new ArrayBuffer(28+len+bytes), dv=new DataView(out), u=new Uint8Array(out);
  [0x46546c67,2,out.byteLength,len,0x4e4f534a].forEach((v,i)=>dv.setUint32(i*4,v,true));
  u.fill(32,20,20+len);u.set(encoded,20);
  dv.setUint32(20+len,bytes,true);dv.setUint32(24+len,0x004e4942,true);u.set(new Uint8Array(floats.buffer),28+len);
  return out;
}
function dispose(model){
  model?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of [].concat(o.material??[])){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}}});
}
function mount(root){
  const host=root.querySelector("[data-model-canvas]"), status=root.querySelector("[data-model-status]");
  if(!host||!status)return;
  const fail=(message)=>{root.dataset.state="failed";status.textContent=message;};
  if(!L){fail("三维组件未加载，保留静态图。");return;}
  let renderer, model, epoch=0;
  try{renderer=new L.WebGLRenderer({alpha:true,antialias:true});}catch{fail("浏览器未启用 WebGL，保留静态图。");return;}
  const scene=new L.Scene(), camera=new L.OrthographicCamera(-2,2,2,-2,.01,100);
  scene.add(new L.HemisphereLight(0xf3f8ff,0xa0a5b2,2.3));
  const light=new L.DirectionalLight(0xffffff,2);light.position.set(4,7,3);scene.add(light);
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.append(renderer.domElement);
  const canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute("aria-label","三维视图，方向键转动，加减键缩放");
  const controls=new L.OrbitControls(camera,canvas);
  controls.enableDamping=false;controls.minZoom=.45;controls.maxZoom=12;
  const render=()=>renderer.render(scene,camera);
  const resize=()=>{const {clientWidth:w,clientHeight:h}=host;if(!w||!h)return;
    const aspect=w/h, span=aspect>=1?1.18:1.18/aspect;
    camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;
    camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();};
  new ResizeObserver(resize).observe(host);controls.addEventListener("change",render);
  const views={whole:[1.3,.95,1.6],front:[0,0,2],top:[0,2,.001]};
  function preset(view){
    camera.position.set(...(views[view]??views.whole));controls.target.set(0,0,0);
    camera.zoom=1;camera.updateProjectionMatrix();controls.update();render();
    root.querySelectorAll("[data-model-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.modelView===view)));
  }
  canvas.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","=","-"].includes(e.key))return;
    e.preventDefault();
    if(e.key.startsWith("Arrow")){
      const p=camera.position.clone().sub(controls.target),s=p.length(),theta=Math.atan2(p.x,p.z),phi=Math.acos(Math.max(-1,Math.min(1,p.y/s)));
      const t=theta+({ArrowLeft:-.15,ArrowRight:.15}[e.key]??0), q=Math.max(.01,Math.min(Math.PI-.01,phi+({ArrowUp:-.15,ArrowDown:.15}[e.key]??0)));
      camera.position.set(s*Math.sin(q)*Math.sin(t),s*Math.cos(q),s*Math.sin(q)*Math.cos(t)).add(controls.target);
    }else{camera.zoom=Math.max(.45,Math.min(12,camera.zoom*(e.key==="-"?.88:1.14)));camera.updateProjectionMatrix();}
    controls.update();render();
  });
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();++epoch;fail("三维图形上下文已中断，保留静态图。");});
  canvas.addEventListener("webglcontextrestored",()=>{if(model){root.dataset.state="ready";status.textContent="已恢复三维视图。";render();}});
  const loader=new L.GLTFLoader();
  async function load(source,label){
    const generation=++epoch;root.dataset.state="loading";status.textContent="正在加载三维模型…";
    let next;
    try{
      const buffer=await source;
      if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<20)throw Error("无效 GLB");
      const h=new DataView(buffer);if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==buffer.byteLength)throw Error("仅支持自包含 GLB 2.0");
      const n=h.getUint32(12,true);if(n>buffer.byteLength-20||h.getUint32(16,true)!==0x4e4f534a)throw Error("GLB JSON块无效");
      const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
      if([...(meta.buffers??[]),...(meta.images??[])].some(x=>x.uri&&!x.uri.startsWith("data:")))throw Error("请使用内嵌资源的 GLB");
      next=(await loader.parseAsync(buffer,"")).scene;
      if(generation!==epoch){dispose(next);return;}
      const bounds=new L.Box3().setFromObject(next), v=new L.Vector3(), dimensions=bounds.getSize(v);
      const size=Math.max(dimensions.x,dimensions.y,dimensions.z);
      if(!Number.isFinite(size)||size<=0)throw Error("无可见模型");
      next.position.sub(bounds.getCenter(new L.Vector3()));const group=new L.Group();
      group.add(next);group.scale.setScalar(2/size);
      if(model){scene.remove(model);dispose(model);}
      model=group;scene.add(model);
      root.dataset.state="ready";status.textContent=label+" · 可拖动旋转、滚轮缩放";resize();preset("whole");
    }catch(error){dispose(next);if(generation===epoch)fail("三维模型未加载，保留静态图："+error.message);}
  }
  root.querySelectorAll("[data-model-view]").forEach(b=>b.addEventListener("click",()=>preset(b.dataset.modelView)));
  root.querySelector("[data-model-file]")?.addEventListener("change", e=>{
    const f=e.target.files?.[0];if(f)load(f.arrayBuffer(),f.name);e.target.value="";
  });
  const loadDefault=()=>{
    const id=root.dataset.modelPayload; const payload=id?document.getElementById(id):null;
    if(payload){
      load(Promise.resolve().then(()=>Uint8Array.from(atob(payload.textContent.trim()),c=>c.charCodeAt(0)).buffer),"本地模型");
    }else if(root.hasAttribute("data-model-demo"))load(demo(),"示例模型");
    else {root.dataset.state="idle";status.textContent="请选择本机的自包含 GLB 文件。";}
  };
  root.querySelector("[data-model-reset]")?.addEventListener("click",()=>root.dataset.state==="ready"?preset("whole"):loadDefault());
  loadDefault();
}
document.querySelectorAll("[data-report-model]").forEach(mount);
})();