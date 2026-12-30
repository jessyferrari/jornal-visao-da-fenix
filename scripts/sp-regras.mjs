// 📍 Regras puras da vertente São Paulo do Jornal (28/12, pedido da Jessyca): a série Sampa Desvendada, com a etiqueta SP UNVEILED  •  O.S.
// O que entra: programa para viver a cidade de São Paulo (atrações, eventos, locais, cultura, gastronomia, passeios, exposições, mirantes,
// Sesc, centros culturais, o que abriu, o que é gratuito, cursos e oportunidades abertas, histórias e iniciativas que pouca gente conhece),
// da cidade inteira (zonas Sul, Norte, Leste, Oeste e Centro). O que NÃO entra: política, governo, polícia, crime, trânsito, chuva e futebol
// (seguem nas etiquetas de sempre), outra cidade (inclusive da Grande São Paulo) e evento cuja data já passou.
// Regra da verdade de sempre: 2 veículos ou mais = "Sim, publicar"; 1 fonte (inclusive dica de perfil, como o Recomenda aí) = "Apurar no agente".
// Testadas em scripts/teste-sp.mjs.
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { lerFeed, canon, brIso, agrupar as agruparBase, idNoticia, partes } from './series-regras.mjs';
import { primeiro, hhmm } from './exclusivo.mjs';
import { topicoSP } from './musica-regras.mjs';
import { relevancia, linhaNivel } from './sp-nivel.mjs';

export const ETIQUETA = 'SP UNVEILED  •  O.S';
export const SERIE = 'Sampa Desvendada';
export const ORIGEM = 'sp-unveiled';
export const PAGINA = 'https://jessyferrari.github.io/jornal-visao-da-fenix/sp.html';
export { canon, brIso, idNoticia, partes, primeiro, hhmm, topicoSP };

// [veículo, url, tipo, '', rótulo do feed, { nota }]
// tipo: 'noticia' (redação com checagem editorial), 'oficial' (quem organiza ou administra: datas e horários de primeira mão),
//       'descoberta' (curadoria e jornalismo de território: o que pouca gente conhece), 'dica' (perfil de rede, só pauta: sempre em apuração)
// Análise de 28/12 (o porquê de cada uma está em FONTES_ANALISE, que a página Sampa Desvendada mostra): uma fonte que não responder fica
// registrada como falha na rodada e não derruba as outras.
// 28/12: Sesc SP, Agência Mural e Guia da Semana recusam (403) o robô do jornal. A recusa é respeitada: o endereço deles não é mais lido daqui.
// O que eles publicam entra pelo Google Notícias (rota que o jornal já usa para Reuters e AP), que traz manchete, data e link da matéria.
const gn = (q, dias = 7) => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:' + dias + 'd') + '&hl=pt-BR&gl=BR&ceid=BR:pt-419';
// buscas abertas: só entram veículos desta lista (redação própria e correção pública de erros); servem de 2ª fonte e trazem o que os feeds não dão
export const CONFIAVEIS = /^(folha( de s\.? ?paulo)?|estad[ãa]o|o globo|g1|uol|cnn brasil|terra|r7|exame|metr[óo]poles|band( ?news)?.*|jovem pan|veja( s[ãa]o paulo| sp)?|time out.*|casa vogue|casa e jardim|casa claudia|ag[êe]ncia brasil|di[áa]rio do com[ée]rcio|valor econ[ôo]mico|istoé.*|cbn|rolling stone.*|gq.*|vogue.*|marie claire|elle.*|harper.*|carta ?capital|tv cultura|jornal da usp|gazeta s\.? ?paulo|guia folha|m[ôo]naco.*|sesc s[ãa]o paulo|ag[êe]ncia mural.*|guia da semana|catraca livre)$/i;
export const FONTES = [
  // notícias de São Paulo com redação própria e checagem (veracidade alta)
  ['G1 SP', 'https://g1.globo.com/rss/g1/sp/sao-paulo/', 'noticia', '', 'G1 São Paulo'],
  ['Folha', 'https://feeds.folha.uol.com.br/cotidiano/rss091.xml', 'noticia', '', 'Folha Cotidiano'],
  ['Estadão', 'https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/sao-paulo/?outputType=xml', 'noticia', '', 'Estadão São Paulo'],
  ['Veja SP', 'https://vejasp.abril.com.br/feed/', 'noticia', '', 'Veja São Paulo'],
  ['Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', 'noticia', '', 'Agência Brasil (só o que é da capital)'],
  ['Folha', 'https://feeds.folha.uol.com.br/comida/rss091.xml', 'noticia', '', 'Folha Comida'],
  ['Estadão', 'https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/paladar/?outputType=xml', 'noticia', '', 'Estadão Paladar'],
  // fontes oficiais e de quem organiza (data, horário, local e gratuidade de primeira mão)
  ['Sesc SP', gn('site:sescsp.org.br'), 'oficial', '', 'Sesc São Paulo', { gn: true }],
  ['Agência SP', 'https://www.agenciasp.sp.gov.br/feed/', 'oficial', '', 'Agência SP (Governo do Estado)'],
  // descoberta: território, periferias e o que não é tão divulgado
  ['Agência Mural', gn('site:agenciamural.org.br'), 'descoberta', '', 'Agência Mural (periferias)', { gn: true }],
  ['Periferia em Movimento', 'https://periferiaemmovimento.com.br/feed/', 'descoberta', '', 'Periferia em Movimento'],
  ['Nós, Mulheres da Periferia', 'https://nosmulheresdaperiferia.com.br/feed/', 'descoberta', '', 'Nós, Mulheres da Periferia'],
  ['Desenrola e Não Me Enrola', 'https://desenrolaenaomenrola.com.br/feed/', 'descoberta', '', 'Desenrola e Não Me Enrola'],
  ['São Paulo Secreto', 'https://saopaulosecreto.com/feed/', 'descoberta', '', 'São Paulo Secreto'],
  ['Catraca Livre', 'https://catracalivre.com.br/feed/', 'descoberta', '', 'Catraca Livre (só o que é da capital)'],
  ['Guia da Semana', gn('site:guiadasemana.com.br'), 'descoberta', '', 'Guia da Semana', { gn: true }],
  ['Gazeta SP', 'https://www.gazetasp.com.br/feed/', 'descoberta', '', 'Gazeta SP'],
  // buscas abertas por assunto (2ª fonte e o que não está nos feeds), só dos veículos confiáveis
  ['', gn('"São Paulo" (exposição OR museu OR mostra OR "centro cultural") gratuita', 3), 'noticia', '', 'Busca: exposições e museus', { gn: true, aberta: true }],
  ['', gn('"em São Paulo" (restaurante OR bar OR café OR padaria) (novo OR inaugura OR abre)', 3), 'noticia', '', 'Busca: gastronomia', { gn: true, aberta: true }],
  ['', gn('"em São Paulo" (show OR festival OR feira OR teatro) (programação OR ingressos OR grátis)', 3), 'noticia', '', 'Busca: eventos', { gn: true, aberta: true }],
  ['', gn('("zona leste" OR "zona norte" OR "zona sul" OR "zona oeste") "São Paulo" (parque OR cultura OR passeio OR feira)', 3), 'noticia', '', 'Busca: as quatro zonas', { gn: true, aberta: true }],
  // dica de perfil (Recomenda aí): quem lê é o agente no notebook (fenix-os/fontes-sp.json); o TikTok e o Instagram não abrem para o servidor do jornal
];
export const VEICULOS = [...new Set(FONTES.map((f) => f[0]).filter(Boolean))];
export const FONTES_ANALISE = [
  { grupo: 'Notícias com checagem', fontes: 'G1 SP, Folha (Cotidiano e Comida), Estadão (São Paulo e Paladar), Veja São Paulo, Agência Brasil', porque: 'redações profissionais com correção pública de erros; confirmam o fato e a data' },
  { grupo: 'Oficiais e organizadores', fontes: 'Sesc São Paulo, Agência SP', porque: 'publicam a própria programação: data, horário, local e se é gratuito vêm de primeira mão' },
  { grupo: 'Descoberta e território', fontes: 'Agência Mural, Periferia em Movimento, Nós, Mulheres da Periferia, Desenrola e Não Me Enrola, São Paulo Secreto, Catraca Livre, Guia da Semana, Gazeta SP', porque: 'trazem lugares, iniciativas, histórias e programação das cinco zonas que os grandes veículos quase não cobrem' },
  { grupo: 'Buscas abertas', fontes: 'exposições e museus, gastronomia, eventos e as quatro zonas', porque: 'servem de segunda fonte e trazem o que os feeds não dão; só entram veículos com redação própria' },
  { grupo: 'Dica de perfil', fontes: 'Recomenda aí (lido pelo agente)', porque: 'pauta de lugares pouco divulgados; nunca vira peça sem a confirmação do agente em fonte oficial' },
];

const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---- é da cidade de São Paulo?
// marcador forte (só existe na capital) basta; "São Paulo" sozinho vale se nenhuma outra cidade for o lugar do assunto
const BAIRROS_FORTES = ['vila madalena', 'ibirapuera', 'pinheiros', 'moema', 'higienopolis', 'bixiga', 'mooca', 'tatuape', 'itaim bibi', 'jardins', 'consolacao', 'santa cecilia', 'bom retiro',
  'bairro da liberdade', 'avenida paulista', 'av paulista', 'rua augusta', 'minhocao', 'vale do anhangabau', 'anhangabau', 'praca da se', 'catedral da se', 'praca da republica', 'estacao da luz',
  'mercadao', 'mercado municipal', 'capao redondo', 'grajau', 'jardim angela', 'campo limpo', 'parelheiros', 'interlagos', 'santo amaro', 'jabaquara', 'cidade ademar', 'paraisopolis',
  'vila mariana', 'cursino', 'ipiranga', 'sacoma', 'brasilandia', 'freguesia do o', 'pirituba', 'perus', 'jaragua', 'casa verde', 'tucuruvi', 'jacana', 'vila maria', 'vila guilherme',
  'itaquera', 'sao mateus', 'cidade tiradentes', 'guaianases', 'sapopemba', 'ermelino matarazzo', 'sao miguel paulista', 'itaim paulista', 'vila formosa', 'aricanduva', 'vila prudente',
  'belenzinho', 'butanta', 'rio pequeno', 'jaguare', 'vila leopoldina', 'pompeia', 'perdizes', 'barra funda', 'agua branca', 'vila sonia', 'morumbi', 'brooklin', 'campo belo',
  'centro cultural sao paulo', 'ccsp', 'theatro municipal', 'pinacoteca', 'masp', 'museu do ipiranga', 'museu da lingua portuguesa', 'japan house', 'instituto moreira salles', 'farol santander',
  'sesc pompeia', 'sesc paulista', 'sesc pinheiros', 'sesc 24 de maio', 'sesc vila mariana', 'sesc belenzinho', 'sesc consolacao', 'sesc ipiranga', 'sesc itaquera', 'sesc interlagos',
  'sesc santo amaro', 'sesc campo limpo', 'sesc parque dom pedro', 'parque dom pedro', 'sesc santana', 'sesc bom retiro', 'sesc carmo', 'sesc florencio de abreu', 'sesc pinheiros', 'parque villa-lobos',
  'parque da independencia', 'parque do carmo', 'casa das caldeiras', 'galeria do rock', 'beco do batman', 'liberdade (sp)'];
const RX_FORTE = new RegExp('\\b(' + BAIRROS_FORTES.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b');
const RX_CAPITAL = /\b((na|da|a) paulista|capital paulista|cidade de sao paulo|paulistan[oa]s?|sampa|zona (sul|norte|leste|oeste) (de |da capital|paulistana|de sao paulo|de sp)|centro (de sp|de sao paulo|da capital|historico de sao paulo)|prefeitura de sao paulo|na capital|em sp|de sp)\b/;
const RX_SAO_PAULO = /\bsao paulo\b/;
// "São Paulo" como clube, estado ou cidade-nome de time não conta como a cidade
const RX_SP_NAO_CIDADE = /\b(sao paulo fc|grande sp|sp global|tricolor paulista|estado de sao paulo|interior de sao paulo|litoral de sao paulo|governo de sao paulo|grande sao paulo)\b/;
let OUTRAS = null;
function outrasCidades() {
  if (OUTRAS) return OUTRAS;
  let lista = [];
  try { const m = JSON.parse(fs.readFileSync(new URL('./municipios.json', import.meta.url), 'utf8')).municipios || [];
    lista = m.filter((x) => x[1] === 'SP' && x[0] !== 'São Paulo').map((x) => sem(x[0])); } catch {}
  // cidades de fora que aparecem muito em agenda e não são a capital
  lista.push('paranapiacaba', 'grande sp', 'grande sao paulo', 'abc paulista', 'no abc', 'riviera de sao lourenco', 'rio de janeiro', 'belo horizonte', 'curitiba', 'brasilia', 'salvador', 'recife', 'porto alegre', 'fortaleza', 'florianopolis');
  const fortes = new Set(BAIRROS_FORTES);
  OUTRAS = new RegExp('\\b(' + lista.filter((c) => c.length > 3 && !fortes.has(c) && !/^(sao paulo|bela vista|barra funda|aparecida|paulista|saude|luz|lapa|santana|penha|liberdade)$/.test(c))
    .sort((a, b) => b.length - a.length).map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b');
  return OUTRAS;
}
/** o item é da cidade de São Paulo (capital), e não de outra cidade? */
// revista e guia da própria cidade: o que publicam é da capital, salvo quando o título diz outra cidade ou o litoral
const DA_CIDADE = new Set(['Veja SP', 'São Paulo Secreto']);
export function ehDaCapital(i) {
  const t = sem(i.title), x = sem([i.title, i.sum, i.cats].filter(Boolean).join(' '));
  if (DA_CIDADE.has(i.src) && !outrasCidades().test(t) && !/\b(litoral|interior|praia)\b/.test(t)) return true;
  if (/\bsp\b/.test(t) && !outrasCidades().test(t) && !RX_SP_NAO_CIDADE.test(t)) return true;   // "SP" na manchete é a cidade
  if (i.src === 'Agência SP' && !(RX_FORTE.test(t) || RX_CAPITAL.test(t) || (RX_SAO_PAULO.test(t) && !RX_SP_NAO_CIDADE.test(t)))) return false;   // governo do estado: só o que é da capital
  const outraNoTitulo = outrasCidades().test(t);
  if (RX_FORTE.test(t) || RX_CAPITAL.test(t)) return !outraNoTitulo || RX_FORTE.test(t);
  if (outraNoTitulo) return false;
  if (RX_SAO_PAULO.test(t) && !RX_SP_NAO_CIDADE.test(t)) return !outrasCidades().test(x) || RX_FORTE.test(x) || RX_CAPITAL.test(x);
  // título sem lugar: só com um lugar de verdade da capital no texto (bairro, rua, centro cultural) e nenhuma outra cidade
  if (i.tipo === 'dica') return !outrasCidades().test(x);
  return RX_FORTE.test(x) && !outrasCidades().test(x);
}

// ---- é programa para viver a cidade (a vertente), e não notícia dura?
const RX_PROGRAMA = /\b(o que fazer|onde (ir|comer|beber)|roteiros?|passeios?|lugar(es)?|role|restaurantes?|bares?|bar\b|cafes?|cafeterias?|padarias?|confeitarias?|doceri|sorveteri|pizzari|hamburgueri|botecos?|gastronomi|comida|culinaria|chef|cardapio|feiras?|mercados?|mirantes?|rooftops?|parques?|trilhas?|cachoeiras?|exposic|mostras?|museus?|galerias?|centros? culturais?|casas? de cultura|bibliotecas?|livrari|sebos?|teatros?|espetaculos?|pecas?|shows?|concertos?|tributos?|apresentac|festivais?|festas?|baladas?|djs?|roda de samba|samba|forro|jazz|cinema|sessao|sessoes|filmes? ao ar livre|oficinas?|cursos? (gratuitos?|livres?)|aulas? abertas?|inscric(ao|oes) (abertas?|gratuitas?)|vagas? (abertas?|gratuitas?)|oportunidades?|programac|agenda|atrac|eventos?|inaugur|abre|abriu|reabre|novidades?|novos? endereco|endereco novo|gratis|gratuit|de graca|entrada (franca|livre)|visitas? guiadas?|tour|arte de rua|grafite|graffiti|murais?|patinac|decorac(ao|oes) de natal|natal (iluminado|luz)|feira de natal|vila de natal|reveillon|ano-?novo|virada do ano|o que (funciona|abre)|abert[ao]s? (para|aos?) pedestres|ruas abertas|carnaval|bloco|virada|aniversario de sao paulo|curiosidades?|historias?|segredos?|escondid|pouco conhecid|desconhecid|iniciativas?|coletivos?|projetos? (social|sociais|cultural|culturais)|empreendedor|confraria)/;
const RX_FORA = /\b(agredid[ao]s?|agressao|agressoes|racismo|estupr\w*|recorde de (temperatura|calor)|onda de calor|recuperacao judicial|dividas|supermercados?|atacarejo|atacadistas?|atacadao|startups?|negocios projetados|cartorios?|sedes? internaciona|comfort movies|filmes (para|de natal)|series para (ver|assistir)|credito|financiament|emprestimo|produtor(es|as)? rura|agronegocio|nova york|londres|paris|lisboa|toquio|buenos aires|miami|orlando|madri|roma|berlim|dubai|no exterior|incendio|fogo atinge|explos|desab|soterr|custou|orcamento|licitac|superfatur|denuncia|irregular|ministerio publico|tcm|tce|voos?|aereo|aeroporto|litoral|praia|interior paulista|interior de sp|pousada|resort|unhas?|esmalte|maquiagem|skincare|horoscopo|signos?|receita de|dieta|emagrec|policia|policial|pm\b|gcm\b|crime|assalt|roubo|furto|homicid|morte|morre|morto|presos?|prisao|tiroteio|baleado|esfaque|trafico|pcc|governador|tarcisio|prefeito|nunes|camara municipal|vereador|deputad|alesp|eleic|stf|tribunal|justica|processo|investigac|transito|congestionamento|engarrafamento|acidente|batida|atropel|chuva|temporal|alagament|enchente|frio intenso|onda de calor|defesa civil|apagao|falta de luz|enel|sabesp|greve|metro (para|fecha)|futebol|corinthians|palmeiras|santos fc|sao paulo fc|brasileirao|paulistao|libertadores|campeonato|clasico|dengue|surto|hospital|ubs|sus\b|vacina)/;
/** programa para viver a cidade (atração, evento, local, cultura, gastronomia, gratuito, oportunidade, história pouco conhecida)? */
export function ehVertente(i) {
  const t = sem(i.title), x = sem([i.title, i.sum, i.cats].filter(Boolean).join(' '));
  if (RX_FORA.test(t)) return false;
  if (i.tipo === 'dica') return true;   // perfil de dicas da cidade: o assunto já é a vertente (a apuração confere)
  return RX_PROGRAMA.test(t) || ((i.tipo === 'descoberta' || i.tipo === 'oficial') && RX_PROGRAMA.test(x) && !RX_FORA.test(x));
}

// ---- datas do evento (nunca vira aviso nem peça o que já passou)
const MESES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const DIAS_SEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const RX_EVENTO = /\b(eventos?|shows?|festivais?|festas?|feiras?|exposic|mostras?|espetaculos?|apresentac|sessao|sessoes|oficinas?|aulas?|cursos?|inscric|programac|agenda|atrac|virada|bloco|reveillon|natal|temporada|estreia|em cartaz|ate o dia|ate \d|dias? \d|neste (sabado|domingo|fim de semana)|nesta (segunda|terca|quarta|quinta|sexta)|ingressos?)/;
const diaBR = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const meioDia = (a, m, d) => Date.parse(String(a).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') + 'T12:00:00-03:00');
function anoProvavel(m, d, pub) {   // sem ano escrito: o ano da publicação, ou o seguinte se a data ficaria mais de 60 dias para trás
  const p = new Date(pub - 3 * 3600e3), a = p.getUTCFullYear(), x = meioDia(a, m, d);
  return x < pub - 60 * 86400e3 ? a + 1 : a;
}
/** datas citadas no texto (meio-dia de Brasília). Ignora data com ano anterior ao da publicação (história do lugar, não o evento). */
export function datasDoTexto(texto, pub) {
  const x = sem(texto), out = [], anoPub = new Date(pub - 3 * 3600e3).getUTCFullYear();
  for (const m of x.matchAll(/\b(\d{1,2})(?:o|º)?\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+(?:de\s+)?(\d{4}))?/g)) {
    const d = +m[1], me = MESES[m[2]]; if (d < 1 || d > 31) continue; const a = m[3] ? +m[3] : anoProvavel(me, d, pub); if (a < anoPub) continue;
    out.push(meioDia(a, me, d));
  }
  for (const m of x.matchAll(/(?<![\d/.,])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/g)) {
    const d = +m[1], me = +m[2]; if (d < 1 || d > 31 || me < 1 || me > 12) continue; let a = m[3] ? +m[3] : anoProvavel(me, d, pub); if (a < 100) a += 2000; if (a < anoPub) continue;
    out.push(meioDia(a, me, d));
  }
  for (const m of x.matchAll(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?\s*\((\d{1,2})\)/g)) {   // "neste sábado (3)": o dia 3 mais próximo depois da publicação
    const d = +m[2]; if (d < 1 || d > 31) continue; const p = new Date(pub - 3 * 3600e3); let a = p.getUTCFullYear(), me = p.getUTCMonth() + 1;
    if (d < p.getUTCDate() - 3) { me++; if (me > 12) { me = 1; a++; } }
    out.push(meioDia(a, me, d));
  }
  // "hoje" e "amanhã" soltos não viram data: na história de um lugar ("hoje, a recriação...") não é o dia do evento (28/12, Café Girondino)
  return [...new Set(out)].sort((a, b) => a - b);
}
/** dia (meio-dia) da festa citada na manchete, quando ela já passou: Natal sem Ano-Novo depois de 25/12; Réveillon depois de 1º/1. 0 = nada passou */
export function festaPassada(titulo, pub, agora) {
  const t = String(titulo), a = new Date(pub - 3 * 3600e3).getUTCFullYear(), mes = new Date(pub - 3 * 3600e3).getUTCMonth() + 1;
  if (mes < 10) return 0;   // fora da época, "Natal" na manchete é outra coisa
  const virada = /\b(ano[- ]?novo|reveillon|virada)\b/.test(t);
  if (virada) { const f = meioDia(a + 1, 1, 1); return agora > f + 12 * 3600e3 ? f : 0; }
  if (/\b(natal|natalin[oa]s?|vespera)\b/.test(t)) { const f = meioDia(a, 12, 25); return agora > f + 12 * 3600e3 ? f : 0; }
  return 0;
}
/** situação do evento: { evento, datas, fim, passou, emDias } (emDias: dias até a próxima data de hoje em diante; 0 = hoje) */
export function situacaoEvento(i, agora) {
  const texto = [i.title, i.sum].filter(Boolean).join('\n'), evento = RX_EVENTO.test(sem(texto));
  const datas = datasDoTexto(texto, i.ts || agora);
  // festa com dia marcado no calendário: depois dela, "o que abre no Natal" já passou, mesmo sem data escrita (28/12)
  if (!datas.some((d) => d >= agora - 12 * 3600e3)) { const f = festaPassada(sem(i.title), i.ts || agora, agora); if (f) return { evento: true, datas, fim: f, prox: null, passou: true, emDias: null }; }
  if (!datas.length) return { evento, datas, fim: null, prox: null, passou: false, emDias: null };
  const hoje = Date.parse(diaBR(agora) + 'T00:00:00-03:00'), fim = datas[datas.length - 1];
  const prox = datas.find((d) => d >= hoje) ?? null;
  const ate = /\bate (o dia |dia )?\d{1,2}(\/|\s+de\s)/.test(sem(texto));   // "até 14/02", "até 20 de janeiro": em cartaz até essa data
  return { evento, datas, fim, prox, ate, passou: evento && fim < hoje, emDias: prox != null ? Math.round((prox - (hoje + 12 * 3600e3)) / 86400e3) : null };
}
/** relevância para postar, com o nível de descoberta medido */
export const relDe = (i, s, agora) => relevancia({ titulo: i.title, nivel: i.nivel, fontes: i.n, gratuito: ehGratuito(i), emDias: s.emDias, foto: !!i.img, horas: (agora - i.ts) / 3600e3 });
export const ehGratuito = (i) => /\b(gratis|gratuit[oa]s?|de graca|entrada (franca|livre|gratuita)|sem custo|sem cobranca)\b/.test(sem([i.title, i.sum].join(' ')));
const ZONAS = [['Zona Sul', /\b(zona sul|santo amaro|capao redondo|grajau|jardim angela|campo limpo|parelheiros|interlagos|jabaquara|cidade ademar|paraisopolis|vila mariana|moema|ipiranga|sacoma|brooklin|campo belo|morumbi)\b/],
  ['Zona Norte', /\b(zona norte|santana|tucuruvi|brasilandia|freguesia do o|pirituba|perus|jaragua|casa verde|jacana|vila maria|vila guilherme)\b/],
  ['Zona Leste', /\b(zona leste|itaquera|sao mateus|cidade tiradentes|guaianases|sapopemba|ermelino matarazzo|sao miguel paulista|itaim paulista|vila formosa|aricanduva|vila prudente|tatuape|mooca|belenzinho|penha)\b/],
  ['Zona Oeste', /\b(zona oeste|pinheiros|vila madalena|butanta|rio pequeno|jaguare|vila leopoldina|pompeia|perdizes|barra funda|agua branca|lapa|vila sonia|jardins)\b/],
  ['Centro', /\b(centro (de sp|de sao paulo|da capital|historico)|regiao central|(praca|catedral|bairro|largo|estacao) da se|(praca da|na|bairro da) republica|bom retiro|(no|do) bras|cambuci|(bairro|ruas|praca|feira) da liberdade|na liberdade|bela vista|bixiga|consolacao|santa cecilia|(estacao|bairro|jardim|parque) da luz|anhangabau|avenida paulista|minhocao|farol santander|theatro municipal|mosteiro de sao bento|praca da se|centro cultural banco do brasil|ccbb)\b/]];
export const zonaDe = (i) => { const x = sem([i.title, i.sum].join(' ')); const z = ZONAS.find(([, r]) => r.test(x)); return z ? z[0] : ''; };

const DS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const dataCurta = (ms) => { const d = new Date(ms - 3 * 3600e3); return DS[d.getUTCDay()] + ', ' + d.getUTCDate() + ' de ' + MS[d.getUTCMonth()]; };
export function quando(s) {
  if (!s || s.emDias == null) return '';
  if (s.emDias === 0) return 'Hoje';
  if (s.emDias === 1) return 'Amanhã';
  const prox = s.prox ?? s.fim;
  if (s.datas[0] < prox || (s.ate && s.datas.length === 1)) return 'Até ' + dataCurta(s.fim);   // já começou e segue em cartaz
  return s.datas.length > 1 && s.fim > prox ? 'De ' + dataCurta(prox) + ' até ' + dataCurta(s.fim) : dataCurta(prox);
}

// ---- 2ª fonte: a casa editorial (Folha e Guia Folha são a mesma; Veja SP e Veja São Paulo também) e o mesmo assunto em casas diferentes
export function casa(i) {
  const h = (() => { try { return new URL(i.link).hostname.replace(/^www\./, ''); } catch { return ''; } })(), x = h + ' ' + sem(i.src);
  for (const [n, rx] of [['folha', /folha/], ['veja', /abril\.com|\bveja\b/], ['estadao', /estad/], ['globo', /globo|\bg1\b|cbn/], ['uol', /uol/]]) if (rx.test(x)) return n;
  return h.split('.').slice(/\.(com|gov|org|net)\.br$/.test(h) ? -3 : -2).join('.') || sem(i.src);
}
// palavras que não identificam o assunto (tipo de programa, serviço, época): sem elas sobra o nome do lugar, do evento e de quem participa
const COMUNS = new Set(('sao paulo capital cidade paulistana paulistano sobre para como entre com mais veja saiba confira onde quando quais qual tudo novo nova novos novas primeiro primeira melhor melhores exposicao exposicoes mostra restaurante restaurantes ' +
  'bares cafe cafes padaria padarias museu museus parque parques show shows festival festivais festa festas feira evento eventos teatro espetaculo programacao agenda atracoes atracao horarios horario chegar ingressos ingresso comprar gratis gratuito gratuita gratuitos gratuitas ' +
  'zona leste norte oeste abre abrem abriu abertos abertas inaugura inaugurou recebe ganha tera terao fazer passeio passeios lugar lugares dicas roteiro sesc centro avenida bairro natal ferias verao semana sabado domingo janeiro fevereiro dezembro 2026 2027 anos pela pelo esta este ainda ultimas ultimos sessoes').split(' '));
const fichas = (t) => new Set(sem(t).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !COMUNS.has(w)));
export function mesmoAssunto(a, b) {
  if (casa(a) === casa(b) || Math.abs(a.ts - b.ts) > 7 * 86400e3) return false;
  const A = fichas(a.title), B = fichas(b.title), m = Math.min(A.size, B.size); if (m < 2) return false;
  let c = 0; for (const w of A) if (B.has(w)) c++; return c >= 2 && c / m >= 0.6;
}
/** agrupa pelo motor do jornal e depois junta o mesmo assunto de casas editoriais diferentes; a mesma casa nunca conta duas vezes */
export function agrupar(itens) {
  const gs = [];
  for (const g of agruparBase(itens)) { const { grp, n, ...eu } = g; const todos = [eu, ...grp];
    const alvo = gs.find((x) => x.some((y) => todos.some((z) => mesmoAssunto(y, z) || (casa(y) === casa(z) && canonTit(y) === canonTit(z)))));
    if (alvo) alvo.push(...todos); else gs.push(todos); }
  return gs.map((l) => { const vistas = new Set(), grp = [], dup = []; l.sort((a, b) => (b.sum ? 1 : 0) - (a.sum ? 1 : 0) || a.ts - b.ts); const p = l[0]; vistas.add(casa(p));
    for (const x of l.slice(1)) { if (vistas.has(casa(x)) || x.republicada) { dup.push(x.key); continue; } vistas.add(casa(x)); grp.push(x); }
    return { ...p, grp, dup, n: 1 + grp.length }; });
}
const canonTit = (i) => sem(i.title).replace(/[^a-z0-9]+/g, ' ').trim();

// ---- nota da vertente (o que vale avisar primeiro): próximos dias e gratuito na frente, depois confirmação e descoberta
export function nota(i, s, agora) {
  let n = 0;
  if (s.emDias != null) n += s.emDias <= 1 ? 4 : s.emDias <= 3 ? 3 : s.emDias <= 7 ? 2 : 1;
  if (ehGratuito(i)) n += 3;
  if (i.n >= 2) n += 2;
  if (i.tipo === 'descoberta' || i.tipo === 'dica') n += 1;
  if (agora - i.ts < 6 * 3600e3) n += 1;
  return n;
}

// ---- item público (sp.json): a página, a busca e a Mesa veem o mesmo, sem nada inventado
export function vista(i, { agora }) {
  const s = situacaoEvento(i, agora), conf = i.n >= 2, p = conf ? primeiro([i, ...i.grp]) : null;
  return { id: idNoticia(i.link), etiqueta: ETIQUETA, serie: SERIE, titulo: i.title, veiculo: i.src, tipo: i.tipo, link: i.link, imagem: i.img || undefined, publicado: brIso(i.ts), fontes: i.n, confirmado: conf,
    emApuracao: conf ? undefined : true, resumo: i.sum || undefined, zona: zonaDe(i) || undefined, gratuito: ehGratuito(i) || undefined, evento: s.evento || undefined,
    quando: quando(s) || undefined, emDias: s.emDias ?? undefined, nota: nota(i, s, agora), nivel: i.nivel || undefined, relevancia: relDe(i, s, agora), ...(p ? { primeiro: { veiculo: p.veiculo, hora: p.hora } } : {}),
    tambemEm: i.grp.slice(0, 4).map((g) => ({ veiculo: g.src, titulo: g.title, link: g.link, publicado: brIso(g.ts) })) };
}

// ---- notificação (canal Fenix Música SP, que ela já assina): etiqueta no título, série e serviço na primeira linha, foto real do local quando o veículo tem
export function aviso(i, { agora, CMD, ASS, SRV, icone }) {
  const s = situacaoEvento(i, agora), z = zonaDe(i), g = ehGratuito(i), q = quando(s);
  const rel = relDe(i, s, agora), l1 = linhaNivel(i.nivel, rel), lp = i.nivel ? 'Por quê: ' + i.nivel.motivo : '';   // 28/12 (Jessyca: sem o nível, "fico de olhos vendados")
  const l2 = [SERIE, z, g ? 'Gratuito' : '', q].filter(Boolean).join(' · ');
  const veic = [i.src, ...i.grp.map((x) => x.src)];
  const l3 = i.n >= 2 ? '✅ ' + i.n + ' veículos: ' + veic.slice(0, 4).join(', ') : '🔎 1 fonte (' + i.src + '): ao aprovar, o agente procura outras fontes e atribui o que só uma disser';
  const m = { title: ETIQUETA + ' | ' + String(i.title).slice(0, 140), message: [l1, lp, l2, i.sum ? String(i.sum).slice(0, 200) : '', l3].filter(Boolean).join('\n'),
    click: i.link, priority: rel.faixa === 'vale' || (s.emDias != null && s.emDias <= 3) || g ? 3 : 2, tags: ['round_pushpin'], ...(icone ? { icon: icone } : {}),
    actions: botoes(i, { CMD, ASS, SRV, pagina: PAGINA, s, rel }) };
  if (/^https:\/\/[^\s"']+\.(jpe?g|png|webp)(\?[^\s"']*)?$/i.test(i.img || '')) m.attach = i.img;   // foto real do veículo (nunca gerada)
  return m;
}
/** o texto que chega à Mesa: título, veículos e serviço (só o que o texto diz). A etiqueta e o nome da série não vão no texto (28/12): são da arte
 *  e da legenda, e o agente já sabe pela origem; aqui poderiam vazar para o título ou a fala */
export function textoMesa(i, s) {
  return [i.title, 'Veículo: ' + i.src + ' · ' + brIso(i.ts).replace('T', ' ') + ' (Brasília)', i.sum ? String(i.sum).slice(0, 260) : '',
    [zonaDe(i), ehGratuito(i) ? 'Gratuito' : '', quando(s) ? 'Quando: ' + quando(s) : ''].filter(Boolean).join(' · ')].filter(Boolean).join('\n').slice(0, 500);
}
// botões (máx. 3): Sim, publicar / Ver notícia / Não, com 1 ou mais fontes (28/12, Jessyca: "só mostra apurar"). Lugar pouco conhecido raramente sai
// em 2 veículos: com 1 fonte o agente procura outras depois do toque dela, pergunta o formato e atribui na peça o que só uma disser
export function botoes(i, { CMD, ASS, SRV = 'https://ntfy.sh', pagina = PAGINA, s, rel }) {
  s = s || situacaoEvento(i, Date.now());
  const ver = { action: 'view', label: 'Ver notícia', url: i.link, clear: false }, texto = textoMesa(i, s);
  if (!CMD || !ASS) return [ver, { action: 'view', label: 'Abrir Sampa Desvendada', url: pagina, clear: false }];
  const id = idNoticia(i.link), sig = createHmac('sha256', ASS).update(id).digest('hex').slice(0, 32), fontes = i.n;
  const fsig = createHmac('sha256', ASS).update(id + '|fontes=' + fontes).digest('hex').slice(0, 32);
  const links = i.grp.map((g) => g.link).filter((l) => l && l !== i.link).slice(0, 2).join('\n'), base = { id, sig, titulo: String(i.title).slice(0, 160) };
  return [
    { action: 'http', label: '✅ Sim, publicar', url: SRV + '/' + CMD, method: 'POST', body: JSON.stringify({ acao: 'publicar', ...base, fontes, fsig, link: i.link, links, texto, origem: ORIGEM, ...(i.nivel ? { nivel: { k: i.nivel.k, motivo: String(i.nivel.motivo).slice(0, 160) } } : {}), ...(rel ? { nota: rel.nota, faixa: rel.faixa } : {}) }), clear: true },
    ver,
    { action: 'http', label: 'Não', url: SRV + '/' + CMD, method: 'POST', body: JSON.stringify({ acao: 'recusar', ...base }), clear: true },
  ];
}
export const linha = (i, s) => '• ' + (i.nivel ? i.nivel.emoji + ' ' : '') + i.title + ' (' + [i.src, quando(s), ehGratuito(i) ? 'gratuito' : '', i.n >= 2 ? i.n + ' veículos ✅' : '1 fonte 🔎'].filter(Boolean).join(', ') + ')';

// ---- leitura: o feed e a foto real de cada matéria (media:content, enclosure de imagem ou a 1ª imagem do texto)
export function lerFonte(xml, f) {
  const o = f[5] || {};
  if (o.gn) return lerFeed(xml, f).map((i) => {   // Google Notícias: "manchete - Veículo"; o resumo dele só repete a manchete
    const m = i.title.match(/^(.*\S)\s+-\s+([^-]{2,60})$/), src = o.aberta ? (m ? m[2].trim() : '') : f[0];
    return { ...i, title: (m ? m[1] : i.title).replace(/\s+-\s+Sesc São Paulo$/i, ''), src, sum: '', cats: '', viaGoogle: true };
  }).filter((i) => i.src && (!o.aberta || CONFIAVEIS.test(i.src)) && i.title.length > 12);
  const its = lerFeed(xml, f), fotos = new Map();
  for (const b of (String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) || []).slice(0, 80)) {
    const lk = (b.match(/<link>(?:<!\[CDATA\[)?\s*(https?:[^<\]\s]+)/i) || b.match(/<link[^>]*href=["']([^"']+)/i) || [])[1]; if (!lk) continue;
    const img = (b.match(/<media:content[^>]*url=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i) || b.match(/<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image/i) || b.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i) || b.match(/<img[^>]*src=["'](https:[^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i) || [])[1];
    if (img) fotos.set(canon(lk.replace(/&amp;/g, '&')), img.replace(/&amp;/g, '&'));
  }
  return its.map((i) => ({ ...i, img: fotos.get(i.key) || undefined }));
}

// ---- limites de envio (cabe na cota grátis do ntfy junto com os outros canais; bateria: prioridade máxima 3)
export const LIM = { porRodada: 2, dia: 8, confirmadas: 3, resumo: ['09:00', '17:00'] };
/** vale aviso na hora? confirmada por 2 veículos tem vaga própria no dia; com 1 fonte, só gratuito, com data nos próximos 14 dias ou descoberta. O resto sai no resumo das 9h e das 17h */
export function naHora(g, s, enviadosHoje, agora = Date.now()) {
  if (g.nivel && relDe(g, s, agora).nota < 60) return false;   // pouco relevante vai para o resumo
  if (g.n >= 2) return enviadosHoje < LIM.dia + LIM.confirmadas;
  return enviadosHoje < LIM.dia && ((g.nivel && g.nivel.k !== 'conhecido') || ehGratuito(g) || (s.emDias != null && s.emDias <= 14) || g.tipo === 'descoberta' || g.tipo === 'dica');
}
export const canal = (musica) => topicoSP(musica);
