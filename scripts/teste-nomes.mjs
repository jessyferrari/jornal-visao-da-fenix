// node scripts/teste-nomes.mjs : avisos do jornal saem com a grafia certa dos nomes confirmados
import assert from 'node:assert/strict';
import { corrigirNomes } from './nomes.mjs';
import { readFileSync } from 'node:fs';
assert.equal(corrigirNomes('Show no Beerus Bar hoje').texto, "Show no Biru's Bar hoje");
assert.equal(corrigirNomes('ele tocou com os origens do Samba').texto, 'ele tocou com Os Originais do Samba');
assert.equal(corrigirNomes('Anitta no Prêmio Multishow').texto, 'Anitta no Prêmio Multishow', 'texto sem nome errado não muda');
const robo = readFileSync(new URL('./robo.mjs', import.meta.url), 'utf8');
assert.match(robo, /corrigirNomes\(paraPtBr\(m\.title\)\)/, 'título do aviso passa pela conferência');
assert.match(robo, /corrigirNomes\(paraPtBr\(m\.message\)\)/, 'texto do aviso passa pela conferência');
console.log('TUDO OK');
