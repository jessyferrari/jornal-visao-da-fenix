// Robô gratuito do Jornal Visão da Fênix: lê RSS reais, gera edicao.json/feed.xml/sitemap.xml e envia push ntfy.
import { listaParaMesa, comLista } from './lista-mesa.mjs';
import { veiculoDe, veiculosDistintos, mesmoVeiculo } from './veiculo.mjs';   // 20/11: mesmo veículo (g1 = G1, www./m./subdomínio) nunca confirma a si mesmo
import { limparComparar, nomesPelaCaixa, nomesDoPar } from './titulo-norm.mjs';
import { aplicarAtalhos } from './atalhos.mjs';
import { botoesApurar, toqueNoNtfy, confirmadosDeApuracao, podeConfirmar, marcarConfirmado, linkMesa, rotuloCurto, linhaResumo } from './ntfy-acoes.mjs';
import { criarDisjuntor } from './disjuntor.mjs';
import fs from 'node:fs';
import { paraPtBr } from './pt-br.mjs';
import { corrigirNomes as _corrigirNomes } from './nomes.mjs';   // 10/12: grafia certa dos nomes confirmados em todo aviso
const corrigirNomes = (t) => _corrigirNomes(t).texto;   // 10/12 (t463u): português de Portugal vira português do Brasil em todo aviso
import { arquivar } from './busca-arquivo.mjs';
import { tituloDoItem } from './titulo.mjs';
import { lerDataFeed, separarPlantao } from './data-feed.mjs';
import { ehGoogleNews, resolverGoogleNews } from './google-link.mjs';
import { alegaExclusivo, rastrear, googleParaMarcados, selo, textoConfirmado, primeiro, campoSelo } from './exclusivo.mjs';
import { subindo, podeSubindo, marcarSubindo, textoSubindo } from './subindo.mjs';
import { notaPotencial, prioridadeNota, tituloComNota, linhaNota, PRIORIDADE_EXCLUSIVO, valePostar } from './potencial.mjs';
import { estudarFormato, linhaFormato, iconeFormato } from './formato.mjs';
const B = 'https://jessyferrari.github.io/jornal-visao-da-fenix/';
const TOPIC = process.env.NTFY_TOPIC || '';
// [fonte, url, seção padrão, idioma (vazio = português)]
const FEEDS = [
 ['g1','https://g1.globo.com/rss/g1/','br',''],['g1','https://g1.globo.com/rss/g1/economia/','neg',''],['g1','https://g1.globo.com/rss/g1/tecnologia/','tech',''],
 ['Folha de S.Paulo','https://feeds.folha.uol.com.br/emcimadahora/rss091.xml','br',''],['Folha de S.Paulo','https://feeds.folha.uol.com.br/mercado/rss091.xml','neg',''],['Folha de S.Paulo','https://feeds.folha.uol.com.br/mundo/rss091.xml','mundo',''],
 ['Estadão','https://www.estadao.com.br/arc/outboundfeeds/rss/?outputType=xml','br',''],
 ['CNN Brasil','https://www.cnnbrasil.com.br/feed/','br',''],
 ['UOL','https://rss.uol.com.br/feed/noticias.xml','br',''],['UOL','https://rss.uol.com.br/feed/economia.xml','neg',''],
 ['BBC News Brasil','https://feeds.bbci.co.uk/portuguese/rss.xml','mundo',''],['Poder360','https://www.poder360.com.br/feed/','br',''],
 ['Agência Brasil','https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml','br',''],['DW Brasil','https://rss.dw.com/rdf/rss-br-all','mundo',''],
 ['The New York Times','https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml','mundo','inglês'],['The New York Times','https://rss.nytimes.com/services/xml/rss/nyt/World.xml','mundo','inglês'],

 // 11/12: The Guardian passou a responder HTTP 403 (bloqueia o robô). No lugar entra a NPR (World), feed público estável.
 ['NPR','https://feeds.npr.org/1004/rss.xml','mundo','inglês'],
 // 11/12: Reuters e AP não têm RSS público próprio estável; entram pelo Google Notícias filtrado ao site de cada uma, traduzidas para pt-BR como as outras estrangeiras.
 ['Reuters','https://news.google.com/rss/search?q=site:reuters.com+when:6h&hl=en-US&gl=US&ceid=US:en','mundo','inglês','gn'],
 ['AP','https://news.google.com/rss/search?q=site:apnews.com+when:6h&hl=en-US&gl=US&ceid=US:en','mundo','inglês','gn'],
 ['Financial Times','https://www.ft.com/?format=rss','neg','inglês'],
 ['The Economist','https://www.economist.com/finance-and-economics/rss.xml','neg','inglês'],
 ['Bloomberg','https://feeds.bloomberg.com/markets/news.rss','neg','inglês'],
 ['Le Monde','https://www.lemonde.fr/rss/une.xml','mundo','francês'],['El País','https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada','mundo','espanhol'],
 ['Al Jazeera','https://www.aljazeera.com/xml/rss/all.xml','mundo','inglês'],['The Verge','https://www.theverge.com/rss/index.xml','tech','inglês'],
 ['TechCrunch','https://techcrunch.com/feed/','tech','inglês'],['Tecnoblog','https://tecnoblog.net/feed/','tech',''],
 ['BBC News','https://feeds.bbci.co.uk/news/world/rss.xml','mundo','inglês'],['BBC News','https://feeds.bbci.co.uk/news/technology/rss.xml','tech','inglês'],
 ['Wired','https://www.wired.com/feed/rss','tech','inglês'],['Ars Technica','https://feeds.arstechnica.com/arstechnica/index','tech','inglês'],['Canaltech','https://canaltech.com.br/rss/','tech',''],
 // 14/11: cultura, música, celebridades e entretenimento (caso Anitta no Grammy Latino). Entram na edição só com 2 fontes ou mais; na busca, sempre.
 ['g1 Pop & Arte','https://g1.globo.com/rss/g1/pop-arte/','br','','pop'],['Gshow','https://gshow.globo.com/rss/gshow/','br','','pop'],
 ['Terra Diversão','https://www.terra.com.br/diversao/rss.xml','br','','pop'],['UOL Entretenimento','https://rss.uol.com.br/feed/entretenimento.xml','br','','pop'],
 ['Folha Ilustrada','https://feeds.folha.uol.com.br/ilustrada/rss091.xml','br','','pop'],['Estadão Cultura','https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/cultura/?outputType=xml','br','','pop'],
 ['Rolling Stone Brasil','https://rollingstone.com.br/feed/','br','','pop'],['Hugo Gloss','https://hugogloss.uol.com.br/feed/','br','','pop'],
 ['Metrópoles Entretenimento','https://www.metropoles.com/entretenimento/feed','br','','pop'],
 // só para a busca: manchetes do Google Notícias Brasil (geral e entretenimento), com o veículo real de cada uma
 ['Google Notícias','https://news.google.com/rss?hl=pt-BR&gl=BR&ceid=BR:pt-419','br','','arq'],['Google Notícias','https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=pt-BR&gl=BR&ceid=BR:pt-419','br','','arq']];
const canon = u => u.trim().split('#')[0].split('?')[0].replace(/\/$/, '');
const ent = s => s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
const dec = s => ent(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')).replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const tag = (b,n) => { const m = b.match(new RegExp('<'+n+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+n+'>','i')); return m ? dec(m[1]) : ''; };
const raw = (b,n) => { const m = b.match(new RegExp('<'+n+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+n+'>','i')); return m ? m[1] : ''; };
const brParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
const brIso = d => { const p = brParts(d); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
const fmtB = iso => iso.slice(8,10)+'/'+iso.slice(5,7)+', '+iso.slice(11,16)+' (Brasília)';
const secOf = (link, def) => /\/(economia|mercado|negocios|financas|poder-economia|seu-dinheiro|agronegocios)\//i.test(link) || /c-level\.folha/.test(link) ? 'neg' : /\/(tecnologia|tec|inovacao)\//i.test(link) ? 'tech' : def;
const UA = {'user-agent':'Mozilla/5.0 (compatible; JornalVisaoDaFenix/1.0; +'+B+')'};
const FEEDST = [];
const BR_OUT = new Set(['g1','Folha de S.Paulo','Estadão','CNN Brasil','UOL','Poder360','Agência Brasil','Canaltech','Tecnoblog','g1 Pop & Arte','Gshow','Terra Diversão','UOL Entretenimento','Folha Ilustrada','Estadão Cultura','Rolling Stone Brasil','Hugo Gloss','Metrópoles Entretenimento']);
async function ler([src,url,sec,lang,tipo]) {
  const stt = { src, url, ok: false, itens: 0, lido: brIso(new Date()) }; FEEDST.push(stt);
  try {
    const r = await fetch(url,{headers:UA,signal:AbortSignal.timeout(20000)}); if (!r.ok) throw new Error('HTTP '+r.status);
    const buf = Buffer.from(await r.arrayBuffer()); const head = buf.subarray(0, 300).toString('latin1'); const cs = (/encoding=["']([^"']+)/i.exec(head) || (r.headers.get('content-type') || '').match(/charset=([^;]+)/i) || [])[1] || 'utf-8';
    let x; try { x = new TextDecoder(cs.trim().toLowerCase()).decode(buf); } catch { x = buf.toString('utf8'); } const out = [];
    let pos = 0; for (const b of (x.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) || []).slice(0,100)) { pos++;
      let link = tag(b,'link'); link = link.replace(/^.*\/\*(https?:)/, '$1'); if (!/^https?:/.test(link)) { const m = b.match(/<link[^>]*href=["']([^"']+)/i); link = m ? ent(m[1]) : ''; }
      let title = tituloDoItem(tag(b,'title'), b); let src2 = src; if (tipo === 'arq' || tipo === 'gn') { const mm = title.match(/^(.*\S)\s+-\s+([^-]{2,60})$/); if (mm) { title = mm[1]; if (tipo !== 'gn') src2 = mm[2].trim(); }   // 11/12: Reuters e AP ficam com o nome fixo da fonte
} const pubS = tag(b,'pubDate') || tag(b,'published') || tag(b,'dc:date') || tag(b,'updated');
      const ts = lerDataFeed(pubS); if (!link || !title || !ts) continue; // sem horário real, não entra
      let img = (b.match(/<media:(?:content|thumbnail)[^>]*url=["']([^"']+)["'][^>]*>/i) || b.match(/<enclosure[^>]*url=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i) || [])[1] || '';
      
      if (/\.(mp4|mp3|m3u8)(\?|$)/i.test(img) || !/^https:\/\//.test(img)) img = '';
      // 11/12: o UOL põe no feed só a miniatura 142x100 dentro da descrição; a versão 1200x800 da mesma foto existe e é a foto real da notícia.
      if (!img && /uol\.com\.br/.test(link)) { const mu = b.match(/<img[^>]+src=['"](https:\/\/conteudo\.imguol\.com\.br\/[^'"]+?)_v2_\d+x\d+(\.(?:jpe?g|png|webp))['"]/i); if (mu) img = mu[1] + '_v2_1200x675' + mu[2]; }
      let sum = tag(b,'description'); if (sum.startsWith(title)) sum = sum.slice(title.length).trim(); if (sum.length > 220) sum = sum.slice(0,217).replace(/\s\S*$/,'') + '…';
      out.push({src:src2,tipo:tipo||'',arqSo:tipo==='arq'||pos>40,title,link:link.replace(/\?(utm_|traffic_source|maca)[^#]*$/,''),key:canon(link),ts,pub:brIso(new Date(ts)),sec:secOf(link,sec),lang,img:ent(img),sum});
    }
    stt.ok = true; stt.itens = out.length; return out;
  } catch (e) { stt.erro = e.message; console.log('feed falhou:', src, url, e.message); return []; }
}
async function ogImage(url) {
  try { const r = await fetch(url,{headers:UA,signal:AbortSignal.timeout(8000)}); const t = (await r.text()).slice(0,200000);
    const m = t.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i) || t.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i); return m ? ent(m[1]) : ''; } catch { return ''; }
}
const STOP = new Set('a o os as de da do das dos e em no na nos nas um uma para por com que se ao à após diz sobre mais the of to in and for on is at by with from le la les des du et en el los las del y al'.split(' '));
const words = t => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)));

const now = Date.now();
const lidos = (await Promise.all(FEEDS.map(ler))).flat().filter(i => i.ts <= now + 5*60e3);
// 11/12: Reuters e AP chegam com link do Google Notícias; vira o link real da matéria (cache em imagens.json). Sem link real, o item fica fora.
{
  const GNC = (() => { try { return JSON.parse(fs.readFileSync('imagens.json', 'utf8')).gn || {}; } catch { return {}; } })();
  const alvo = lidos.filter(i => i.tipo === 'gn' && ehGoogleNews(i.link));
  const pend = [...new Set(alvo.filter(i => !GNC[i.link]).map(i => i.link))];
  for (let x = 0; x < pend.length; x += 6) await Promise.all(pend.slice(x, x + 6).map(async l => { const u = await resolverGoogleNews(l); if (u) GNC[l] = u; }));
  for (const i of alvo) { const u = GNC[i.link]; if (u) { i.gn = i.link; i.link = u; i.key = canon(u); } else i.semLink = true; }
  globalThis.__GNC = GNC;
  const antesGN = lidos.length; for (let k = lidos.length - 1; k >= 0; k--) if (lidos[k].semLink) lidos.splice(k, 1);
  console.log('Google Notícias (Reuters/AP): links reais', alvo.filter(i => i.gn).length, 'de', alvo.length, '| sem link real, fora:', antesGN - lidos.length);
}
// arquivo de busca: tudo o que foi lido (até 100 por feed, Google Notícias, cultura e entretenimento), mesmo o que não cabe na edição
const ARQ = lidos.slice();
// edição e notificações: como antes (40 por feed, sem os feeds só de busca); cultura/entretenimento só com 2 fontes ou mais (abaixo)
let itens = lidos.filter(i => !i.arqSo);
// dedupe por URL canônica, mantendo o horário mais antigo (primeira publicação)
const map = new Map();
for (const i of itens) { const o = map.get(i.key); if (!o || i.ts < o.ts) map.set(i.key, o ? {...i, img: i.img || o.img} : i); }
let all = [...map.values()].filter(i => now - i.ts < 36*3600e3).sort((a,b) => b.ts - a.ts);
// variedade: no máximo 14 por fonte por seção
// (o limite de 14 por fonte por seção agora é aplicado depois do pré-agrupamento, e não corta notícia grande)
// filtra publieditorial / especial publicitário / ofertas comerciais óbvias
const isSponsored = i => {
  const blob = (i.title + ' ' + i.link + ' ' + (i.sum || '')).toLowerCase();
  return /especial[- ]publicit|conte[uú]do[- ]de[- ]marca|publieditorial|\bbranded content\b|\bsponsored\b|\bpubli\b/.test(blob)
    || /\/especial-publicitario\//i.test(i.link)
    || (/black[- ]?friday/i.test(blob) && /\b(oferta|desconto|promo|cupom|compre)\b/i.test(blob))
    || /\/guia-de-compras\/.*\/(oferta|promo)/i.test(i.link);
};
const antesSp = all.length; all = all.filter(i => !isSponsored(i));
if (antesSp !== all.length) console.log('filtrados patrocinados/ofertas', antesSp - all.length);
// ===== cultura/entretenimento e notícias grandes (14/11) =====
// pré-agrupamento rápido só em português (antes da tradução): conta quantos veículos diferentes deram o mesmo fato
{
  const wq = t => words(limparComparar(t)), eq = t => nomesPelaCaixa(t, /(?<!^)(?<![.:!?]\s)\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ'-]{3,}/g);   // 20/11: sem emojis/#/@; CAIXA ALTA herda nomes do outro título
  const pt = all.filter(i => !i.lang); for (const i of pt) { i._w = wq(i.title); i._e = eq(i.title); }
  const igual = (a, b) => { if (a.src === b.src || veiculoDe(a) === veiculoDe(b) || Math.abs(a.ts - b.ts) > 18*3600e3) return false; let c = 0; for (const w of a._w) if (b._w.has(w)) c++; if (c < 3 || c / Math.min(a._w.size, b._w.size) < 0.5) return false; const [ea, eb] = nomesDoPar(a.title, a._e, b.title, b._e); for (const e of ea) if (eb.has(e)) return true; return false; };
  for (const i of pt) { const fs2 = new Set([veiculoDe(i)]); for (const j of pt) if (j !== i && igual(i, j)) fs2.add(veiculoDe(j)); i.pre = fs2.size; }
  const antesPop = all.length; all = all.filter(i => i.tipo !== 'pop' || (i.pre || 1) >= 2 || alegaExclusivo(i.title));   // 17/11: cultura de 1 fonte só entra se o próprio site diz que é exclusivo (vai em apuração, com o selo)
  console.log('cultura/entretenimento: entraram', all.filter(i => i.tipo === 'pop').length, 'com 2+ fontes; ficaram só na busca', antesPop - all.length);
  // notícias grandes (3+ veículos) seguram lugar na edição por até 36 h, mesmo quando a enxurrada de notícias novas as empurraria para fora
  const cnt = {}; const grandes0 = new Set(all.filter(i => (i.pre || 1) >= 3));
  all = all.filter(i => { if (grandes0.has(i)) return true; const k = i.src + i.sec; cnt[k] = (cnt[k] || 0) + 1; return cnt[k] <= 14; });
  const recentes = all.slice(0, 180), rs = new Set(recentes);
  const grandes = all.filter(i => !rs.has(i) && (i.pre || 1) >= 3).sort((a, b) => (b.pre - a.pre) || (b.ts - a.ts)).slice(0, 40);
  const gs = new Set(grandes);
  all = [...[...recentes, ...grandes].sort((a, b) => b.ts - a.ts), ...all.filter(i => !rs.has(i) && !gs.has(i))];
  console.log('notícias grandes seguradas na edição:', grandes.length);
}

// ===== imagens em alta resolução: og:image/twitter:image da página + CDN no maior tamanho + largura real medida =====
const IF = 'imagens.json'; let IC = { og: {}, dim: {} }; try { IC = { og: {}, dim: {}, ...JSON.parse(fs.readFileSync(IF, 'utf8')) }; } catch {}
async function metaImgs(url, denovo = false) {
  if (url in IC.og && !(denovo && !IC.og[url].length)) return IC.og[url];
  let out = [];
  try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10000) }); const t = (await r.text()).slice(0, 400000);
    for (const k of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) { const re1 = new RegExp('<meta[^>]+(?:property|name)=["\']' + k + '["\'][^>]*content=["\']([^"\']+)', 'i'), re2 = new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']' + k + '["\']', 'i'); const m = t.match(re1) || t.match(re2); if (m) out.push(ent(m[1])); }
    out = [...new Set(out)].filter(u => /^https:\/\//.test(u)); IC.og[url] = out; } catch {}
  return out;
}
const up = u => !u ? '' : u.replace(/ichef\.bbci\.co\.uk\/(?:ace\/(?:standard|ws)|news)\/\d+\//, 'ichef.bbci.co.uk/ace/standard/1536/').replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))(\?|$)/i, '$1$2')
  .replace(/(static\.dw\.com\/image\/\d+)_\d+\.(jpe?g)/i, '$1_605.$2')
  .replace(/(img\.lemde\.fr\/\d{4}\/\d\d\/\d\d\/\d+\/\d+\/\d+\/\d+\/)(\d+)\/(\d+)\//, (m, a, w, h) => a + '1600/' + Math.round(1600 * h / w) + '/');
function dims(b) { // largura/altura pelos cabeçalhos (JPEG, PNG, GIF, WebP, AVIF)
  if (b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0x47 && b[1] === 0x49) return [b.readUInt16LE(6), b.readUInt16LE(8)];
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') { const c = b.toString('ascii', 12, 16);
    if (c === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; if (c === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (c === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } }
  if (b[0] === 0xff && b[1] === 0xd8) { let o = 2; while (o + 9 < b.length) { if (b[o] !== 0xff) { o++; continue; } const m = b[o + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(o + 7), b.readUInt16BE(o + 5)]; o += 2 + b.readUInt16BE(o + 2); } }
  const i = b.indexOf('ispe'); if (i > 0) return [b.readUInt32BE(i + 8), b.readUInt32BE(i + 12)];
  return null;
}
async function probe(u) {
  if (u in IC.dim) return IC.dim[u];
  let w = 0;
  try { const r = await fetch(u, { headers: { ...UA, referer: B, range: 'bytes=0-131071' }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const corp = (r.headers.get('cross-origin-resource-policy') || '').toLowerCase();
    if ((r.status === 200 || r.status === 206) && corp !== 'same-origin' && corp !== 'same-site' && /^image\//.test(r.headers.get('content-type') || '')) {
      const rd = r.body.getReader(); const ch = []; let n = 0; while (n < 131072) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; } try { await rd.cancel(); } catch {}
      const d = dims(Buffer.concat(ch)); if (d && d[0] > 0) w = d[0]; } else { try { await r.body?.cancel(); } catch {} }
  } catch {}
  IC.dim[u] = w; return w;
}
const MINW = 600; const fila0 = all.slice(0, 220);
for (let x = 0; x < fila0.length; x += 12) await Promise.all(fila0.slice(x, x + 12).map(async i => {
  const exigeFoto = i.tipo === 'gn' || /(^|\.)uol\.com\.br/.test((() => { try { return new URL(i.link).hostname; } catch { return ''; } })());
  const cands = [...new Set([up(i.img), ...(await metaImgs(i.link, exigeFoto && !i.img)).map(up), i.img].filter(Boolean))];
  let best = '', bw = 0; for (const c of cands) { const w = await probe(c); if (w > bw) { best = c; bw = w; } if (bw >= 1500) break; }
  if (bw >= MINW) { i.img = best; i.imgW = bw; if (/ichef\.bbci\.co\.uk\/ace\/standard\/1536\//.test(best)) i.srcset = [800, 1024, 1536, 2048].map(z => best.replace('/1536/', '/' + z + '/') + ' ' + z + 'w').join(', '); } else { i.img = ''; }
}));
const usedL = new Set(fila0.map(i => i.link)), usedI = new Set(fila0.flatMap(i => [i.img, ...(IC.og[i.link] || []).map(up)]));
fs.writeFileSync(IF, JSON.stringify({ gn: Object.fromEntries(Object.entries(globalThis.__GNC || {}).slice(-1500)), og: Object.fromEntries(Object.entries(IC.og).filter(([k]) => usedL.has(k))), dim: Object.fromEntries(Object.entries(IC.dim).filter(([k, v]) => usedI.has(k))) }));
console.log('imagens', fila0.filter(i => i.img).length, 'de', fila0.length, 'min', Math.min(...fila0.filter(i => i.img).map(i => i.imgW)));
// ===== tradução gratuita (gtx do Google, depois MyMemory), com cache em traducoes.json =====
const LC = { 'inglês': 'en', 'francês': 'fr', 'espanhol': 'es' };
const eng = {}; const TF = 'traducoes.json'; let cache = {}; try { cache = JSON.parse(fs.readFileSync(TF, 'utf8')); } catch {}
async function gtx(q, sl) { const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl + '&tl=pt&dt=t&q=' + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('gtx ' + r.status); const j = await r.json(); return j[0].map(x => x[0]).join(''); }
async function mym(q, sl) { const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=' + sl + '|pt-BR', { signal: AbortSignal.timeout(12000) }); const j = await r.json(); if (j.responseStatus != 200 || j.quotaFinished) throw new Error('mymemory ' + j.responseStatus); return ent(j.responseData.translatedText); }
async function gtx2(q, sl) { const r = await fetch('https://translate.google.com/translate_a/single?client=gtx&sl=' + sl + '&tl=pt&dt=t&q=' + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('gtx2 ' + r.status); const j = await r.json(); return j[0].map(x => x[0]).join(''); }
async function traduz(q, sl) { const k = sl + ':' + q; if (cache[k]) return cache[k]; let out = ''; for (let volta = 0; volta < 2 && !out; volta++) { if (volta) await new Promise(z => setTimeout(z, 1500)); for (const f of [gtx, mym, gtx2]) { try { out = (await f(q, sl)).trim(); if (out && out.toLowerCase() !== q.toLowerCase() && !/MYMEMORY WARNING|QUERY LENGTH/i.test(out)) { eng[f.name] = (eng[f.name] || 0) + 1; break; } out = ''; } catch (e) { out = ''; } } } if (out) cache[k] = out; return out; }
let okT = 0, failT = 0; const fila = all.slice(0,220).filter(i => i.lang);
for (let x = 0; x < fila.length; x += 4) await Promise.all(fila.slice(x, x + 4).map(async i => { const tr = await traduz(i.title, LC[i.lang]); if (tr) { i.orig = i.title; i.title = tr; i.tr = 'Traduzido do ' + i.lang; okT++; } else failT++; if (i.sum) { const ts2 = await traduz(i.sum, LC[i.lang]); i.osum = i.sum; i.sum = ts2 || ''; } }));
const keep = new Set(fila.flatMap(i => [LC[i.lang] + ':' + (i.orig || i.title), LC[i.lang] + ':' + (i.osum || '')]));
fs.writeFileSync(TF, JSON.stringify(Object.fromEntries(Object.entries(cache).filter(([k]) => keep.has(k)))));
console.log('tradução ok', okT, 'falhou', failT, 'novas por serviço', JSON.stringify(eng));
// 11/12: nada em inglês. Estrangeira sem tradução fica fora da edição e dos avisos até uma rodada seguinte traduzir.
{ const antesT = all.length; all = all.filter(i => !i.lang || i.tr); if (antesT !== all.length) console.log('sem tradução, seguradas para a próxima rodada:', antesT - all.length); }
// 11/12: toda notícia precisa da foto real. Reuters, AP e UOL sem foto real ficam fora da edição e dos avisos (voltam se a foto aparecer).
{ const precisa = i => i.tipo === 'gn' || i.src === 'UOL' || i.src === 'UOL Entretenimento'; const antesF = all.length; const fora = all.filter(i => precisa(i) && !i.img); all = all.filter(i => !(precisa(i) && !i.img)); console.log('sem foto real, fora da edição:', antesF - all.length, JSON.stringify(fora.reduce((o, i) => (o[i.src] = (o[i.src] || 0) + 1, o), {}))); }

// ===== agrupamento estrito do mesmo fato (títulos já traduzidos) =====
const ents = t => nomesPelaCaixa(t, /(?<!^)(?<![.:!?]\s)\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ'-]{3,}/g);   // 20/11 (t339): título em CAIXA ALTA herda os nomes próprios do outro veículo; emojis/#/@ saem
for (const i of all) { i.w = words(limparComparar(i.title)); i.e = ents(i.title); i.reg = BR_OUT.has(i.src) ? 'br' : 'ext'; }
const same = (a, b) => { if (a.src === b.src || veiculoDe(a) === veiculoDe(b) || Math.abs(a.ts - b.ts) > 18*3600e3) return false; let c = 0; for (const w of a.w) if (b.w.has(w)) c++; if (c < 3 || c / Math.min(a.w.size, b.w.size) < 0.5) return false; const [ea, eb] = nomesDoPar(a.title, a.e, b.title, b.e); for (const e of ea) if (eb.has(e)) return true; return false; };
for (const i of all) { i.grp = all.filter(j => same(i, j)); const m = new Map(); for (const j of i.grp) if (!m.has(veiculoDe(j))) m.set(veiculoDe(j), j); i.grp = [...m.values()]; i.outros = i.grp.map(j => j.src); }
for (const i of all) {
  const ageH = Math.max(0, (now - i.ts) / 3600e3);
  i.score = +((1 + i.outros.length) * Math.pow(0.5, ageH / 6)).toFixed(3);   // corroboração com meia-vida de 6h
  i.urg = /urgente|última hora|ultima hora|breaking|^ao vivo/i.test(i.title) || (i.outros.length >= 1 && ageH < 1 && i.tipo !== 'pop');   // fofoca/entretenimento só vira URGENTE com a palavra no título
  i.heat = Math.min(3, i.outros.length + (i.urg ? 1 : 0));
  const srcs = [i, ...i.grp]; const br = veiculosDistintos(srcs.filter(x => x.reg === 'br').map(x => x.src)), ext = veiculosDistintos(srcs.filter(x => x.reg === 'ext').map(x => x.src)).filter(s => !br.some(b => mesmoVeiculo(b, s)));   // 20/11: o mesmo veículo conta uma vez
  i.cov = { n: br.length + ext.length, br, ext }; if (i.cov.n >= 2 && (!br.length || !ext.length)) i.cov.cego = !br.length ? 'Ponto cego: só a imprensa estrangeira cobriu' : 'Ponto cego: só a imprensa brasileira cobriu';
}
// 📊 nota de potencial de postagem (17/11): assunto, veículos, repetição, pessoa e frescor (scripts/potencial.mjs)
// 25/11: histórico de 7 dias de tudo que o jornal leu (historico-assuntos.json): a nota compara cada notícia com o que já saiu antes
const HISTF = 'historico-assuntos.json', HIST = (() => { try { return JSON.parse(fs.readFileSync(HISTF, 'utf8')); } catch { return []; } })().filter((x) => x && now - x.t < 7 * 86400e3);
if (!HIST.length) try { for (const v of Object.values(JSON.parse(fs.readFileSync('notificadas.json', 'utf8')).apuracao || {})) if (v && v.titulo && v.t) HIST.push({ t: v.t, titulo: v.titulo }); } catch {}   // 1ª rodada: começa com o que já foi avisado
for (const i of all) { const srcs = [i, ...i.grp]; i.pot = notaPotencial({ titulo: i.title, resumo: i.sum, veiculos: [...new Set(srcs.map(x => x.src))], ts: Math.min(...srcs.map(x => x.ts).filter(Boolean)), agora: now, historico: HIST }); }
{ const ja = new Set(HIST.map((x) => x.titulo)); for (const i of all) { const t0 = Math.min(...[i, ...i.grp].map(x => x.ts).filter(Boolean)) || now; if (i.title && !ja.has(i.title)) { HIST.push({ t: Math.min(t0, now), titulo: String(i.title).slice(0, 200) }); ja.add(i.title); } }
  try { fs.writeFileSync(HISTF, JSON.stringify(HIST.sort((a, b) => a.t - b.t).slice(-8000))); } catch {} }
for (const i of all) i.fmt = estudarFormato(i);   // 🎯 17/11: o jornal estuda a notícia e sugere Imagem, Carrossel ou Vídeo
// ===== ⭐ Possível exclusivo / ✅ Confirmado depois (17/11): só a palavra do próprio site + a contagem real dos veículos lidos =====
const EXF = 'exclusivos-estado.json', EX = (() => { try { return JSON.parse(fs.readFileSync(EXF, 'utf8')); } catch { return {}; } })();
const NMON = new Set(FEEDST.filter(f => f.ok && f.src !== 'Google Notícias').map(f => f.src)).size;
const RX_ = rastrear(EX, all.filter(i => !i.lang || i.tr).map(i => ({ key: i.key, src: i.src, title: i.title, orig: i.orig, link: i.link, ts: i.ts, n: i.cov.n, grp: i.grp, _i: i })), { agora: now });
const EXC = RX_.confirmados.map(c => ({ ...c, i: c.i._i }));
try { const g = await googleParaMarcados(EX, all.filter(i => i.cov.n === 1 && EX.excl[i.key] && !EX.excl[i.key].confirmado).map(i => i.key), { agora: now, max: 1 }); console.log('exclusivos: marcados', Object.keys(EX.excl).length, '| novos', RX_.novos.length, '| confirmados agora', EXC.length, '| Google', JSON.stringify(g)); } catch (e) { console.log('exclusivos: Google falhou', e.message); }
const exclDe = i => { const t = EX.excl[i.key] || i.grp.map(g => EX.excl[g.key]).find(Boolean); if (!t) return null;
  if (i.cov.n >= 2) { const p = primeiro([i, ...i.grp]); return p ? { tipo: 'confirmado', texto: textoConfirmado(p, i.cov.n) + ' · ' + t.veiculo + ' tinha dito que era exclusivo' } : null; }
  return selo({ veiculo: i.src, N: NMON, agora: now, google: t.google }); };
fs.writeFileSync(EXF, JSON.stringify(EX));
let PQ = {}; try { PQ = JSON.parse(fs.readFileSync('porque-importa.json', 'utf8')); } catch {}
const PQc = Object.fromEntries(Object.entries(PQ).filter(([k, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [canon(k), v.trim()]));
const ids = new Set();
const stories = all.slice(0,220).map(i => { let id = i.key.replace(/^https?:\/\//,'').replace(/[^a-z0-9]+/gi,'-').slice(-40).toLowerCase(); while (ids.has(id)) id += 'x'; ids.add(id);
  const s = { id, sec: i.sec, src: i.src, title: i.title, sum: i.sum || ('Reportagem de ' + i.src + '.'), link: i.link, pub: i.pub, ...(i.fmt ? { fmt: i.fmt.formato } : {}) };
  if (i.img) { s.img = i.img; s.imgW = i.imgW; if (i.srcset) s.srcset = i.srcset; } if (i.lang) s.lang = i.lang; if (i.tr) { s.tr = i.tr; s.orig = i.orig; } if (i.heat) { s.heat = i.heat; s.why = i.outros.length ? 'Também em ' + i.outros.slice(0,3).join(', ') : 'Última hora'; } s.score = i.score; s.cov = i.cov; if (i.pot) s.pot = { nota: i.pot.nota, faixa: i.pot.faixa, provisoria: i.pot.provisoria, rotulo: i.pot.rotulo, motivo: i.pot.motivo }; s.eid = [i.key, ...i.grp.map(g => g.key)].sort()[0]; if (PQc[i.key]) s.pq = PQc[i.key]; const ex = exclDe(i); if (ex) { s.excl = ex; i.excl = ex; } i.sid = id; return s; });
// Como o mundo viu: notícia de veículo brasileiro com o mesmo fato em veículos estrangeiros (traduzido)
const _mvSeen = new Set();
const mundoViu = all.filter(i => i.sid && i.reg === 'br').map(i => ({ id: i.sid, ext: i.grp.filter(j => j.reg === 'ext' && (!j.lang || j.tr) && (j.tr || j.title).toLowerCase().replace(/\W+/g, '') !== i.title.toLowerCase().replace(/\W+/g, '')).map(j => ({ src: j.src, title: j.title, orig: j.orig || '', tr: j.tr || '', link: j.link, pub: j.pub })) })).filter(x => x.ext.length).filter((x, _i, _a, k = x.ext.map(e => e.link).sort().join('|')) => _mvSeen.has(k) ? false : (_mvSeen.add(k), true)).slice(0, 24);
// ===== arquivo de busca (busca/AAAA-MM-DD.json): tudo o que foi lido, com título traduzido e nº de fontes quando está na edição =====
try {
  const naEd = new Map(all.filter(i => i.sid).map(i => [i.key, i]));
  const r = arquivar(ARQ.filter(i => !isSponsored(i)).map(i => { const e = naEd.get(i.key) || i; return { t: e.title, s: e.sum, f: e.src, l: e.link, p: e.pub, c: i.tipo === 'pop' ? 'cultura' : e.sec, n: e.cov ? e.cov.n : (e.pre || 1), o: e.orig }; }), new Date(now - 3*3600e3).toISOString());
  console.log('busca: arquivo', JSON.stringify(r));
} catch (e) { console.log('busca: arquivo falhou', e.message); }
if (stories.length < 20) { console.log('poucas notícias lidas (' + stories.length + '), mantendo edição anterior'); process.exit(0); }

// ===== site: só grava se o conteúdo mudou =====
const sig = JSON.stringify(stories);  // muda score com o tempo; feeds só gravados junto
let prev = null; try { prev = JSON.parse(fs.readFileSync('edicao.json','utf8')); } catch {}
const changed = !prev || JSON.stringify(prev.stories) !== sig;
if (changed) {
  const updated = brIso(new Date(now));
  // feeds ficam só no relatório privado (status-privado.md), fora do edicao.json público
  fs.writeFileSync('edicao.json', JSON.stringify({ updated, fontes: [...new Set(FEEDS.map(f => f[0]))], mundoViu, stories }));
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const rfc = iso => new Date(iso + ':00-03:00').toUTCString();
  fs.writeFileSync('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Jornal Visão da Fênix</title><link>${B}</link><atom:link href="${B}feed.xml" rel="self" type="application/rss+xml"/><description>Curadoria de Brasil, mundo, negócios e tecnologia, com fonte e horário de publicação (Brasília).</description><language>pt-br</language><lastBuildDate>${rfc(updated)}</lastBuildDate>\n` +
    stories.slice(0,60).map(s => `<item><title>${esc(s.title)}</title><link>${esc(s.link)}</link><guid isPermaLink="true">${esc(s.link)}</guid><pubDate>${rfc(s.pub)}</pubDate><source url="${B}feed.xml">${esc(s.src)}</source><description>${esc(s.sum + ' Fonte: ' + s.src + ', ' + fmtB(s.pub) + '.')}</description></item>`).join('\n') + '\n</channel></rss>\n');
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${B}</loc><lastmod>${updated}:00-03:00</lastmod><changefreq>always</changefreq></url>\n<url><loc>${B}feed.xml</loc><lastmod>${updated}:00-03:00</lastmod></url>\n</urlset>\n`);
  if (fs.existsSync('index.html')) {
    const escH = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const ptStories = stories.filter(s => !s.lang || s.tr);
    const dataCurta = updated.slice(8,10) + '/' + updated.slice(5,7) + '/' + updated.slice(0,4);
    const noscriptLis = ptStories.slice(0, 40).map(s => `<li><a href="${escH(s.link)}" rel="noopener noreferrer">${escH(s.title)}</a> (${escH(s.src)}, ${s.pub.slice(8,10)}/${s.pub.slice(5,7)}, ${s.pub.slice(11,16)} Brasília)</li>`).join('');
    const noscriptBlock = `<noscript><h1>Jornal Visão da Fênix, edição de ${dataCurta}</h1><p>Edição de ${dataCurta}, ${updated.slice(11,16)} (Brasília). Lista das notícias desta edição (sem JavaScript).</p><ul>${noscriptLis}</ul></noscript>`;
    const itemList = ptStories.slice(0, 20).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: s.link, name: s.title }));
    let html = fs.readFileSync('index.html', 'utf8');
    html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, () => noscriptBlock);   // função: título com "$1" ou "$&" não vira referência
    if (!html.includes('<noscript>')) html = html.replace(/(<div id="root">)/, (m) => m + noscriptBlock);
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, (m) => {
      let ld; try { ld = JSON.parse(m.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')); } catch { return m; }
      const graph = Array.isArray(ld['@graph']) ? ld['@graph'] : [];
      for (const node of graph) {
        if (node['@type'] === 'WebPage') {
          node.name = 'Jornal Visão da Fênix, edição de ' + dataCurta;
          node.dateModified = updated + ':00-03:00';
        }
        if (node['@type'] === 'ItemList') node.itemListElement = itemList;
      }
      return '<script type="application/ld+json">' + JSON.stringify(ld) + '</script>';
    });
    html = aplicarAtalhos(html);   // 20/11 (t328): barra de atalhos no rodapé, sem cobrir conteúdo (scripts/atalhos.mjs)
    // 📊 selo da nota de potencial (17/11): script fora do app (nota.js), incluído uma vez só
    if (!html.includes('src="nota.js"')) html = html.replace(/<\/body>/, '<script src="nota.js" defer></script></body>');
    // 🌐 busca universal (20/11): jornal + internet ao vivo (busca-web.js, fora do app), incluída uma vez só
    if (!html.includes('src="busca-web.js"')) html = html.replace(/<\/body>/, '<script src="busca-web.js" defer></script></body>');
    // ⚡ Postar agora (10/12): cada manchete abre os 4 formatos na Mesa (postar.js, fora do app), incluído uma vez só
    if (!html.includes('src="postar.js"')) html = html.replace(/<\/body>/, '<script src="postar.js" defer></script></body>');
    fs.writeFileSync('index.html', html);
    // nova versão do service worker a cada edição → bust do cache no cliente
    if (fs.existsSync('sw.js')) {
      const build = String(updated).replace(/\D+/g, '') || String(Date.now());
      let sw = fs.readFileSync('sw.js', 'utf8');
      sw = sw.replace(/const CACHE = 'jvf-[^']*'/, "const CACHE = 'jvf-" + build + "'");
      fs.writeFileSync('sw.js', sw);
    }
    // Seed da edição atual no index (first paint) e no app.js (sem seed antigo 30/10)
    {
      const seedObj = { updated, stories: stories.slice(0, 40), mundoViu };
      const seedJson = JSON.stringify(seedObj);
      // 13/11: o JSON vai escapado ("</" e separadores de linha) e a troca usa função: um título com "$1" (ex.: "Hungary seizes $19.5m")
      // era lido como referência do replace e duplicava <script src="app.js">, deixando 1,5 MB de lixo no index e erro de JS na primeira pintura
      const seedScript = '<script>window.__JF_ED__=' + seedJson.replace(/<\//g, '<\\/').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + ';</script>';
      let html2 = fs.readFileSync('index.html', 'utf8');
      // fim do index sempre igual: </noscript></div> + semente + app.js + registro do service worker (limpa o lixo acumulado entre eles)
      const fimRoot = html2.indexOf('</noscript></div>'), sw0 = html2.indexOf("<script>\n(function(){\n  if(!('serviceWorker'");
      if (fimRoot > 0 && sw0 > fimRoot) {
        html2 = html2.slice(0, fimRoot + '</noscript></div>'.length) + '\n' + seedScript + '\n<script src="app.js"></script>' + html2.slice(sw0);
      } else {
        html2 = html2.replace(/<script>window\.__JF_ED__=[\s\S]*?<\/script>\n?/g, '');
        if (/<script[^>]*\bsrc=["']\.?\/?app\.js["'][^>]*>\s*<\/script>/i.test(html2)) html2 = html2.replace(/(<script[^>]*\bsrc=["']\.?\/?app\.js["'][^>]*>\s*<\/script>)/i, (m) => seedScript + '\n' + m);
        else html2 = html2.replace(/<\/body>/i, () => seedScript + '\n</body>');
      }
      fs.writeFileSync('index.html', html2);
      if (fs.existsSync('app.js')) {
        let app = fs.readFileSync('app.js', 'utf8');
        // Durable markers: replace between JF_SEED_B64_START/END if present; else inject assign after IIFE start
        const b64 = Buffer.from(seedJson, 'utf8').toString('base64');
        if (app.includes('JF_SEED_B64_START')) {
          app = app.replace(/JF_SEED_B64_START[\s\S]*?JF_SEED_B64_END/, 'JF_SEED_B64_START' + b64 + 'JF_SEED_B64_END');
        } else {
          // Ensure first-paint path works via index; also stamp a comment marker for audits
          if (!app.includes('/*JF_EDITION_SEEDED*/')) app = '/*JF_EDITION_SEEDED*/' + app;
        }
        fs.writeFileSync('app.js', app);
      }
    }
  }
}
// Relatório privado de status dos feeds (não vai para o Pages; o workflow sobe como artifact + Step Summary)
{
  const ok = FEEDST.filter(f => f.ok).length;
  const lines = [
    '# Status privado · Jornal Visão da Fênix',
    '',
    'Gerado em ' + brIso(new Date(now)) + ' (Brasília). Uso interno. Não publicar.',
    '',
    'Feeds lidos: **' + ok + ' de ' + FEEDST.length + '**. Notícias na edição: **' + stories.length + '**.',
    '',
    '| Fonte | Região | Itens | Status | Lido | URL |',
    '|---|---|---:|---|---|---|',
    ...FEEDST.map(f => {
      const reg = BR_OUT.has(f.src) ? 'Brasil' : 'exterior';
      const st = f.ok ? 'ok' : ('falhou' + (f.erro ? ': ' + String(f.erro).replace(/\|/g, '/') : ''));
      return '| ' + f.src + ' | ' + reg + ' | ' + (f.ok ? f.itens : 0) + ' | ' + st + ' | ' + f.lido + ' | `' + f.url + '` |';
    }),
    '',
    '## Observações',
    '- Washington Post e Valor Econômico: sem feed RSS público estável no teste de 05/11/2026. Reuters e AP entram pelo Google Notícias desde 11/12.',
    '- Ranking e metodologia não são expostos no site público.',
    ''
  ];
  fs.writeFileSync('status-privado.md', lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n'); } catch {}
  }
}
console.log('lidas', itens.length, 'na edição', stories.length, changed ? 'edição atualizada' : 'sem mudança');

// ===== notificações =====
if (!TOPIC) { console.log('sem NTFY_TOPIC, pulando push'); process.exit(0); }
const STATE = 'notificadas.json';
const seed = !fs.existsSync(STATE);
const st = seed ? { vistos: [] } : JSON.parse(fs.readFileSync(STATE,'utf8'));
st.apuracao = st.apuracao || {}; const limparApuracao = (i) => { for (const k of [i.key, ...(i.grp || []).map(g => g.key)]) delete st.apuracao[k]; }; for (const [k, v] of Object.entries(st.apuracao)) if (now - v.t > 24 * 3600e3) delete st.apuracao[k];   // em apuração avisada há até 24 h
const vistos = new Set(st.vistos);
const novos = all.filter(i => !vistos.has(i.key) && now - i.ts < 3*3600e3 && (!i.lang || i.tr)).sort((a,b) => (b.urg - a.urg) || (b.ts - a.ts));
// botões do agente (só se NTFY_TOPIC_COMANDO e NTFY_ASSINATURA existirem): "✅ Sim, publicar" e "Não" mandam um comando assinado
// (HMAC) ao tópico secreto de comando, que o painel do agente no notebook escuta; "Fazer post" abre o Reel direto com a notícia
const CMD = process.env.NTFY_TOPIC_COMANDO || '', ASS = process.env.NTFY_ASSINATURA || '';
const PAINEL = (process.env.FENIX_PAINEL_URL || 'http://127.0.0.1:4317').replace(/\/$/, '') + '/fenix-os/painel/direto.html';
const { createHash, createHmac } = await import('node:crypto');
// REGRA DE VERDADE: só notícia com 2+ fontes (veículos diferentes) ganha 'Sim, publicar' e 'Fazer post'; com 1 fonte vai só como aviso 'em apuração'
// botões SEMPRE visíveis (14/11): 2+ fontes = Sim, publicar / Ver notícia / Não; 1 fonte = Ver notícia / Em apuração (abre o jornal)
const botoes = i => { const acoes = []; const fontes = (i.cov && i.cov.n) || 1;
  const ver = { action: 'view', label: 'Ver notícia', url: i.link, clear: false };
  if (fontes < 2) return { actions: botoesApurar({ link: i.link, titulo: i.title, texto: [i.title, 'Veículo: ' + i.src + ' · ' + fmtB(i.pub), i.sum ? String(i.sum).slice(0, 300) : ''].filter(Boolean).join('\n'), pot: i.pot, origem: 'jornal', CMD, ASS, pagina: B }) };   // 17/11: 1 fonte = Apurar no agente / Ver notícia / Não
  if (!CMD || !ASS) return { actions: [ver, { action: 'view', label: 'Abrir jornal', url: B, clear: false }] };
  const texto = [i.title, 'Veículo: ' + i.src + ' · ' + fmtB(i.pub), i.sum ? String(i.sum).slice(0, 300) : ''].filter(Boolean).join('\n').slice(0, 500);
  if (CMD && ASS) { const id = createHash('sha1').update(i.link).digest('hex').slice(0, 12), sig = createHmac('sha256', ASS).update(id).digest('hex').slice(0, 32), base = { id, sig, titulo: String(i.title).slice(0, 160) }, fsig = createHmac('sha256', ASS).update(id + '|fontes=' + fontes).digest('hex').slice(0, 32);
    const alegado = alegaExclusivo(i.title, i.orig, ...i.grp.map(g => g.title), ...i.grp.map(g => g.orig));
    acoes.push({ action: 'http', label: '✅ Sim, publicar', url: 'https://ntfy.sh/' + CMD, method: 'POST', body: JSON.stringify({ acao: 'publicar', ...base, fontes, fsig, ...(i.pot ? { nota: i.pot.nota, faixa: i.pot.faixa } : {}), ...(i.fmt ? { sugerido: i.fmt.formato, motivo: i.fmt.motivo } : {}), link: i.link, links: i.grp.map(g => g.link).filter(l => l && l !== i.link).slice(0, 2).join('\n'), texto, ...campoSelo(ASS, id, { p: primeiro([i, ...i.grp]), fontes, alegado }) }), clear: true });
    acoes.push(ver);
    acoes.push({ action: 'http', label: 'Não', url: 'https://ntfy.sh/' + CMD, method: 'POST', body: JSON.stringify({ acao: 'recusar', ...base }), clear: true }); }   // 'Fazer post' continua no painel do agente e na página do jornal (ntfy aceita só 3 botões)
  return acoes.length ? { actions: acoes } : {}; };
// logo O.S Olimpia Shakur em cada notificação (campo icon do ntfy; o ícone do app na barra de status é do próprio ntfy e não muda)
const ICONE = 'https://jessyferrari.github.io/jornal-visao-da-fenix/assets/icone-ntfy-v2.png';
const ABRIR = { action: 'view', label: 'Abrir jornal', url: B, clear: false };
// envio sem perder notícia (14/11): tenta de novo com espera crescente (respeita Retry-After do ntfy), nunca derruba o robô;
// devolve true/false. O que não saiu NÃO é marcado como avisado e volta na rodada seguinte. 1,5 s entre avisos.
const espera = ms => new Promise(z => setTimeout(z, ms));
const FALHAS = [];
const DISJ = criarDisjuntor();   // 20/11: prazo total para avisos e disjuntor (ver scripts/disjuntor.mjs)

// 10/12 (t463u): a mesma peça (Prêmio Multishow 2026, 71%, Gshow) avisou 3 vezes (01:53, 01:54, 02:01). Uma história = um aviso.
// Só volta a avisar se mudou de verdade (ganhou fonte ou a nota subiu de faixa); aí o título diz "atualizada".
const faixaDe = (pot) => !pot ? '' : (pot.nota >= 90 ? 'nao-deixe' : pot.nota >= 70 ? 'vale' : 'opcional') + (pot.provisoria ? '-prov' : '');
function chaveHistoria(i) {
  const t = String(i.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return t.slice(0, 120) || String(i.key || '');
}
function decidirAviso(st, i, agora) {
  st.historiasAvisadas = st.historiasAvisadas || {};
  const k = chaveHistoria(i), ant = st.historiasAvisadas[k];
  const atual = { fontes: (i.cov && i.cov.n) || 1, faixa: faixaDe(i.pot), t: agora };
  if (ant && agora - ant.t < 48 * 3600e3) {
    const ordem = { '': 0, 'opcional': 1, 'opcional-prov': 1, 'vale-prov': 1, 'vale': 2, 'nao-deixe-prov': 2, 'nao-deixe': 3 };
    const mudou = atual.fontes > (ant.fontes || 1) || (ordem[atual.faixa] || 0) > (ordem[ant.faixa] || 0);
    if (!mudou) return { enviar: false };
    return { enviar: true, atualizada: true, k, atual };
  }
  return { enviar: true, atualizada: false, k, atual };
}
function marcarHistoria(st, dec) { if (dec && dec.k) { st.historiasAvisadas = st.historiasAvisadas || {}; st.historiasAvisadas[dec.k] = dec.atual; } }
const post = async m => {
  if (m && typeof m.title === 'string') m = { ...m, title: corrigirNomes(paraPtBr(m.title)) };
  if (m && typeof m.message === 'string') m = { ...m, message: corrigirNomes(paraPtBr(m.message)) };
  if (DISJ.aberto()) { FALHAS.push('ntfy fora nesta rodada: ' + m.title); console.log('ntfy fora nesta rodada, fica para a próxima:', m.title); return false; }
  const corpo = JSON.stringify(toqueNoNtfy({ topic: TOPIC, icon: ICONE, actions: [ABRIR], ...m }));   // 17/11: aviso de uma notícia abre o ntfy com os botões
  for (let t = 0; t < 5; t++) {
    try { const r = await fetch(process.env.NTFY_SERVIDOR || 'https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, signal: AbortSignal.timeout(20000) });
      if (r.ok) { await espera(+(process.env.NTFY_PAUSA_MS || 1500)); return true; }
      if (r.status !== 429 && r.status < 500) { FALHAS.push(r.status + ' ' + m.title); console.log('push recusado', r.status, m.title); return false; }
      const ra = +(r.headers.get('retry-after') || 0); await DISJ.espera(ra ? Math.min(ra, 60) * 1000 : (+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break;
    } catch (e) { await DISJ.espera((+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break; }
  }
  DISJ.abrir(); FALHAS.push('5 tentativas: ' + m.title); console.log('push não saiu depois de 5 tentativas (volta na próxima rodada):', m.title); return false;
};
const hojeBR = brIso(new Date(now)).slice(0, 10), horaBR = +brIso(new Date(now)).slice(11, 13);
if (!seed && horaBR === 7 && st.edicao1min !== hojeBR) {
  const top = [...all].filter(i => (!i.lang || i.tr) && now - i.ts < 18*3600e3).sort((a, b) => b.score - a.score); const vis = new Set(); const t5 = [];
  for (const i of top) { if (t5.length >= 5) break; if (vis.has(i.key) || i.grp.some(g => vis.has(g.key))) continue; vis.add(i.key); t5.push(i); }
  const L5 = t5.length ? await listaParaMesa({ titulo: 'Edição de 1 minuto', itens: t5.map(i => ({ titulo: i.title, link: i.link, veiculo: i.src, fontes: i.cov.n, nota: i.pot && i.pot.nota })), CMD, SRV: process.env.NTFY_SERVIDOR || 'https://ntfy.sh' }) : null;
  if (t5.length && await post(comLista({ title: 'Edição de 1 minuto · ' + hojeBR.slice(8, 10) + '/' + hojeBR.slice(5, 7), message: t5.map((i, n) => (n + 1) + '. ' + i.title + ' (' + i.src + (i.cov.n > 1 ? ', ' + i.cov.n + ' veículos' : '') + ')').join('\n'), click: B, priority: 2, tags: ['sunrise', 'newspaper'], ...(L5 ? { actions: [ABRIR] } : {}) }, L5))) { st.edicao1min = hojeBR; console.log('edição de 1 minuto enviada'); }
}
const naoSaiu = new Set();   // chaves de notícias cujo aviso falhou: não entram em 'vistos' e voltam na próxima rodada
let enviados = 0;
if (!seed) {
  // RITMO (17/11, robô a cada ~5 min): o celular recebe no MESMO ritmo de antes (que era a cada 15 min): até 3 avisos na hora
  // por janela de 15 min (bateria: o resto vai agrupado no resumo, silencioso, prioridade 2) e no máximo 1 resumo "+N" a cada 15 min. O que passar disso NÃO é marcado e sai na rodada seguinte.
  const R = st.ritmo && now - st.ritmo.ini < 15 * 60e3 ? st.ritmo : (st.ritmo = { ini: now, n: 0, resumo: st.ritmo && st.ritmo.resumo });
  const livres = Math.max(0, 3 - R.n), podeResumo = !R.resumo || now - R.resumo >= 14 * 60e3;
  // URGENTE sempre primeiro (novos já vem ordenado: urgente, depois mais recente)
  // URGENTE não espera a janela: até 3 urgentes extras por janela de 15 min
  // 11/12 (aprovado pela Jessyca): plantão (última hora, ou 2+ veículos em menos de 1 h) sai SEMPRE na hora, fora do limite de 3 por 15 min.
  // O limite de 3 continua para todo o resto.
  const naHora = separarPlantao(novos, livres).naHora;
  for (const i of naHora) { const decH = decidirAviso(st, i, now); if (!decH.enviar) { console.log('aviso repetido da mesma história, não sai de novo:', i.title.slice(0, 80)); continue; } const ok = await post({ title: (decH.atualizada ? '🔄 Atualizada · ' : '') + tituloComNota(i.pot, i.title), message: (i.urg ? '🚨 Urgente: acabou de acontecer\n' : '') + (i.pot ? linhaNota(i.pot) + '\n' : '') + (i.fmt && ((i.cov && i.cov.n) || 1) >= 2 ? linhaFormato(i.fmt) + '\n' : '') + i.src + ' · ' + fmtB(i.pub) + (i.tr ? ' · ' + i.tr : '') + (i.outros.length ? ' · também em ' + i.outros.slice(0,3).join(', ') : '') + (i.excl && i.excl.tipo !== 'confirmado' ? '\n' + i.excl.texto : '') + (((i.cov && i.cov.n) || 1) < 2 ? '\n🔎 Em apuração: só 1 fonte até agora (sem Sim, publicar até a 2ª fonte)' : ''), click: i.link, priority: prioridadeNota(i.pot, i.urg ? 4 : 2), tags: [i.urg ? 'rotating_light' : (i.sec === 'tech' ? 'computer' : 'newspaper')], ...botoes(i) });
    if (ok && ((i.cov && i.cov.n) || 1) >= 2) limparApuracao(i);
    if (ok && ((i.cov && i.cov.n) || 1) < 2) st.apuracao[i.key] = { t: now, titulo: String(i.title).slice(0, 160) };   // 17/11: volta com Sim, publicar quando confirmar
    if (ok) marcarHistoria(st, decH); if (ok) { enviados++; if (!i.urg) R.n++; else R.urg = (R.urg || 0) + 1; if (EX.excl[i.key]) EX.excl[i.key].avisado = brIso(new Date(now)); } else naoSaiu.add(i.key); }
  // o resto vai INTEIRO em resumos (nada cortado em 12): cada resumo cabe no limite de 4.000 caracteres do ntfy
  const extra = novos.filter(x => !naHora.includes(x)); if (!podeResumo) { for (const i of extra) naoSaiu.add(i.key); extra.length = 0; }   // resumo só a cada 15 min: o resto espera
  // 17/11: no resumo, o que vale postar (70%+) vem primeiro, em ordem de horário; depois o resto, também por horário
  // 28/12: no celular aparecem só as 4 primeiras linhas: urgente, depois o que vale postar, depois o que mais veículos deram e a nota; a 1ª linha é a do botão
  const pesoR = (i) => (i.urg ? 1e6 : 0) + (i.pot && !i.pot.provisoria && i.pot.nota >= 70 ? 1e5 : 0) + (((i.cov && i.cov.n) || 1) >= 2 ? 1e4 : 0) + ((i.pot && i.pot.nota) || 0); extra.sort((a, b) => pesoR(b) - pesoR(a) || b.pub.localeCompare(a.pub));
  const partes = []; let atual = [], tam = 0;
  for (const i of extra) { const l = linhaResumo({ titulo: i.title, veiculo: i.src, hora: i.pub.slice(11, 16), pot: i.pot, formato: i.fmt && i.fmt.formato, urgente: i.urg, exclusivo: i.excl && i.excl.tipo !== 'confirmado', nVeiculos: (i.cov && i.cov.n) || 1 }); if (atual.length && tam + l.length + 1 > 3800) { partes.push(atual); atual = []; tam = 0; } atual.push([i, l]); tam += l.length + 1; }
  if (atual.length) partes.push(atual);
  // 25/11 (Jessyca: aviso sem ação não serve): a notícia mais forte de cada resumo ganha o botão "Post" (2+ fontes) ou "Apurar" (1 fonte),
  // o 2º botão abre a Mesa em Sua decisão (link vivo do Fênix) e o 3º, o jornal
  const acoesResumo = (pt) => { const nf = x => (x.cov && x.cov.n) || 1;
    const forte = pt[0][0], conf = nf(forte) >= 2;   // 28/12 (botão "Apurar: Fachin" de uma notícia que não aparecia na tela): o botão é sempre o da 1ª linha
    const a0 = forte && (botoes(forte).actions || [])[0], acoes = [];
    if (a0 && a0.action === 'http') acoes.push({ ...a0, label: rotuloCurto(conf ? '✅ Post: ' : '🔎 Apurar: ', forte.title), clear: false });
    if (CMD) acoes.push({ action: 'view', label: 'Abrir na Mesa', url: linkMesa(CMD, 'decidir'), clear: false });
    acoes.push(ABRIR); return acoes.slice(0, 3); };
  const LM = partes.length && !DISJ.aberto() ? await listaParaMesa({ titulo: '+' + extra.length + ' notícias novas no Jornal', itens: extra.map(i => ({ titulo: i.title, link: i.link, veiculo: i.src, fontes: (i.cov && i.cov.n) || 1, nota: i.pot && i.pot.nota })), CMD, SRV: process.env.NTFY_SERVIDOR || 'https://ntfy.sh' }) : null;   // 28/12: a lista inteira para escolher
  for (const [n, pt] of partes.entries()) { const ok = await post(comLista({ title: '+' + pt.length + ' notícias novas no Jornal' + (pt.some(x => x[0].pot && x[0].pot.nota >= 70) ? ' · ' + pt.filter(x => x[0].pot && x[0].pot.nota >= 70).length + ' vale postar' : '') + (partes.length > 1 ? ' (' + (n + 1) + '/' + partes.length + ')' : ''), message: pt.map(x => x[1]).join('\n'), click: B, priority: pt.some(x => x[0].urg) ? 4 : 2, tags: ['newspaper'], actions: acoesResumo(pt) }, LM));
    if (ok) { enviados++; R.resumo = now; for (const [i] of pt) if (((i.cov && i.cov.n) || 1) < 2) st.apuracao[i.key] = { t: now, titulo: String(i.title).slice(0, 160) }; } else for (const [i] of pt) naoSaiu.add(i.key); }
}
// 📈 Subindo agora (17/11): o mesmo fato em 3+ veículos em até 30 min; até 6 por dia (de madrugada só Vale postar, t330), com Sim, publicar (já tem 2+ fontes)
const SUB = subindo(all.filter(i => (!i.lang || i.tr) && i.cov && i.cov.n >= 3), st, { agora: now }); let subEnv = 0;
if (seed) { for (const x of SUB) for (const k of x.chaves) st.subindo[k] = 'semente'; }
else for (const x of SUB) { const i = x.i, vs = valePostar(i.pot);
  if (!podeSubindo(st, { agora: now, vale: vs })) continue;   // 20/11 (t330): Vale postar sai 24 h; o resto, só das 7h em diante; sem nota de Vale postar chega sem som (2)
  const decS = decidirAviso(st, i, now); if (!decS.enviar) { console.log('subindo repetido da mesma história, não sai:', i.title.slice(0, 80)); continue; }
  const ok = await post({ title: vs ? tituloComNota(i.pot, '📈 Subindo agora: ' + i.title.slice(0, 140)) : '📈 Subindo agora: ' + i.title.slice(0, 150), message: (vs ? linhaNota(i.pot) + '\n' : '') + textoSubindo(x), click: i.link, priority: vs ? prioridadeNota(i.pot) : 2, tags: ['chart_with_upwards_trend', 'newspaper'], ...botoes(i) });
  if (ok) { marcarHistoria(st, decS); marcarSubindo(st, x, now); subEnv++; limparApuracao(i); } }
console.log('subindo agora:', SUB.length, 'fatos com 3+ veículos em 30 min | enviados', subEnv, '| hoje', (st.subindoDia || {}).n || 0);
// ✅ confirmação de um "possível exclusivo": um 2º veículo publicou; chega com Sim, publicar (no máximo 3 por rodada)
let confEnv = 0;
if (!seed) for (const c of EXC.slice(0, 3)) { const i = c.i;
  const ok = await post({ title: '⭐ EXCLUSIVO confirmado: ' + i.title.slice(0, 150), message: textoConfirmado(c.p, i.cov.n) + '\nO ' + c.t.veiculo + ' tinha dito que era exclusivo.\nTambém em: ' + i.grp.map(g => g.src).slice(0, 4).join(', '), click: i.link, priority: PRIORIDADE_EXCLUSIVO, tags: ['white_check_mark', 'newspaper'], ...botoes(i) });
  if (ok) { c.t.confirmado = brIso(new Date(now)); confEnv++; limparApuracao(i); } }
else for (const c of EXC) c.t.confirmado = brIso(new Date(now));
fs.writeFileSync(EXF, JSON.stringify(EX));
console.log('exclusivos: confirmações enviadas', confEnv, 'de', EXC.length);
// ✅ 17/11: notícia avisada com 1 fonte que ganhou a 2ª fonte volta com Sim, publicar (até 3 por rodada e 15 por dia)
const jaConf = new Set([...EXC.map((c) => c.i.key), ...SUB.map((x) => x.i.key)]);
const CONF = confirmadosDeApuracao(all.filter(i => (!i.lang || i.tr) && i.cov && i.cov.n >= 2 && !jaConf.has(i.key)), st, { agora: now });
let conf2 = 0;
if (!seed) for (const { i, chave } of CONF) { if (conf2 >= 3 || !podeConfirmar(st, { agora: now })) break;
  const decC = decidirAviso(st, i, now); if (!decC.enviar) { marcarConfirmado(st, chave, { agora: now }); console.log('confirmação repetida da mesma história, não sai:', i.title.slice(0, 80)); continue; }
  const ok = await post({ title: tituloComNota(i.pot, '✅ Confirmado: ' + i.title.slice(0, 140)), message: (i.pot ? linhaNota(i.pot) + '\n' : '') + 'Antes em apuração, agora em ' + i.cov.n + ' veículos: ' + [i.src, ...i.grp.map(g => g.src)].slice(0, 4).join(', '), click: i.link, priority: prioridadeNota(i.pot, 2), tags: ['white_check_mark', 'newspaper'], ...botoes(i) });
  if (ok) { marcarHistoria(st, decC); marcarConfirmado(st, chave, { agora: now }); conf2++; } }
console.log('em apuração que confirmou: ' + CONF.length + ' | avisos enviados ' + conf2 + ' | em apuração guardadas ' + Object.keys(st.apuracao).length);
console.log('push enviados', enviados, 'novos', novos.length, '| não saíram (voltam na próxima rodada):', naoSaiu.size, FALHAS.length ? '| falhas: ' + FALHAS.join(' / ') : '');
fs.writeFileSync(STATE, JSON.stringify({ historiasAvisadas: st.historiasAvisadas, apuracao: st.apuracao, confDia: st.confDia, edicao1min: st.edicao1min, ritmo: st.ritmo, subindo: st.subindo, subindoDia: st.subindoDia, atualizado: new Date(now).toISOString(), vistos: [...all.map(i => i.key).filter(k => !vistos.has(k) && !naoSaiu.has(k)), ...st.vistos].slice(0,6000) }));
