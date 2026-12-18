<script>let {title,sub,color='#8b5cf6',note=''}= $props();</script>
<section class="banner" style="--c:{color}"><div><h1>{title}</h1><p>{sub}</p>{#if note}<strong class="note">{note}</strong>{/if}</div><img src="/vesselito.webp" alt="Vesselito" width="180" height="180"></section>
