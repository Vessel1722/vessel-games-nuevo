<script>let {page,total,per=50,onpage}= $props();let pages=$derived(Math.max(1,Math.ceil(total/per)));</script>
{#if pages>1}<nav class="pager" aria-label="Páginas">
 {#if page>0}<button class="pager-arrow" onclick={()=>onpage(page-1)} aria-label="Página anterior">‹</button>{/if}
 <button class="on" aria-current="page">{page+1}</button>
 <span>de {pages.toLocaleString('es-MX')}</span>
 {#if page<pages-1}<button class="pager-arrow" onclick={()=>onpage(page+1)} aria-label="Página siguiente">›</button>{/if}
</nav>{/if}
