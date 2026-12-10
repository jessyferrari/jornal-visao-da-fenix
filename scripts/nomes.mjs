// nomes.mjs (10/12/2026, Jessyca: conferência de nomes em TODO conteúdo gerado, avisos do jornal também).
// Grafia errada conhecida de nome próprio vira a certa antes de qualquer aviso sair (mesma base do agente: nomes-protegidos.json,
// copiada de reel-olimpia/ferramentas). O jornal só escreve nomes que vieram das fontes; aqui só se corrige grafia, nada é inventado.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
let BASE = null;
export function lerBase() { if (!BASE) { try { BASE = JSON.parse(fs.readFileSync(path.join(AQUI, 'nomes-protegidos.json'), 'utf8')); } catch { BASE = { nomes: [], fatos: [] }; } } return BASE; }
const escapar = (t) => t.replace(/[.*+?^$\x7b}()|[\]\\]/g, '\\$&');
export function corrigirNomes(texto, base = lerBase()) {
  let s = String(texto ?? ''); const correcoes = [];
  const regras = [];
  for (const n of base.nomes || []) for (const e of n.errados || []) regras.push({ errado: e, certo: n.certo });
  for (const f of base.fatos || []) for (const e of f.errados || []) regras.push({ errado: e, certo: f.certo });
  regras.sort((a, b) => b.errado.length - a.errado.length);
  for (const r of regras) {
    const rx = new RegExp('(?<![\\p{L}])' + escapar(r.errado).replace(/['’]/g, "['’]?").replace(/\s+/g, '\\s+') + '(?![\\p{L}])', 'giu');
    s = s.replace(rx, (m) => { if (m !== r.certo) correcoes.push({ de: m, para: r.certo }); return r.certo; });
  }
  return { texto: s, correcoes };
}
