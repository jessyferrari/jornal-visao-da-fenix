// 11/12: foto real obrigatória (Reuters, AP, UOL) e nada em inglês.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ehGoogleNews, resolverGoogleNews } from './google-link.mjs';
let n = 0; const ok = (t) => console.log('ok ' + (++n) + ' ' + t);
assert.ok(ehGoogleNews('https://news.google.com/rss/articles/CBMiabc?oc=5'));
assert.ok(!ehGoogleNews('https://www.reuters.com/world/x'));
assert.equal(await resolverGoogleNews('https://news.google.com/rss/articles/'), '');
ok('reconhece link do Google Notícias; link inválido devolve vazio sem derrubar o robô');
const robo = readFileSync(new URL('./robo.mjs', import.meta.url), 'utf8');
assert.ok(robo.includes('resolverGoogleNews(l)'), 'resolve o link real');
assert.ok(robo.includes("all = all.filter(i => !(precisa(i) && !i.img))"), 'Reuters/AP/UOL sem foto ficam fora');
assert.ok(robo.includes("all = all.filter(i => !i.lang || i.tr)"), 'sem tradução fica fora');
assert.ok(robo.indexOf('sem tradução, seguradas') < robo.indexOf('const stories = all.slice(0,220)'), 'filtro antes de montar a edição');
assert.ok(robo.includes('[gtx, mym, gtx2]'), 'tradutor reserva');
ok('robô resolve link, exige foto real e segura o que não foi traduzido');
console.log('TODOS OS TESTES PASSARAM: ' + n);
