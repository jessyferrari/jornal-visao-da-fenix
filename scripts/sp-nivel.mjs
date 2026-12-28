// 💎 Nível de descoberta do assunto de São Paulo (28/12, pedido da Jessyca: "senão eu fico de olhos vendados quando chegar notificação de SP").
// Medida real, não opinião: quantos veículos diferentes deram MANCHETE sobre o mesmo nome (lugar, evento, artista, iniciativa) no último ano,
// pelo Google Notícias. Quem já saiu em muitos lugares é conhecido; quem quase ninguém deu é o que vale descobrir.
// Módulo sem dependências: o agente Fênix OS usa uma cópia igual (fenix-os/lib/sp-nivel.mjs) nas dicas de perfil.
export const NIVEIS = {
  descobrir: { k: 'descobrir', emoji: '💎', rotulo: 'A descobrir em SP' },
  quase: { k: 'quase', emoji: '🧭', rotulo: 'Quase não descoberto' },
  conhecido: { k: 'conhecido', emoji: '🌟', rotulo: 'Assunto conhecido' },
};
export const CORTES = { conhecido: 6, quase: 2 };   // 6 ou mais veículos = conhecido; 2 a 5 = quase não descoberto; 0 ou 1 = a descobrir
const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
const ent = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&(#?\w+);/g, (m, k) => ENT[k] ?? (/^#\d+$/.test(k) ? String.fromCodePoint(+k.slice(1)) : m));

// roteiro com vários lugares: não há um nome só para medir; o tema (bares, exposições, o que abre) já é coberto pelos guias da cidade
export const ehLista = (t) => /^\W*(\d+|cinco|seis|sete|oito|nove|dez|doze|quinze)\s+\p{L}|:\s*(\d+|cinco|seis|sete|oito|dez)\s+\p{L}|\b(os|as) (melhores|mais aguardad\w+|grandes estreias)|^melhores\b|\bnovidades (gastron\w+|d[aeo])\b|\bnovos sescs\b|^(veja|confira|saiba)\b.*\b(o que (funciona|abre)|restaurantes|bares|lugares)|\b(baladas|restaurantes|bares), \p{L}+/iu.test(String(t || '').trim());
// nome de cidade, rua conhecida ou época não é o assunto; é onde ou quando ele acontece
const LOCAL = /^(sao paulo|sp|sampa|brasil|capital|capital paulista|centro|zona (sul|norte|leste|oeste)|avenida paulista|av paulista|paulista|rua .+|praca .+|alameda .+|avenida .+|jardins?|jardim europa|cj jardins|brooklin|pinheiros|vila madalena|consolacao|barra funda|tatuape|mooca|xv de novembro|natal|ano novo|ano-novo|verao|ferias|sul|norte|leste|oeste|janeiro|fevereiro|dezembro|prefeitura( de sp| de sao paulo)?|governo|liberdade)$/;
// casa famosa é o endereço; o assunto é o que acontece nela (só vira o assunto quando não há outro nome)
const CASA_FAMOSA = /^(sesc( .+)?|masp|mis|pinacoteca|ccbb|farol santander|theatro municipal|ibirapuera|parque ibirapuera|allianz parque|japan house|ims.*|blue note.*|museu do ipiranga|btg pactual hall|mercadao)$/;
const GENERICA = /^(veja|quais|qual|confira|saiba|conheca|como|onde|quando|novos?|novas?|projeto|exposicao|mostra|espetaculo|festival|obras|parceria|ferias|cursos?|museu|teatro|cafe|bar|restaurante|padaria|parque|galeria|casa|feira|show|shows|hoje|em|o|a|os|as|no|na|uma?|artista|sp|artistas|paulistana?s?)$/;
/** o nome que identifica o assunto na manchete (entre aspas, nome próprio composto ou nome próprio sozinho); '' quando não há */
export function assuntoPrincipal(titulo) {
  let t = String(titulo || '').replace(/^[\p{L}.]+ [\p{L}.]+:\s+/u, '').replace(/\s+/g, ' ').trim();   // "Mônica Bergamo: ..." é a coluna, não o assunto
  const asp = t.match(/[“"‘']([^”"’']{4,60})[”"’'](?!\p{L})/u); if (asp && !LOCAL.test(sem(asp[1]))) return asp[1].trim();
  const seq = [...t.matchAll(/\p{Lu}[\p{L}\p{N}'’&.-]*(?:\s+(?:(?:d[aeo]s?|e|&|por)\s+)?(?:\p{Lu}|\d)[\p{L}\p{N}'’&.-]*)*/gu)].map((m) => ({ s: m[0].replace(/[.,;:]+$/, ''), i: m.index }));
  const ok = [];
  for (const { s, i } of seq) {
    let w = s.split(' '); while (w.length && i === 0 && GENERICA.test(sem(w[0])) && !(w.length > 1 && /^(museu|teatro|cafe|bar|restaurante|padaria|parque|galeria|casa|feira|festival)$/.test(sem(w[0])))) w = w.slice(1);
    w = w.filter((q, k) => k > 0 || !/^(d[aeo]s?|e)$/.test(q)); const n = w.join(' '), x = sem(n); if (!n || LOCAL.test(x) || (w.length === 1 && (GENERICA.test(x) || x.length < 3 || i === 0 && !/^\p{Lu}{2,}$|\p{L}-\p{Lu}/u.test(n) && !/^reveillon$/.test(x)))) continue;
    ok.push(n);
  }
  if (ok.length && /^reveillon$/.test(sem(ok[0])) && /\bpaulista\b/.test(sem(t))) return 'Réveillon na Paulista';
  const bons = ok.filter((n) => !CASA_FAMOSA.test(sem(n)));
  return bons.find((n) => /[ -]/.test(n)) || bons[0] || ok[0] || '';
}
const VAZIAS = /^(quais|qual|para|como|mais|sobre|entre|quer|trazer|paulo|centro|cidade|capital|recebe|ganha|abre|novo|nova|deste|desta|pela|pelo|todos|todas|gratis|gratuito|gratuita)$/;
/** as palavras que precisam estar na manchete de outro veículo para ela contar como o mesmo assunto */
export function chavesDe(titulo) {
  const nome = assuntoPrincipal(titulo);
  const p = (s, n) => [...new Set(sem(s).split(/[^a-z0-9]+/).filter((w) => w.length >= n && !VAZIAS.test(w)))];
  // história de um lugar contada por uma marca famosa ("Em 1958, a Kibon abriu uma fábrica..."): o assunto é a história, então pede também o contexto
  const apoio = nome && !/[ -]/.test(nome) && /^em \d{4}\b/.test(sem(titulo)) ? p(String(titulo).split(/[;:]/)[0], 5).filter((w) => !sem(nome).includes(w)).slice(0, 4) : [];
  return nome ? { nome, palavras: p(nome, 3), minimo: 1, ...(apoio.length ? { apoio } : {}) } : { nome: '', palavras: p(titulo, 5).slice(0, 5), minimo: 0.6 };
}
export const urlBusca = (c) => 'https://news.google.com/rss/search?q=' + encodeURIComponent((c.nome ? '"' + c.nome.replace(/"/g, '') + '" "São Paulo"' : c.palavras.join(' ') + ' "São Paulo"') + ' when:1y') + '&hl=pt-BR&gl=BR&ceid=BR:pt-419';
/** veículos diferentes com o assunto na manchete, a partir do RSS do Google Notícias */
export function veiculosNaManchete(xml, c) {
  const vs = new Map();
  for (const b of String(xml).match(/<item>[\s\S]*?<\/item>/g) || []) {
    const src = ent((b.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1]).trim(), h = ((b.match(/<source[^>]*url="https?:\/\/([^"/]+)/) || [])[1] || '').replace(/^www\d?\./, '');
    const t = ' ' + sem(ent((b.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).replace(new RegExp('\\s+-\\s+' + src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), '')).replace(/[^a-z0-9]+/g, ' ') + ' ';
    const n = c.palavras.filter((w) => t.includes(' ' + w + ' ')).length; if (!c.palavras.length || n / c.palavras.length < c.minimo) continue;
    if (c.apoio && !c.apoio.some((w) => t.includes(' ' + w))) continue;
    const casa = /folha/.test(h) ? 'folha' : /abril\.com/.test(h) ? 'abril' : /estadao/.test(h) ? 'estadao' : /globo\.com/.test(h) ? 'globo' : /uol\.com/.test(h) ? 'uol' : h || sem(src);
    if (!vs.has(casa)) vs.set(casa, src || h);
  }
  return [...vs.values()];
}
export function nivelPor(n, c) {
  // sem um nome próprio na manchete a comparação é pelo tema e pode deixar veículo de fora: nunca promete "a descobrir"
  const N = !c.nome && n < CORTES.quase ? NIVEIS.quase : n >= CORTES.conhecido ? NIVEIS.conhecido : n >= CORTES.quase ? NIVEIS.quase : NIVEIS.descobrir;
  const oq = c.nome ? '"' + c.nome + '"' + (c.apoio ? ' e essa história' : '') : 'esse tema';
  const motivo = n >= CORTES.conhecido ? oq + ' já foi manchete em ' + n + ' veículos no último ano' : n >= CORTES.quase ? 'só ' + n + ' veículos deram manchete sobre ' + oq + ' no último ano' : n === 1 ? 'só 1 veículo deu manchete sobre ' + oq + ' no último ano' : 'nenhuma outra manchete sobre ' + oq + ' no último ano';
  return { ...N, veiculos: n, assunto: c.nome || undefined, motivo };
}
/** mede; devolve null quando a busca não respondeu (tenta de novo na próxima rodada, nunca chuta) */
export async function medirNivel(titulo, { fetchFn = fetch, headers = {} } = {}) {
  if (ehLista(titulo)) return { ...NIVEIS.conhecido, veiculos: null, lista: true, motivo: 'roteiro com vários lugares, tema que os guias da cidade já cobrem' };
  const c = chavesDe(titulo); if (!c.palavras.length) return null;
  try { const r = await fetchFn(urlBusca(c), { headers, signal: AbortSignal.timeout(15000) }); if (!r.ok) return null; const x = await r.text(); if (!/<rss|<channel/.test(x)) return null;
    return nivelPor(veiculosNaManchete(x, c).length, c); } catch { return null; }
}
// 📊 relevância para postar (0 a 89): o que é pouco conhecido, gratuito, com data chegando e confirmado sobe; marca vendendo produto desce.
// Nunca chega a "Não deixe de postar", porque essa faixa faz o agente produzir sozinho e quem decide São Paulo é a Jessyca.
export const RX_MARCA = /\b(luxo|grife|pop-?up|delivery|perfum|primeira loja|abre loja|flagship|varejo|cupom|desconto|promoc)/;
export function relevancia({ titulo = '', nivel, fontes = 1, gratuito = false, emDias = null, foto = false, horas = 99 }) {
  let n = 45 + ({ descobrir: 22, quase: 15, conhecido: 5 }[nivel && nivel.k] || 5);
  if (fontes >= 2) n += 12; if (gratuito) n += 10;
  if (emDias != null) n += emDias <= 3 ? 12 : emDias <= 7 ? 9 : emDias <= 30 ? 5 : 2;
  if (foto) n += 3; if (horas <= 24) n += 5; if (RX_MARCA.test(sem(titulo))) n -= 18;
  n = Math.max(10, Math.min(89, n)); return { nota: n, faixa: n >= 70 ? 'vale' : 'opcional' };
}
export const linhaNivel = (nivel, rel) => (nivel ? nivel.emoji + ' ' + nivel.rotulo : '❔ Nível ainda não medido') + (rel ? ' · ' + (rel.faixa === 'vale' ? '👍 ' + rel.nota + '% vale postar' : rel.nota + '% opcional') : '');
