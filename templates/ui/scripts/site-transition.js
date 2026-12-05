/* Navigation feedback only. No request interception, prefetch, or artificial delay. */
(()=>{'use strict';if(window.top!==window||window.__isaacPageTransition)return;window.__isaacPageTransition=true;
const key='isaac:pending-page',html=document.documentElement;let watchdog=0,indicator=null;
const style=document.createElement('style');style.dataset.isaacTransition='1';style.textContent=`
.isaac-page-wait{position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:grid;place-items:center;opacity:0;visibility:hidden;animation:isaac-page-reveal .12s ease .16s forwards}
@keyframes isaac-page-reveal{from{visibility:visible;opacity:0}to{visibility:visible;opacity:1}}.isaac-page-wait>span{width:58px;height:58px;display:grid;place-items:center;border:1px solid #ffffff25;border-radius:16px;background:#111e;box-shadow:0 8px 28px #0003}
.isaac-page-wait>span:after{content:"";display:block;width:22px;height:22px;border:2px solid #ffffff30;border-top-color:#eee;border-radius:50%;animation:isaac-page-spin .8s linear infinite}
.isaac-page-wait:before{content:"";position:absolute;top:0;left:0;width:28%;height:2px;background:#bdbdbd;animation:isaac-page-track 1.2s ease-in-out infinite}
@keyframes isaac-page-spin{to{transform:rotate(360deg)}}@keyframes isaac-page-track{from{transform:translateX(-110%)}to{transform:translateX(460%)}}
@media(prefers-reduced-motion:reduce){.isaac-page-wait{animation-duration:.001s}.isaac-page-wait>span:after,.isaac-page-wait:before{animation:none}.isaac-page-wait:before{width:100%;opacity:.45}}
`;document.head.append(style);
function clear(){clearTimeout(watchdog);watchdog=0;indicator?.remove();indicator=null;html.removeAttribute('data-isaac-pending');try{sessionStorage.removeItem(key);}catch{}}
function documentURL(value){try{const u=new URL(value,location.href);if(!/^https?:$/.test(u.protocol)||u.origin!==location.origin)return null;if(u.pathname===location.pathname&&u.search===location.search)return null;
if(/^\/(?:api|wp-admin|wp-json|auth|account|ask|checkout|pay|payment)(?:\/|$)/.test(u.pathname)||/\/(?:download|downloads)(?:\/|$)/.test(u.pathname)||/\.(?:zip|txt|md|pdf|mp4|png|jpe?g|webp|svg|csv|json|xml|gz|woff2?)$/i.test(u.pathname))return null;
if(u.pathname==='/membership/'||u.searchParams.has('download'))return null;return u;}catch{return null;}}
function start(value){const url=documentURL(value);if(!url)return;clear();try{sessionStorage.setItem(key,JSON.stringify({url:url.href,at:Date.now()}));}catch{}
// Keep fast navigations entirely native. The current page remains usable while waiting.
indicator=document.createElement('div');indicator.className='isaac-page-wait';indicator.setAttribute('role','status');indicator.setAttribute('aria-label','正在加载页面');const mark=document.createElement('span');mark.setAttribute('aria-hidden','true');indicator.append(mark);document.body.append(indicator);html.setAttribute('data-isaac-pending','');
watchdog=setTimeout(clear,10000);
}
document.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;const a=event.composedPath().find(node=>node instanceof HTMLAnchorElement);if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self')||a.relList.contains('external')||a.closest('[data-no-transition]'))return;queueMicrotask(()=>{if(!event.defaultPrevented)start(a.href);});});
document.addEventListener('submit',event=>{const form=event.target;if(event.defaultPrevented||!(form instanceof HTMLFormElement)||form.method.toLowerCase()!=='get'||(form.target&&form.target!=='_self'))return;const submitter=event.submitter;if(submitter&&(submitter.hasAttribute('formaction')||submitter.hasAttribute('formtarget')||submitter.hasAttribute('formmethod')))return;const u=new URL(form.action,location.href);if(u.origin!==location.origin||!['/writing/','/strategy/','/skills/prompts/'].includes(u.pathname))return;u.search=new URLSearchParams(new FormData(form)).toString();queueMicrotask(()=>{if(!event.defaultPrevented)start(u.href);});});
// The existing menu owns this cancelable event; its navigation decisions have priority.
window.addEventListener('isaac:navigate',event=>queueMicrotask(()=>{if(!event.defaultPrevented&&event.detail?.href)start(event.detail.href);}));
addEventListener('pageshow',clear);addEventListener('pagehide',()=>{clearTimeout(watchdog);});addEventListener('popstate',clear);addEventListener('focus',clear);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')clear();});
clear();
})();
