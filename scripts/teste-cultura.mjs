// node scripts/teste-cultura.mjs : só o dia, sem evento passado, sem fofoca, sem notificação
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { rodar, FONTES, temaDe } from './cultura.mjs';
const agora = Date.parse('2026-12-28T23:00:00-03:00'), it = (t, l, h) => `<item><title>${t}</title><link>${l}</link><pubDate>${new Date(agora - h * 3600e3).toUTCString()}</pubDate><description>${t}</description></item>`, rss = (x) => '<?xml version="1.0" encoding="utf-8"?><rss><channel>' + x + '</channel></rss>';
const F = [['House Mag', 'a', 'eletronica', '', 'House Mag', {}], ['EDM.com', 'b', 'eletronica', 'en', 'EDM.com', { lingua: 'en' }], ['Folha', 'c', 'cultura', '', 'Folha Ilustrada', {}], ['Caída', 'd', 'samba', '', 'Caída', {}]];
const P = { a: rss(it('Vintage Culture anuncia festa no Anhembi', 'https://a.com/1', 2) + it('Anyma estreia projeto novo em Las Vegas', 'https://a.com/2', 30)), b: rss(it('Tomorrowland announces new stage for next year edition', 'https://b.com/1', 5)), c: rss(it('Bolsonaro critica edital de cultura', 'https://c.com/1', 1) + it('Atriz rebate ex-marido depois de treta', 'https://c.com/2', 1) + it('Peça de Nelson Rodrigues estreia no Teatro Oficina', 'https://c.com/3', 1)) };
const { saida, estado } = await rodar({ agora, fontes: F, baixa: async (u) => { if (!P[u]) throw new Error('HTTP 500'); return P[u]; }, traduz: async () => 'Tomorrowland anuncia palco novo para a próxima edição', resolver: async () => '' });
assert.deepEqual(saida.itens.map((i) => i.link).sort(), ['https://a.com/1', 'https://b.com/1', 'https://c.com/3']);
assert.equal(saida.itens.find((i) => i.link === 'https://a.com/1').sp, true); assert.equal(saida.itens.find((i) => i.link === 'https://b.com/1').titulo, 'Tomorrowland anuncia palco novo para a próxima edição'); assert.equal(saida.itens.find((i) => i.link === 'https://c.com/3').tema, 'teatro');
assert.equal(saida.fontes.filter((f) => !f.ok).length, 1); assert.ok(Object.keys(estado.tr).length === 1);
assert.equal(temaDe({ title: 'Escolas de samba ensaiam' }, 'cultura'), 'samba'); assert.ok(FONTES.length > 30); assert.ok(!/ntfy\.sh|NTFY_/.test(fs.readFileSync(new URL('./cultura.mjs', import.meta.url), 'utf8')), 'esta seção nunca notifica');
console.log('ok cultura');
import { lerBusca, notaCultura } from './cultura.mjs';
const b = (t, s) => `<item><title>${t} - ${s}</title><link>https://news.google.com/rss/articles/x${s.length}</link><pubDate>Mon, 28 Dec 2026 20:00:00 GMT</pubDate><source url="https://x">${s}</source></item>`;
assert.deepEqual(lerBusca(b('Vintage Culture confirma noite em São Paulo', 'House Mag') + b('Festa de DJ em São Paulo', 'Blog do Zé'), {}).map((i) => i.title), ['Vintage Culture confirma noite em São Paulo']);
assert.ok(notaCultura({ title: 'Banda anuncia turnê com ingressos', ts: 0 }, { agora: 9e9 }) > notaCultura({ title: 'Cantor desabafa sobre 2026', ts: 0 }, { agora: 9e9 }) + 15);
console.log('ok buscas e nota');
