/* Estado compartible en el hash de la SPA: #seccion?param=valor&...
   Las secciones escriben sus filtros con replaceState (sin disparar
   hashchange ni recargar) y los leen al montar o al cambiar el hash. */
export function hashParts(){
 const h=location.hash.replace(/^#/,'');
 const i=h.indexOf('?');
 return{sec:i<0?h:h.slice(0,i),params:new URLSearchParams(i<0?'':h.slice(i+1))};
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
