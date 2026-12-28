// 🎮 Games do Jornal Visão da Fênix (20/11): jogos, consoles, PC, celular, eSports, lançamentos e trailers, Brasil e mundo, de feeds
// públicos de sites de games, traduzidos quando em inglês, mesmo fato agrupado, regra das 2 fontes, Opinião/Review à parte,
// selo "⭐ Possível exclusivo" só quando o PRÓPRIO site diz que é exclusivo (e só 1 dos veículos monitorados publicou),
// contagem do Google Notícias só para esses itens, e o aviso "Confirmado por N veículos, X saiu primeiro às HH:MM".
// Gera games.json (página games.html, busca e Mesa) e manda o canal ntfy "Fenix Games" (<canal Música>-games).
// Zero IA, zero login, zero API paga. Uso: node scripts/games.mjs [--agora 2026-11-17T09:05-03:00] [--sem-envio] [--sem-google]
import { listaParaMesa, comLista } from './lista-mesa.mjs';
import { toqueNoNtfy } from './ntfy-acoes.mjs';
import { criarDisjuntor } from './disjuntor.mjs';
import fs from 'node:fs';
import * as S from './games-regras.mjs';
import { rastrear, googleParaMarcados, textoConfirmado, hhmm } from './exclusivo.mjs';
import { subindo, podeSubindo, marcarSubindo, textoSubindo } from './subindo.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
import { notaPotencial, prioridadeNota, tituloComNota, linhaNota, PRIORIDADE_EXCLUSIVO, valePostar } from './potencial.mjs';
const AGORA = arg('--agora') ? Date.parse(arg('--agora')) : Date.now();
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; JornalVisaoDaFenix/1.0; +https://jessyferrari.github.io/jornal-visao-da-fenix/)' };
const PAGINA = 'https://jessyferrari.github.io/jornal-visao-da-fenix/games.html';
const ICONE = 'https://jessyferrari.github.io/jornal-visao-da-fenix/assets/icone-ntfy-v2.png';
const lerJ = (a, p) => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch { return p; } };
const FONTES_URL = process.env.GAMES_FONTES_LOCAIS ? JSON.parse(process.env.GAMES_FONTES_LOCAIS) : null;   // só nos testes: { nome: arquivo }

// ----- 1) leitura das fontes (6 ao mesmo tempo)
const STATUS = []; let lidos = [];
async function baixa(f) {
  if (FONTES_URL) { const k = f[4] || f[0]; if (!FONTES_URL[k]) throw new Error('sem arquivo de teste'); return fs.readFileSync(FONTES_URL[k], 'utf8'); }
  const r = await fetch(f[1], { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer()); const cs = (/encoding=["']([^"']+)/i.exec(buf.subarray(0, 300).toString('latin1')) || (r.headers.get('content-type') || '').match(/charset=([^;]+)/i) || [])[1] || 'utf-8';   // Folha vem em ISO-8859-1
  try { return new TextDecoder(cs.trim().toLowerCase()).decode(buf); } catch { return buf.toString('utf8'); }
}
for (let x = 0; x < S.FONTES.length; x += 6) await Promise.all(S.FONTES.slice(x, x + 6).map(async (f) => {
  try { const its = S.lerFonte(await baixa(f), f); lidos.push(...its); STATUS.push({ nome: f[4] || f[0], veiculo: f[0], ok: its.length > 0, itens: its.length, erro: its.length ? undefined : 'sem itens' }); }
  catch (e) { STATUS.push({ nome: f[4] || f[0], veiculo: f[0], ok: false, itens: 0, erro: String(e.message || e).slice(0, 80) }); }
}));
const N = new Set(STATUS.filter((s) => s.ok).map((s) => s.veiculo)).size;   // "só 1 de N veículos monitorados": N = veículos (não feeds) lidos com sucesso nesta rodada
const tudo48 = lidos.filter((i) => AGORA - i.ts < 48 * 3600e3 && i.ts <= AGORA + 5 * 60e3);
let itens = S.juntarPorLink(tudo48).filter(S.ehGame);
console.log('GAMES: veículos ok', N, 'de', S.VEICULOS.length, '| feeds ok', STATUS.filter((s) => s.ok).length, 'de', S.FONTES.length, '| lidos 48h', tudo48.length, '| de games', itens.length, '| falharam:', STATUS.filter((s) => !s.ok).map((s) => s.nome + ' (' + s.erro + ')').join('; ') || 'nenhuma');

// ----- 2) tradução (inglês -> português), com cache: gtx do Google e depois MyMemory, gratuitos
const TF = 'games-traducoes.json'; const cache = lerJ(TF, {}); let okT = 0, falhaT = 0;
async function gtx(q) { const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=' + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('gtx ' + r.status); const j = await r.json(); return j[0].map((x) => x[0]).join(''); }
async function mym(q) { const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|pt-BR', { signal: AbortSignal.timeout(12000) }); const j = await r.json(); if (j.responseStatus != 200 || j.quotaFinished) throw new Error('mymemory'); return String(j.responseData.translatedText || ''); }
async function traduz(q) { if (cache[q]) return cache[q]; if (process.argv.includes('--sem-traducao')) return ''; for (const f of [gtx, mym]) { try { const o = (await f(q)).trim(); if (o && o.toLowerCase() !== q.toLowerCase() && !/MYMEMORY WARNING|QUERY LENGTH/i.test(o)) { cache[q] = o; return o; } } catch {} } return ''; }
const ing = itens.filter((i) => i.lang).sort((a, b) => b.ts - a.ts).slice(0, 150);
for (let x = 0; x < ing.length; x += 4) await Promise.all(ing.slice(x, x + 4).map(async (i) => { const t = await traduz(i.title); if (t) { i.orig = i.title; i.title = t; okT++; } else falhaT++; if (i.sum) { const s = await traduz(i.sum); i.osum = i.sum; i.sum = s || ''; } }));
itens = itens.filter((i) => !i.lang || i.orig);   // inglês sem tradução não entra (ela lê em português)
const usadas = new Set(ing.flatMap((i) => [i.orig || i.title, i.osum || ''])); fs.writeFileSync(TF, JSON.stringify(Object.fromEntries(Object.entries(cache).filter(([k]) => usadas.has(k)))));
console.log('tradução ok', okT, 'falhou', falhaT);

// ----- 3) mesmo fato, regra das 2 fontes, exclusivos e Google Notícias
// Opinião/Crítica sai antes do agrupamento: coluna não é 2ª fonte de fato e não vira post
const opinioes = itens.filter(S.ehOpiniao).sort((a, b) => b.ts - a.ts); itens = itens.filter((i) => !S.ehOpiniao(i));
const grupos = S.agrupar(itens).sort((a, b) => b.ts - a.ts);
const ESTF = 'games-estado.json', seed = !fs.existsSync(ESTF); const E = lerJ(ESTF, {}); E.vistos = E.vistos || {};
const { novos: novosExcl, confirmados } = rastrear(E, grupos, { agora: AGORA });
const marcadosAgora = grupos.filter((g) => g.n === 1 && E.excl[g.key] && !E.excl[g.key].confirmado).map((g) => g.key);
const G = process.argv.includes('--sem-google') ? { feitas: 0, desligado: true } : await googleParaMarcados(E, marcadosAgora, { agora: AGORA, max: 2 });
const googleDe = (g) => (E.excl[g.key] && E.excl[g.key].google) || null;
const V = new Map(grupos.map((g) => [g, S.vista(g, { N, agora: AGORA, google: googleDe(g) })]));
const vis = (l) => l.map((g) => V.get(g));
const confirmadosL = grupos.filter((g) => g.n >= 2).sort((a, b) => (b.n - a.n) || (b.ts - a.ts));
const J = { atualizado: S.brIso(AGORA), monitorados: N, fontes: STATUS,
  explica: 'Games do Brasil e do mundo (jogos, PlayStation, Xbox, Nintendo, PC, celular, eSports, lançamentos, trailers e estúdios), de ' + S.VEICULOS.length + ' veículos públicos (' + N + ' lidos nesta rodada). 🗣️ Opinião/Review = análise, review ou coluna marcada pelo próprio veículo; aparece à parte e nunca conta como confirmação de fato. ✅ = 2 ou mais veículos deram o mesmo fato (pode virar post). 🔎 = só 1 fonte até agora (em apuração, sem post). ⭐ Possível exclusivo = o próprio site diz que é exclusivo e, até a hora indicada, só ele publicou entre os veículos monitorados; isso é a palavra do site, não uma prova. Edições do mesmo veículo (ex.: IGN e IGN Brasil) contam como 1 veículo.',
  exclusivos: vis(grupos.filter((g) => V.get(g).selo)).slice(0, 20),
  confirmadosExclusivos: vis(grupos.filter((g) => V.get(g).exclusivoConfirmado)).slice(0, 10),
  destaques: vis(confirmadosL).slice(0, 40),
  aoVivo: vis(grupos.filter((g) => V.get(g).aoVivo && AGORA - g.ts < 6 * 3600e3)).slice(0, 10),
  trailers: vis(grupos.filter((g) => V.get(g).trailer && AGORA - g.ts < 24 * 3600e3)).slice(0, 20),
  opiniao: opinioes.slice(0, 40).map(S.vistaOpiniao),
  brasil: vis(grupos.filter((g) => !g.lang)).slice(0, 80),
  mundo: vis(grupos.filter((g) => g.lang)).slice(0, 60),
  modalidades: S.PLATAFORMAS,
  google: G };
fs.writeFileSync('games.json', JSON.stringify(J));
console.log('GAMES: fatos', grupos.length, '| confirmados (2+)', confirmadosL.length, '| opinião/review', J.opiniao.length, '| possíveis exclusivos', J.exclusivos.length, '| confirmados depois de exclusivo', confirmados.length, '| Google', JSON.stringify(G));

// ----- 4) notificações: canal Fenix Games, sem perder aviso (o que não sai volta na próxima rodada)
const MUS = process.env.NTFY_TOPIC_MUSICA || '', SER = S.topicoGames(MUS);
const CMD = process.env.NTFY_TOPIC_COMANDO || '', ASS = process.env.NTFY_ASSINATURA || '';
const SRV = (process.env.NTFY_SERVIDOR || 'https://ntfy.sh').replace(/\/$/, '');
const salvar = () => fs.writeFileSync(ESTF, JSON.stringify(E));
const chaves = (g) => [g.key, ...g.grp.map((x) => x.key)];
const visto = (g) => { const v = chaves(g).map((k) => E.vistos[k]).filter((x) => x != null); if (!v.length) return false; return g.n >= 2 ? v.some((n) => n >= 2) : true; };   // 1 fonte vista e depois confirmada = novo (vai com Sim, publicar)
const marcar = (g) => { for (const k of chaves(g)) E.vistos[k] = Math.max(E.vistos[k] || 0, g.n); };
for (const [k, t] of Object.entries(E.vistos)) if (typeof t !== 'number') delete E.vistos[k];
const limpar = () => { const vivos = new Set(lidos.map((i) => i.key)); const l = Object.entries(E.vistos); if (l.length > 4000) E.vistos = Object.fromEntries(l.filter(([k]) => vivos.has(k)).slice(-4000)); };
if (seed) { for (const g of grupos) marcar(g); for (const c of confirmados) c.t.confirmado = S.brIso(AGORA); for (const i of novosExcl) E.excl[i.key].avisado = 'semente'; for (const x of subindo(grupos, E, { agora: AGORA })) for (const k of x.chaves) E.subindo[k] = 'semente-' + S.brIso(AGORA); limpar(); salvar(); console.log('primeira rodada: estado criado, sem avisos antigos (só o convite para assinar Games)'); }
if (!SER || process.argv.includes('--sem-envio')) { console.log(SER ? 'sem envio (--sem-envio)' : 'sem NTFY_TOPIC_MUSICA, sem envio'); salvar(); process.exit(0); }
const espera = (ms) => new Promise((z) => setTimeout(z, ms)); const FALHAS = []; let enviados = 0;
const DISJ = criarDisjuntor();   // 20/11: prazo total para avisos e disjuntor (ver scripts/disjuntor.mjs)
const post = async (topic, m) => {
  if (DISJ.aberto()) { FALHAS.push('ntfy fora nesta rodada: ' + m.title); return false; }
  const corpo = JSON.stringify(toqueNoNtfy({ topic, icon: ICONE, ...m }));   // 17/11: aviso de uma notícia abre o ntfy com os botões
  for (let t = 0; t < 5; t++) {
    try { const r = await fetch(SRV + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo, signal: AbortSignal.timeout(20000) });
      if (r.ok) { enviados++; await espera(+(process.env.NTFY_PAUSA_MS || 1500)); return true; }
      if (r.status !== 429 && r.status < 500) { FALHAS.push(r.status + ' ' + m.title); return false; }
      const ra = +(r.headers.get('retry-after') || 0); await DISJ.espera(ra ? Math.min(ra, 60) * 1000 : (+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break;
    } catch { await DISJ.espera((+(process.env.NTFY_RETRY_MS || 5000)) * (t + 1)); if (DISJ.aberto()) break; }
  }
  DISJ.abrir(); FALHAS.push('5 tentativas: ' + m.title); return false;
};
// convite ÚNICO para assinar o canal Games, no canal Música (que ela já assina): prioridade 2, sem som e sem vibrar; só de dia; não sai de novo depois de entregue
const conviteAntes = E.avisoGames;   // 20/11 (t329): o reenvio vale só para o convite que sumiu (mandado antes desta correção)
if (!E.avisoGames && S.podeConvidar(+S.brIso(AGORA).slice(11, 13))) { const a = S.avisoGames(SRV, MUS); if (a && await post(MUS, a)) { E.avisoGames = S.brIso(AGORA); E.conviteV = 2; } }
// 20/11 (t329): reenvio ÚNICO do convite (o 1º sumiu da barra do celular); de dia, sem som; marcado só se o ntfy aceitou
if (conviteAntes && !E.conviteV && !E.avisoGamesReenvio && S.podeConvidar(+S.brIso(AGORA).slice(11, 13))) { const a = S.avisoGames(SRV, MUS, { reenvio: true }); if (a && await post(MUS, a)) { E.avisoGamesReenvio = S.brIso(AGORA); E.conviteV = 2; } }
if (seed) { salvar(); console.log('PUSH Games: primeira rodada, convite Games', E.avisoGames || 'ainda não (sai de dia)', FALHAS.join(' / ')); process.exit(0); }
const hoje = S.brIso(AGORA).slice(0, 10), minBR = +S.brIso(AGORA).slice(11, 13) * 60 + +S.brIso(AGORA).slice(14, 16);
const D = E.envios && E.envios.dia === hoje ? E.envios : (E.envios = { dia: hoje, instantaneos: 0, exclusivos: 0, resumos: {} });
const LIM = { instPorRodada: 3, instDia: 12, exclDia: 4, confPorRodada: 3 };   // 20/11: games em destaque, 12 na hora por dia; cabe na cota grátis do ntfy (250/dia) junto com os outros canais
const madrugada = minBR < 7 * 60;
// 4a) confirmação de um "possível exclusivo": agora com 2+ veículos, chega com Sim, publicar
let nConf = 0;
for (const c of confirmados) {
  if (nConf >= LIM.confPorRodada) break; const g = c.i;
  const ok = await post(SER, { title: '⭐ EXCLUSIVO confirmado: ' + g.title.slice(0, 150), message: textoConfirmado(c.p, g.n) + '\nO ' + c.t.veiculo + ' tinha dito que era exclusivo.\nTambém em: ' + g.grp.map((x) => x.src).slice(0, 4).join(', '), click: g.link, priority: PRIORIDADE_EXCLUSIVO, tags: ['white_check_mark', 'video_game'], actions: S.botoes(g, { CMD, ASS, SRV, pagina: PAGINA }) });
  if (ok) { c.t.confirmado = S.brIso(AGORA); marcar(g); nConf++; }
}
// 4a2) 📈 Subindo agora: o mesmo fato em 3+ veículos em até 30 min (até 6 por dia; de madrugada só se for Vale postar, t330); já tem 2+ fontes, então vai com Sim, publicar
for (const x of subindo(grupos, E, { agora: AGORA })) {
  const g = x.i, pgs = notaPotencial({ titulo: g.title, resumo: g.sum, veiculos: [g.src, ...g.grp.map((y) => y.src)], ts: Math.min(g.ts, ...g.grp.map((y) => y.ts).filter(Boolean)), agora: AGORA });
  if (!podeSubindo(E, { agora: AGORA, vale: valePostar(pgs) })) continue;   // 20/11 (t330): Vale postar sai 24 h; o resto, só das 7h em diante
  const ok = await post(SER, { title: tituloComNota(pgs, '📈 Subindo agora: ' + g.title.slice(0, 140)), message: (valePostar(pgs) ? linhaNota(pgs) + '\n' : '') + textoSubindo(x), click: g.link, priority: valePostar(pgs) ? prioridadeNota(pgs) : 2, tags: ['chart_with_upwards_trend', 'video_game'], actions: S.botoes(g, { CMD, ASS, SRV, pagina: PAGINA }) });
  if (ok) { marcarSubindo(E, x, AGORA); marcar(g); }
}
// 4b) possível exclusivo (1 fonte, o site diz que é exclusivo): aviso na hora, sem botão de post (em apuração)
for (const g of grupos.filter((x) => x.n === 1 && E.excl[x.key] && !E.excl[x.key].avisado && !E.excl[x.key].confirmado && AGORA - x.ts < 12 * 3600e3)) {
  if (D.exclusivos >= LIM.exclDia || madrugada) break; const v = V.get(g); if (!v.selo) continue;
  const ok = await post(SER, { title: '⭐ ' + (v.selo.tipo === 'possivel' ? 'Possível exclusivo' : 'Diz que é exclusivo') + ': ' + g.title.slice(0, 140), message: v.selo.texto + '\n🔎 Em apuração: sem botão de post até um 2º veículo publicar. Quando isso acontecer, chega o aviso "Confirmado" com Sim, publicar.', click: g.link, priority: 2, tags: ['star', 'video_game'], actions: S.botoes(g, { CMD, ASS, SRV, pagina: PAGINA }) });
  if (ok) { E.excl[g.key].avisado = S.brIso(AGORA); D.exclusivos++; marcar(g); }
}
// 4c) confirmados novos (2+ veículos): na hora até 3 por rodada e 10 por dia; o resto vai no resumo
const novosConf = confirmadosL.filter((g) => !visto(g) && AGORA - g.ts < 24 * 3600e3);
for (const g of novosConf.slice(0, LIM.instPorRodada)) {
  if (D.instantaneos >= LIM.instDia) break; const p = S.primeiro([g, ...g.grp]);
  const pg = notaPotencial({ titulo: g.title, resumo: g.sum, veiculos: [g.src, ...g.grp.map((x) => x.src)], ts: Math.min(g.ts, ...g.grp.map((x) => x.ts).filter(Boolean)), agora: AGORA });
  if (madrugada && !valePostar(pg)) continue;   // 20/11 (t330): de madrugada só Vale postar/Não deixe chega na hora; o resto espera o resumo das 9h
  const ok = await post(SER, { title: tituloComNota(pg, (V.get(g).aoVivo ? '🔴 ' : V.get(g).trailer ? '🎬🎮 ' : '🎮 ') + g.title.slice(0, 140)), message: linhaNota(pg) + '\n' + g.src + ' · ' + hhmm(g.ts) + (g.orig ? ' · traduzido do inglês' : '') + '\n✅ ' + g.n + ' veículos: ' + [g.src, ...g.grp.map((x) => x.src)].slice(0, 5).join(', ') + '\n' + p.veiculo + ' saiu primeiro às ' + p.hora + '\n🕹️ ' + V.get(g).modalidade, click: g.link, priority: prioridadeNota(pg, 2), tags: ['video_game'], actions: S.botoes(g, { CMD, ASS, SRV, pagina: PAGINA }) });
  if (ok) { D.instantaneos++; marcar(g); }
}
// 4d) resumos 09:00, 14:00 e 20:00 (janela de 2 h): tudo o que ainda não foi avisado nas últimas 24 h, inteiro, em partes
for (const r of ['09:00', '14:00', '20:00']) {
  const [h, m] = r.split(':').map(Number), ini = h * 60 + m; if (D.resumos[r] || minBR < ini || minBR > ini + 120) continue;
  const pend = grupos.filter((g) => !visto(g) && AGORA - g.ts < 24 * 3600e3);
  if (!pend.length) { D.resumos[r] = 'vazio'; continue; }
  const conf = pend.filter((g) => g.n >= 2), um = pend.filter((g) => g.n < 2);
  // games têm muito volume: o resumo traz todos os confirmados (até 60), a contagem dos de 1 fonte e as 5 colunas mais novas; tudo inteiro na página
  const ops = opinioes.filter((o) => AGORA - o.ts < 12 * 3600e3).slice(0, 5);
  const L = [...(conf.length ? ['✅ Confirmados (2+ veículos, podem virar post):', ...conf.slice(0, 60).map(S.linha)] : []), ...(conf.length > 60 ? ['… e mais ' + (conf.length - 60) + ' confirmados na página'] : []),
    ...(um.length ? ['🔎 ' + um.length + (um.length > 1 ? ' notícias' : ' notícia') + ' com só 1 fonte até agora (em apuração, sem post): lista completa na página Games'] : []),
    ...(ops.length ? ['🗣️ Opinião/Review (análises e colunas, não é confirmação de fato):', ...ops.map((o) => '• ' + o.title + ' (' + o.src + ', ' + hhmm(o.ts) + ')')] : [])];
  const P = S.partes(L).slice(0, 3); let tudoOk = true;
  const LM = await listaParaMesa({ titulo: 'Games ' + r, itens: (conf.length ? conf : pend).map((g) => ({ titulo: g.title, link: g.link, veiculo: g.src, fontes: g.n, nota: g.pot && g.pot.nota })), CMD, SRV });
  for (const [n, pt] of P.entries()) { const ok = await post(SER, comLista({ title: '🎮 Games ' + r.replace(':', 'h') + ' · ' + pend.length + (pend.length > 1 ? ' notícias' : ' notícia') + (P.length > 1 ? ' (' + (n + 1) + '/' + P.length + ')' : ''), message: pt.join('\n'), click: PAGINA, priority: 2, tags: ['video_game'], actions: [{ action: 'view', label: 'Abrir Games', url: PAGINA, clear: false }] }, LM)); if (!ok) tudoOk = false; }
  if (tudoOk) { for (const g of pend) marcar(g); D.resumos[r] = S.brIso(AGORA); }
}
// fora da janela de 24 h e nunca avisado: sai da fila em silêncio (notícia velha não vira aviso)
for (const g of grupos) if (!visto(g) && AGORA - g.ts >= 24 * 3600e3) marcar(g);
limpar(); salvar();
console.log('PUSH Games: enviados', enviados, '| confirmações', nConf, '| exclusivos hoje', D.exclusivos, '| subindo hoje', (E.subindoDia || {}).n || 0, '| na hora hoje', D.instantaneos, '| resumos', JSON.stringify(D.resumos), '| convite Games', E.avisoGames || 'ainda não', '| reenvio', E.avisoGamesReenvio || 'ainda não', FALHAS.length ? '| NÃO SAÍRAM (voltam na próxima rodada): ' + FALHAS.join(' / ') : '');
