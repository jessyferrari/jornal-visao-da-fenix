// 10/12 (Jessyca, t463u: "Irão?"): português de Portugal vira português do Brasil, por lista curada + regra do gerúndio.
// Vale para título, resumo, aviso, rascunho, card, legenda e roteiro de voz. Texto entre aspas (“ ”, " ", « ») não muda (nome próprio citado).
const LISTA = [
  ["Irão", "Irã"], ["Teerão", "Teerã"], ["autocarros", "ônibus"], ["autocarro", "ônibus"], ["comboios", "trens"], ["comboio", "trem"],
  ["equipas", "equipes"], ["equipa", "equipe"], ["telemóveis", "celulares"], ["telemóvel", "celular"], ["ecrãs", "telas"], ["ecrã", "tela"],
  ["factos", "fatos"], ["facto", "fato"], ["registos", "registros"], ["registo", "registro"], ["registar", "registrar"], ["registou", "registrou"],
  ["utilizadores", "usuários"], ["utilizador", "usuário"], ["guarda-redes", "goleiro"], ["golos", "gols"], ["golo", "gol"], ["adeptos", "torcedores"], ["adepto", "torcedor"],
  ["económica", "econômica"], ["económico", "econômico"], ["económicas", "econômicas"], ["económicos", "econômicos"],
  ["António", "Antônio"], ["ténis", "tênis"], ["bónus", "bônus"], ["receção", "recepção"], ["contacto", "contato"], ["contactos", "contatos"],
  ["desporto", "esporte"], ["casa de banho", "banheiro"], ["pequeno-almoço", "café da manhã"],
];
const cap = (orig, novo) => (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase() ? novo[0].toUpperCase() + novo.slice(1) : novo);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE_LISTA = new RegExp("(?<![\\p{L}])(" + LISTA.map(([a]) => esc(a)).sort((a, b) => b.length - a.length).join("|") + ")(?![\\p{L}])", "giu");
const MAPA = new Map(LISTA.map(([a, b]) => [a.toLowerCase(), b]));

// estar a + infinitivo -> estar + gerúndio ("está a provocar" -> "está provocando")
const ESTAR = "(estou|estás|está|estamos|estão|estava|estavas|estávamos|estavam|estive|esteve|estivemos|estiveram|estarei|estará|estaremos|estarão|estaria|estariam|esteja|estejam|estivesse|estivessem|estar)";
const RE_GERUNDIO = new RegExp("(?<![\\p{L}])" + ESTAR + "\\s+a\\s+([\\p{L}]+?)(ar|er|ir)(-(?:me|te|se|lhe|nos|o|a|os|as|lo|la|los|las))?(?![\\p{L}])", "giu");
const GER = { ar: "ando", er: "endo", ir: "indo" };

function fora(t) {
  let s = t.replace(RE_GERUNDIO, (m, est, raiz, fim, pron) => {
    if (raiz.length < 1) return m;
    return est + " " + raiz + GER[fim.toLowerCase()] + (pron || "");
  });
  s = s.replace(RE_LISTA, (m) => cap(m, MAPA.get(m.toLowerCase()) || m));
  s = s.replace(/(?<![\p{L}])([Oo]|[Nn]o|[Dd]o|[Pp]elo|[Aa]o|[Uu]m|[Nn]um|[Dd]um)(\s+telas?)(?![\p{L}])/gu, (m, art, resto) => {
    const mapa = { o: "a", no: "na", do: "da", pelo: "pela", ao: "à", um: "uma", num: "numa", dum: "duma" };
    const novo = mapa[art.toLowerCase()]; if (!novo) return m;
    return (art[0] === art[0].toUpperCase() ? novo[0].toUpperCase() + novo.slice(1) : novo) + resto;
  });
  return s;
}

/** Converte pt-PT em pt-BR fora de trechos entre aspas. */
export function paraPtBr(texto) {
  const s = String(texto ?? "");
  if (!s) return s;
  const partes = s.split(/(“[^”]*”|"[^"]*"|«[^»]*»)/g);
  return partes.map((p, i) => (i % 2 === 1 ? p : fora(p))).join("");
}
export function temPtPt(texto) { return paraPtBr(texto) !== String(texto ?? ""); }
