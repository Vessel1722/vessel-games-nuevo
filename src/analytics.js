import {SUPA,ANON} from './config.js';
const sid=()=>{let v=localStorage.getItem('vg_analytics_session_v1');if(!v){v='vg_'+Date.now()+'_'+Math.random().toString(16).slice(2);localStorage.setItem('vg_analytics_session_v1',v)}return v};
const geo=()=>{try{return JSON.parse(localStorage.getItem('vg_analytics_city_cache_v1')||'{}')}catch{return{}}};
async function refreshGeo(){const g=geo();if(g._ts&&Date.now()-g._ts<864e5)return;try{const r=await fetch('https://ipwho.is/');const d=await r.json();localStorage.setItem('vg_analytics_city_cache_v1',JSON.stringify({city:d.city||'',region:d.region||'',country:d.country||'',_ts:Date.now()}))}catch{}}
/* Dispositivo (2026-12-30, mejora de Analítica): se deriva del
   user-agent en cada evento y viaja en metadata.device, para que el
   panel pueda separar móvil / tablet / PC sin tocar la tabla. */
const device=()=>{try{const ua=navigator.userAgent||'';if(/iPad|Tablet|PlayBook|Silk/i.test(ua))return 'Tablet';if(/Mobi|Android|iPhone|iPod|Windows Phone/i.test(ua))return 'Móvil';return 'PC'}catch{return ''}};
export function track(type,data={}){
 const send=()=>{const g=geo();fetch(SUPA+'/rest/v1/vg_analytics_events',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+ANON,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({session_id:sid(),event_type:type,product_id:data.product_id||null,product_name:data.product_name||null,section:data.section||null,scroll_depth:data.scroll_depth??null,city:g.city||'',region:g.region||'',country:g.country||'',metadata:{tracker:'nuevo',path:location.pathname,hash:location.hash,referrer:document.referrer||'',device:device(),ts:new Date().toISOString(),...(data.metadata||{})}})}).catch(()=>{})};
 if('requestIdleCallback'in window)requestIdleCallback(()=>{refreshGeo().finally(send)},{timeout:4000});else setTimeout(send,1200);
}
