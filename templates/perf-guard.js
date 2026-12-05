/* ISAAC 全站 3D 性能保护 · perf-guard v1
   用法：<script defer src="/site-perf/perf-guard.js?v=1" data-ready="load|事件名" data-delay="1500"
          data-min-fps="45" data-window="2000" data-degrade="1" data-fallback-url="/xxx/"></script>
   流程：3D 就绪后测 2 秒帧率 → 低于门槛先降分辨率（window.__isaacMaxDpr，页面渲染器读取它）→ 再测一次仍低于门槛则退回图片版或加 html.perf-lite。
   网址加 ?nofallback=1 关闭。只读帧率，不改页面数据。 */
(()=>{'use strict';
const me=document.currentScript,ds=(me&&me.dataset)||{};
if(new URLSearchParams(location.search).get('nofallback')==='1')return;
const MIN=+ds.minFps||45,WIN=+ds.window||2000,DELAY=+ds.delay||0,READY=ds.ready||'load',FALLBACK=ds.fallbackUrl||'',DEGRADE=ds.degrade==='1';
const root=document.documentElement;
function measure(done){let t0=0,last=0,n=0,sum=0,hidden=false;const vis=()=>{if(document.hidden)hidden=true};document.addEventListener('visibilitychange',vis);
 function f(t){if(!t0){t0=last=t;requestAnimationFrame(f);return}const d=t-last;last=t;if(d<250){n++;sum+=d}
  if(t-t0<WIN){requestAnimationFrame(f);return}document.removeEventListener('visibilitychange',vis);done(n?1000/(sum/n):0,hidden)}
 requestAnimationFrame(f)}
function lite(fps){root.dataset.perf='lite';root.classList.add('perf-lite');
 if(FALLBACK){location.replace(FALLBACK+(FALLBACK.includes('?')?'&':'?')+'from=3d&fps='+Math.round(fps)+(location.hash||''))}}
function run(){measure((fps,hidden)=>{window.__isaacFps=Math.round(fps);if(hidden||fps>=MIN){root.dataset.perf='ok';return}
 if(DEGRADE&&!window.__isaacMaxDpr){window.__isaacMaxDpr=1;root.dataset.perf='degraded';dispatchEvent(new Event('resize'));
  setTimeout(()=>measure((f2,h2)=>{window.__isaacFps=Math.round(f2);if(h2||f2>=MIN)return;window.__isaacMaxDpr=.75;dispatchEvent(new Event('resize'));
   if(FALLBACK)setTimeout(()=>measure(f3=>{window.__isaacFps=Math.round(f3);if(f3<MIN)lite(f3)}),400)}),400);return}
 lite(fps)})}
const start=()=>setTimeout(run,DELAY);
if(READY==='load'){if(document.readyState==='complete')start();else addEventListener('load',start,{once:true})}
else if(READY==='isaac:entered'&&window.isaacEntry&&window.isaacEntry.state==='entered')start();
else addEventListener(READY,start,{once:true});
})();
