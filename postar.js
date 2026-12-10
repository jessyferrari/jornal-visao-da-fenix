// 10/12 (Jessyca: "agilidade em tudo, inclusive nas escolhas"): em cada notícia do jornal, um toque escolhe o formato e a produção começa na Mesa.
// O tópico da Mesa fica só neste celular (guardado pela página mesa.html quando ela abre a Mesa por um aviso); nada secreto no código público.
(function () {
  const F = [['carrossel', 'Carrossel'], ['video', 'Reel'], ['videolongo', 'Vídeo'], ['imagem', 'Imagem']];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const url = (link, titulo, f) => 'mesa.html#' + new URLSearchParams({ a: 'agora', l: link || '', t: String(titulo || '').slice(0, 200), ...(f ? { f } : {}) }).toString();
  window.POSTAR = {
    html(link, titulo) {
      if (!/^https?:\/\//.test(link || '')) return '';
      return '<div class="postar-ja"><span>⚡ Postar agora:</span>' + F.map(([f, n]) => '<a href="' + esc(url(link, titulo, f)) + '">' + n + '</a>').join('') + '</div>';
    },
  };
  // todas as listas do jornal (capa, Música, Séries, Esportes, Games, Hoje): cada manchete com link ganha o ⚡ Postar, que abre os 4 formatos no toque
  const manchete = (a) => a.target === '_blank' && /^https?:\/\//.test(a.href) && !a.href.startsWith(location.origin) && (a.textContent || '').trim().length >= 30;
  function marcar(raiz) {
    (raiz.querySelectorAll ? raiz.querySelectorAll('a[target="_blank"]') : []).forEach((a) => {
      if (a.dataset.postar || !manchete(a)) return; a.dataset.postar = '1';
      const bloco = a.closest('div,li,article,section') || a.parentElement; if (!bloco || bloco.querySelector('.postar-ja,.postar-um')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'postar-um'; b.textContent = '⚡ Postar';
      b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); const d = document.createElement('div'); d.innerHTML = window.POSTAR.html(a.href, a.textContent.trim()); b.replaceWith(d.firstChild || d); });
      a.insertAdjacentElement('afterend', b);
    });
  }
  const iniciar = () => { marcar(document); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && marcar(n)))).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  const css = document.createElement('style');
  css.textContent = '.postar-ja{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px}.postar-ja span{font-size:12px;color:#c9b896;margin-right:2px}' +
    '.postar-um{margin-left:8px;padding:3px 10px;border-radius:999px;border:1px solid #d4af37;background:transparent;color:#f2d27a;font-weight:700;font-size:12px;cursor:pointer;vertical-align:middle}' +
    '.postar-ja a{padding:7px 12px;border-radius:999px;background:linear-gradient(180deg,#f2d27a,#d4af37);color:#0d0b08!important;font-weight:700;font-size:13px;text-decoration:none!important}';
  document.head.appendChild(css);
})();
