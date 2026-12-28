// 📍 Testes da vertente São Paulo (Sampa Desvendada, SP UNVEILED  •  O.S), 28/12. Sem rede: as fontes são arquivos locais.
// Uso: node scripts/teste-sp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as S from './sp-regras.mjs';
let ok = 0; const t = (nome, fn) => { fn(); ok++; console.log('PASSOU', nome); };
const AG = Date.parse('2026-12-28T10:00:00-03:00'), PUB = Date.parse('2026-12-27T15:00:00-03:00');
const it = (title, sum = '', o = {}) => ({ src: o.src || 'Agência Mural', tipo: o.tipo || 'descoberta', title, sum, link: o.link || 'https://exemplo.com/' + encodeURIComponent(title).slice(0, 40), key: o.link || title, ts: o.ts || PUB, grp: o.grp || [], n: o.n || 1, img: o.img });

t('etiqueta e série na grafia exata', () => { assert.equal(S.ETIQUETA, 'SP UNVEILED  •  O.S'); assert.equal(S.SERIE, 'Sampa Desvendada'); });
t('só a cidade de São Paulo', () => {
  assert.ok(S.ehDaCapital(it('Mirante gratuito no Capão Redondo abre aos sábados')));
  assert.ok(S.ehDaCapital(it('Novo café na Vila Madalena serve pão de fermentação natural')));
  assert.ok(S.ehDaCapital(it('Feira de vinil reúne colecionadores em São Paulo neste sábado (3)')));
  assert.ok(!S.ehDaCapital(it('Festival gratuito agita o centro de Guarulhos')));
  assert.ok(!S.ehDaCapital(it('Show grátis em Santo André reúne 10 mil pessoas')));
  assert.ok(!S.ehDaCapital(it('Bloco de rua abre o carnaval no Rio de Janeiro')));
  assert.ok(!S.ehDaCapital(it('Feira gastronômica em Campinas tem entrada franca')));
  assert.ok(!S.ehDaCapital(it('Praia no litoral de São Paulo recebe festival')));
});
t('vertente: programa para viver a cidade, nunca notícia dura', () => {
  assert.ok(S.ehVertente(it('Restaurante novo na Vila Madalena tem cardápio de R$ 30')));
  assert.ok(S.ehVertente(it('Curso gratuito de fotografia abre inscrições no Sesc Pompeia')));
  assert.ok(S.ehVertente(it('Confraria das Pretas: sommelier da zona leste cria grupo para discutir vinho', '', { tipo: 'descoberta' })));
  assert.ok(!S.ehVertente(it('Prefeito Nunes anuncia mudança no centro de São Paulo')));
  assert.ok(!S.ehVertente(it('Chuva provoca alagamentos na zona sul de São Paulo')));
  assert.ok(!S.ehVertente(it('Polícia prende suspeito de assalto em Pinheiros')));
  assert.ok(!S.ehVertente(it('Palmeiras vence clássico no Allianz Parque')));
});
t('datas do evento: o que já passou nunca entra', () => {
  const passado = it('Exposição de fotografia no Sesc Pinheiros vai até 20 de dezembro', '', { ts: Date.parse('2026-12-10T10:00:00-03:00') });
  assert.equal(S.situacaoEvento(passado, AG).passou, true);
  const futuro = it('Feira de vinil reúne colecionadores em São Paulo neste sábado (2)', 'Entrada gratuita.');
  const s = S.situacaoEvento(futuro, AG); assert.equal(s.passou, false); assert.equal(s.emDias, 5); assert.match(S.quando(s), /2 de janeiro/);
  assert.deepEqual(S.datasDoTexto('O mirante foi inaugurado em 12 de março de 1954 e reabre agora', PUB), []);   // ano de história não é data do evento
  const temporada = it('Mostra de cinema ao ar livre no Ibirapuera vai de 26 de dezembro a 4 de janeiro');
  const s2 = S.situacaoEvento(temporada, AG); assert.equal(s2.passou, false); assert.match(S.quando(s2), /^Até segunda, 4 de janeiro$/);
  const lugar = it('Padaria escondida no Bom Retiro faz o melhor pão de queijo'); assert.equal(S.situacaoEvento(lugar, AG).passou, false);
});
t('gratuito, zona e nota: próximos dias e gratuito na frente', () => {
  const a = it('Show gratuito de samba no Sesc Itaquera neste domingo (3)'), b = it('Restaurante novo nos Jardins');
  assert.ok(S.ehGratuito(a)); assert.equal(S.zonaDe(a), 'Zona Leste'); assert.equal(S.zonaDe(b), 'Zona Oeste');
  assert.ok(S.nota(a, S.situacaoEvento(a, AG), AG) > S.nota(b, S.situacaoEvento(b, AG), AG));
});
t('notificação: etiqueta no título, série, serviço, foto real e botões que levam à Mesa', () => {
  const um = it('Show gratuito de samba no Sesc Itaquera neste domingo (3)', 'Roda com convidados.', { img: 'https://cdn.exemplo.com/foto.jpg' });
  const m1 = S.aviso(um, { agora: AG, CMD: 'cmd', ASS: 'segredo', SRV: 'https://ntfy.sh', icone: 'https://x/i.png' });
  assert.ok(m1.title.startsWith('SP UNVEILED  •  O.S | Show gratuito'));
  assert.match(m1.message.split('\n')[0], /^Sampa Desvendada · Zona Leste · Gratuito · domingo, 3 de janeiro$/);
  assert.equal(m1.attach, 'https://cdn.exemplo.com/foto.jpg'); assert.ok(m1.priority <= 3);
  assert.match(m1.actions[0].label, /Apurar/); assert.match(m1.actions[0].body, /"origem":"sp-unveiled"/);
  const dois = { ...um, n: 2, grp: [{ src: 'G1 SP', title: um.title, link: 'https://g1.globo.com/x', ts: PUB, key: 'g1' }] };
  const m2 = S.aviso(dois, { agora: AG, CMD: 'cmd', ASS: 'segredo', SRV: 'https://ntfy.sh' });
  assert.match(m2.actions[0].label, /Sim, publicar/); const b = JSON.parse(m2.actions[0].body); assert.equal(b.origem, 'sp-unveiled'); assert.equal(b.fontes, 2);
  assert.match(b.texto, /Etiqueta: SP UNVEILED  •  O\.S · Série: Sampa Desvendada/);
  assert.ok(!/[\u2014]/.test(m1.title + m1.message + m2.message), 'sem travessão');
});
t('rodada completa com fontes locais: só capital, só vertente, sem evento passado, sp.json pronto', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-')), rss = (itens) => '<?xml version="1.0"?><rss><channel><title>x</title>' + itens.map(([ti, de, li, dt, img]) => '<item><title>' + ti + '</title><link>' + li + '</link><pubDate>' + new Date(dt).toUTCString() + '</pubDate><description><![CDATA[' + de + ']]></description>' + (img ? '<media:content url="' + img + '" medium="image"/>' : '') + '</item>').join('') + '</channel></rss>';
  fs.writeFileSync(path.join(d, 'mural.xml'), rss([['Show gratuito de samba no Sesc Itaquera neste domingo (3)', 'Roda de samba com entrada gratuita.', 'https://agenciamural.org.br/samba-itaquera/', PUB, 'https://cdn.agenciamural.org.br/samba.jpg'],
    ['Festival gratuito agita o centro de Guarulhos', 'Programação no fim de semana.', 'https://agenciamural.org.br/guarulhos/', PUB],
    ['Exposição de fotografia no Sesc Pinheiros vai até 20 de dezembro', 'Mostra gratuita.', 'https://agenciamural.org.br/expo-dez/', Date.parse('2026-12-23T10:00:00-03:00')]]));
  fs.writeFileSync(path.join(d, 'g1.xml'), rss([['Show gratuito de samba no Sesc Itaquera reúne bambas neste domingo', 'Programação gratuita na zona leste.', 'https://g1.globo.com/sp/samba-itaquera.ghtml', PUB + 3600e3],
    ['Polícia prende suspeito de assalto em Pinheiros', 'Caso na zona oeste.', 'https://g1.globo.com/sp/assalto.ghtml', PUB]]));
  const env = { ...process.env, SP_FONTES_LOCAIS: JSON.stringify({ 'Agência Mural (periferias)': path.join(d, 'mural.xml'), 'G1 São Paulo': path.join(d, 'g1.xml') }) };
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-cwd-')); fs.cpSync(path.dirname(new URL(import.meta.url).pathname), path.join(cwd, 'scripts'), { recursive: true });
  const r = spawnSync(process.execPath, ['scripts/sp.mjs', '--agora', '2026-12-28T10:00-03:00', '--sem-envio'], { cwd, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(fs.readFileSync(path.join(cwd, 'sp.json'), 'utf8'));
  assert.equal(j.etiqueta, 'SP UNVEILED  •  O.S'); assert.equal(j.todos.length, 1, JSON.stringify(j.todos.map((x) => x.titulo)));
  const v = j.todos[0]; assert.match(v.titulo, /Sesc Itaquera/); assert.equal(v.fontes, 2); assert.equal(v.gratuito, true); assert.equal(v.zona, 'Zona Leste'); assert.equal(v.imagem, 'https://cdn.agenciamural.org.br/samba.jpg');
  assert.ok(j.proximos.length === 1 && j.fontes.some((f) => f.ok));
});
console.log('TODOS PASSARAM (' + ok + ')');
