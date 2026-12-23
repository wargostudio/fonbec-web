// Generador estático de FONBEC (solo en desarrollo: `node tools/build.mjs`).
// Produce la carpeta `dist/` lista para subir a cualquier hosting (Hostinger, Netlify, etc.).
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, cpSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site, postsBySlug } from '../src/content.mjs';
import * as P from '../src/pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');

if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'src/static'), out, { recursive: true });

const pages = [
  ['/', P.home()],
  ['/quienes-somos/', P.quienesSomos()],
  ['/historia/', P.historia()],
  ['/que-hacemos/', P.queHacemos()],
  ['/impacto/', P.impacto()],
  ['/historias/', P.historias()],
  ['/colaborar/', P.colaborar()],
  ['/contacto/', P.contacto()],
];

for (const [path, html] of pages) {
  const file = join(out, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
writeFileSync(join(out, '404.html'), P.notFound());

// Sitemap: la fecha de cada página cambia solo si cambió su contenido (Google ignora las fechas
// que se actualizan siempre). Se guarda en src/data/lastmod.json.
const today = new Date().toISOString().slice(0, 10);
const lastmodFile = join(root, 'src/data/lastmod.json');
const known = existsSync(lastmodFile) ? JSON.parse(readFileSync(lastmodFile, 'utf8')) : {};
const lastmod = {};
for (const [path, html] of pages) {
  const hash = createHash('sha1').update(html.slice(html.indexOf('<main'), html.indexOf('</main>'))).digest('hex').slice(0, 12);
  lastmod[path] = known[path]?.hash === hash ? known[path] : { hash, date: today };
}
writeFileSync(lastmodFile, JSON.stringify(lastmod, null, 2) + '\n');
const pageImages = (html) => [...new Set([...html.slice(html.indexOf('<main'), html.indexOf('</main>')).matchAll(/<img [^>]*src="(\/assets\/img\/[^"/]+)" alt="[^"]+"/g)].map((m) => m[1]))].filter((s) => !/logo|qr/.test(s));
writeFileSync(
  join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(([path, html]) => `  <url><loc>${site.url}${path}</loc><lastmod>${lastmod[path].date}</lastmod>${pageImages(html).map((s) => `<image:image><image:loc>${site.url}${s}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`
);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /enviar.php\n\nSitemap: ${site.url}/sitemap.xml\n`);

// .htaccess: caché + HTTPS + 404 + redirecciones 301 desde las URLs del WordPress anterior
const oldPages = {
  10: '/quienes-somos/', 1771: '/quienes-somos/', 2003: '/quienes-somos/', 12: '/quienes-somos/#pilares', 533: '/quienes-somos/#red',
  14: '/que-hacemos/', 18: '/colaborar/#amigos', 20: '/impacto/#transparencia', 22: '/impacto/#empresas', 27: '/impacto/#empresas',
  25: '/colaborar/#apadrinar', 149: '/colaborar/#apadrinar', 243: '/colaborar/#apadrinar', 197: '/colaborar/#voluntariado',
  2128: '/colaborar/#becarios', 2055: '/historias/', 29: '/contacto/', 160: '/contacto/#filiales', 92: '/historias/', 2056: '/historias/',
};
// Notas del WordPress anterior → dónde quedó su contenido en el sitio nuevo
const oldPosts = {
  'de-ahijada-a-madrina-2': '/historias/#catherina', 'predicando-con-el-ejemplo': '/historias/#sergio',
  'encuentro-total-filial-fonbec-bs-as': '/historias/#mauro', 'historia-de-final-feliz': '/historias/#santos',
  'una-maestra-que-vale-un-millon': '/historias/#maria-cristina', 'jovenes-embajadores-2012': '/historias/#ezequiel',
  'ezequiel-caceres-becario-de-fonbec-mendoza-fue-seleccionado-por-la-embajada-de-estados-unidos': '/historias/#ezequiel',
  'deportistas': '/historias/#deportistas', 'a-leer': '/historias/#lectura', '10-semanas-en-fonbec-2': '/historias/#voluntarios-michigan',
  'bodegas-abiertas-a-beneficio-de-fonbec-mendoza': '/historia/#y2018', 'el-diario-del-centro-ayuda-que-abre-puertas-y-da-esperanzas': '/impacto/#prensa',
  'la-nacion-no-pueden-terminar-sus-estudios-por-falta-de-recursos-y-buscan-padrinos': '/impacto/#prensa',
  'garayoa-joven-sobresaliente': '/historia/#y2014', 'fonbec-miembro-de-la-federacion-el-foro-del-sector-social-2': '/historia/#y2013',
  'el-premio-al-esfuerzo-educativo': '/historia/#y2012',
};
const rules = [
  ...Object.entries(oldPages).map(([id, to]) => `  RewriteCond %{QUERY_STRING} (^|&)page_id=${id}(&|$)\n  RewriteRule ^(index\\.php)?$ ${to} [R=301,L,NE,QSD]`),
  ...Object.values(postsBySlug).map((p) => {
    const to = oldPosts[p.slug] || '/historias/';
    return `  RewriteCond %{QUERY_STRING} (^|&)p=${p.id}(&|$)\n  RewriteRule ^(index\\.php)?$ ${to} [R=301,L,NE,QSD]\n  RewriteRule ^(index\\.php/)?${p.slug}/?$ ${to} [R=301,L,NE]`;
  }),
  '  RewriteRule ^novedades(/.*)?$ /historias/ [R=301,L]',
].join('\n');
const htaccess = `${readFileSync(join(root, 'src/templates/htaccess.base'), 'utf8')}
ErrorDocument 404 /404.html
DirectoryIndex index.html
Options -Indexes

<IfModule mod_rewrite.c>
  RewriteEngine On

  # No tocar la renovación del certificado SSL ni el subdominio cartas-test,
  # que vive en una carpeta dentro de public_html.
  RewriteRule ^\\.well-known/ - [L]
  RewriteCond %{HTTP_HOST} ^cartas-test\\. [NC]
  RewriteRule ^ - [L]

  # Si el hosting publica la raíz del repositorio (Hostinger + Git), la raíz reenvía aquí
  # internamente. Si alguien pide /dist/... directamente, lo llevamos a la URL limpia.
  RewriteCond %{THE_REQUEST} ^\\S+\\s/dist/(\\S*)\\s
  RewriteRule ^ /%1 [R=301,L,NE]

  # Dominio sin www → www (solo para el dominio oficial)
  RewriteCond %{HTTP_HOST} ^fonbec\\.org\\.ar$ [NC]
  RewriteRule ^(.*)$ https://www.fonbec.org.ar/$1 [R=301,L]

  # HTTPS manteniendo el dominio que se esté usando (también dominios temporales de Hostinger)
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !https
  RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [R=301,L]

  # /index.html → / (una sola dirección por página)
  RewriteCond %{THE_REQUEST} ^\\S+\\s/([^?\\s]*/)?index\\.html[?\\s]
  RewriteRule ^ /%1 [R=301,L,NE]

  # Redirecciones desde el sitio WordPress anterior
${rules}

  # Contenido spam inyectado en el sitio anterior y rutas de WordPress: 410 (eliminado definitivamente)
  RewriteCond %{QUERY_STRING} (^|&)(p|cat|feed|page_id|rest_route|s)= [NC]
  RewriteRule ^(index\\.php)?$ - [G,L]
  RewriteRule ^(wp-admin|wp-content|wp-includes|wp-json|xmlrpc\\.php|wp-login\\.php|feed)(/.*)?$ - [G,L]
</IfModule>
`;
writeFileSync(join(out, '.htaccess'), htaccess);

console.log(`✓ ${pages.length + 1} páginas generadas en dist/`);
