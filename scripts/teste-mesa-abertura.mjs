// 10/12: a abertura do link fixo (mesa.html) nunca fica girando para sempre. Roda o script da página num DOM de mentira com relógio virtual.
// 1) o ntfy não responde: aviso em português em até 10 s; 2) endereço achado e o notebook ocupado (página nova sem resposta): em 20 s cancela, avisa e volta a procurar;
// 3) notebook vivo pedindo senha (401): não cancela, só orienta; 4) o service worker do jornal não segura a mesa.html.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../mesa.html', import.meta.url), 'utf8');
const codigo = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const tick = () => new Promise((r) => setImmediate(r));
async function rodar({ ntfy, probe }) {
  let agora = 1e12, seq = 0; const timers = [], el = {}, pedidos = [], nav = [], paradas = [];
  const get = (id) => el[id] || (el[id] = { id, textContent: '', innerHTML: '', hidden: id === 'atzConfirma', disabled: false, style: {}, addEventListener() {} });
  const document = { getElementById: get, addEventListener() {}, get hidden() { return false; } };
  const setT = (fn, ms) => { const id = ++seq; timers.push({ id, t: agora + (ms || 0), fn }); return id; };
  const clearT = (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); };
  const comPrazo = (resp, signal) => new Promise((ok, no) => { if (resp === 'pendurado') signal.addEventListener('abort', () => no(new Error('abort'))); else resp.then(ok, no); });
  const fetchF = (u, o = {}) => {
    u = String(u); pedidos.push(u.replace(/\/\/ntfy\.sh\/[^/]+/, '//ntfy.sh/<topico>'));
    if (u.includes('ntfy.sh/')) return ntfy === 'pendurado' ? comPrazo('pendurado', o.signal) : Promise.resolve({ text: async () => JSON.stringify({ event: 'message', message: JSON.stringify({ url: 'https://t-1.trycloudflare.com' }) }) + '\n' });
    const pr = probe(); return pr === 'pendurado' ? comPrazo('pendurado', o.signal) : pr === 'erro1033' ? (o.mode === 'no-cors' ? Promise.resolve({ ok: false, status: 0, text: async () => '' }) : Promise.reject(new TypeError('Failed to fetch'))) : Promise.resolve({ ok: true, text: async () => 'fenix' });
  };
  const location = { hash: '#c=segredo-de-teste-123', replace: (u) => nav.push(u) };
  const FDate = { now: () => agora };
  const f = new Function('document', 'location', 'fetch', 'setTimeout', 'clearTimeout', 'Date', 'window', 'AbortController', 'URLSearchParams', codigo);
  f(document, location, fetchF, setT, clearT, FDate, { stop: () => paradas.push(agora) }, AbortController, URLSearchParams);
  const avancar = async (ms) => { const fim = agora + ms; for (;;) { await tick(); await tick(); const p = timers.filter((x) => x.t <= fim).sort((a, b) => a.t - b.t)[0]; if (!p) break; agora = Math.max(agora, p.t); timers.splice(timers.indexOf(p), 1); p.fn(); } await tick(); agora = fim; };
  return { avancar, el: get, nav, paradas, pedidos, t: () => get('t').textContent, m: () => get('m').textContent };
}
{ // 1) ntfy pendurado
  const r = await rodar({ ntfy: 'pendurado', probe: () => 'ok' });
  await r.avancar(11000);
  assert.equal(r.t(), 'Sem internet no celular agora', 'em 11 s já avisa: ' + r.t()); assert.match(r.m(), /Tento de novo sozinha/);
  assert.equal(r.nav.length, 0);
}
{ // 2) achou o endereço, o notebook ocupado: página nova nunca responde
  let vivo = true; const r = await rodar({ ntfy: 'ok', probe: () => (vivo ? 'ok' : 'pendurado') });
  await r.avancar(1000); assert.match(r.t(), /Abrindo a Mesa de Postagem/);
  vivo = false;   // o notebook trava justo depois de achado (portão rodando)
  await r.avancar(4500); assert.equal(r.nav.length, 1, 'foi para o endereço'); assert.match(r.nav[0], /^https:\/\/t-1\.trycloudflare\.com\/fenix-os\/painel\/mesa\.html/);
  await r.avancar(19000); assert.equal(r.paradas.length, 0, 'antes de 20 s ainda espera');
  await r.avancar(10000);   // a conferência (8 s de prazo) termina
  assert.equal(r.paradas.length, 1, 'cancelou a navegação pendurada'); assert.equal(r.t(), 'O notebook está ocupado'); assert.match(r.m(), /20 segundos/);
  vivo = true; await r.avancar(15000); assert.ok(r.nav.length >= 2, 'quando o notebook volta, abre a Mesa sozinha');
}
{ // 3) notebook vivo pedindo senha: não cancela
  const r = await rodar({ ntfy: 'ok', probe: () => 'ok' });
  await r.avancar(5500); assert.equal(r.nav.length, 1);
  await r.avancar(21000); assert.equal(r.paradas.length, 0); assert.match(r.m(), /usuário e senha/);
}
{ // 4) 28/12: endereço morto devolve a tela de erro 1033 da Cloudflare: nunca abre, espera e entra sozinha quando o notebook volta
  let p = 'erro1033'; const r = await rodar({ ntfy: 'ok', probe: () => p });
  await r.avancar(30000); assert.equal(r.nav.length, 0, 'não abre a tela de erro'); assert.equal(r.t(), 'O agente está renovando o acesso');
  p = 'ok'; await r.avancar(12000); assert.equal(r.nav.length, 1, 'abre a Mesa quando o endereço vivo aparece');
}
assert.match(sw, /\/\\\/mesa\\\.html\$\/\.test\(path\)\) return;/, 'o service worker do jornal deixa a mesa.html passar direto, sem cache');
assert.ok(!/AbortSignal\.timeout/.test(codigo), 'sem API nova que navegador antigo não tem');
console.log('teste-mesa-abertura: ok (ntfy pendurado, notebook ocupado, notebook com senha, service worker)');
