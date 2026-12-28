// 📍 Testes da vertente São Paulo (Sampa Desvendada, SP UNVEILED  •  O.S), 28/12. Sem rede: as fontes são arquivos locais.
// Uso: node scripts/teste-sp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import * as S from './sp-regras.mjs'; import * as N from './sp-nivel.mjs';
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
  const cartaz = it('Quebra-Nozes vira exposição no Farol Santander até 14/02'); assert.equal(S.quando(S.situacaoEvento(cartaz, AG)), 'Até domingo, 14 de fevereiro'); assert.equal(S.zonaDe(cartaz), 'Centro');
  const girondino = it('Em 1875, o Café Girondino abriu na Praça da Sé; hoje, a recriação tem nhoque da sorte todo dia 29'); assert.equal(S.quando(S.situacaoEvento(girondino, AG)), '');
});
t('festa que já passou, notícia de negócio e cidade vizinha ficam fora', () => {
  const P = Date.parse('2026-12-23T10:00:00-03:00'), sit = (x) => S.situacaoEvento(it(x, '', { ts: P }), AG).passou;
  assert.equal(sit('O que abre no Natal em São Paulo: conheça 6 parques'), true);
  assert.equal(sit('Veja restaurantes de SP abertos entre o Natal e o Ano-Novo'), false);
  assert.equal(sit('Decoração de Natal da Paulista fica até 6 de janeiro'), false);
  assert.equal(sit('Réveillon na Paulista terá Joelma'), false);
  assert.equal(S.situacaoEvento(it('Réveillon na Paulista terá Joelma', '', { ts: P }), Date.parse('2027-01-02T10:00:00-03:00')).passou, true);
  for (const x of ['Gigante de R$ 17 bilhões abre primeiro Fort Atacadista em São Paulo', 'Comfort movies: 8 filmes para curar a ressaca das festas', 'Cartórios de São Paulo e Cinemark promovem casamentos em salas de cinema']) assert.ok(!S.ehVertente(it(x)), x);
  assert.ok(!S.ehDaCapital(it('Lugar onde se vê o mar: Paranapiacaba (SP)'))); assert.ok(!S.ehDaCapital(it('Curso gratuito abre vagas em seis municípios na Grande SP')));
  assert.equal(S.zonaDe(it('Lugar onde se come bem')), '');
});
t('2ª fonte: mesmo assunto em casas diferentes confirma; a mesma casa e assuntos parecidos não', () => {
  const a = it('Réveillon na Paulista terá Joelma, Jão, Alcione e fogos silenciosos', 'x', { src: 'Veja SP', link: 'https://vejasp.abril.com.br/a' }), b = it('Réveillon na Paulista 2027: atrações, horários e como chegar', '', { src: 'Exame', link: 'https://exame.com/b' });
  const g = S.agrupar([a, b]); assert.equal(g.length, 1); assert.equal(g[0].n, 2);
  const c = it('Quebra-Nozes vira exposição no Farol Santander até 14/02', '', { src: 'Veja SP', link: 'https://vejasp.abril.com.br/c' }), d = it("'O Quebra-Nozes' da Cisne Negro Cia. de Dança faz últimas sessões em SP", '', { src: 'Guia Folha', link: 'https://guia.folha.uol.com.br/d' });
  assert.ok(S.agrupar([c, d]).every((x) => x.n === 1));
  const e = it('Veja restaurantes e lanchonetes de SP que ficam abertos entre o Natal e o Ano-Novo', '', { src: 'Folha', link: 'https://redir.folha.com.br/e' }), f = it(e.title, '', { src: 'Guia Folha', link: 'https://guia.folha.uol.com.br/f' });
  const h = S.agrupar([e, f]); assert.equal(h.length, 1); assert.equal(h[0].n, 1);
});
t('aviso na hora: confirmada tem vaga própria; matéria solta de 1 fonte vai para o resumo', () => {
  const c = { ...it('Réveillon na Paulista', '', { tipo: 'noticia' }), n: 2 }, solta = it('Cinco bares novos em São Paulo', '', { tipo: 'noticia' }), gr = it('Show gratuito no Ibirapuera', '', { tipo: 'noticia' });
  const s = (x) => S.situacaoEvento(x, AG); assert.ok(S.naHora(c, s(c), 8)); assert.ok(!S.naHora(c, s(c), 11)); assert.ok(!S.naHora(solta, s(solta), 0)); assert.ok(S.naHora(gr, s(gr), 0)); assert.ok(!S.naHora(gr, s(gr), 8));
});
t('nível de descoberta: medido por manchetes de veículos diferentes, com o porquê no aviso', () => {
  const T = 'Em 1875, o Café Girondino abriu na esquina da XV de Novembro com a Praça da Sé', c = N.chavesDe(T); assert.equal(c.nome, 'Café Girondino');
  const x = (l) => '<rss>' + l.map(([t, h, s]) => '<item><title>' + t + ' - ' + s + '</title><source url="https://' + h + '">' + s + '</source></item>').join('') + '</rss>';
  const v = N.veiculosNaManchete(x([['Café Girondino faz nhoque', 'saopaulosecreto.com', 'São Paulo Secreto'], ['Centro ganha café novo', 'g1.globo.com', 'G1'], ['O Café Girondino por dentro', 'guia.folha.uol.com.br', 'Guia Folha'], ['Café Girondino e a Sé', 'www1.folha.uol.com.br', 'Folha']]), c);
  assert.equal(v.length, 2, 'Folha e Guia Folha são uma casa; quem não citou o nome não conta'); assert.equal(N.nivelPor(1, c).rotulo, 'A descobrir em SP'); assert.equal(N.nivelPor(3, c).rotulo, 'Quase não descoberto'); assert.equal(N.nivelPor(6, c).rotulo, 'Assunto conhecido');
  assert.equal(N.assuntoPrincipal('Mônica Bergamo: Sesc Pompeia recebe mostra inédita sobre cinco anos do Sertão Negro'), 'Sertão Negro'); assert.ok(N.ehLista('Réveillon 2027: 10 festas e shows para passar a virada em São Paulo')); assert.ok(!N.ehLista(T)); assert.ok(N.ehLista('Novos Sescs em SP: veja as unidades')); assert.equal(N.nivelPor(0, { nome: '', palavras: ['x'] }).k, 'quase');
  const g = { ...it(T, 'Nhoque da sorte.'), nivel: N.nivelPor(1, c) }, m = S.aviso(g, { agora: AG, CMD: 'c', ASS: 'a', SRV: 'https://n' });
  assert.match(m.message, /^💎 A descobrir em SP · 👍 \d+% vale postar\nPor quê: só 1 veículo deu manchete sobre "Café Girondino" no último ano\nSampa Desvendada/); assert.equal(JSON.parse(m.actions[0].body).nivel.k, 'descobrir'); assert.ok(!/—/.test(m.message));
  assert.ok(N.relevancia({ titulo: 'x', nivel: N.NIVEIS.descobrir, fontes: 3, gratuito: true, emDias: 1, foto: true, horas: 1 }).nota <= 89, 'nunca dispara produção sozinha');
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
  assert.match(m1.message.split('\n')[0], /% (vale postar|opcional)$/); assert.match(m1.message.split('\n')[1], /^Sampa Desvendada · Zona Leste · Gratuito · domingo, 3 de janeiro$/);
  assert.equal(m1.attach, 'https://cdn.exemplo.com/foto.jpg'); assert.ok(m1.priority <= 3);
  assert.match(m1.actions[0].label, /Sim, publicar/); assert.deepEqual(m1.actions.map((x) => x.label), ['✅ Sim, publicar', 'Ver notícia', 'Não']); assert.equal(JSON.parse(m1.actions[0].body).fontes, 1); assert.match(m1.actions[0].body, /"origem":"sp-unveiled"/);
  const dois = { ...um, n: 2, grp: [{ src: 'G1 SP', title: um.title, link: 'https://g1.globo.com/x', ts: PUB, key: 'g1' }] };
  const m2 = S.aviso(dois, { agora: AG, CMD: 'cmd', ASS: 'segredo', SRV: 'https://ntfy.sh' });
  assert.match(m2.actions[0].label, /Sim, publicar/); const b = JSON.parse(m2.actions[0].body); assert.equal(b.origem, 'sp-unveiled'); assert.equal(b.fontes, 2);
  assert.ok(!/UNVEILED|Sampa/.test(b.texto), 'etiqueta e série fora do texto que vira peça');
  assert.ok(!/[\u2014]/.test(m1.title + m1.message + m2.message), 'sem travessão');
});
t('rodada completa com fontes locais: só capital, só vertente, sem evento passado, sp.json pronto', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-')), rss = (itens) => '<?xml version="1.0"?><rss><channel><title>x</title>' + itens.map(([ti, de, li, dt, img]) => '<item><title>' + ti + '</title><link>' + li + '</link><pubDate>' + new Date(dt).toUTCString() + '</pubDate><description><![CDATA[' + de + ']]></description>' + (img ? '<media:content url="' + img + '" medium="image"/>' : '') + '</item>').join('') + '</channel></rss>';
  fs.writeFileSync(path.join(d, 'mural.xml'), rss([['Show gratuito de samba no Sesc Itaquera neste domingo (3)', 'Roda de samba com entrada gratuita.', 'https://agenciamural.org.br/samba-itaquera/', PUB, 'https://cdn.agenciamural.org.br/samba.jpg'],
    ['Festival gratuito agita o centro de Guarulhos', 'Programação no fim de semana.', 'https://agenciamural.org.br/guarulhos/', PUB],
    ['Exposição de fotografia no Sesc Pinheiros vai até 20 de dezembro', 'Mostra gratuita.', 'https://agenciamural.org.br/expo-dez/', Date.parse('2026-12-23T10:00:00-03:00')]]));
  fs.writeFileSync(path.join(d, 'g1.xml'), rss([['Show gratuito de samba no Sesc Itaquera reúne bambas neste domingo', 'Programação gratuita na zona leste.', 'https://g1.globo.com/sp/samba-itaquera.ghtml', PUB + 3600e3],
    ['Polícia prende suspeito de assalto em Pinheiros', 'Caso na zona oeste.', 'https://g1.globo.com/sp/assalto.ghtml', PUB]]));
  const env = { ...process.env, SP_FONTES_LOCAIS: JSON.stringify({ 'Periferia em Movimento': path.join(d, 'mural.xml'), 'G1 São Paulo': path.join(d, 'g1.xml') }) };
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-cwd-')); fs.cpSync(path.dirname(new URL(import.meta.url).pathname), path.join(cwd, 'scripts'), { recursive: true });
  const r = spawnSync(process.execPath, ['scripts/sp.mjs', '--agora', '2026-12-28T10:00-03:00', '--sem-envio'], { cwd, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(fs.readFileSync(path.join(cwd, 'sp.json'), 'utf8'));
  assert.equal(j.etiqueta, 'SP UNVEILED  •  O.S'); assert.equal(j.todos.length, 1, JSON.stringify(j.todos.map((x) => x.titulo)));
  const v = j.todos[0]; assert.match(v.titulo, /Sesc Itaquera/); assert.equal(v.fontes, 2); assert.equal(v.gratuito, true); assert.equal(v.zona, 'Zona Leste'); assert.equal(v.imagem, 'https://cdn.agenciamural.org.br/samba.jpg');
  assert.ok(j.proximos.length === 1 && j.fontes.some((f) => f.ok));
});
t('Google Notícias: tira o nome do veículo da manchete; busca aberta só com veículo confiável; recusa de site é respeitada', () => {
  const x = (ti) => '<item><title>' + ti + '</title><link>https://news.google.com/rss/articles/AB' + ti.length + '?oc=5</link><pubDate>' + new Date(PUB).toUTCString() + '</pubDate><description>x</description></item>';
  const xml = '<rss><channel>' + x('Obras de Ilo Krugli abrem a temporada do teatro infantil no Consolação - Sesc São Paulo') + '</channel></rss>';
  const [a] = S.lerFonte(xml, S.FONTES.find((f) => f[0] === 'Sesc SP')); assert.equal(a.title, 'Obras de Ilo Krugli abrem a temporada do teatro infantil no Consolação'); assert.equal(a.src, 'Sesc SP'); assert.ok(S.ehDaCapital(a) && S.ehVertente(a));
  const ab = S.FONTES.find((f) => f[5] && f[5].aberta), l = S.lerFonte('<rss><channel>' + x('Mostra gratuita abre na Pinacoteca - CNN Brasil') + x('Mostra gratuita abre no Masp hoje - Blog do Zé') + '</channel></rss>', ab);
  assert.deepEqual(l.map((i) => i.src), ['CNN Brasil']);
  assert.ok(!S.FONTES.some((f) => /sescsp\.org\.br\/feed|agenciamural\.org\.br\/feed|guiadasemana\.com\.br\/rss|rsshub|proxitok/.test(f[1])));
  assert.ok(!S.ehDaCapital(it('Teatro infantil no Sesc Guarulhos tem entrada gratuita')));
});
t('casos da 1ª rodada real', () => {
  const V = (ti, src = 'Veja SP', tipo = 'noticia', sum = '') => { const i = it(ti, sum, { src, tipo }); return S.ehDaCapital(i) && S.ehVertente(i); };
  for (const x of ['Réveillon na Paulista terá Joelma, Jão, Alcione e fogos silenciosos', 'Veja o que funciona no Natal e no Ano-Novo de 2026 na capital paulista', 'Os melhores bares inaugurados em 2026 em São Paulo']) assert.ok(V(x), x);
  for (const [x, f] of [['Incêndio atinge comércio de alimentos no Tucuruvi, Zona Norte de SP', 'G1 SP'], ['Exposição da Prefeitura de SP com manequins que custou R$ 588 mil usou orçamentos de empresas', 'Folha'], ['Crédito para produtoras rurais soma R$ 52 milhões em SP', 'Agência SP'], ['Angra dos Reis ficou mais perto de SP: Azul tem voos a partir do Campo de Marte', 'Catraca Livre'], ['Com estes 8 truques, seu esmalte dura até 10 dias após o Natal', 'Gazeta SP']]) assert.ok(!V(x, f), x);
});
console.log('TODOS PASSARAM (' + ok + ')');
