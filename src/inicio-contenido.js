/* ===== Contenido del frente editable desde el panel (Lote 4) =====
   Valores ACTUALES de la tienda, tal como están hoy en el código.
   Son el RESPALDO: el frente (Inicio.svelte / App.svelte) pinta con
   estos valores y solo los sustituye cuando la base trae un cambio
   guardado desde el panel en vg_site_config (claves «inicio_hero»,
   «inicio_textos», «secciones_encabezados» y «ofertas_control»).
   Si la base no responde o la clave no existe, la tienda se ve
   EXACTAMENTE como hoy. El panel (Admin.svelte) importa estos
   mismos valores para precargar sus formularios: una sola fuente
   de respaldo para las dos caras. */

/* Oferta hero del carrusel (hoy: GTA VI y Acta de Nacimiento). Cada ranura
   trae los datos de la ficha (title/sub/price/list/image/tag/
   categoryLabel/delivery) y los de su lámina del carrusel
   (kick/slideTitle/desc/cta/bare). «bare» = la lámina no lleva
   texto encima porque la imagen ya lo trae impreso. */
export const HERO_DEF=[
 {key:'gta',id:'hero-gta-vi',title:'Grand Theft Auto VI',
  sub:'Xbox Series X|S · SE ENTREGA EN CÓDIGO',price:1350,list:1499,
  image:'/gta-vi-hero.jpg',tag:'SE ENTREGA EN CÓDIGO',categoryLabel:'Xbox',
  delivery:'Se entrega en código',
  kick:'Xbox · Se entrega en código',
  slideTitle:'Grand Theft Auto <span class="hl">VI</span>',
  desc:'Xbox Series X|S en código, para tu propia cuenta. Precio de oferta frente al oficial de Xbox.',
  cta:'Ver promoción',bare:false},
 {key:'actas',id:'hero-actas',title:'Acta de Nacimiento',
  sub:'Actas Gob · Trámite en línea',price:100,list:null,
  image:'/hero-actas.webp',tag:'TRÁMITE EN LÍNEA',categoryLabel:'Actas Gob',
  delivery:'Trámite en línea',
  kick:'Actas Gob · Trámites en línea',
  slideTitle:'Acta de <span class="hl">Nacimiento</span>',
  desc:'Sin filas ni vueltas, desde tu celular. Y 127 trámites más en Actas Gob: matrimonio, defunción, CURP, IMSS, SAT y más.',
  cta:'Ver Actas Gob',bare:false}];

/* Textos del frente: «Compra fácil en tres pasos», testimonios y
   preguntas frecuentes del Inicio. */
export const TXT_DEF={
 pasos:[
  {t:'Elige tu producto',p:'Busca el juego o servicio y elige la opción en su ficha.'},
  {t:'Paga seguro',p:'Transferencia, Spin by OXXO o Binance Pay. Envía tu comprobante.'},
  {t:'Recibe tu entrega',p:'Te entregamos por el chat de tu cuenta y te avisamos ahí mismo.'}],
 testimonios:[
  {b:'Grupo VESSEL GAMES',p:'Clientes del grupo dejan referencias de sus entregas y pueden pedir trato con admin.'},
  {b:'México y el extranjero',p:'Compran desde México, Colombia, USA y Canadá, con precios claros en MXN.'},
  {b:'Seguimiento por chat',p:'Cada pedido se confirma antes de procesarse para evitar errores de producto, opción o precio.'}],
 faq:[
  {q:'¿En cuánto tiempo entregan?',a:'La entrega estimada es de 20 minutos a 2 horas, dependiendo del flujo de pedidos y la disponibilidad del servicio.'},
  {q:'¿Qué es cuenta nueva y por qué el mínimo de $200?',a:'El juego se entrega en una cuenta nueva, solo para ti. La compra mínima en esa sección es de $200 MXN por cuenta; puedes armar tu combo con varios juegos.'},
  {q:'¿Cómo se entrega un juego en código?',a:'Recibes el código, lo canjeas en tu cuenta y el juego queda a tu nombre para siempre.'},
  {q:'¿Qué métodos de pago aceptan?',a:'BBVA, Spin by OXXO y Binance Pay. El pedido se procesa después de confirmar tu comprobante.'},
  {q:'¿Hay devoluciones?',a:'Una vez entregado el producto digital, no aplica devolución si el servicio fue usado, activado o modificado.'},
  {q:'¿Puedo armar un combo en Xbox Cuentas?',a:'Sí. Suma varios juegos en cuenta nueva hasta llegar a la compra mínima de $200 MXN; los productos en código no cuentan para ese mínimo.'},
  {q:'¿Cómo canjeo mis tokens?',a:'Entra a tu cuenta, revisa tu saldo y elige un producto marcado con tokens. El canje se confirma en el chat de tu cuenta.'}]};

/* Encabezados de las secciones de productos (Streaming, Software,
   Redes): título, subtítulo, línea de marcas y beneficios que
   App.svelte pinta sobre cada sección. Solo esos cuatro textos se
   editan; el color, el icono y la imagen de la sección no cambian. */
export const ENCAB_DEF={
 streaming:{title:'Streaming',sub:'Perfiles y cuentas completas de entretenimiento, en la misma ficha y con entrega rápida.',line:'Netflix · MAX · Disney+ · Prime Video · Spotify · Crunchyroll · Apple TV · YouTube Premium',benefits:['Entrega inmediata','Garantía del servicio']},
 software:{title:'Software',sub:'Office, IA, VPN, edición y herramientas digitales.',line:'Office 365 · ChatGPT · Canva · Adobe · CCleaner',benefits:['Entrega inmediata','Activación guiada']},
 redes:{title:'Redes',sub:'Seguidores, likes, vistas y comentarios para hacer crecer tus cuentas.',line:'Instagram · TikTok · Facebook · YouTube · X · Spotify',benefits:['Entrega automática','Refill 10 días']}};

/* Control de la fila «Ofertas destacadas» del Inicio: los fijados
   de fábrica son los que hoy van quemados en Inicio.svelte
   (xcom-2-standard y yuoni-standard, siempre al frente de la
   fila); sin cambios guardados en la base, no hay excluidos. */
export const OFERTAS_DEF={fijados:['xcom-2-standard','yuoni-standard'],excluidos:[]};
