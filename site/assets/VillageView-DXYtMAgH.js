import"./three-renderer-DoaQo0MW.js";import{c as k,l as S,H as x,T as w}from"./ThirdPersonController-BjaCiSHG.js";import{b as C,d as P}from"./index-D8J9B0Ml.js";import{P as q}from"./three-core-DAKr0Irx.js";import"./surfaceFinish-HKp4G5CM.js";function D(c,i,p){const s=new AbortController;c.innerHTML=`
    <div class="page-heading"><div><h1>遗落小镇</h1><p>角色移动与建筑比例测试场</p></div><span class="pill">V0.1</span></div>
    <div class="panel village-panel">
      <div class="viewport village-viewport">
        <div class="stage-message" role="status">正在加载女主与四栋建筑…</div>
        <div class="scene-hud" hidden><span class="position"></span></div>
        <button type="button" class="reset-view" disabled>回到起点</button>
      </div>
      <div class="village-footer">
        <div class="game-controls"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>移动</span><span>按住左键拖动环顾，松开停止</span></div>
        <p>沿广场直走上旅馆台阶，右侧缓坡通往温室。</p>
      </div>
    </div>`;const n=c.querySelector(".village-viewport"),m=n.querySelector(".stage-message"),g=n.querySelector(".scene-hud"),y=g.querySelector(".position"),v=n.querySelector(".reset-view"),{scene:r,terrain:u}=k(),o=new q(55,1,.055,120);o.position.set(0,3.3,12.8),o.lookAt(0,1.1,3),i.attach(n,o,"遗落小镇第三人称测试场景");const f=i.renderer.domElement;let a,b="";const l=[];return i.run(r,o,e=>{if(!a)return;a.update(e);const{feet:t,cameraDistance:d}=a,h=`${t.y>1.1?"旅馆平台":t.x>4.6&&t.y>=.89?"温室平台":t.x>4.6&&t.y>.02?"缓坡":t.y>.02?"台阶":"平地"} · 高度 ${t.y.toFixed(2)} · 镜头 ${d.toFixed(2)}`;h!==b&&(y.textContent=b=h)}),Promise.all([p.instantiate("heroine"),S(p,r,u,s.signal).then(e=>(s.signal.aborted||l.push(e.group),e))]).then(([e,{failures:t}])=>{if(s.signal.aborted)return;const d=new x(e,C.get("heroine").animations.walk);r.add(e.model),l.push(e.model),a=new w(e.model,d,o,u,f,s.signal),v.disabled=!1,v.onclick=()=>a?.reset(),g.hidden=!1,n.dataset.sceneState=t.length?"partial":"ready",m.textContent=t.length?`建筑加载失败：${t.join("、")}`:""}).catch(e=>{s.signal.aborted||(console.error(e),n.dataset.sceneState="error",m.textContent="女主模型或行走动画加载失败。请检查资产后刷新。")}),()=>{s.abort(),l.forEach(e=>e.removeFromParent()),i.detach(),P(r)}}export{D as mountVillage};
