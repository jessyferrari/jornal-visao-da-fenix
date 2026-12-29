// 🎶 Cultura do dia do Jornal Visão da Fênix (28/12, pedido da Jessyca: "sempre as do dia: samba, grupos, DJs, eletrônica, festivais, teatro, tudo que
// envolve a música e a cultura, junto com tudo real dedicado a São Paulo"). Lê os portais ESPECIALIZADOS que as outras seções não leem direto (música
// eletrônica, Carnaval de São Paulo, rap e funk, teatro, artes) e grava cultura.json, que a aba Grupo da Mesa usa.
// NÃO manda nenhuma notificação e não mexe em nenhum outro arquivo do jornal: os avisos que ela já recebe continuam iguais.
// Regras: só o que o veículo publicou nas últimas 24 horas; evento que já passou não entra; fonte fora do ar não derruba as outras; zero IA, zero login.
// Uso: node scripts/cultura.mjs [--agora 2026-12-28T23:00-03:00]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as S from './sp-regras.mjs';
import { ehGoogleNews, resolverGoogleNews } from './google-link.mjs';
import { sem } from './veiculo.mjs';

export const HORAS = 24;
// além dos veículos confiáveis da seção São Paulo: especializados em música, palco e arte, com redação própria
const ESPECIALIZADOS = /\b(billboard|rolling stone|house ?mag|mixmag|dj mag|play ?bpm|alataj|beat for beat|we go out|wonderland|phouse|popline|papelpop|na[çc][ãa]o da m[úu]sica|tenho mais discos|noize|popload|monkeybuzz|igor miranda|whiplash|omelete|carnavalesco|srzd|sasp|rap ?mais|rapdab|kondzilla|catraca livre|time out|guia da semana|teatro em cena|observat[óo]rio do teatro|artebrasileiros|dasartes|arte que acontece|arteref|sesc|prefeitura|secretaria|osesp|theatro municipal|edm|dancing astronaut|we rave you|resident advisor|nme|pitchfork|variety|hollywood reporter|euronews|bbc|the guardian|reuters|ap news|cnn|forbes|mix ?mag|correio braziliense|o tempo|estado de minas|gzh|correio 24 horas|a cidade on|abc do abc|s[ãa]o paulo para crian[çc]as|sampa|metr[óo]poles|istoe|quem|gshow|globo|band|r[áa]dio|jovem pan|89|antena 1|alpha fm|nova brasil)/i;
const ent = (t) => String(t || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** Google Notícias com o nome do veículo como ele é (busca de site aceita todos; busca aberta, só confiáveis e especializados) */
export function lerBusca(xml, o) {
  return (String(xml).match(/<item>[\s\S]*?<\/item>/g) || []).map((b) => { const p = (t) => ent((b.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')) || [])[1]), src = p('source'), link = p('link'), ts = Date.parse(p('pubDate')); let title = p('title');
    if (src && title.endsWith(' - ' + src)) title = title.slice(0, -(src.length + 3)).trim(); return { title, link, key: S.canon(link), src, ts, sum: '', cats: '', tipo: 'noticia', viaGoogle: true }; })
    .filter((i) => i.title.length > 14 && i.src && i.ts && /^https?:/.test(i.link) && (o.site || S.CONFIAVEIS.test(i.src) || ESPECIALIZADOS.test(i.src)));
}
const gn = (q, dias = 1, l = 'pt') => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:' + dias + 'd') + (l === 'pt' ? '&hl=pt-BR&gl=BR&ceid=BR:pt-419' : '&hl=en-US&gl=US&ceid=US:en');
// [veículo, endereço, tema, idioma, rótulo, opções]
const f = (src, url, tema, o = {}) => [src, url, tema, o.lingua || '', o.rotulo || src, o];
const g = (rotulo, q, tema, o = {}) => f('', gn(q, 1, o.lingua === 'en' ? 'en' : 'pt'), tema, { rotulo: 'Busca: ' + rotulo, gn: true, aberta: true, ...o });
export const FONTES = [
  // música eletrônica e DJs, Brasil
  f('Play BPM', 'https://playbpm.com.br/feed', 'eletronica'), f('Alataj', 'https://alataj.com.br/feed/', 'eletronica'), f('Wonderland in Rave', 'https://wonderlandinrave.com/feed/', 'eletronica'), f('DJ Mag Brasil', 'https://djmag.com.br/feed/', 'eletronica'),
  // portais que recusam a leitura direta: entram pela busca do próprio site
  g('portais de eletrônica 1', '(site:housemag.com.br OR site:beatforbeat.com.br OR site:mixmag.com.br OR site:phouse.com.br)', 'eletronica', { site: true }), g('portais de eletrônica 2', '(site:electromag.com.br OR site:playbpm.com.br OR site:djban.com.br OR site:wegoout.com.br)', 'eletronica', { site: true }), g('We Rave You', 'site:weraveyou.com', 'eletronica', { lingua: 'en', site: true }),
  // música eletrônica e DJs, mundo (o que o Tomorrowland, a One World Radio e os grandes festivais anunciam sai primeiro aqui)
  f('EDM.com', 'https://edm.com/.rss/full/', 'eletronica', { lingua: 'en' }), f('Dancing Astronaut', 'https://dancingastronaut.com/feed/', 'eletronica', { lingua: 'en' }),
  f('DJ Mag', 'https://djmag.com/rss.xml', 'eletronica', { lingua: 'en' }), f('Mixmag', 'https://mixmag.net/rss.xml', 'eletronica', { lingua: 'en' }), f('EDMTunes', 'https://www.edmtunes.com/feed/', 'eletronica', { lingua: 'en' }), f('EDM Identity', 'https://edmidentity.com/feed/', 'eletronica', { lingua: 'en' }),
  g('Tomorrowland e One World Radio', 'Tomorrowland OR "One World Radio"', 'eletronica'), g('Tomorrowland (mundo)', 'Tomorrowland OR "One World Radio"', 'eletronica', { lingua: 'en', dias: 1 }),
  g('DJs em São Paulo', '("música eletrônica" OR DJ OR techno OR house) "São Paulo" (festa OR show OR club OR festival OR set)', 'eletronica', { sp: true }),
  // samba, pagode e Carnaval de São Paulo
  f('SASP', 'https://sasp.com.br/feed/', 'samba'), f('Carnavalesco', 'https://carnavalesco.com.br/feed/', 'samba'), f('SRzd', 'https://www.srzd.com/feed/', 'samba', { filtro: /\b(samba|carnaval|pagode|escolas?|enredo|musica|show)\b/ }),
  g('samba e pagode em São Paulo', '(samba OR pagode OR "escola de samba") "São Paulo"', 'samba', { sp: true }),
  // portais de música
  f('POPline', 'https://portalpopline.com.br/feed/', 'musica'), f('Papelpop', 'https://www.papelpop.com/feed/', 'musica'), f('Igor Miranda', 'https://igormiranda.com.br/feed/', 'musica'), f('Rapdab', 'https://rapdab.com.br/feed/', 'musica'), f('Scream & Yell', 'https://screamyell.com.br/site/feed/', 'musica'),
  g('shows e turnês em São Paulo', '(show OR turnê OR concerto OR "line-up") "São Paulo" (ingressos OR anuncia OR confirma OR estreia)', 'musica', { sp: true }),
  g('portais de música 1', '(site:billboard.com.br OR site:nacaodamusica.com OR site:noize.com.br OR site:rollingstone.com.br)', 'musica', { site: true }), g('portais de música 2', '(site:popload.com.br OR site:monkeybuzz.com.br OR site:portalrapmais.com OR site:kondzilla.com OR site:tenhomaisdiscosqueamigos.com)', 'musica', { site: true }),
  // festivais
  g('festivais no Brasil', '(Lollapalooza OR "The Town" OR "Rock in Rio" OR "C6 Fest" OR "Primavera Sound" OR "Coala Festival" OR "João Rock" OR "Time Warp" OR "Gop Tun" OR "Tomorrowland Brasil" OR "Só Track Boa" OR "Ultra Brasil")', 'festival'),
  g('festivais em São Paulo', 'festival "São Paulo" (música OR cultura OR gastronomia OR cinema OR dança) (programação OR ingressos OR gratuito OR atrações)', 'festival', { sp: true }),
  // teatro, dança, circo, musicais
  f('Folha', 'https://feeds.folha.uol.com.br/ilustrada/rss091.xml', 'cultura', { rotulo: 'Folha Ilustrada' }), f('Estadão', 'https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/cultura/?outputType=xml', 'cultura', { rotulo: 'Estadão Cultura' }),
  g('teatro em São Paulo', '(teatro OR espetáculo OR musical OR peça) "São Paulo" (estreia OR temporada OR "em cartaz" OR ingressos)', 'teatro', { sp: true }), g('portais de teatro', '(site:teatroemcena.com.br OR site:observatoriodoteatro.uol.com.br OR site:deusateu.com.br OR site:musical.rio OR site:aplausobrasil.com.br)', 'teatro', { site: true }), g('Veja São Paulo cultura', 'site:vejasp.abril.com.br (cultura OR teatro OR show OR exposição OR música)', 'cultura', { sp: true, site: true }), g('dança e circo em São Paulo', '(balé OR "espetáculo de dança" OR circo OR ópera) "São Paulo"', 'teatro', { sp: true }),
  // artes, museus, cinema de rua, literatura
  f('Dasartes', 'https://dasartes.com.br/feed/', 'arte'),
  g('exposições em São Paulo', '(exposição OR MASP OR Pinacoteca OR MIS OR "Museu da Língua Portuguesa" OR "Farol Santander" OR "Itaú Cultural" OR CCBB OR "Japan House") "São Paulo"', 'arte', { sp: true }), g('portais de arte', '(site:artequeacontece.com.br OR site:artebrasileiros.org.br OR site:arteref.com)', 'arte', { site: true }),
  // oficial da cidade
  g('Prefeitura e Secretaria de Cultura', 'site:prefeitura.sp.gov.br cultura', 'cultura', { sp: true, oficial: true }), g('Theatro Municipal, Sala São Paulo e Osesp', '("Theatro Municipal de São Paulo" OR "Sala São Paulo" OR Osesp)', 'cultura', { sp: true }),
];
const DURO = /\b(policia\w*|crime|assalt\w+|assassin\w+|homicidio|estupro|abuso|violencia|prisao|pres[oa]s?|trafico|tiroteio|sequestr\w+|golpe|acidente|mortos|feridos|tumulto|lula|bolsonaro|trump|stf|deputad\w+|senador\w*|eleic\w+|guerra|soja|safra|bolsa de valores|dolar|loteria|mega-?sena|futebol|brasileirao|libertadores)\b/;
const FOFOCA = /\b(affair|separac\w+|ex-?namorad\w+|traic\w+|barraco|treta|biquini|corpao|gravidez|namor\w+|rebate|indiretas?|acusa|detona|alfineta|ex-?marido|ex-?mulher|bbb|a fazenda|novela|horoscopo|signo)\b/;
const CULTURA = /\b(music\w*|show\w*|cantor\w*|banda|dj\w*|festiva\w+|album|single|disco|turne|samba\w*|pagode\w*|rap\w*|funk|trap|rock|mpb|sertanej\w+|forro|eletronic\w+|techno|house|rave|set|remix|teatr\w+|espetacul\w+|musical|musicais|peca|pecas|danca|bale|opera|circo|orquestra|concerto|exposic\w+|mostra|museu\w*|galeria|arte|artes|artista\w*|cinema|filme\w*|documentari\w+|livro\w*|literari\w+|sarau|carnaval|escolas? de samba|enredo|bloco|cultura\w*|centro cultural|palco|line-?up|ingressos?|roda de|virada)\b/;
const TEMAS = [['samba', /\b(samba\w*|pagode\w*|escolas? de samba|enredo|carnaval|sambodromo|roda de samba)\b/], ['eletronica', /\b(djs?|eletronic\w+|techno|tech house|house music|trance|rave|tomorrowland|one world radio|drum and bass|b2b|time warp|gop tun|d-edge|green valley|warung)\b/],
  ['teatro', /\b(teatr\w+|espetacul\w+|musicais|musical (sobre|de|da|do|que|com)|pecas?|danca|bale|opera|circo|dramaturg\w+|monologo)\b/], ['arte', /\b(exposic\w+|mostra|museu\w*|masp|pinacoteca|galeria|artes visuais|bienal|instalac\w+)\b/], ['tela', /\b(filmes?|series?|cinema|cinebiografia|oscar|atriz|streaming|netflix|harry potter|vingadores|temporada d[ao] serie|draco malfoy)\b/], ['festival', /\b(festiva\w+|lollapalooza|the town|rock in rio|primavera sound|line-?up)\b/],
  ['musica', /\b(music\w*|cantor\w*|banda|album|single|turne|show\w*|rap\w*|funk|trap|rock|mpb|sertanej\w+|concerto|orquestra)\b/]];
export function temaDe(i, padrao) { const t = sem(i.title); if (['samba', 'eletronica', 'teatro', 'arte'].includes(padrao)) return padrao; for (const [k, r] of TEMAS) if (r.test(t)) return k; return padrao || 'cultura'; }
// página de autor, etiqueta do site, despacho interno, podcast numerado e grade de TV não são notícia
const LIXO = /\b(pagina \d+ de \d+|autor em|autora em|despachos? intern\w+|secret files|podcast|episodio \d+|o que ver na tv|resumo d[ao]|opiniao|quiz|loteria|promocao|sorteio|cupom|uma pessoa morreu|morre horas apos)\b|^tag:|^\w+( \w+)? \| \w+!?$/;
/** serve ao grupo? portal especializado entra pelo próprio assunto; jornal geral e busca aberta precisam falar de cultura na manchete */
export function serve(i, fonte) {
  const o = fonte[5] || {}, t = sem(i.title); if (!i.title || i.title.length < 15 || LIXO.test(t) || DURO.test(t) || FOFOCA.test(t)) return false;
  if (o.filtro && !o.filtro.test(t)) return false; if (o.site) return ['cultura'].includes(fonte[2]) ? CULTURA.test(t) : true; if ((o.gn && o.lingua !== 'en') || ['cultura'].includes(fonte[2])) return CULTURA.test(t); return true;
}
// Anhembi (Sambódromo, Distrito, Pavilhão) e Interlagos são lugares de show da capital; só "cidade/prefeitura de Anhembi" é a do interior (Jessyca, 28/12)
const LUGAR_SP = /\b(sambodromo do anhembi|pavilhao (do )?anhembi|distrito anhembi|autodromo de interlagos|allianz parque|nubank parque|neo quimica arena|morumbis|espaco unimed|vibra sao paulo|suhai music hall|audio club|d-?edge|parque villa-?lobos|memorial da america latina|theatro municipal de sao paulo|sala sao paulo|teatro oficina|masp|pinacoteca|farol santander|sesc (pompeia|pinheiros|belenzinho|consolacao|ipiranga|vila mariana|24 de maio|bom retiro|santo amaro|itaquera|interlagos)|teatro (renault|santander|bradesco|porto|sergio cardoso|faap|uol|b32))\b/;
const ehSP = (i) => { const t = sem(i.title); return S.ehDaCapital(i) || (/^veja (s[ãa]o paulo|sp)$/i.test(i.src) && !/\b(rio|santos|campinas|litoral|interior|nova york|paris)\b/.test(t)) || LUGAR_SP.test(sem([i.title, i.sum].join(' '))) || (/\b(anhembi|interlagos)\b/.test(t) && !/\b(cidade|municipio|prefeitura|interior) de anhembi\b/.test(t)); };
/** nota de 0 a 100 para a ordem de escrita na Mesa: São Paulo, 2 veículos, serviço (data, preço, gratuito), notícia de hoje */
// conversa de bastidor e lista de fim de ano valem menos do que o fato do dia
const MORNO = /\b(desabafa|posa|quem e|relembra|reflete|fala sobre|diz colunista|segundo colunista|desconforto|personalidade|retrospectiva|entrevis\w+|comemora|segundo o|detalha desgaste|tretas|jiu-jitsu|preferidos|que nos deixaram|supostos?|os melhores|as melhores|\d+ momentos|os \d+|veja os \d+|se arrepende|explica|celebra)\b/;
const FATO = /\b(anuncia\w*|confirma\w*|lanca\w*|estreia\w*|abre|ingressos?|line-?up|programacao|gratis|gratuit\w+|turne|cancela\w*|adia\w*|antecipa\w*|morre\w*|volta|retorna\w*|em cartaz|inaugura\w*|chega|prorroga\w*|ganhara|tera|terao|recebe|vence\w*|leva|apresenta|divulga\w*|ultim[ao]s? (dias|sessoes))\b/;
export function notaCultura(i, { sp, agora, gratuito, evento }) { let n = 52; if (sp) n += 16; if (i.n >= 2) n += 10; if (gratuito) n += 6; if (evento) n += 4; if (agora - i.ts < 6 * 3600e3) n += 5; if (i.lingua === 'en') n -= 4; const t = sem(i.title); if (MORNO.test(t)) n -= 14; if (FATO.test(t)) n += 8; return Math.max(0, Math.min(100, n)); }

async function baixar(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; JornalVisaoDaFenix/1.0; +https://jessyferrari.github.io/jornal-visao-da-fenix/)', accept: 'application/rss+xml, application/xml, text/xml, */*' }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = Buffer.from(await r.arrayBuffer()), cs = (/encoding=["']([^"']+)/i.exec(b.subarray(0, 300).toString('latin1')) || [])[1] || 'utf-8'; try { return new TextDecoder(cs.trim().toLowerCase()).decode(b); } catch { return b.toString('utf8'); }
}
async function traduzir(q) {
  for (const u of ['https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=' + encodeURIComponent(q)]) try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (r.ok) { const j = await r.json(), t = j[0].map((x) => x[0]).join('').trim(); if (t) return t; } } catch {}
  try { const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|pt-BR', { signal: AbortSignal.timeout(9000) }), j = await r.json(), t = ent(j.responseData && j.responseData.translatedText); if (j.responseStatus == 200 && t && !/MYMEMORY WARNING|QUERY LENGTH/i.test(t)) return t; } catch {}
  return '';
}
export async function rodar({ agora = Date.now(), baixa = baixar, resolver = resolverGoogleNews, traduz = traduzir, estado = {}, fontes = FONTES } = {}) {
  const STATUS = [], lidos = [], E = { gn: {}, tr: {}, ...estado };
  const ler = async (F) => {
    const o = F[5] || {}; try { const xml = await baixa(F[1]), its = o.gn ? lerBusca(xml, o) : S.lerFonte(xml, [F[0], F[1], 'noticia', '', F[4], o]), dia = its.filter((i) => agora - i.ts < HORAS * 3600e3 && i.ts <= agora + 5 * 60e3), bons = dia.filter((i) => serve(i, F));
      lidos.push(...bons.map((i) => ({ ...i, tema: temaDe(i, F[2]), lingua: o.lingua || '', deSP: !!o.sp }))); STATUS.push({ nome: F[4], tema: F[2], ok: its.length > 0, itens: its.length, doDia: dia.length, servem: bons.length, ...(its.length ? {} : { erro: 'sem itens' }) });
    } catch (e) { STATUS.push({ nome: F[4], tema: F[2], ok: false, itens: 0, erro: String((e.cause && e.cause.code) || e.message || e).slice(0, 60) }); }
  };
  const feeds = fontes.filter((F) => !(F[5] || {}).gn), buscas = fontes.filter((F) => (F[5] || {}).gn);
  const levas = async (l, n, pausa) => { for (let x = 0; x < l.length; x += n) { await Promise.all(l.slice(x, x + n).map(ler)); if (pausa && x + n < l.length) await new Promise((z) => setTimeout(z, pausa)); } };
  await Promise.all([levas(feeds, 12, 0), levas(buscas, 3, baixa === baixar ? 900 : 0)]);
  let un = [...new Map(lidos.map((i) => [i.key, i])).values()].filter((i) => !S.situacaoEvento(i, agora).passou);
  // o endereço do Google Notícias vira o da matéria de verdade; sem ele, o item espera a próxima rodada
  const pend = un.filter((i) => ehGoogleNews(i.link) && !E.gn[i.key]).sort((a, b) => b.ts - a.ts).slice(0, 40);
  for (let x = 0; x < pend.length; x += 6) await Promise.all(pend.slice(x, x + 6).map(async (i) => { const u = await resolver(i.link).catch(() => ''); if (u) E.gn[i.key] = u; }));
  un = un.map((i) => (ehGoogleNews(i.link) ? (E.gn[i.key] ? { ...i, link: E.gn[i.key], key: S.canon(E.gn[i.key]) } : null) : i)).filter(Boolean); un = [...new Map(un.sort((a, b) => (b.viaGoogle ? 1 : 0) - (a.viaGoogle ? 1 : 0)).map((i) => [i.key, i])).values()];
  const en = un.filter((i) => i.lingua === 'en'); for (let x = 0; x < en.length; x += 6) await Promise.all(en.slice(x, x + 6).map(async (i) => { if (!E.tr[i.key]) { const t = await traduz(i.title).catch(() => ''); if (t) E.tr[i.key] = t; } i.original = i.title; if (E.tr[i.key]) i.title = E.tr[i.key]; })); un = un.filter((i) => i.title);
  const V = S.agrupar(un).map((i) => { const s = S.situacaoEvento(i, agora), sp = ehSP(i), gratuito = S.ehGratuito(i), v = S.vista(i, { agora });
    return { id: v.id, titulo: v.titulo, ...(i.original ? { original: i.original } : {}), link: v.link, veiculo: v.veiculo, imagem: v.imagem, publicado: v.publicado, tema: i.tema, sp: sp || undefined, zona: sp ? v.zona : undefined, gratuito: gratuito || undefined, evento: v.evento, quando: v.quando, resumo: i.lingua === 'en' ? undefined : v.resumo, fontes: v.fontes, tambemEm: v.tambemEm, nota: notaCultura(i, { sp, agora, gratuito, evento: s.evento }) }; })
    .sort((a, b) => (a.publicado < b.publicado ? 1 : -1));
  for (const k of ['gn', 'tr']) { const l = Object.entries(E[k]); if (l.length > 1500) E[k] = Object.fromEntries(l.slice(-1500)); }
  const conta = {}; for (const v of V) conta[v.tema] = (conta[v.tema] || 0) + 1;
  return { saida: { atualizado: S.brIso(agora), horas: HORAS, explica: 'Música e cultura do dia: só o que os veículos publicaram nas últimas 24 horas, com São Paulo marcado. Sem notificação.', porTema: conta, deSaoPaulo: V.filter((v) => v.sp).length, fontes: STATUS, itens: V.slice(0, 260) }, estado: E };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const k = process.argv.indexOf('--agora'), agora = k > 0 ? Date.parse(process.argv[k + 1]) : Date.now(); let E = {}; try { E = JSON.parse(fs.readFileSync('cultura-estado.json', 'utf8')); } catch {}
  const { saida, estado } = await rodar({ agora, estado: E }); if (!saida.itens.length) { console.log('cultura: nada lido nesta rodada; fica a anterior'); process.exit(0); }
  fs.writeFileSync('cultura.json', JSON.stringify(saida)); fs.writeFileSync('cultura-estado.json', JSON.stringify(estado));
  console.log('CULTURA', saida.itens.length, 'do dia |', saida.deSaoPaulo, 'de São Paulo |', JSON.stringify(saida.porTema)); for (const s of saida.fontes) console.log((s.ok ? 'ok   ' : 'FALHA') + ' ' + s.nome + ' | ' + s.itens + ' lidos, ' + (s.doDia || 0) + ' do dia, ' + (s.servem || 0) + ' servem' + (s.erro ? ' | ' + s.erro : ''));
}
