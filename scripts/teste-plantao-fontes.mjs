// 11/12: testes das mudanças aprovadas pela Jessyca.
// 1) plantão (última hora ou 2+ veículos em menos de 1 h) sai sempre, fora do limite de 3 avisos por 15 min; o resto continua no limite.
// 2) UOL: data em português é lida (antes todo item do UOL era descartado).
// 3) Guardian (HTTP 403) sai e entra a NPR; 4) Reuters e AP entram pelo Google Notícias, com o veículo certo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerDataFeed, separarPlantao } from './data-feed.mjs';
let n = 0; const ok = (t) => console.log('ok ' + (++n) + ' ' + t);

assert.equal(new Date(lerDataFeed('Sex, 11 Dez 2026 16:22:28 -0300')).toISOString(), '2026-12-11T19:22:28.000Z');
assert.equal(new Date(lerDataFeed('11 dez 2026 10:00:00')).toISOString(), '2026-12-11T13:00:00.000Z');
assert.equal(new Date(lerDataFeed('Fri, 11 Dec 2026 17:23:20 GMT')).toISOString(), '2026-12-11T17:23:20.000Z');
assert.ok(Number.isNaN(lerDataFeed(''))); assert.ok(Number.isNaN(lerDataFeed('sem data')));
ok('data do UOL em português é lida; datas em inglês continuam iguais; data inválida continua fora');

const novos = [
  { k: 'a' }, { k: 'b' }, { k: 'p1', urg: true }, { k: 'c' }, { k: 'd' }, { k: 'p2', urg: true }, { k: 'p3', urg: true }, { k: 'p4', urg: true }, { k: 'p5', urg: true }, { k: 'e' },
];
let r = separarPlantao(novos, 3);
assert.deepEqual(r.comuns.map(x => x.k), ['a', 'b', 'c']);
assert.deepEqual(r.plantao.map(x => x.k), ['p1', 'p2', 'p3', 'p4', 'p5']);
assert.deepEqual(r.resto.map(x => x.k), ['d', 'e']);
ok('limite livre 3: 3 comuns na hora, 5 plantões na hora, 2 comuns vão para o resumo');
r = separarPlantao(novos, 0);
assert.equal(r.comuns.length, 0); assert.equal(r.plantao.length, 5); assert.deepEqual(r.resto.map(x => x.k), ['a', 'b', 'c', 'd', 'e']);
ok('limite esgotado (0 livres): os 5 plantões saem mesmo assim; nenhum comum fura o limite');

const robo = readFileSync(new URL('./robo.mjs', import.meta.url), 'utf8');
assert.ok(robo.includes('separarPlantao(novos, livres).naHora'), 'robo usa separarPlantao');
assert.ok(robo.includes('if (!i.urg) R.n++'), 'plantão não gasta o limite');
assert.ok(robo.includes('const decH = decidirAviso(st, i, now); if (!decH.enviar)'), 'dedupe por história continua');
assert.ok(robo.includes('const ts = lerDataFeed(pubS);'), 'robo lê a data com lerDataFeed');
ok('robo.mjs usa o plantão fora do limite, mantém o dedupe e lê a data do UOL');

assert.ok(!/theguardian\.com/.test(robo), 'Guardian removido');
assert.ok(robo.includes("['NPR','https://feeds.npr.org/1004/rss.xml','mundo','inglês']"), 'NPR no lugar do Guardian');
assert.ok(robo.includes("['Reuters','https://news.google.com/rss/search?q=site:reuters.com"), 'Reuters');
assert.ok(robo.includes("['AP','https://news.google.com/rss/search?q=site:apnews.com"), 'AP');
assert.ok(robo.includes("tipo === 'arq' || tipo === 'gn'"), 'título do Google Notícias sem o sufixo do veículo');
assert.ok(robo.includes("['UOL','https://rss.uol.com.br/feed/noticias.xml'"), 'UOL continua nas fontes');
ok('fontes: Guardian fora, NPR, Reuters e AP dentro, UOL mantido');
console.log('TODOS OS TESTES PASSARAM: ' + n);
{
  const robo2 = readFileSync(new URL('./robo.mjs', import.meta.url), 'utf8');
  assert.ok(robo2.includes("_v2_1200x675"), 'UOL: miniatura do feed vira a foto 1200x675');
  assert.ok(robo2.includes("if (tipo !== 'gn') src2 = mm[2].trim()"), 'Reuters e AP mantêm o nome da fonte');
  ok('UOL com foto real do feed e Reuters/AP com nome fixo');
}
