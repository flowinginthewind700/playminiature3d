import"./three-renderer-DoaQo0MW.js";import{c as M}from"./index-D8J9B0Ml.js";import{cZ as C,dr as N,f as p,cr as d,cR as z,cK as S,cI as B}from"./three-core-DAKr0Irx.js";const H=new WeakMap,h=(e,n)=>e.getObjectByName(`mixamorig${n}`);function L(e,n){const t=H.get(e);if(t)return t;const s=M(n);s.position.set(0,0,0),s.rotation.set(0,0,0);const a=h(s,"Hips");if(!a)throw new Error("女主缺少 Hips");const l=new C(s),i=l.clipAction(e).setLoop(N,1).play();i.clampWhenFinished=!0;const f=e.duration,g=Math.round(f*48),u=Float32Array.from({length:g+1},(o,c)=>f*c/g),v=["Left","Right"].map((o,c)=>{const r=h(s,`${o}Arm`),m=h(s,`${o}Hand`);if(!r?.parent||!m)throw new Error(`女主缺少 ${o}Arm 或 Hand`);return{upper:r,wrist:m,parent:r.parent,sign:c===0?1:-1,values:new Float32Array(u.length*4)}}),b=new p(0,0,1),x=new p,w=new p,y=new d,$=new d,P=new d;for(const[o,c]of u.entries()){l.stopAllAction(),i.reset().play(),l.setTime(Math.min(c,f-1e-7)),s.updateMatrixWorld(!0),a.getWorldPosition(x);for(const r of v){r.wrist.getWorldPosition(w);const m=Math.abs(w.x-x.x),F=B.clamp(.44+(.165-m)*1.55,.33,.6);r.upper.getWorldQuaternion(y),r.parent.getWorldQuaternion($),P.setFromAxisAngle(b,r.sign*F),$.invert().multiply(P).multiply(y).normalize().toArray(r.values,o*4)}}const W=v.map(({upper:o,values:c})=>new z(`${o.name}.quaternion`,u,c)),_=new Set(W.map(o=>o.name)),k=e.tracks.filter(o=>!_.has(o.name)).map(o=>o.clone()),A=new S("walk · V0.2 摆臂修正",f,[...k,...W]);return H.set(e,A),l.uncacheRoot(s),A}const Q=`
  float surfaceHash(vec3 p) { return fract(sin(dot(p,vec3(127.1,311.7,83.41)))*43758.5453); }
  float surfaceNoise(vec3 p) {
    vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(surfaceHash(i),surfaceHash(i+vec3(1,0,0)),f.x),
    mix(surfaceHash(i+vec3(0,1,0)),surfaceHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(surfaceHash(i+vec3(0,0,1)),surfaceHash(i+vec3(1,0,1)),f.x),
    mix(surfaceHash(i+vec3(0,1,1)),surfaceHash(i+1.),f.x),f.y),f.z);
  }`,V={wood:{scale:"vec3(1.35,32.,27.)",color:"vec3(.77,.68,.56)",depth:.006,roughness:.83,metalness:0},stone:{scale:"vec3(10.,15.,10.)",color:"vec3(.75,.72,.62)",depth:.012,roughness:.9,metalness:0},ceramic:{scale:"vec3(19.,28.,19.)",color:"vec3(.82,.76,.60)",depth:.007,roughness:.87,metalness:0},oxidized:{scale:"vec3(19.,16.,19.)",color:"vec3(.71,.62,.51)",depth:.004,roughness:.67,metalness:.34},bark:{scale:"vec3(24.,3.1,24.)",color:"vec3(.67,.61,.50)",depth:.026,roughness:.94,metalness:0},moss:{scale:"vec3(18.,12.,19.)",color:"vec3(.68,.83,.49)",depth:.014,roughness:.97,metalness:0}};function R(e,n,t=!1,s=1){const a=V[n],l=e.onBeforeCompile;return t?(e.roughness=Math.max(n==="oxidized"?.62:.76,e.roughness),n!=="oxidized"&&(e.metalness*=.38)):(e.roughness=a.roughness,e.metalness=a.metalness),e.customProgramCacheKey=()=>`surface finish ${n} ${t} ${s}`,e.onBeforeCompile=(i,f)=>{l.call(e,i,f),i.vertexShader=`varying vec3 surfacePosition;varying vec3 finishWorld;
      ${i.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        surfacePosition=position;
        vec4 finishPoint=vec4(position,1.);
        #ifdef USE_INSTANCING
          finishPoint=instanceMatrix*finishPoint;
        #endif
        finishWorld=(modelMatrix*finishPoint).xyz;
      `)}`,i.fragmentShader=`varying vec3 surfacePosition;varying vec3 finishWorld;
      ${Q}
      ${i.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec3 source=${t?"surfacePosition*2.4":"surfacePosition"};
        float grain=surfaceNoise(source*${a.scale}${n==="bark"?"+vec3(.34*sin(source.y*1.7),0.,.38*sin(source.y*1.19))":""});
        float broad=surfaceNoise(finishWorld*2.1);
        ${n==="bark"?`float furrow=pow(1.-abs(sin(source.x*31.+source.z*23.+2.8*surfaceNoise(source*2.4))),7.);
        grain=clamp(grain-furrow*.23,0.,1.);`:""}
        ${n==="ceramic"?"float kiln=surfaceNoise(source*vec3(3.,13.,3.));grain=mix(grain,kiln,.22);":""}
        float strength=1.-smoothstep(11.,28.,distance(cameraPosition,finishWorld));
        float relief=(grain-.5)*${(a.depth*s).toFixed(4)}*strength;
        diffuseColor.rgb*=mix(vec3(1.),mix(${a.color},vec3(1.09),grain*.50+broad*.38),${t?".24":".81"});
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(grain-.46)*${t?".08":".16"},.24,1.);
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 ax=cross(sy,normal), ay=cross(normal,sx);
        float determinant=faceDirection*dot(sx,ax);
        normal=normalize(max(abs(determinant),1e-7)*normal-sign(determinant)*(dFdx(relief)*ax+dFdy(relief)*ay));
      `)}`},e}export{L as c,R as f,h};
