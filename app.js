(() => {
const BODY = `
<header>
  <div class="kicker">Árbol genealógico <span class="editpill" id="editpill" hidden>Puedes editar</span></div>
  <h1>Familia Ortolá</h1>
  <div class="stats" id="stats"></div>
  <button class="invite" id="invite"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>Invitar a la familia</button>
</header>
<nav class="tabs"><div class="seg" role="tablist">
  <button role="tab" data-v="arbol" aria-selected="true">Árbol</button>
  <button role="tab" data-v="personas" aria-selected="false">Personas</button>
  <button role="tab" data-v="cumples" aria-selected="false">Cumpleaños</button>
  <button role="tab" data-v="anadir" aria-selected="false">Añadir</button>
  <button role="tab" data-v="completo" aria-selected="false">Completo</button>
</div></nav>
<main>
  <section class="view on" id="v-arbol">
    <div class="chips" id="chips"></div>
    <div class="canvas-wrap">
      <div class="canvas" id="canvas"><div class="tree" id="tree"></div></div>
      <div class="zoom">
        <button id="zin" aria-label="Acercar">+</button>
        <button id="zout" aria-label="Alejar">−</button>
        <button id="zfit" aria-label="Ver todo" style="font-size:15px">⤢</button>
      </div>
    </div>
    <div class="legend">
      <span><i class="dot" style="background:#B4532A"></i>Ortolá de sangre</span>
      <span><i class="dot ring"></i>Pareja</span>
      <span>Toca a alguien para ver su ficha</span>
    </div>
  </section>
  <section class="view" id="v-personas">
    <input class="search" id="q" type="search" placeholder="Buscar por nombre…" autocomplete="off">
    <div id="plist"></div>
  </section>
  <section class="view" id="v-cumples"><div id="blist"></div></section>
  <section class="view" id="v-anadir"><div class="form" id="addform"></div></section>
</main>
<div class="scrim" id="scrim"></div>
<div class="sheet" id="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div id="sh"></div></div>
<div class="full" id="full" hidden>
  <div class="fullbar"><div><b>Familia Ortolá</b><span id="fullsub"></span></div>
    <div class="fb"><button id="fz-out" aria-label="Alejar">−</button><button id="fz-in" aria-label="Acercar">+</button><button id="fz-fit" aria-label="Ver entero" style="font-size:14px">⤢</button><button id="fclose" aria-label="Cerrar">✕</button></div></div>
  <div class="fullcanvas" id="fullcanvas"><div class="tree" id="ftree"></div></div>
  <div class="rotate">Gira el móvil para verlo más grande</div>
</div>
<div class="toast" id="toast"></div>
<div class="lock" id="lock"><div class="lockcard">
  <div class="kicker" style="justify-content:center">Árbol genealógico</div>
  <h2>Familia Ortolá</h2>
  <p id="lockmsg">Cargando el árbol…</p>
  <form id="lockform" hidden><input id="lockcode" placeholder="Código familiar" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="btn pri" type="submit">Entrar</button><p class="err" id="lockerr"></p></form>
</div></div>`;
document.getElementById('root').innerHTML = BODY;

// ---------- Datos ----------
let DATA, P, byId;
function load(d) {
  DATA = d; P = d.people; byId = Object.fromEntries(P.map(x => [x.id, x]));
  P.forEach(x => {
    if (x.s && byId[x.s]) { byId[x.s].s = x.id; if (x.sep) byId[x.s].sep = true; }
    else delete x.s;
    if (x.p) x.p = x.p.filter(i => byId[i]);
  });
}
load({ v: 2, people: [] });

const BR = { ramon:{c:'#B4532A',l:'Ramón'}, jc:{c:'#5E7A3A',l:'Juan Carlos'}, jg:{c:'#2F6C8F',l:'José Gabriel'}, javier:{c:'#8A4D76',l:'Javier'} };
const ROOT = 'abuelo', ROOTC = '#8C8172';
let ART = null, CAN = false;

// ---------- Utilidades ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MES3 = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const TODAY = (() => { const d = new Date(); d.setHours(0,0,0,0); return d; })();
const validDate = b => typeof b === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b);
const parseD = b => { const [y,m,d] = b.split('-').map(Number); return new Date(y, m-1, d); };
const fmt = b => validDate(b) ? b.split('-').reverse().join('/') : '';
const fmtLong = b => { const d = parseD(b); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const full = x => `${x.n} ${x.a}`.trim();
const isBlood = x => !!x.root || !!(x.p && x.p.length);
const photo = x => (typeof x.f === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.f)) ? x.f : null;

function ageTxt(b) {
  if (!validDate(b)) return '';
  const d = parseD(b);
  const days = Math.round((TODAY - d) / 864e5);
  if (days < 0) return '';
  if (days < 31) return days === 1 ? '1 día' : `${days} días`;
  let m = (TODAY.getFullYear() - d.getFullYear()) * 12 + TODAY.getMonth() - d.getMonth();
  if (TODAY.getDate() < d.getDate()) m--;
  if (m < 12) return m === 1 ? '1 mes' : `${m} meses`;
  return `${Math.floor(m / 12)} años`;
}
function nextBday(b) {
  const d = parseD(b);
  let n = new Date(TODAY.getFullYear(), d.getMonth(), d.getDate());
  if (n < TODAY) n = new Date(TODAY.getFullYear() + 1, d.getMonth(), d.getDate());
  return { date: n, days: Math.round((n - TODAY) / 864e5), turns: n.getFullYear() - d.getFullYear() };
}
const whenTxt = d => d === 0 ? '¡Hoy!' : d === 1 ? 'Mañana' : `En ${d} días`;
const byBirth = (a, b) => (validDate(a.b) ? a.b : '9999').localeCompare(validDate(b.b) ? b.b : '9999');
const parentsOf = x => (x.p || []).map(i => byId[i]).filter(Boolean);
const childrenOf = ids => P.filter(c => (c.p || []).some(i => ids.includes(i))).sort(byBirth);
const unitIds = x => x.s ? [x.id, x.s] : [x.id];
const siblingsOf = x => (!x.p || !x.p.length) ? [] : P.filter(c => c.id !== x.id && c.p && c.p.some(i => x.p.includes(i))).sort(byBirth);
function branchOf(x) {
  let cur = x;
  if (!isBlood(cur) && cur.s && byId[cur.s]) cur = byId[cur.s];
  const seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    if (BR[cur.id]) return cur.id;
    cur = parentsOf(cur).find(p => isBlood(p) && !p.root) || null;
  }
  return null;
}
const colorOf = x => { const b = branchOf(x); return b ? BR[b].c : ROOTC; };
const initials = x => ((x.n || '?')[0] + ((x.a || '').replace(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ]+/, '')[0] || '')).toUpperCase();
const avatar = (x, cls = '') => { const f = photo(x); return `<span class="av${f ? ' has' : ''} ${cls}">${f ? `<img src="${esc(f)}" alt="">` : esc(initials(x))}</span>`; };
function depth(x, seen = new Set()) {
  if (x.root) return 0;
  if (seen.has(x.id)) return null; seen.add(x.id);
  const ds = parentsOf(x).filter(isBlood).map(p => depth(p, seen)).filter(v => v !== null);
  return ds.length ? 1 + Math.max(...ds) : null;
}
const relKind = x => x.rk || (x.s && byId[x.s] && byId[x.s].rk) || 'casados';
const spouseWord = x => relKind(x) === 'pareja' ? 'Pareja' : (x.g === 'f' ? 'Mujer' : 'Marido');
const nameList = arr => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1];
function relTxt(x) {
  const ps = parentsOf(x);
  if (ps.length) return `${x.g === 'f' ? 'Hija' : 'Hijo'} de ${nameList(ps.map(p => p.n))}`;
  if (x.root) return x.g === 'f' ? 'Abuela' : 'Abuelo';
  if (x.s && byId[x.s]) {
    if (x.sep) { const k = childrenOf(unitIds(x)); if (k.length) return `${x.g === 'f' ? 'Madre' : 'Padre'} de ${nameList(k.map(c => c.n))}`; return `Expareja de ${byId[x.s].n}`; }
    if (relKind(x) === 'none') { const k = childrenOf(unitIds(x)); return k.length ? `${x.g === 'f' ? 'Madre' : 'Padre'} de ${nameList(k.map(c => c.n))}` : ''; }
    return `${spouseWord(x)} de ${byId[x.s].n} ${byId[x.s].a.split(' ')[0]}`;
  }
  return '';
}

// ---------- Cabecera ----------
function renderStats() {
  const c = [0, 0, 0, 0, 0];
  P.forEach(x => { const d = depth(x); if (d !== null && d < 5) c[d]++; });
  const tiles = [[P.length, 'Familiares'], [c[1], 'Hijos'], [c[2], 'Nietos'], [c[3], 'Bisnietos']];
  if (c[4]) tiles.push([c[4], 'Tataranietos']);
  $('#stats').style.gridTemplateColumns = `repeat(${tiles.length},1fr)`;
  $('#stats').innerHTML = tiles.map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
}

// ---------- Árbol ----------
let branch = 'all', Z = 1;
function personBtn(x) {
  const cls = ['person', isBlood(x) ? '' : 'inlaw'].join(' ');
  const date = validDate(x.b) ? `${fmt(x.b)} · ${ageTxt(x.b)}` : 'Fecha por completar';
  return `<button class="${cls}" data-id="${esc(x.id)}">${avatar(x)}<span class="tx"><div class="nm">${esc(x.n)}</div><div class="sn">${esc(x.a)}</div><div class="dt">${esc(date)}</div></span></button>`;
}
function subtree(x, seen = new Set()) {
  if (seen.has(x.id)) return ''; seen.add(x.id);
  const sp = x.s ? byId[x.s] : null;
  const kids = childrenOf(unitIds(x)).filter(k => !seen.has(k.id));
  return `<li><div class="unit" style="--c:${colorOf(x)}">${personBtn(x)}${sp ? (x.sep ? '<div class="sepl">Separados</div>' : '') + personBtn(sp) : ''}</div>${kids.length ? `<ul>${kids.map(k => subtree(k, seen)).join('')}</ul>` : ''}</li>`;
}
function renderChips() {
  const items = [['all', 'Toda la familia', ROOTC], ...Object.entries(BR).filter(([k]) => byId[k]).map(([k, v]) => [k, 'Rama ' + v.l, v.c])];
  $('#chips').innerHTML = items.map(([k, l, c]) => `<button class="chip" style="--c:${c}" data-b="${k}" aria-pressed="${k === branch}"><i></i>${esc(l)}</button>`).join('');
}
function renderTree() {
  if (branch !== 'all' && !byId[branch]) branch = 'all';
  const root = branch === 'all' ? byId[ROOT] : byId[branch];
  if (!root) { $('#tree').innerHTML = ''; renderChips(); return; }
  const ab = byId[ROOT], aa = ab && ab.s ? byId[ab.s] : null;
  const note = branch === 'all' ? '' : `<div class="focusnote">${byId[branch].g === 'f' ? 'Hija' : 'Hijo'} de ${esc(ab ? ab.n : '')}${aa ? ' y ' + esc(aa.n) : ''} · <button data-b="all">ver toda la familia</button></div>`;
  $('#tree').innerHTML = note + `<ul>${subtree(root)}</ul>`;
  renderChips();
}
function setZoom(z) { Z = Math.max(.2, Math.min(1.6, z)); $('#tree').style.setProperty('--z', Z); }
function fit() {
  setZoom(1);
  const w = $('#tree').scrollWidth, cw = $('#canvas').clientWidth;
  if (!cw) return;
  setZoom(Math.max(cw < 600 ? .72 : .4, Math.min(1, (cw - 8) / w)));
  const c = $('#canvas'); c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; c.scrollTop = 0;
}
function setBranch(b) { branch = b; renderTree(); requestAnimationFrame(fit); }
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) setBranch(b.dataset.b); });
$('#tree').addEventListener('click', e => {
  const b = e.target.closest('[data-b]'); if (b) return setBranch(b.dataset.b);
  const p = e.target.closest('[data-id]'); if (p) openSheet(p.dataset.id);
});
$('#zin').onclick = () => setZoom(Z * 1.2);
$('#zout').onclick = () => setZoom(Z / 1.2);
$('#zfit').onclick = fit;

// ---------- Personas ----------
function dfsOrder(x, out = [], seen = new Set()) {
  if (!x || seen.has(x.id)) return out; seen.add(x.id);
  out.push(x); if (x.s && !seen.has(x.s)) { seen.add(x.s); out.push(byId[x.s]); }
  childrenOf(unitIds(x)).forEach(c => dfsOrder(c, out, seen));
  return out;
}
function row(x, right, left) {
  return `<button class="row${isBlood(x) ? '' : ' inlaw'}" data-id="${esc(x.id)}" style="--c:${colorOf(x)}">${left || avatar(x)}<span class="meta"><div class="n">${esc(full(x))}</div><div class="rel">${esc(relTxt(x))}</div></span><span class="age">${right ?? esc(ageTxt(x.b))}</span></button>`;
}
function renderPersonas() {
  const q = norm($('#q').value.trim());
  const groups = [['Abuelos', ROOTC, [byId.abuelo, byId.abuela].filter(Boolean)], ...Object.entries(BR).filter(([k]) => byId[k]).map(([k, v]) => ['Rama ' + v.l, v.c, dfsOrder(byId[k])])];
  const listed = new Set(groups.flatMap(g => g[2].map(x => x.id)));
  const rest = P.filter(x => !listed.has(x.id));
  if (rest.length) groups.push(['Otros', ROOTC, rest]);
  let html = '', any = false;
  for (const [t, c, list] of groups) {
    const l = q ? list.filter(x => norm(full(x)).includes(q)) : list;
    if (!l.length) continue; any = true;
    html += `<div class="group"><h3 style="--c:${c}"><i></i>${esc(t)} <small>${l.length}</small></h3>${l.map(x => row(x)).join('')}</div>`;
  }
  $('#plist').innerHTML = any ? html : `<div class="empty">Nadie con ese nombre todavía.</div>`;
}
$('#q').addEventListener('input', renderPersonas);
$('#plist').addEventListener('click', e => { const p = e.target.closest('[data-id]'); if (p) openSheet(p.dataset.id); });

// ---------- Cumpleaños ----------
function renderCumples() {
  const list = P.filter(x => validDate(x.b)).map(x => ({ x, ...nextBday(x.b) })).sort((a, b) => a.days - b.days);
  const f = list[0];
  let html = '';
  if (f) {
    const same = list.filter(i => i.days === f.days);
    html += `<div class="next"><div class="k">Próximo cumpleaños</div><div class="b">${same.map(i => esc(full(i.x))).join(' y ')}</div><div class="s">${whenTxt(f.days)} · ${f.date.getDate()} de ${MESES[f.date.getMonth()]} · cumple ${f.turns}</div></div>`;
  }
  html += list.map(i => {
    const cal = `<span class="cal"><b>${i.date.getDate()}</b><span>${MES3[i.date.getMonth()]}</span></span>`;
    const right = `<span class="${i.days <= 14 ? 'soon' : ''}">${i.days === 0 ? '¡Hoy!' : i.days === 1 ? 'Mañana' : i.days + ' días'}</span><br><span style="font-weight:500">cumple ${i.turns}</span>`;
    return row(i.x, right, cal);
  }).join('');
  const missing = P.filter(x => !validDate(x.b));
  if (missing.length) html += `<p class="hint" style="margin-top:14px">Sin fecha todavía: ${missing.map(x => esc(full(x))).join(', ')}.</p>`;
  $('#blist').innerHTML = html;
}
$('#blist').addEventListener('click', e => { const p = e.target.closest('[data-id]'); if (p) openSheet(p.dataset.id); });

// ---------- Ficha ----------
let current = null;
function openSheet(id) {
  const x = byId[id]; if (!x) return;
  current = id;
  const br = branchOf(x), c = colorOf(x);
  const lk = arr => `<div class="links">${arr.map(p => `<button class="lk" data-id="${esc(p.id)}">${esc(full(p))}</button>`).join('')}</div>`;
  const facts = [];
  if (validDate(x.b)) {
    const nb = nextBday(x.b);
    facts.push(['Nacimiento', `${fmtLong(x.b)} · ${ageTxt(x.b)}`]);
    facts.push(['Próximo cumpleaños', `${whenTxt(nb.days)} · cumple ${nb.turns}`]);
  } else facts.push(['Nacimiento', '<span style="color:var(--muted)">Por completar</span>']);
  const ps = parentsOf(x), sp = x.s ? [byId[x.s]] : [], kids = childrenOf(unitIds(x)), sibs = siblingsOf(x);
  if (ps.length) facts.push(['Padres', lk(ps)]);
  if (sp.length && relKind(x) !== 'none') facts.push([spouseWord(sp[0]), lk(sp)]);
  if (kids.length) facts.push([kids.length === 1 ? (kids[0].g === 'f' ? 'Hija' : 'Hijo') : 'Hijos', lk(kids)]);
  if (sibs.length) facts.push(['Hermanos', lk(sibs)]);
  const role = x.root ? (x.g === 'f' ? 'Abuela' : 'Abuelo') : (br ? 'Rama ' + BR[br].l : '');
  $('#sh').innerHTML = `<div class="sh-top ${isBlood(x) ? '' : 'inlaw'}" style="--c:${c}">${avatar(x)}<div><div class="sh-name">${esc(full(x))}</div><div class="badge" style="--c:${c}"><i></i>${esc(role)}${isBlood(x) || x.root || !x.s || relKind(x) === 'none' ? '' : ' · ' + spouseWord(x).toLowerCase()}</div></div></div>
  <div class="facts">${facts.map(([l, v]) => `<div class="fact"><div class="l">${l}</div><div>${v}</div></div>`).join('')}</div>
  ${CAN ? `<button class="btn pri" data-edit="1">Editar datos y foto</button><button class="btn sec" data-show="1">Ver en el árbol</button>`
        : `<button class="btn pri" data-show="1">Ver en el árbol</button><button class="btn sec" data-fix="1">Sugerir un cambio</button>`}`;
  openShell();
}
function openShell() { $('#scrim').classList.add('open'); $('#sheet').classList.add('open'); $('#sheet').scrollTop = 0; }
function closeSheet() { $('#scrim').classList.remove('open'); $('#sheet').classList.remove('open'); pendingPhoto = undefined; }
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('#sheet').classList.contains('open')) closeSheet(); else if (fullOpen()) closeFull(); });
$('#sh').addEventListener('click', e => {
  const l = e.target.closest('.lk'); if (l) return openSheet(l.dataset.id);
  if (e.target.closest('[data-edit]')) return openEdit(current);
  if (e.target.closest('[data-back]')) return openSheet(current);
  if (e.target.closest('[data-show]')) {
    const x = byId[current]; closeSheet(); if (fullOpen()) closeFull(); setView('arbol');
    const b = branchOf(x) || 'all'; if (b !== branch) { branch = b; renderTree(); }
    requestAnimationFrame(() => { fit(); const el = $(`#tree [data-id="${CSS.escape(x.id)}"]`); if (el) { setZoom(Math.max(Z, .8)); el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); el.classList.remove('hl'); void el.offsetWidth; el.classList.add('hl'); } });
    return;
  }
  if (e.target.closest('[data-fix]')) { const id = current; closeSheet(); setView('anadir'); $('#f-tipo').value = 'corr'; $('#f-cp').value = id; updateSuggest(); }
});

// ---------- Fotos ----------
let pendingPhoto; // undefined = sin cambios, null = quitar, string = nueva
function resizePhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h), out = Math.min(360, s);
      const c = document.createElement('canvas'); c.width = c.height = out;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, (w - s) / 2, h > w ? (h - s) * 0.25 : 0, s, s, 0, 0, out, out);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    img.src = url;
  });
}
async function pickPhoto(input, previewSel, x) {
  const file = input.files && input.files[0]; if (!file) return;
  try {
    pendingPhoto = await resizePhoto(file);
    $(previewSel).outerHTML = avatar({ ...x, f: pendingPhoto }, previewSel.slice(1));
  } catch { toast('No se pudo leer esa imagen. Prueba con otra.'); }
}

// ---------- Editar ----------
function openEdit(id) {
  const x = byId[id]; if (!x || !CAN) return;
  pendingPhoto = undefined;
  const hasKids = childrenOf([x.id]).length > 0;
  const canDel = !x.root && !hasKids && !BR[x.id];
  $('#sh').innerHTML = `<form id="ef" class="facts" style="margin-top:0;gap:14px">
    <div class="sh-name">Editar a ${esc(x.n)}</div>
    <div class="phedit" style="--c:${colorOf(x)}">${avatar(x, 'eav')}<div class="pb">
      <label class="btn sec filebtn">${photo(x) ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/*" id="e-file"></label>
      ${photo(x) ? '<button type="button" class="btn danger" id="e-rmf">Quitar foto</button>' : ''}
    </div></div>
    <div class="two"><label>Nombre<input id="e-n" required value="${esc(x.n)}"></label><label>Apellidos<input id="e-a" value="${esc(x.a)}"></label></div>
    <div class="two"><label>Nacimiento<input type="date" id="e-b" value="${validDate(x.b) ? x.b : ''}"></label>
      <label>Sexo<select id="e-g"><option value="f"${x.g === 'f' ? ' selected' : ''}>Mujer</option><option value="m"${x.g !== 'f' ? ' selected' : ''}>Hombre</option></select></label></div>
    ${x.s && byId[x.s] ? `<label>Relación con ${esc(byId[x.s].n)}<select id="e-rk"><option value="casados"${relKind(x) === 'casados' ? ' selected' : ''}>Casados (marido y mujer)</option><option value="pareja"${relKind(x) === 'pareja' ? ' selected' : ''}>Pareja</option><option value="none"${relKind(x) === 'none' ? ' selected' : ''}>No mostrar</option></select></label>` : ''}
    <div class="btnrow"><button type="button" class="btn sec" data-back="1">Cancelar</button><button type="submit" class="btn pri">Guardar</button></div>
    ${canDel ? '<button type="button" class="btn danger" id="e-del">Eliminar a esta persona</button>' : ''}
  </form>`;
  $('#e-file').onchange = e => pickPhoto(e.target, '.eav', x);
  if ($('#e-rmf')) $('#e-rmf').onclick = () => { pendingPhoto = null; $('.eav').outerHTML = avatar({ ...x, f: null }, 'eav'); $('#e-rmf').remove(); };
  if ($('#e-del')) {
    let armed = false;
    $('#e-del').onclick = ev => {
      if (!armed) { armed = true; ev.target.textContent = 'Toca otra vez para eliminar'; return; }
      save(d => {
        d.people = d.people.filter(p => p.id !== id);
        d.people.forEach(p => { if (p.s === id) { delete p.s; delete p.sep; } if (p.p) p.p = p.p.filter(i => i !== id); });
      }, `${x.n} eliminado del árbol`, null);
    };
  }
  $('#ef').onsubmit = ev => {
    ev.preventDefault();
    const n = $('#e-n').value.trim(); if (!n) return toast('Falta el nombre');
    const a = $('#e-a').value.trim(), b = $('#e-b').value, g = $('#e-g').value, f = pendingPhoto, rk = $('#e-rk') ? $('#e-rk').value : null;
    save(d => {
      const p = d.people.find(p => p.id === id); if (!p) return;
      p.n = n; p.a = a; p.g = g;
      if (validDate(b)) p.b = b; else delete p.b;
      if (f === null) delete p.f; else if (typeof f === 'string') p.f = f;
      if (rk && p.s) { const q = d.people.find(o => o.id === p.s); [p, q].forEach(o => { if (!o) return; if (rk === 'casados') delete o.rk; else o.rk = rk; }); }
    }, 'Cambios guardados', id);
  };
  openShell();
}

// ---------- Guardar (Supabase) ----------
let saving = false;
async function save(mutate, okMsg, reopen) {
  if (saving || !CODE) return;
  const before = DATA.people;
  const d = JSON.parse(JSON.stringify(DATA)); mutate(d);
  const prev = new Map(before.map(p => [p.id, JSON.stringify(p)]));
  const ups = d.people.filter(p => prev.get(p.id) !== JSON.stringify(p));
  const keep = new Set(d.people.map(p => p.id));
  const dels = before.filter(p => !keep.has(p.id)).map(p => p.id);
  if (!ups.length && !dels.length) { closeSheet(); return; }
  saving = true; toast('Guardando…', 60000);
  try {
    await rpc('arbol_cambiar', { p_codigo: CODE, p_upsert: ups, p_borrar: dels });
    load(d); closeSheet(); renderAll(); toast(okMsg);
    if (reopen && byId[reopen]) openSheet(reopen);
  } catch (err) {
    if (err.message === 'codigo') { forgetCode(); showLock('El código familiar ha cambiado. Escribe el nuevo.'); }
    else toast('No se pudo guardar. Revisa la conexión e inténtalo otra vez.');
  } finally { saving = false; }
}

// ---------- Añadir ----------
function optionList(filter = () => true) {
  return [...P].filter(filter).sort((a, b) => norm(full(a)).localeCompare(norm(full(b)))).map(x => `<option value="${esc(x.id)}">${esc(full(x))}</option>`).join('');
}
function renderAdd() {
  if (CAN) {
    $('#addform').innerHTML = `<p>Añade a un familiar nuevo. Se guarda en el árbol para todos.</p>
      <div class="phedit" style="--c:${ROOTC}"><span class="av aav">+</span><div class="pb"><label class="btn sec filebtn">Subir foto (opcional)<input type="file" accept="image/*" id="a-file"></label></div></div>
      <div class="two"><label>Nombre<input id="a-n" placeholder="Ej. Lucía"></label><label>Apellidos<input id="a-a" placeholder="Ej. Ortolá García"></label></div>
      <div class="two"><label>Nacimiento<input id="a-b" type="date"></label><label>Sexo<select id="a-g"><option value="f">Mujer</option><option value="m">Hombre</option></select></label></div>
      <div class="two"><label>Relación<select id="a-rel"><option value="hijo">Hijo/a de</option><option value="pareja">Pareja de</option></select></label><label>Persona<select id="a-p"></select></label></div>
      <button class="btn pri" id="a-save">Añadir al árbol</button>`;
    const fillP = () => { $('#a-p').innerHTML = $('#a-rel').value === 'pareja' ? optionList(x => !x.s) : optionList(); };
    fillP(); $('#a-rel').onchange = fillP;
    pendingPhoto = undefined;
    $('#a-file').onchange = e => pickPhoto(e.target, '.aav', { n: $('#a-n').value || '+', a: $('#a-a').value });
    $('#a-save').onclick = () => {
      const n = $('#a-n').value.trim(); if (!n) return toast('Falta el nombre');
      const rel = $('#a-rel').value, to = byId[$('#a-p').value]; if (!to) return toast('Elige a la persona');
      const nx = { id: 'p' + Date.now().toString(36), n, a: $('#a-a').value.trim(), g: $('#a-g').value };
      const b = $('#a-b').value; if (validDate(b)) nx.b = b;
      if (typeof pendingPhoto === 'string') nx.f = pendingPhoto;
      if (rel === 'hijo') nx.p = unitIds(to); else nx.s = to.id;
      save(d => { d.people.push(nx); if (rel === 'pareja') { const t = d.people.find(p => p.id === to.id); if (t) t.s = nx.id; } }, `${n} añadido al árbol`, nx.id);
    };
    return;
  }
  $('#addform').innerHTML = `<p>¿Falta alguien o hay un dato mal? Rellénalo y mándalo por WhatsApp a quien lleva el árbol.</p>
    <label>¿Qué quieres hacer?<select id="f-tipo"><option value="nuevo">Añadir a un familiar</option><option value="corr">Corregir un dato</option></select></label>
    <div id="f-nuevo" style="display:grid;gap:14px">
      <div class="two"><label>Nombre<input id="f-n" placeholder="Ej. Lucía"></label><label>Apellidos<input id="f-a" placeholder="Ej. Ortolá García"></label></div>
      <label>Fecha de nacimiento<input id="f-b" type="date"></label>
      <div class="two"><label>Relación<select id="f-rel"><option value="hijo">Hijo/a de</option><option value="pareja">Pareja de</option></select></label><label>Persona<select id="f-p">${optionList()}</select></label></div>
    </div>
    <div id="f-corr" style="display:none;gap:14px"><label>¿Sobre quién?<select id="f-cp">${optionList()}</select></label></div>
    <label>Notas <span style="font-weight:400;color:var(--muted)">(opcional)</span><textarea id="f-notas" placeholder="Cualquier detalle útil"></textarea></label>
    <div class="preview" id="f-prev"></div>
    <div class="actions"><button class="btn sec" id="f-copy">Copiar texto</button><a class="btn wa" id="f-wa" href="#" target="_blank" rel="noopener">WhatsApp</a></div>`;
  $('#addform').oninput = updateSuggest; $('#addform').onchange = updateSuggest;
  $('#f-copy').onclick = async () => { try { await navigator.clipboard.writeText(suggestText()); toast('Texto copiado'); } catch { toast('No se pudo copiar: selecciónalo a mano'); } };
  updateSuggest();
}
function suggestText() {
  const notas = $('#f-notas').value.trim();
  if ($('#f-tipo').value === 'corr') {
    const x = byId[$('#f-cp').value];
    return `🌳 Árbol Ortolá — corrección\nSobre: ${x ? full(x) : '…'}\nCambio: ${notas || '(escribe aquí qué hay que corregir)'}`;
  }
  const n = $('#f-n').value.trim(), a = $('#f-a').value.trim(), b = $('#f-b').value;
  const rel = { hijo: 'Hijo/a de', pareja: 'Pareja de' }[$('#f-rel').value];
  const x = byId[$('#f-p').value];
  let t = `🌳 Árbol Ortolá — nuevo familiar\nNombre: ${[n, a].filter(Boolean).join(' ') || '…'}\nNacimiento: ${b ? fmt(b) : '…'}\n${rel}: ${x ? full(x) : '…'}`;
  if (notas) t += `\nNotas: ${notas}`;
  return t;
}
function updateSuggest() {
  if (CAN || !$('#f-tipo')) return;
  const corr = $('#f-tipo').value === 'corr';
  $('#f-nuevo').style.display = corr ? 'none' : 'grid';
  $('#f-corr').style.display = corr ? 'grid' : 'none';
  const t = suggestText();
  $('#f-prev').textContent = t;
  $('#f-wa').href = 'https://wa.me/?text=' + encodeURIComponent(t);
}
let toastT;
function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }

// ---------- Pestañas ----------
// ---------- Árbol completo ----------
let FZ = 1;
const fullOpen = () => !$('#full').hidden;
function setFZ(z) { FZ = Math.max(.08, Math.min(2, z)); $('#ftree').style.setProperty('--z', FZ); }
function renderFull() { if (byId[ROOT]) $('#ftree').innerHTML = `<ul>${subtree(byId[ROOT])}</ul>`; $('#fullsub').textContent = `${P.length} familiares`; }
function fitFull() {
  const c = $('#fullcanvas'), t = $('#ftree');
  setFZ(1);
  const w = t.scrollWidth, h = t.scrollHeight;
  if (!w || !h || !c.clientWidth) return;
  setFZ(Math.min(c.clientWidth / w, c.clientHeight / h, 1.2));
  c.scrollLeft = 0; c.scrollTop = 0;
}
function openFull() {
  renderFull(); $('#full').hidden = false;
  try { const el = document.documentElement; if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch {}
  requestAnimationFrame(fitFull); setTimeout(fitFull, 350);
}
function closeFull() {
  $('#full').hidden = true;
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch {}
}
$('#fclose').onclick = closeFull;
$('#fz-in').onclick = () => setFZ(FZ * 1.25);
$('#fz-out').onclick = () => setFZ(FZ / 1.25);
$('#fz-fit').onclick = fitFull;
$('#ftree').addEventListener('click', e => { const p = e.target.closest('[data-id]'); if (p) openSheet(p.dataset.id); });
document.addEventListener('fullscreenchange', () => { if (fullOpen()) setTimeout(fitFull, 120); });
window.addEventListener('resize', () => { if (fullOpen()) fitFull(); });

let view = 'arbol';
function setView(v) {
  view = v;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v));
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  if (v === 'personas') renderPersonas();
  if (v === 'cumples') renderCumples();
  if (v === 'anadir') renderAdd();
  if (v === 'arbol') requestAnimationFrame(fit);
}
document.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v === 'completo') openFull(); else setView(b.dataset.v); });

function renderAll() {
  $('#editpill').hidden = true;
  renderStats(); renderTree();
  if (view === 'personas') renderPersonas();
  if (view === 'cumples') renderCumples();
  if (view === 'anadir') renderAdd();
  if (view === 'arbol') requestAnimationFrame(fit);
  if (fullOpen()) { renderFull(); requestAnimationFrame(fitFull); }
}
renderAll();
window.addEventListener('resize', () => { if (view === 'arbol') fit(); });

// ---------- Conexión con Supabase ----------
const CFG = window.ARBOL_CONFIG || {};
let CODE = null;
async function rpc(fn, body) {
  const headers = { 'Content-Type': 'application/json', apikey: CFG.key };
  if (!/^sb_/.test(CFG.key || '')) headers.Authorization = 'Bearer ' + CFG.key;
  const r = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) { const m = (j && (j.message || j.hint)) || ('HTTP ' + r.status); throw new Error(/codigo_incorrecto/i.test(m) ? 'codigo' : m); }
  return j;
}
function forgetCode() { CODE = null; try { localStorage.removeItem('arbolCodigo'); } catch {} }
function showLock(err, msg) {
  $('#lock').hidden = false;
  $('#lockmsg').textContent = msg || 'Escribe el código familiar para entrar. Te lo habrá pasado quien te invitó.';
  $('#lockform').hidden = false; $('#lockerr').textContent = err || '';
  setTimeout(() => { try { $('#lockcode').focus(); } catch {} }, 50);
}
function hideLock() { $('#lock').hidden = true; }
let loadedOnce = false;
async function fetchTree(silent) {
  if (!CODE) return showLock();
  if (!silent && !loadedOnce) { $('#lock').hidden = false; $('#lockform').hidden = true; $('#lockmsg').textContent = 'Cargando el árbol…'; }
  try {
    const rows = await rpc('arbol_leer', { p_codigo: CODE });
    load({ v: 2, people: Array.isArray(rows) ? rows : [] });
    CAN = true; loadedOnce = true; hideLock(); renderAll();
    if (pendingOpen && byId[pendingOpen]) { openSheet(pendingOpen); pendingOpen = null; }
  } catch (err) {
    if (err.message === 'codigo') { forgetCode(); showLock(loadedOnce ? 'El código familiar ha cambiado.' : 'Ese código no es correcto.'); }
    else if (!silent) showLock(null, 'No se pudo conectar con el árbol. Revisa la conexión y vuelve a intentarlo.');
  }
}
$('#lockform').addEventListener('submit', e => {
  e.preventDefault();
  const c = $('#lockcode').value.trim(); if (!c) return;
  CODE = c; try { localStorage.setItem('arbolCodigo', c); } catch {}
  fetchTree();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && CODE && loadedOnce && !saving && !$('#sheet').classList.contains('open')) fetchTree(true);
});
$('#invite').onclick = async () => {
  const link = location.origin + location.pathname + '#c=' + encodeURIComponent(CODE || '');
  const text = 'Estamos haciendo el árbol genealógico de la familia Ortolá. Entra, busca tu ficha y completa tus datos y tu foto:';
  try { if (navigator.share) { await navigator.share({ title: 'Familia Ortolá', text, url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + link), '_blank');
};
let pendingOpen = null;
(() => {
  const m = /^#c=(.+)$/.exec(location.hash || '');
  if (m) { CODE = decodeURIComponent(m[1]); try { localStorage.setItem('arbolCodigo', CODE); } catch {} try { history.replaceState(null, '', location.pathname); } catch {} }
  if (!CODE) { try { CODE = localStorage.getItem('arbolCodigo'); } catch {} }
  const hp = /^#p-([A-Za-z0-9]+)$/.exec(location.hash || ''); if (hp) pendingOpen = hp[1];
  if (!CFG.url || !CFG.key) return showLock(null, 'Falta configurar la conexión con la base de datos.');
  fetchTree();
})();
})();
