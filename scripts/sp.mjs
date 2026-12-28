// 📍 Sampa Desvendada (SP UNVEILED  •  O.S) do Jornal Visão da Fênix (28/12, pedido da Jessyca): todos os dias, sozinho, o que vale viver na
// cidade de São Paulo (atrações, eventos, locais, cultura, gastronomia, passeios, gratuitos, oportunidades e o que pouca gente conhece), das
// cinco zonas, de veículos com checagem, fontes oficiais, jornalismo de território e buscas abertas em veículos confiáveis. Só da capital; evento
// que já passou nunca vira aviso; próximos dias e gratuito na frente; 2 veículos = "Sim, publicar", 1 fonte = "Apurar no agente" (a Mesa recebe
// pelo mesmo caminho de sempre). Gera sp.json (página sp.html e Mesa) e avisa no canal Fenix Música SP, que ela já assina (sem passo extra).
// As outras seções e os avisos que já existem não mudam. Zero IA, zero login, zero API paga.
// Uso: node scripts/sp.mjs [--agora 2026-12-28T10:00-03:00] [--sem-envio]
import { listaParaMesa, comLista } from './lista-mesa.mjs';
import fs from 'node:fs';
import { toqueNoNtfy } from './ntfy-acoes.mjs';
import { criarDisjuntor } from './disjuntor.mjs';
import { ehGoogleNews, resolverGoogleNews } from './google-link.mjs';
import * as S from './sp-regras.mjs';
import { medirNivel } from './sp-nivel.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const AGORA = arg('--agora') ? Date.parse(arg('--agora')) : Date.now();
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; JornalVisaoDaFenix/1.0; +https://jessyferrari.github.io/jornal-visao-da-fenix/)' };
const ICONE = 'https://jessyferrari.github.io/jornal-visao-da-fenix/assets/icone-ntfy-v2.png';
const lerJ = (a, p) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return p; } };
const FONTES_URL = process.env.SP_FONTES_LOCAIS ? JSON.parse(process.env.SP_FONTES_LOCAIS) : null;   // só nos testes: { rótulo: arquivo }

// ----- 1) leitura (6 fontes ao mesmo tempo); fonte fora do ar fica registrada e não derruba as outras
const STATUS = []; const lidos = [];
async function baixa(f) {
  if (FONTES_URL) { const k = f[4] || f[0]; if (!FONTES_URL[k]) throw new Error('sem arquivo de teste'); return fs.readFileSync(FONTES_URL[k], 'utf8'); }
  const r = await fetch(f[1], { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer()); const cs = (/encoding=["']([^"']+)/i.exec(buf.subarray(0, 300).toString('latin1')) || (r.headers.get('content-type') || '').match(/charset=([^;]+)/i) || [])[1] || 'utf-8';
  try { return new TextDecoder(cs.trim().toLowerCase()).decode(buf); } catch { return buf.toString('utf8'); }
}
for (let x = 0; x < S.FONTES.length; x += 6) await Promise.all(S.FONTES.slice(x, x + 6).map(async (f) => {
  try { const its = S.lerFonte(await baixa(f), f); lidos.push(...its); STATUS.push({ nome: f[4] || f[0], veiculo: f[0], tipo: f[2], ok: its.length > 0, itens: its.length, erro: its.length ? undefined : 'sem itens' }); }
  catch (e) { STATUS.push({ nome: f[4] || f[0], veiculo: f[0], tipo: f[2], ok: false, itens: 0, erro: String(e.message || e).slice(0, 80) }); }
}));
/** resumo e foto que a própria matéria publica para compartilhar (og:description, og:image); site que recusa fica sem, nunca inventado */
async function lerOg(link) {
  try { const r = await fetch(link, { headers: UA, signal: AbortSignal.timeout(12000) }); if (!r.ok) return {}; const h = (await r.text()).slice(0, 200000);
    const meta = (p) => { const m = h.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + p + '["\'][^>]*>', 'i')); return m ? ((m[0].match(/content="([^"]*)"/i) || m[0].match(/content='([^']*)'/i) || [])[1] || '') : ''; };
    const lim = (t) => t.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    const sum = lim(meta('og:description') || meta('description')).slice(0, 220), img = lim(meta('og:image')); return { ...(sum.length > 30 ? { sum } : {}), ...(/^https:\/\//.test(img) && !/logo|default|placeholder/i.test(img) ? { img } : {}) };
  } catch { return {}; }
}
// só os últimos 7 dias (dica e matéria de lugar valem por mais tempo que notícia); nada do futuro
const recentes = lidos.filter((i) => AGORA - i.ts < 7 * 86400e3 && i.ts <= AGORA + 5 * 60e3);
const unicos = [...new Map(recentes.map((i) => [i.key, i])).values()];
const daCapital = unicos.filter(S.ehDaCapital), daVertente = daCapital.filter(S.ehVertente);
const SIT = new Map(daVertente.map((i) => [i, S.situacaoEvento(i, AGORA)]));
const passados = daVertente.filter((i) => SIT.get(i).passou);
let validos = daVertente.filter((i) => !SIT.get(i).passou);
// link do Google Notícias vira o link real da matéria (guardado no estado); sem o link real, o item espera a próxima rodada
const ESTF = 'sp-estado.json', seed = !fs.existsSync(ESTF); const E = lerJ(ESTF, {}); E.vistos = E.vistos || {}; E.gn = E.gn || {};
{ const pend = validos.filter((i) => ehGoogleNews(i.link) && !E.gn[i.key]).sort((a, b) => b.ts - a.ts).slice(0, 24); let okL = 0;
  if (!FONTES_URL) for (let x = 0; x < pend.length; x += 4) await Promise.all(pend.slice(x, x + 4).map(async (i) => { const u = await resolverGoogleNews(i.link); if (u) { E.gn[i.key] = u; okL++; } }));
  validos = validos.map((i) => (ehGoogleNews(i.link) ? (E.gn[i.key] ? { ...i, link: E.gn[i.key], key: S.canon(E.gn[i.key]) } : null) : i)).filter(Boolean);
  validos = [...new Map(validos.sort((a, b) => (b.viaGoogle ? 1 : 0) - (a.viaGoogle ? 1 : 0)).map((i) => [i.key, i])).values()];   // a mesma matéria no feed e na busca: fica a do feed (tem resumo e foto)
  const l = Object.entries(E.gn); if (l.length > 1500) E.gn = Object.fromEntries(l.slice(-1500));
  console.log('SP: links do Google Notícias resolvidos', okL, 'de', pend.length); }
const grupos = S.agrupar(validos).map((g) => { const s = S.situacaoEvento(g, AGORA); return { g, s, nota: S.nota(g, s, AGORA) }; })
  .filter((x) => !x.s.passou).sort((a, b) => b.nota - a.nota || b.g.ts - a.g.ts);
// nível de descoberta (medido no Google Notícias, guardado 14 dias) e o que falta para ela decidir: resumo e foto da própria matéria
const REGRA = 2; if (E.nivelRegra !== REGRA) { E.nivel = {}; E.nivelRegra = REGRA; }   // regra nova de medida: mede tudo de novo
E.nivel = E.nivel || {}; E.og = E.og || {};
{ const falta = grupos.filter((x) => { const c = E.nivel[x.g.key]; return !c || AGORA - c.t > 14 * 86400e3; }).slice(0, 40); let nOk = 0;
  if (!FONTES_URL) for (let k = 0; k < falta.length; k += 4) await Promise.all(falta.slice(k, k + 4).map(async (x) => { const v = await medirNivel(x.g.title, { headers: UA }); if (v) { E.nivel[x.g.key] = { t: AGORA, v }; nOk++; } }));
  const semDados = grupos.filter((x) => (!x.g.sum || !x.g.img) && !E.og[x.g.key]).slice(0, 16);
  if (!FONTES_URL) for (let k = 0; k < semDados.length; k += 4) await Promise.all(semDados.slice(k, k + 4).map(async (x) => { E.og[x.g.key] = { t: AGORA, ...(await lerOg(x.g.link)) }; }));
  for (const x of grupos) { const o = E.og[x.g.key] || {}; if (!x.g.sum && o.sum) x.g.sum = o.sum; if (!x.g.img && o.img) x.g.img = o.img; if (E.nivel[x.g.key]) x.g.nivel = E.nivel[x.g.key].v; }
  for (const m of ['nivel', 'og']) { const l = Object.entries(E[m]); if (l.length > 1200) E[m] = Object.fromEntries(l.slice(-1200)); }
  console.log('SP: níveis medidos', nOk, 'de', falta.length, '| sem nível', grupos.filter((x) => !x.g.nivel).length, '| resumo e foto lidos', semDados.length); }
console.log('SP: fontes ok', STATUS.filter((s) => s.ok).length, 'de', S.FONTES.length, '| lidos 7 dias', recentes.length, '| da capital', daCapital.length, '| da vertente', daVertente.length,
  '| evento já passado (fora)', passados.length, '| fatos', grupos.length, '| falharam:', STATUS.filter((s) => !s.ok).map((s) => s.nome + ' (' + s.erro + ')').join('; ') || 'nenhuma');

// ----- 2) sp.json: página Sampa Desvendada, busca e Mesa
const V = grupos.map((x) => S.vista(x.g, { agora: AGORA }));
const J = { atualizado: S.brIso(AGORA), etiqueta: S.ETIQUETA, serie: S.SERIE, fontes: STATUS, analise: S.FONTES_ANALISE,
  explica: 'Sampa Desvendada (' + S.ETIQUETA + '): o que vale viver na cidade de São Paulo, das cinco zonas, só da capital. ✅ = 2 veículos ou mais deram o mesmo assunto (pode virar post). 🔎 = 1 fonte até agora (inclusive dica de perfil): o agente confirma em fonte oficial antes de virar peça. Evento com data que já passou não entra.',
  proximos: V.filter((v) => v.emDias != null && v.emDias <= 7).sort((a, b) => a.emDias - b.emDias || b.nota - a.nota).slice(0, 40),
  gratuitos: V.filter((v) => v.gratuito).slice(0, 40),
  descobertas: V.filter((v) => ['descoberta', 'dica'].includes(v.tipo) && !v.evento).slice(0, 40),
  todos: V.slice(0, 120) };
fs.writeFileSync('sp.json', JSON.stringify(J));

// ----- 3) avisos no canal Fenix Música SP (ela já assina): sem perder aviso (o que não sai volta na próxima rodada)
const MUS = process.env.NTFY_TOPIC_MUSICA || '', CANAL = S.canal(MUS);
const CMD = process.env.NTFY_TOPIC_COMANDO || '', ASS = process.env.NTFY_ASSINATURA || '';
const SRV = (process.env.NTFY_SERVIDOR || 'https://ntfy.sh').replace(/\/$/, '');
const salvar = () => fs.writeFileSync(ESTF, JSON.stringify(E));
const chaves = (g) => [g.key, ...g.grp.map((x) => x.key), ...(g.dup || [])];
const visto = (g) => { const v = chaves(g).map((k) => E.vistos[k]).filter((x) => x != null); if (!v.length) return false; return g.n >= 2 ? v.some((n) => n >= 2) : true; };   // 1 fonte vista e depois confirmada = novo (vai com Sim, publicar)
const marcar = (g) => { for (const k of chaves(g)) E.vistos[k] = Math.max(E.vistos[k] || 0, g.n); };
const limpar = () => { const l = Object.entries(E.vistos); if (l.length > 4000) { const vivos = new Set(lidos.map((i) => i.key)); E.vistos = Object.fromEntries(l.filter(([k]) => vivos.has(k)).slice(-4000)); } };
// evento que passou nunca vira aviso: sai da fila em silêncio
for (const i of passados) E.vistos[i.key] = Math.max(E.vistos[i.key] || 0, 9);
if (seed) { for (const x of grupos) marcar(x.g); limpar(); salvar(); console.log('SP: primeira rodada, estado criado sem avisos antigos'); process.exit(0); }
if (!CANAL || process.argv.includes('--sem-envio')) { console.log(CANAL ? 'sem envio (--sem-envio)' : 'sem NTFY_TOPIC_MUSICA, sem envio'); limpar(); salvar(); process.exit(0); }
const espera = (ms) => new Promise((z) => setTimeout(z, ms)); const FALHAS = []; let enviados = 0;
const DISJ = criarDisjuntor();
const post = async (m) => {
  if (DISJ.aberto()) { FALHAS.push('ntfy fora nesta rodada: ' + m.title); return false; }
  const corpo = JSON.stringify(toqueNoNtfy({ topic: CANAL, ...m }));
  for (let t = 0; t < 5; t++) {
    try { const r = await fetch(SRV + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, signal: AbortSignal.timeout(20000) });
      if (r.ok) { enviados++; await espera(+(process.env.NTFY_PAUSA_MS || 1500)); return true; }
      if (r.status !== 429 && r.status < 500) { FALHAS.push(r.status + ' ' + m.title); return false; }
      const ra = +(r.headers.get('retry-after') || 0); await DISJ.espera(ra ? Math.min(ra, 60) * 1000 : (+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break;
    } catch { await DISJ.espera((+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break; }
  }
  DISJ.abrir(); FALHAS.push('5 tentativas: ' + m.title); return false;
};
const hoje = S.brIso(AGORA).slice(0, 10), minBR = +S.brIso(AGORA).slice(11, 13) * 60 + +S.brIso(AGORA).slice(14, 16);
const D = E.envios && E.envios.dia === hoje ? E.envios : (E.envios = { dia: hoje, n: 0, resumos: {} });
// 28/12, uma vez só: os avisos de hoje saíram sem o nível. As 3 mais relevantes e pouco conhecidas chegam de novo, já no formato novo
if (E.formatoNivel !== 1 && grupos.some((x) => x.g.nivel)) { E.formatoNivel = 1; const l = grupos.filter((x) => x.g.nivel && x.g.nivel.k !== 'conhecido' && AGORA - x.g.ts < 72 * 3600e3 && S.relDe(x.g, x.s, AGORA).nota >= 65).sort((a, b) => S.relDe(b.g, b.s, AGORA).nota - S.relDe(a.g, a.s, AGORA).nota).slice(0, 3);
  for (const x of l) for (const k of chaves(x.g)) delete E.vistos[k]; D.n = Math.min(D.n, S.LIM.dia - l.length); }
const dia = minBR >= 7 * 60 && minBR < 22 * 60;   // de dia: 7h às 22h (bateria); de noite espera o resumo da manhã
// 3a) na hora: as melhores (próximos dias e gratuito na frente), até 2 por rodada e 8 por dia
let nRodada = 0;
for (const x of grupos) {
  if (!dia || nRodada >= S.LIM.porRodada) break;
  if (visto(x.g) || AGORA - x.g.ts > 72 * 3600e3 || !S.naHora(x.g, x.s, D.n, AGORA)) continue;
  if (!FONTES_URL && !x.g.nivel && AGORA - x.g.ts < 6 * 3600e3) continue;   // nível ainda não medido: tenta de novo na próxima rodada
  const ok = await post(S.aviso(x.g, { agora: AGORA, CMD, ASS, SRV, icone: ICONE }));
  if (ok) { marcar(x.g); D.n++; nRodada++; }
}
// 3b) resumo 09:00 e 17:00 (janela de 2 h): o que vale nos próximos dias e ainda não foi avisado, inteiro, em partes
for (const r of S.LIM.resumo) {
  const [h, m] = r.split(':').map(Number), ini = h * 60 + m; if (D.resumos[r] || minBR < ini || minBR > ini + 120) continue;
  const pend = grupos.filter((x) => !visto(x.g));
  if (!pend.length) { D.resumos[r] = 'vazio'; continue; }
  const L = pend.slice(0, 40).map((x) => S.linha(x.g, x.s));
  const P = S.partes(L).slice(0, 2); let tudoOk = true;
  const LM = await listaParaMesa({ titulo: S.SERIE + ' ' + r, itens: pend.map((x) => ({ id: S.idNoticia(x.g.link), titulo: x.g.title, link: x.g.link, veiculo: x.g.src, fontes: x.g.n, nota: S.relDe(x.g, x.s, AGORA).nota, nivel: x.g.nivel, sp: true })), CMD, SRV });
  for (const [n, pt] of P.entries()) { const ok = await post(comLista({ title: S.ETIQUETA + ' | ' + S.SERIE + ' ' + r.replace(':', 'h') + ' · ' + pend.length + (pend.length > 1 ? ' programas' : ' programa') + (P.length > 1 ? ' (' + (n + 1) + '/' + P.length + ')' : ''), message: pt.join('\n'), click: S.PAGINA, priority: 2, tags: ['round_pushpin'], icon: ICONE, actions: [{ action: 'view', label: 'Abrir Sampa Desvendada', url: S.PAGINA, clear: false }] }, LM)); if (!ok) tudoOk = false; }
  if (tudoOk) { for (const x of pend) marcar(x.g); D.resumos[r] = S.brIso(AGORA); }
}
limpar(); salvar();
console.log('PUSH SP: enviados', enviados, '| na hora hoje', D.n, '| resumos', JSON.stringify(D.resumos), FALHAS.length ? '| NÃO SAÍRAM (voltam na próxima rodada): ' + FALHAS.join(' / ') : '');
