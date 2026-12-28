// 📋 28/12 (Jessyca: "tem mais notícias, e não dá para rolar pro lado e escolher postar sobre os assuntos todos disponíveis"): o ntfy aceita no
// máximo 3 botões por aviso e não rola para o lado. Todo aviso com vários assuntos leva UM botão que abre a lista inteira daquele aviso na Mesa,
// cada assunto com Reel, Carrossel, Vídeo e Imagem. A lista vai na hora para o tópico <comando>-mesa (o mesmo do link vivo: ninguém assina, não toca
// no celular) em mensagens pequenas; o agente lê pela chave. Se a lista não for aceita, devolve null e o aviso sai como sempre saiu.
import { createHash } from 'node:crypto';
import { linkMesa } from './ntfy-acoes.mjs';
export const linkLista = (CMD, chave) => linkMesa(CMD, 'lista') + '&k=' + chave;
const limpo = (x) => ({ i: x.id || createHash('sha1').update(String(x.link)).digest('hex').slice(0, 12), t: String(x.titulo || '').replace(/\s+/g, ' ').slice(0, 180), l: String(x.link).slice(0, 600), v: String(x.veiculo || '').slice(0, 40), f: +x.fontes || 1, ...(x.nota != null ? { n: Math.round(+x.nota) } : {}), ...(x.nivel ? { k: x.nivel.k } : {}), ...(x.sp ? { sp: 1 } : {}) });
/** pacotes de até ~3.300 bytes (o ntfy aceita 4.096 por mensagem) */
export function pacotes(titulo, itens, agora = Date.now()) {
  const vistos = new Set(), l = itens.filter((x) => x && /^https?:\/\//.test(x.link || '') && !vistos.has(x.link) && vistos.add(x.link)).slice(0, 80).map(limpo); if (l.length < 2) return null;
  const chave = createHash('sha1').update(titulo + '|' + agora + '|' + l.map((x) => x.i).join()).digest('hex').slice(0, 10), P = []; let at = [], t = 0;
  for (const x of l) { const b = Buffer.byteLength(JSON.stringify(x)) + 1; if (at.length && t + b > 3300) { P.push(at); at = []; t = 0; } at.push(x); t += b; } if (at.length) P.push(at);
  return { chave, n: l.length, msgs: P.map((itens, k) => JSON.stringify({ lista: chave, p: k + 1, de: P.length, titulo: String(titulo).slice(0, 100), itens })) };
}
/** manda a lista e devolve { click, botao } para o aviso; null = aviso segue como era */
export async function listaParaMesa({ titulo, itens, CMD, SRV = 'https://ntfy.sh', fetchFn = fetch, pausaMs = +(process.env.NTFY_PAUSA_MS || 400) }) {
  if (!CMD) return null; const p = pacotes(titulo, itens); if (!p) return null;
  try {
    for (const message of p.msgs) { const r = await fetchFn(SRV.replace(/\/$/, '') + '/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: CMD + '-mesa', title: 'lista da mesa', message, priority: 1 }), signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; if (pausaMs) await new Promise((z) => setTimeout(z, Math.min(pausaMs, 400))); }
  } catch { return null; }
  console.log('lista na Mesa:', p.chave, '|', p.n, 'assuntos |', titulo);
  const url = linkLista(CMD, p.chave); return { chave: p.chave, n: p.n, click: url, botao: { action: 'view', label: '📋 Escolher entre os ' + p.n, url, clear: false } };
}
/** aplica no aviso: 1º botão = lista; o toque também abre a lista; os outros botões que couberem continuam (máx. 3) */
// 28/12 (o 3º botão saía cortado na tela dela): com a lista, os botões que só abrem página saem (o toque e a lista já levam lá); ficam no máximo 2
export const comLista = (m, L) => (L ? { ...m, click: L.click, actions: [L.botao, ...(m.actions || []).filter((a) => a.action === 'http')].slice(0, 2) } : m);
