<script>import {money,img,isFav,toggleFav} from './data.js';let {item,onopen,list=false}= $props();
let fav=$state(isFav(item.id)),cur=$state(0);
addEventListener('currency',()=>cur++);addEventListener('favs',()=>fav=isFav(item.id));
let disc=$derived(item.list&&item.list>item.price?Math.round((1-item.price/item.list)*100):0);</script>
<article class="card" class:list class:soldout={item.soldout}>
 <div class="coverwrap">
  <button class="cover" class:contain={item.fit==='contain'} onclick={()=>onopen?.(item)} aria-label={item.title}>
   {#if item.image}<img loading="lazy" decoding="async" width="320" height="320" src={img(item.image)} alt={item.title}>{:else}<span class="noimg">VESSEL<br>GAMES</span>{/if}
  </button>
  {#if disc}<span class="disc">-{disc}%</span>{:else if item.badge}<span class="badge">{item.badge}</span>{/if}
  {#if item.soldout}<span class="soldout-tag">AGOTADO</span>{/if}
  <button class="heart" class:on={fav} aria-label="Favorito" onclick={()=>fav=toggleFav(item.id)}>{fav?'♥':'♡'}</button>
 </div>
 <div class="body"><small>{item.tag||''}</small><h3>{item.title}</h3>
  {#key cur}<div class="price">{#if item.from}<span class="from">DESDE</span>{/if}<span class="amt">{money(item.price)}</span>{#if item.list&&item.list>item.price}<s>{money(item.list)}</s>{/if}</div>{/key}
  <button class="add" disabled={item.soldout} onclick={()=>onopen?.(item)}>{item.soldout?'Agotado':'Ver opciones'}</button></div>
</article>
