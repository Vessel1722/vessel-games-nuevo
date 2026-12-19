<script>let {title,sub='',line='',benefits=[],color='#a855f7',note='',img='/vesselito.webp'}= $props();</script>
<section class="banner" style="--c:{color}">
 <div class="banner-txt"><h1>{title}</h1>{#if sub}<p>{sub}</p>{/if}
 {#if line}<strong class="banner-line">{line}</strong>{/if}
 {#if benefits.length}<div class="benefits">{#each benefits as b}<span>⚡ {b}</span>{/each}</div>{/if}
 {#if note}<strong class="min-note">{note}</strong>{/if}</div>
 <div class="banner-art"><img src={img} alt="Vesselito" width="300" height="380" fetchpriority="high"></div>
</section>
