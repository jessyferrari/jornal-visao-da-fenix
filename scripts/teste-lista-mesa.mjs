// 28/12: todo aviso com vários assuntos abre a lista inteira na Mesa
import assert from 'node:assert/strict'; import { pacotes, listaParaMesa, comLista } from './lista-mesa.mjs'; import { toqueNoNtfy } from './ntfy-acoes.mjs'; import fs from 'node:fs';
const itens = Array.from({ length: 45 }, (_, k) => ({ titulo: 'Notícia número ' + k + ' com um título comprido de verdade, acentuação e detalhe', link: 'https://exemplo.com/materia/' + k, veiculo: 'Folha', fontes: 2, nota: 70 }));
const p = pacotes('+45', [...itens, itens[0], { titulo: 'sem link' }]); assert.equal(p.n, 45); assert.ok(p.msgs.length > 1); for (const m of p.msgs) assert.ok(Buffer.byteLength(m) < 4000); assert.equal(p.msgs.flatMap((m) => JSON.parse(m).itens).length, 45); assert.equal(pacotes('x', itens.slice(0, 1)), null);
const env = []; const L = await listaParaMesa({ titulo: '+45', itens, CMD: 'cmd-x', pausaMs: 0, fetchFn: async (u, o) => { env.push(JSON.parse(o.body)); return { ok: true }; } });
assert.ok(env.every((e) => e.topic === 'cmd-x-mesa' && e.priority === 1)); assert.match(L.click, /mesa\.html#c=cmd-x-mesa&a=lista&k=[a-f0-9]{10}$/); assert.equal(L.botao.label, '📋 Escolher entre os 45');
const m = toqueNoNtfy(comLista({ topic: 't', title: 'x', click: 'https://a', priority: 2, actions: [{ label: 'a' }, { label: 'b' }, { label: 'c' }] }, L), 'cmd-x'); assert.equal(m.actions.length, 1, 'com a lista, botão que só abre página sai'); assert.equal(m.actions[0].label, L.botao.label); assert.equal(m.click, L.click);
assert.equal(await listaParaMesa({ titulo: 'x', itens, CMD: 'c-x', pausaMs: 0, fetchFn: async () => ({ ok: false }) }), null); const o = { click: 'z', actions: [] }; assert.equal(comLista(o, null), o);
for (const f of ['robo', 'musica', 'series', 'esportes', 'games', 'emalta', 'sp', 'hoje']) assert.match(fs.readFileSync(new URL('./' + f + '.mjs', import.meta.url), 'utf8'), /comLista\(\{/, f);
console.log('TODOS PASSARAM (lista na Mesa)');
