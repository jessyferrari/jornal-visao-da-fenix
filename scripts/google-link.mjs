// 11/12: links do Google Notícias (Reuters e AP) viram o link real da matéria.
// A página rss/articles do Google traz a assinatura (data-n-a-sg) e o horário (data-n-a-ts); o batchexecute devolve o endereço real.
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36' };
export const ehGoogleNews = (u) => /^https:\/\/news\.google\.com\/(rss\/)?articles\//.test(String(u || ''));
export async function resolverGoogleNews(link, { timeout = 12000 } = {}) {
  try {
    const id = String(link).split('/articles/')[1].split('?')[0];
    const r = await fetch('https://news.google.com/rss/articles/' + id, { headers: UA, signal: AbortSignal.timeout(timeout) });
    if (!r.ok) return '';
    const t = await r.text();
    const sg = /data-n-a-sg="([^"]+)"/.exec(t)?.[1], ts = /data-n-a-ts="([^"]+)"/.exec(t)?.[1];
    if (!sg || !ts) return '';
    const inner = JSON.stringify(['garturlreq', [['X', 'X', ['X', 'X'], null, null, 1, 1, 'US:en', null, 1, null, null, null, null, null, 0, 1], 'X', 'X', 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0], id, +ts, sg]);
    const body = 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', inner, null, 'generic']]]));
    const p = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', { method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body, signal: AbortSignal.timeout(timeout) });
    if (!p.ok) return '';
    const pt = await p.text();
    const m = pt.match(/garturlres\\",\\"(https?:[^\\"]+)/);
    const u = m ? m[1].replace(/\\u003d/g, '=').replace(/\\u0026/g, '&') : '';
    return /^https?:\/\//.test(u) && !/news\.google\.com/.test(u) ? u : '';
  } catch { return ''; }
}
