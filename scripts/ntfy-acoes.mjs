// Botões e toque das notificações (17/11, pedido da Jessyca: "clico na notificação, vou para o site, a notificação some e não tem botão").
// 1) Toque: o aviso de UMA notícia não abre mais o site. Sem "click", o app ntfy abre o próprio canal, onde a mensagem
//    fica com os botões (conferido no código do ntfy-android: NotificationService usa detailActivityIntent quando click é vazio,
//    e DetailAdapter.maybeRenderActions desenha os até 3 botões em cada mensagem). O site abre só pelo botão "Ver notícia".
// 2) Notícia de 1 fonte: 🔎 Apurar no agente / Ver notícia / Não. "Apurar" leva a notícia ao agente pelo mesmo caminho
//    do Fenix Link (modo tema): a produção procura a confirmação e vale a regra das 2 fontes. Nunca vira "Sim, publicar".
import { createHash, createHmac } from 'node:crypto';
export const JORNAL = 'https://jessyferrari.github.io/jornal-visao-da-fenix';
export const idDoLink = (l) => createHash('sha1').update(String(l)).digest('hex').slice(0, 12);
const assinar = (ASS, id) => createHmac('sha256', String(ASS)).update(String(id)).digest('hex').slice(0, 32);

/** 25/11: "Abrir na Mesa" a partir do jornal: a página mesa.html lê o link vivo do Fênix no tópico <comando>-mesa e abre a Mesa na aba pedida */
export const linkMesa = (CMD, aba = 'decidir') => (CMD ? JORNAL + '/mesa.html#c=' + encodeURIComponent(CMD + '-mesa') + '&a=' + aba : '');
/** rótulo curto do botão: as primeiras palavras do título, sem pontuação solta no fim */
export const rotuloCurto = (prefixo, titulo, n = 4) => { let w = String(titulo || '').replace(/^[\s"“'‘]+/, '').split(/\s+/).slice(0, n + 1);
  w = w.slice(0, w.findIndex((x) => /[,;:.!?]$/.test(x)) + 1 || n).slice(0, n);   // corta na vírgula: "Lula sanciona lei, que" vira "Lula sanciona lei"
  while (w.length > 2 && /^(d[aeo]s?|em|n[aeo]s?|e|a|o|as|os|que|para|por|com|sem|ao|à|um|uma|contra|sobre|após|entre|sob|até)$/i.test(w[w.length - 1])) w.pop();
  return prefixo + w.join(' ').replace(/[\s,;:.\-–—"”'’]+$/, ''); };

export function botoesApurar({ link, titulo, texto, pot, origem, id, CMD, ASS, SRV = 'https://ntfy.sh', pagina = JORNAL + '/' }) {
  const ver = { action: 'view', label: 'Ver notícia', url: link || pagina, clear: false };
  if (!CMD || !ASS || !/^https?:\/\//.test(link || '')) return [ver, { action: 'view', label: '🔎 Em apuração', url: pagina, clear: false }];
  id = /^[a-f0-9]{12}$/.test(id || '') ? id : idDoLink(link);
  const url = SRV.replace(/\/$/, '') + '/' + CMD, sig = assinar(ASS, id), tit = String(titulo || link).slice(0, 160);
  const corpo = { acao: 'apurar', id, sig, titulo: tit, link, texto: String(texto || tit).slice(0, 500), ...(pot && pot.nota != null ? { nota: pot.nota, faixa: pot.faixa } : {}), ...(origem ? { origem } : {}) };
  return [
    { action: 'http', label: '🔎 Apurar no agente', url, method: 'POST', body: JSON.stringify(corpo), clear: true },
    ver,
    { action: 'http', label: 'Não', url, method: 'POST', body: JSON.stringify({ acao: 'recusar', id, sig, titulo: tit }), clear: true },
  ];
}

/** aviso de uma notícia: tira o "click" para o site (o toque abre o ntfy com os botões), sem perder o link */
// 18/11 (Jessyca): prioridade 1 (Opcional ou nota provisória) não vai ao celular: segue para <tópico>-mesa, que só a Mesa de Postagem do agente lê
export const MESA = '-mesa';
export const paraMesa = (m) => (m && m.priority === 1 && m.topic && !String(m.topic).endsWith(MESA) ? { ...m, topic: String(m.topic) + MESA } : m);
/** 10/12 (Jessyca: "clico na notificação e não consigo escolher no ato como aquela notícia vai ser postada"): o toque no aviso de UMA notícia
 *  abre a Mesa já na escolha do formato (Carrossel, Reel, Vídeo, Imagem). Os botões continuam no aviso (segurar o aviso). */
export const linkPostarAgora = (CMD, link, titulo) => (CMD && /^https?:\/\//.test(link || '') ? JORNAL + '/mesa.html#' + new URLSearchParams({ c: CMD + '-mesa', a: 'agora', l: link, t: String(titulo || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/^(Possível exclusivo|Diz que é exclusivo|Confirmado|Subindo agora)\s*:\s*/i, '').slice(0, 200) }).toString() : '');
// 28/12 (Jessyca: conferência das notificações em detalhes): "📝 📝", "🎵 🎵". O app desenha o emoji da tag NA FRENTE do título; título que já abre com
// emoji fica só com o dele. As tags que não são emoji ('sp') continuam.
export const semEmojiDobrado = (m) => (m && Array.isArray(m.tags) && m.tags.length && /^\s*\p{Extended_Pictographic}/u.test(String(m.title || '')) ? { ...m, tags: m.tags.filter((t) => t === 'sp') } : m);
/** título da lista: inteiro até 96 letras; maior que isso, corta em palavra inteira (nunca "Corpos de homens desaparecidos a…") */
export const tituloDaLinha = (t, max = 96) => { let s = String(t || '').replace(/\s+/g, ' ').trim(); if (s.length <= max) return s; s = s.slice(0, max); s = s.slice(0, s.lastIndexOf(' ')).replace(/\s+(d[aeo]s?|em|n[ao]s?|e|a|o|as|os|que|para|por|com|sem|ao|à|um|uma|após|entre)$/i, '').replace(/[\s,;:]+$/, ''); return s + '…'; };
const FMT_NOME = { video: 'Reel', carrossel: 'Carrossel', imagem: 'Imagem', videolongo: 'Vídeo' };
/** 28/12: uma linha por notícia, sem dado repetido e com palavra no lugar de código: "• 🔥 82% · Título (UOL, 16:22) · Carrossel".
 *  A nota só aparece quando diz algo (70% ou mais, "vale postar"); nota provisória ou baixa não vai para a tela. */
export const linhaResumo = ({ titulo, veiculo = '', hora = '', pot = null, formato = '', urgente = false, exclusivo = false, nVeiculos = 1 }) => '• ' + (urgente ? '🚨 ' : '') + (exclusivo ? '⭐ ' : '') + (pot && !pot.provisoria && pot.nota >= 70 ? '🔥 ' + pot.nota + '% · ' : '') + tituloDaLinha(titulo) + (veiculo || hora ? ' (' + [veiculo + (veiculo && nVeiculos > 1 ? ' e mais ' + (nVeiculos - 1) : ''), hora].filter(Boolean).join(', ') + ')' : '') + (FMT_NOME[formato] ? ' · ' + FMT_NOME[formato] : '');
export function toqueNoNtfy(m0, CMD = process.env.NTFY_TOPIC_COMANDO || '') {
  const m = semEmojiDobrado(paraMesa(m0));
  const c = String(m.click || ''), a = m.actions || [];
  if (!/^https?:\/\//.test(c) || c.startsWith(JORNAL) || !a.length) return m;   // resumos e páginas do jornal continuam abrindo o jornal
  const pa = linkPostarAgora(CMD, c, m.title);
  if (pa) { const r = { ...m, click: pa }; if (!a.some((x) => x.action === 'view' && x.url === c) && a.length < 3) r.actions = [...a, { action: 'view', label: 'Ver notícia', url: c, clear: false }]; return r; }
  const temLink = a.some((x) => x.action === 'view' && x.url === c);
  if (!temLink && a.length >= 3) return m;   // sem espaço para o botão Ver notícia: mantém o toque no site para não perder o link
  const r = { ...m }; delete r.click;
  if (!temLink) r.actions = [...a, { action: 'view', label: 'Ver notícia', url: c, clear: false }];
  return r;
}

// ✅ em apuração que confirmou (17/11): o jornal geral avisava a notícia de 1 fonte e nunca mais voltava nela.
// st.apuracao = { chave: { t, titulo } } das que foram avisadas com 1 fonte; quando a notícia (ou o grupo dela) chega a 2+ veículos,
// sai um aviso "✅ Confirmado" com Sim, publicar. Limite de 15 por dia (bateria e o limite de 250 mensagens do ntfy grátis).
export function confirmadosDeApuracao(itens2mais, st, { agora }) {
  const ap = st.apuracao || {}, out = [], usados = new Set();
  for (const i of itens2mais) {
    const chave = [i.key, ...(i.grp || []).map((g) => g.key)].find((k) => ap[k]);
    if (!chave || usados.has(chave) || agora - ap[chave].t > 24 * 3600e3) continue;
    usados.add(chave); out.push({ i, chave });
  }
  return out;
}
const diaBR = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
export const podeConfirmar = (st, { agora, max = 15 }) => !(st.confDia && st.confDia.dia === diaBR(agora) && st.confDia.n >= max);
export function marcarConfirmado(st, chave, { agora }) {
  delete st.apuracao[chave];
  const d = diaBR(agora); st.confDia = st.confDia && st.confDia.dia === d ? { dia: d, n: st.confDia.n + 1 } : { dia: d, n: 1 };
}
