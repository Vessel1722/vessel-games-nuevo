<script>let {title,sub='',line='',benefits=[],color='#a855f7',note='',img='/vesselito.webp',count='',covers=[],sec='',icon='◆',pill='SECCIÓN'}= $props();
let copied=$state(false);
function copy(){const url=location.origin+location.pathname+'#'+(sec||location.hash.slice(1));
 (navigator.clipboard?.writeText(url)||Promise.reject()).then(()=>{copied=true;setTimeout(()=>copied=false,2000)}).catch(()=>prompt('Copia este enlace:',url))}</script>
<section class="banner" style="--c:{color}">
 <div class="banner-txt">
  <span class="sec-pill">{pill}</span>
  <h1><span class="banner-icon" aria-hidden="true">{icon}</span>{title}</h1>
  {#if sub}<p>{sub}</p>{/if}
  {#if line}<strong class="banner-line">{line}</strong>{/if}
  <div class="banner-meta">
   {#if count}<span>{count}</span>{/if}
   {#each benefits as b}<span>⚡ {b}</span>{/each}
   <button class="copybtn" onclick={copy}>{copied?'✓ Enlace copiado':'🔗 Copiar enlace'}</button>
  </div>
  {#if note}<strong class="min-note">{#each note.split('|') as part,i}{#if i}<br>{/if}{part}{/each}</strong>{/if}
 </div>
 <div class="banner-art">
  {#if covers.length}<div class="banner-covers">{#each covers.slice(0,3) as c}<span class="banner-cover-wrap"><img src={c} alt="" loading="lazy" onerror={e=>e.currentTarget.src='/servicios/streaming.webp'}>{#if ['streaming','software','redes','actas','coins'].includes(sec)}<img class="watermark banner-watermark" src="/vesselito.webp" alt="" aria-hidden="true">{/if}</span>{/each}</div>{/if}
  <img class="banner-pose" src={img} alt="Vesselito" width="210" height="260" fetchpriority="high">
 </div>
</section>
