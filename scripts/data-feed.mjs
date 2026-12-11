// 11/12: o UOL publica a data em português ("Sex, 11 Dez 2026 16:22:28 -0300"), que o Date.parse não lê.
// Por isso todo item do UOL era descartado ("sem horário real") e nenhuma notícia do UOL entrava na edição.
const MES_PT = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
export function lerDataFeed(s) {
  const t = Date.parse(s);
  if (t) return t;
  const m = String(s || '').trim().match(/^(?:[A-Za-zÀ-ÿ]{3,}\.?,?\s+)?(\d{1,2})\s+([A-Za-zÀ-ÿ]{3})[A-Za-zÀ-ÿ]*\.?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*(Z|GMT|UTC|[+-]\d{2}:?\d{2})?$/i);
  if (!m) return NaN;
  const mes = MES_PT[m[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')];
  if (mes === undefined) return NaN;
  let off = 0; const z = m[7] || '-0300';   // sem fuso: horário de Brasília
  if (/^[+-]/.test(z)) { const sg = z[0] === '-' ? -1 : 1, d = z.slice(1).replace(':', ''); off = sg * (+d.slice(0, 2) * 60 + +d.slice(2)); }
  return Date.UTC(+m[3], mes, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - off * 60e3;
}

// 11/12 (plantão): notícia de última hora = título com urgente/última hora/breaking, ou o mesmo fato em 2+ veículos
// com menos de 1 h (fora entretenimento). Sai SEMPRE na hora, fora do limite de 3 avisos a cada 15 min.
export const ehPlantao = (i) => !!i && !!i.urg;
export function separarPlantao(novos, livres) {
  const plantao = [], comuns = [], resto = [];
  let usados = 0;
  for (const x of novos) {
    if (ehPlantao(x)) plantao.push(x);
    else if (usados < livres) { comuns.push(x); usados++; }
    else resto.push(x);
  }
  return { plantao, comuns, resto, naHora: [...plantao, ...comuns] };
}
