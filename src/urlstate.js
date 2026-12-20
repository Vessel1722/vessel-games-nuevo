/* Estado compartible en el hash de la SPA: #seccion?param=valor&...
   Las secciones escriben sus filtros con replaceState (sin disparar
   hashchange ni recargar) y los leen al montar o al cambiar el hash. */
export function hashParts(){
 const h=location.hash.replace(/^#/,'');
 const i=h.indexOf('?');
 return{sec:i<0?h:h.slice(0,i),params:new URLSearchParams(i<0?'':h.slice(i+1))};
}
/* Links de la tienda vieja (?seccion=...) que ya circulan en WhatsApp,
   Facebook e Instagram: al migrar el dominio deben caer en la misma
   sección, no en el inicio. Devuelve la sección nueva o null. */
const LEGACY={'xbox':'xbox','xbox-one-series':'xbox','cuentas':'cuentas','xbox-cuentas':'cuentas','retro':'cuentas','xbox-retro':'cuentas','gaming':'coins','coins':'coins','ofertas':'inicio','inicio':'inicio','fortnite':'fortnite','streaming':'streaming','software':'software','redes':'redes','actas':'actas','actas-gob':'actas'};
export function legacySection(search){
 const v=new URLSearchParams(String(search||'').replace(/^\?/,'')).get('seccion');
 return v?LEGACY[v.toLowerCase()]||null:null;
}
export function writeHash(sec,params){
 const qs=params.toString();
 const target='#'+sec+(qs?'?'+qs:'');
 if(location.hash!==target)history.replaceState(null,'',target);
}
export function shareUrl(sec,params){
 const qs=params.toString();
 return location.origin+location.pathname+'#'+sec+(qs?'?'+qs:'');
}
export async function copyText(txt){
 try{await navigator.clipboard.writeText(txt);return true}
 catch{
  const ta=document.createElement('textarea');
  ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';
  document.body.appendChild(ta);ta.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}
  ta.remove();return ok;
 }
}
