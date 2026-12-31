/* App de Mantenimiento · Grupo MP */
(() => {
const API = (new URLSearchParams(location.search).get('api')) || localStorage.getItem('mp_api') || (window.MP_CONFIG && window.MP_CONFIG.api) || 'https://script.google.com/macros/s/AKfycbyXbZMawO4I1aMrxl_ByJW3HcaNV32NXnTyVOHFXkvaEvsRcTr6cdaz2qr9sET6RAn6/exec';
if (new URLSearchParams(location.search).get('api')) localStorage.setItem('mp_api', API);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ld = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '');
const pad2 = n => String(n).padStart(2, '0');
const fmt = t => { if (!t) return '—'; const d = new Date(t); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtD = t => { if (!t) return '—'; const d = new Date(t); return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const ago = t => { const m = (Date.now() - t) / 60000; return m < 60 ? Math.max(1, Math.round(m)) + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
const isoDay = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const FICO = {
  'Fuga de fluidos': '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  'Ruido anormal': '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  'Frenos': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M6.5 6.5a8 8 0 0 0 0 11"/>',
  'Motor': '<path d="M3 10h2V8h4V6h5v2h3l2 3h2v5h-2v2H8l-2-2H3z"/>',
  'Hidráulico': '<path d="M3 8h10v8H3z"/><path d="M13 12h7M20 8v8"/>',
  'Cubiertas': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
  'Eléctrico/electrónico': '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  'Neumático (aire)': '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h14a3 3 0 1 1-3 3M3 16h6"/>',
  'Mecánica': '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  'Falla múltiple': '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  'Otro': '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const FALLAS = ['Fuga de fluidos', 'Ruido anormal', 'Frenos', 'Motor', 'Hidráulico', 'Cubiertas', 'Eléctrico/electrónico', 'Neumático (aire)', 'Mecánica', 'Falla múltiple', 'Otro'];
const CRIT = {A: 'A · parado o seguridad', B: 'B · funciona con falla', C: 'C · mejora o detalle'};
const DEC = ['Taller propio', 'Taller Cevil', 'Proveedor externo', 'Esperar repuesto', 'Hacer en el próximo service', 'Descartar'];
const TABS = {
  rep: [['inicio', 'Inicio'], ['mios', 'Mis avisos']],
  mec: [['inicio', 'Inicio'], ['misot', 'Mis OT'], ['tareas', 'Tareas'], ['hechas', 'Terminadas']],
  ges: [['inicio', 'Inicio'], ['bandeja', 'Bandeja'], ['hist', 'Historial'], ['tablero', 'Tablero']],
  ver: [['inicio', 'Inicio'], ['mios', 'Mis avisos'], ['bandeja', 'Gestión'], ['hist', 'Historial'], ['tablero', 'Tablero']]
};
const EST_TXT = {'NUEVO': 'Recibido, esperando OT', 'OT ABIERTA': 'En reparación', 'EN REVISIÓN': 'Terminado, en revisión', 'CERRADA': 'Resuelto', 'DESCARTADO': 'Descartado'};

const blank = () => ({eq: null, qr: false, falla: '', parado: '', txt: '', fotos: [], lec: ''});
const blankCk = () => ({eq: null, qr: false, km: '', flu: ['', '', ''], est: ['', '', ''], test: '', obs: ''});
const CK_FLU = ['Aceite de motor', 'Refrigerante', 'Líquido de frenos'], CK_FLU_O = ['OK', 'Bajo (repuse)', 'Bajo (no repuse)'];
const CK_EST = ['Cubiertas', 'Luces', 'Carrocería'], CK_EST_O = ['Bien', 'Con observación'];
const SUB = ['nuevo', 'control', 'ficha'];
const svg = p => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TABICO = {
  hist: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
  inicio: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  bandeja: svg('<path d="M4 13h4l2 3h4l2-3h4"/><path d="M4 13l2-8h12l2 8v6H4z"/>'),
  tablero: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  misot: svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  hechas: svg('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  tareas: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>'),
  mios: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>')
};
const vacio = (ico, t, sub) => `<div class="empty"><div class="eico">${svg(ico)}</div><b>${t}</b>${sub ? `<p>${sub}</p>` : ''}</div>`;
const OKANIM = '<svg class="okanim" width="64" height="64" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none"/><path fill="none" d="M15 27l7 7 15-15"/></svg>';   // pantallas que se abren desde Inicio
const lunes = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const fmtDia = t => { const d = new Date(t); return DIAS[d.getDay()] + ' ' + pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1); };
const nf = n => Number(n).toLocaleString('es-AR', {maximumFractionDigits: 1});
const unidad = e => e && e.med === 'Km' ? 'km' : 'hs';
const lecLabel = e => e && e.med === 'Km' ? 'Kilometraje actual (km)' : 'Horómetro actual (hs)';
const lecHint = e => e && e.lec ? `<div class="note" style="margin-top:4px">Último en la planilla: ${nf(e.lec)} ${unidad(e)}${e.lecF ? ' · ' + fmtD(e.lecF) : ''}</div>` : '';
const S = {
  ses: ld('mp_ses', null), data: ld('mp_data', {equipos: [], mecanicos: [], avisos: []}), usuarios: ld('mp_usu', []),
  cola: [], tab: '', sel: null, filter: 'NUEVO', draft: blank(), q: '', recent: ld('mp_recent', null),
  pin: '', lu: ld('mp_lastuser', ''), online: navigator.onLine, msg: '', busy: false, cierre: {fotos: []}, pendEq: null, ck: blankCk(), timers: ld('mp_timers', {}), tarea: ld('mp_tarea', null), tform: null, seen: ld('mp_seen', {}), otf: 'todas', ficha: null
};

/* ---------- cola sin señal (IndexedDB) ---------- */
let dbp;
const db = () => dbp || (dbp = new Promise((ok, ko) => {
  const r = indexedDB.open('mp_app', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('cola', {keyPath: 'cid'});
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
}));
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, ko) => { const t = d.transaction('cola', mode); const st = t.objectStore('cola'); const r = fn(st); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); };
const colaAll = async () => ((await tx('readonly', s => s.getAll())) || []).sort((a, b) => a.t - b.t);
const colaPut = it => tx('readwrite', s => s.put(it));
const colaDel = cid => tx('readwrite', s => s.delete(cid));

/* ---------- servidor ---------- */
async function api(body, ms = 30000) {
  if (!API) throw new Error('sin-servidor');
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(API, {method: 'POST', body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow'});
    const j = await r.json(); setOnline(true); return j;
  } catch (e) { setOnline(false); throw e; } finally { clearTimeout(tm); }
}
function setOnline(v) { if (S.online !== v) { S.online = v; chrome(); } }

async function cargarUsuarios() {
  try { const j = await api({a: 'usuarios'}, 15000); if (j.ok) { S.usuarios = j.usuarios; sv('mp_usu', j.usuarios); } } catch (e) {}
}

let syncing = false;
const SKEL = '<div class="sk" style="width:45%;height:22px"></div>' + '<div class="sk card" style="height:84px"></div>'.repeat(4);
async function sync() {
  if (!S.ses || syncing) return; syncing = true;
  try {
    S.cola = await colaAll();
    for (const it of S.cola) {
      let j;
      try { j = await api({...it.body, a: it.a, u: S.ses.u, p: S.ses.p, cid: it.cid}); } catch (e) { break; }
      if (j.auth === false) { salir('Tu PIN cambió. Volvé a ingresar.'); return; }
      if (!j.ok) { it.error = j.error; }
      await colaDel(it.cid);
      if (!j.ok) toast('No se pudo enviar: ' + j.error); else if (j.msg) toast(j.msg);
    }
    S.cola = await colaAll();
    const j = await api({a: 'datos', u: S.ses.u, p: S.ses.p});
    if (j.auth === false) { salir('Tu PIN cambió. Volvé a ingresar.'); return; }
    if (j.ok) { S.data = {equipos: j.equipos, mecanicos: j.mecanicos, avisos: j.avisos, ctl: j.ctl || {}, hist: j.hist || {}, acts: j.acts || [], stats: j.stats || {}, hora: j.hora}; S.ses.user = j.user; sv('mp_data', S.data); sv('mp_ses', S.ses); }
    if (j.ok && S.selWait && (S.data.avisos || []).some(a => a.id === S.selWait)) { S.sel = S.selWait; S.selWait = null; draw(); }
  } catch (e) { } finally { syncing = false; S.cola = await colaAll().catch(() => S.cola); draw(true, true); }
}

async function encolar(a, body) {
  const it = {cid: uid(), a, body, t: Date.now()};
  await colaPut(it); S.cola = await colaAll();
  sync();
  return it;
}

/* Avisos = datos del servidor + lo que todavía está en la cola */
function avisos() {
  const l = (S.data.avisos || []).map(a => ({...a}));
  const ids = new Set(l.map(a => a.cid).filter(Boolean));
  for (const it of S.cola) {
    const b = it.body;
    if (it.a === 'aviso' && !ids.has(it.cid)) l.unshift({id: 'Sin enviar', cid: it.cid, t: b.t, por: S.ses.user.n, eqId: b.eqId, eq: b.eq, falla: b.falla, parado: b.parado, txt: b.txt, est: 'NUEVO', pend: true, nf: (b.fotos || []).length});
    const a = l.find(x => x.id === b.id);
    if (!a) continue;
    if (it.a === 'gestionar') Object.assign(a, {crit: b.crit, dec: b.dec, mec: b.mec, obj: b.obj ? new Date(b.obj + 'T12:00').getTime() : null, est: /^descart/i.test(b.dec) ? 'DESCARTADO' : 'OT ABIERTA', ot: a.ot || 'OT sin enviar', tOt: it.t, ges: S.ses.user.n, pend: true});
    if (it.a === 'cerrar') Object.assign(a, {trab: b.trab, horas: b.horas, pers: b.pers, rep: b.rep, hor: b.hor, estFin: b.est, tCierre: b.t, est: role() === 'ges' ? 'CERRADA' : 'EN REVISIÓN', cerro: S.ses.user.n, rev: '', pend: true});
    if (it.a === 'aprobar') Object.assign(a, {est: 'CERRADA', aprobo: S.ses.user.n, tAprob: it.t, pend: true});
    if (it.a === 'devolver') Object.assign(a, {est: 'OT ABIERTA', rev: b.motivo, pend: true});
  }
  return l;
}

/* ---------- pantalla ---------- */
const me = () => S.ses && S.ses.user;
const role = () => (me() && me().k) || 'rep';

function chrome() {
  $('net').textContent = S.online ? 'Con señal' : 'Sin señal';
  $('net').classList.toggle('off', !S.online);
  const q = $('queue'), n = S.cola.length;
  q.hidden = !S.ses || !n;
  q.className = 'banner';
  q.textContent = n ? `${n} ${n > 1 ? 'envíos guardados' : 'envío guardado'} en el celular. Se mandan solos cuando haya señal.` : '';
}

function draw(keepScroll, bg) {
  const logged = !!S.ses;
  $('top').hidden = !logged; $('tabs').hidden = !logged;
  chrome();
  document.querySelector('.app').classList.toggle('in', logged);
  if (!logged) { $('view').className = 'body vlog'; $('view').innerHTML = login(); return; }
  const tabs = TABS[role()];
  const cur = SUB.includes(S.tab) ? 'inicio' : S.tab;
  if (!tabs.some(t => t[0] === cur)) S.tab = tabs[0][0];
  $('who').textContent = `${me().n} · ${me().rol}`;
  const L = avisos();
  const badge = {tareas: S.tarea ? '●' : 0, mios: novedades(L).length, bandeja: role() === 'ges' ? L.filter(a => a.est === 'NUEVO' || a.est === 'EN REVISIÓN').length : 0, misot: L.filter(a => a.est === 'OT ABIERTA' && norm(a.mec) === norm(me().n)).length};
  $('tabs').innerHTML = tabs.map(([k, l]) => `<button type="button" data-tab="${k}" ${(SUB.includes(S.tab) ? 'inicio' : S.tab) === k ? 'aria-current="page"' : ''}><span class="tic">${TABICO[k] || ''}${badge[k] ? `<i>${badge[k]}</i>` : ''}</span>${l}</button>`).join('');
  const v = $('view'), y = v.scrollTop;
  if (bg && document.activeElement && v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; // no pisar lo que escribe
  v.className = 'body ' + (!S.res && !S.sel && !S.tform && ['inicio', 'mios', 'misot', 'hechas', 'bandeja', 'tablero'].includes(S.tab) ? 'vl' : 'vf');
  v.innerHTML = S.res || (!(S.data.equipos || []).length && syncing ? SKEL : V[S.tab](L));
  initFirma();
  v.scrollTop = keepScroll ? y : 0;
}

function listaUsuarios() {
  const q = norm(S.lq), l = S.usuarios.filter(u => !q || norm(u.n).includes(q)).sort((a, b) => a.n.localeCompare(b.n, 'es'));
  if (!l.length) return '<p class="meta">No encontré ese nombre. Revisá cómo lo escribiste o pedile tu usuario a Mantenimiento.</p>';
  return l.slice(0, q ? 30 : 400).map(u => `<button type="button" data-lu="${esc(u.n)}">${esc(u.n)}</button>`).join('');
}
function login() {
  const us = S.usuarios;
  if (!API) return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Falta conectar el servidor</h3><p>Pedile el enlace a Mantenimiento.</p></div>`;
  if (!us.length) return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Bienvenido</h3><p>La primera vez necesitás señal para bajar la lista de usuarios.</p><button class="go" type="button" id="retry">Reintentar</button></div>`;
  const sel = us.some(u => u.n === S.lu) ? S.lu : '';
  if (!sel) return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Hola, ¿quién sos?</h3><p>Escribí tu nombre o tu apellido y tocalo en la lista.</p>
<input id="l-q" type="search" placeholder="Ej.: Juárez" value="${esc(S.lq || '')}" autocomplete="off" aria-label="Buscar tu nombre">
<div id="l-list" class="ulist">${listaUsuarios()}</div>
${S.msg ? `<div class="err">${esc(S.msg)}</div>` : ''}
<img class="strip" src="strip.png" alt="Empresas del grupo"></div>`;
  return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Hola, ${esc(sel.split(' ')[0])}</h3><p>Poné tu PIN de 4 números${matchMedia('(pointer: fine)').matches ? ' (podés usar el teclado)' : ''}.</p>
<div class="card k" style="text-align:left"><b>${esc(sel)}</b><button class="net" type="button" id="l-cambiar">No soy yo</button></div>
<div class="dots" aria-label="PIN">${[0, 1, 2, 3].map(i => `<i class="${i < S.pin.length ? 'on' : ''}"></i>`).join('')}</div>
<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>` : '<span></span>').join('')}</div>
<button class="go" type="button" id="enter" ${S.pin.length < 4 || S.busy ? 'disabled' : ''}>${S.busy ? 'Ingresando…' : 'Ingresar'}</button>
${S.msg ? `<div class="err">${esc(S.msg)}</div>` : ''}
<img class="strip" src="strip.png" alt="Empresas del grupo"></div>`;
}

const pill = a => a.pend ? '<span class="pill pQ">Sin enviar</span>' : a.est === 'EN REVISIÓN' ? '<span class="pill pR">En revisión</span>' : a.est === 'CERRADA' ? '<span class="pill pS">Cerrada</span>' : a.est === 'DESCARTADO' ? '<span class="pill pS">Descartado</span>' : a.crit ? `<span class="pill p${a.crit}">${a.crit}</span>` : (a.parado ? '<span class="pill pP">Parado</span>' : '<span class="pill pS">Nuevo</span>');
const plata = v => { const n = Math.round(+v || 0); return '$ ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
const aNum = v => { const t = String(v == null ? '' : v).replace(/[^\d,]/g, '').replace(',', '.'); return t ? +t : 0; };
const costoOT = a => (+a.crep || 0) + (+a.cmo || 0);
const provsRep = () => [...new Set(avisos().map(x => x.prep).filter(Boolean))].sort();
const fotosLinks = s => String(s || '').split('\n').filter(Boolean).map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">Foto ${i + 1}</a>`).join(' · ');
// Cada usuario ve la flota de su área (Industrial / Agrícola); Gestión y "Todas" ven todo.
const misEquipos = () => { const ar = norm(me() && me().area); const l = S.data.equipos || []; return !ar || ar === 'todas' ? l : l.filter(e => norm(e.area) === ar); };
const grupos = () => { const m = new Map(); for (const e of misEquipos()) { if (!m.has(e.g)) m.set(e.g, []); m.get(e.g).push(e); } return [...m]; };
const eqById = id => (S.data.equipos || []).find(e => norm(e.id) === norm(id));


/* ---------- tarjetas de equipos ---------- */
const EQICO = {
  cam: '<path d="M2 6h12v10H2z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  cta: '<path d="M2 15v-3l2-4h7l2 4h7l2 3v1H2z"/><circle cx="6.5" cy="16.5" r="2"/><circle cx="17.5" cy="16.5" r="2"/>',
  pal: '<path d="M2 16V11h4l2-4h4v9"/><path d="M12 10l5-3 5 7h-6"/><circle cx="5" cy="17" r="2"/><circle cx="11" cy="17" r="2"/>',
  aut: '<path d="M4 17V7h5l3 6v4"/><path d="M16 3v15h6"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/>',
  tra: '<circle cx="7" cy="15" r="5"/><circle cx="19" cy="17" r="3"/><path d="M5 10V4h6l1 6h8v5"/>',
  otr: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'
};
const eqIco = e => { const g = norm(e.g); return EQICO[/camioneta/.test(g) ? 'cta' : /camion/.test(g) ? 'cam' : /pala|topad/.test(g) ? 'pal' : /autoel/.test(g) ? 'aut' : /tractor|agro/.test(g) ? 'tra' : 'otr']; };
function eqEstado(e) {
  const ab = (S.data.avisos || []).filter(a => norm(a.eqId) === norm(e.id) && ['NUEVO', 'OT ABIERTA', 'EN REVISIÓN'].includes(a.est));
  const est = norm(e.est), rest = e.prox && e.lec ? e.prox - e.lec : null, cerca = e.med === 'Km' ? 1000 : 50;
  if (/fuera|parad/.test(est) || ab.some(a => a.parado)) return ['r', /fuera/.test(est) ? 'Fuera de uso' : 'Parado'];
  if (ab.some(a => a.est === 'OT ABIERTA')) return ['a', 'OT abierta'];
  if (ab.length) return ['a', 'Aviso abierto'];
  if (rest != null && rest < 0) return ['a', 'Service vencido'];
  if (rest != null && rest < cerca) return ['a', 'Service cerca'];
  if (/alerta/.test(est)) return ['a', 'Con alerta'];
  return ['g', 'Operativo'];
}
function eqCard(e, attr) {
  const [c, t] = eqEstado(e), sub = [e.asig && esCamioneta(e) ? e.asig : e.loc, e.lec ? nf(e.lec) + ' ' + unidad(e) : ''].filter(Boolean).join(' · ');
  return `<button type="button" class="ecard" ${attr}="${esc(e.id)}"><span class="eico e${c}">${svg(eqIco(e))}</span><span class="etx"><b>${esc(e.n)}</b><small>${esc(sub || e.g)}</small></span><span class="epl e${c}">${t}</span></button>`;
}
function eqPicker(q, attr, vacioTxt) {
  q = norm(q);
  const gs = grupos(), sel = gs.some(([g]) => g === S.eqg) ? S.eqg : '';
  const match = e => !q || norm(e.n + e.id + e.loc + e.g + (e.asig || '')).includes(q);
  const tot = gs.reduce((n, [, l]) => n + l.filter(match).length, 0);
  const chips = gs.length > 1 ? `<div class="efl">${[['', 'Todos', tot], ...gs.map(([g, l]) => [g, g, l.filter(match).length])].map(([k, l, n]) => `<button type="button" data-eqg="${esc(k)}" aria-pressed="${k === sel}">${esc(l)} <i>${n}</i></button>`).join('')}</div>` : '';
  const l = gs.filter(([g]) => !sel || g === sel).flatMap(([, l]) => l).filter(match);
  return chips + (l.length ? `<div class="egrid">${l.map(e => eqCard(e, attr)).join('')}</div>` : `<p class="meta">${vacioTxt}</p>`);
}

function eqList() { return eqPicker(S.q, 'data-eq', 'No encontré ese equipo. Probá con la patente o el modelo.'); }

function cardAviso(a, extra = '') {
  return `<button class="card" type="button" data-sel="${esc(a.id === 'Sin enviar' ? '' : a.id)}" ${a.id === 'Sin enviar' ? 'disabled' : ''}><div class="k"><span class="id">${esc(a.id)}${a.ot ? ' → ' + esc(a.ot) : ''}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)}${a.parado ? ' · <b style="color:var(--a)">equipo parado</b>' : ''} · ${esc(a.por)} · hace ${ago(a.t)}</div>${extra}</button>`;
}



/* ---------- gráficos del tablero ---------- */
function graficos(L) {
  // avisos por semana (8 semanas, lunes a domingo)
  const lun = new Date(); lun.setHours(0, 0, 0, 0); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7));
  const sem = Array.from({length: 8}, (_, i) => { const d0 = lun.getTime() - (7 - i) * 7 * 864e5; const l = L.filter(a => a.t >= d0 && a.t < d0 + 7 * 864e5 && a.est !== 'DESCARTADO'); return {d0, n: l.length, p: l.filter(a => a.parado).length}; });
  const mx = Math.max(1, ...sem.map(x => x.n));
  const barras = sem.map(x => `<div class="gcol" title="Semana del ${ddmm(x.d0)}: ${x.n} avisos, ${x.p} con equipo parado"><span class="gn">${x.n || ''}</span><div class="gbar" style="height:${Math.round(x.n / mx * 100)}%"><i style="height:${x.n ? Math.round(x.p / x.n * 100) : 0}%"></i></div><small>${ddmm(x.d0)}</small></div>`).join('');
  // disponibilidad hoy
  const eq = misEquipos(), c = {g: 0, a: 0, r: 0}; eq.forEach(e => c[eqEstado(e)[0]]++);
  const tot = eq.length || 1, pd = Math.round((c.g + c.a) / tot * 100), pg = c.g / tot * 100, pa = (c.g + c.a) / tot * 100;
  // costos del mes
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const cm = L.filter(a => costoOT(a) && (a.tAprob || a.tCierre || 0) >= m0.getTime()), totM = cm.reduce((s, a) => s + costoOT(a), 0);
  const porEq = {}; cm.forEach(a => porEq[a.eq] = (porEq[a.eq] || 0) + costoOT(a));
  const topC = Object.entries(porEq).sort((a, b) => b[1] - a[1]).slice(0, 4), mxc = topC[0] ? topC[0][1] : 1;
  const mesTxt = MESES[m0.getMonth()].toLowerCase();
  return `<div class="gwrap">
<div class="card"><b>Avisos por semana</b><div class="meta" style="margin-top:2px"><span class="gleg b"></span>avisos <span class="gleg r"></span>con equipo parado</div><div class="gcols">${barras}</div></div>
<div class="card"><b>Disponibilidad de la flota hoy</b><div class="gdon"><div class="dn" style="background:conic-gradient(#2e7d4f 0 ${pg}%,#e0a21b ${pg}% ${pa}%,#c2412d ${pa}% 100%)"><span><b>${pd}%</b><small>disponible</small></span></div>
<div class="meta" style="line-height:1.9"><div><span class="gleg g"></span>Operativos <b>${c.g}</b></div><div><span class="gleg a"></span>Con alerta u OT abierta <b>${c.a}</b></div><div><span class="gleg r"></span>Parados o fuera de uso <b>${c.r}</b></div><div style="margin-top:2px">${eq.length} equipos en total</div></div></div></div>
<div class="card"><b>Costo de mantenimiento · ${mesTxt}</b><div style="font-size:26px;font-weight:800;margin:4px 0 2px">${plata(totM)}</div><div class="meta">${cm.length} OT con costo cargado este mes</div>
${topC.length ? `<div class="meta" style="margin:10px 0 4px;font-weight:600">Equipos que más costaron</div>` + topC.map(([n, v]) => `<div class="cbar"><span>${esc(n)}</span><i><b style="width:${Math.round(v / mxc * 100)}%"></b></i><em>${plata(v)}</em></div>`).join('') : '<p class="meta" style="margin-top:8px">Todavía no hay costos cargados este mes. Se suman al cerrar o aprobar cada OT.</p>'}</div>
</div>`;
}

/* ---------- ficha: foto, resumen y línea de tiempo ---------- */
function fotoFicha(e) {
  const src = (S.fotoEq || {})[e.id] || e.foto, ges = role() === 'ges';
  const cam = svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>');
  const inner = src ? `<img src="${esc(src)}" alt="Foto de ${esc(e.n)}" loading="lazy">` : `<span class="fph0">${cam}${ges ? '<small>Agregar foto</small>' : ''}</span>`;
  return ges ? `<label class="ffoto" title="${src ? 'Cambiar la foto' : 'Agregar una foto del equipo'}">${inner}<input type="file" accept="image/*" data-efoto="${esc(e.id)}" hidden>${src ? `<span class="fcam">${cam}</span>` : ''}</label>` : (src ? `<span class="ffoto">${inner}</span>` : '');
}
function resumenFicha(e) {
  const st = (S.data.stats || {})[e.id];
  if (!st || !['ges', 'ver'].includes(role())) return '';
  return `<div class="fstats"><div><small>Avisos · 12 meses</small><b>${st.n}</b></div><div><small>Días parado</small><b>${st.dias}</b></div><div><small>Costo acumulado</small><b>${st.costo ? plata(st.costo) : '—'}</b></div></div>`;
}
function lineaTiempo(e, h, u2) {
  const it = h.map(x => ({t: x.tc || x.t, c: x.parado && x.est !== 'CERRADA' ? 'r' : x.est === 'CERRADA' ? 'g' : x.est === 'DESCARTADO' ? 'x' : 'a', id: x.id,
    tit: `${esc(x.ot || x.id)} · ${esc(x.falla)}${x.parado ? ' · parado' : ''}`,
    sub: [x.trab ? esc(x.trab) : '', x.mec ? esc(x.mec) : '', x.horas ? String(x.horas).replace('.', ',') + ' h' : '', x.costo ? plata(x.costo) : '', EST_TXT[x.est] || x.est].filter(Boolean).join(' · ')}));
  if (e.lecF) it.push({t: e.lecF, c: 'b', tit: 'Lectura ' + nf(e.lec) + ' ' + unidad(e), sub: 'Último registro de ' + (e.med === 'Km' ? 'kilometraje' : 'horómetro')});
  if (u2) it.push({t: u2.t, c: 'b', tit: 'Control semanal', sub: esc(u2.por) + (u2.km ? ' · ' + nf(u2.km) + ' km' : '')});
  it.sort((a, b) => (b.t || 0) - (a.t || 0));
  return `<div class="tline">${it.map(x => `<${x.id ? `button type="button" data-hsel="${esc(x.id)}"` : 'div'} class="tl ${x.c}"><span class="tld">${x.t ? fmtD(x.t) : ''}</span><b>${x.tit}</b><small>${x.sub}</small></${x.id ? 'button' : 'div'}>`).join('')}</div>`;
}

/* ---------- historial de avisos ---------- */
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ddmm = t => { const d = new Date(t); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); };
function histFiltrados(L) {
  const q = norm(S.hq || ''), per = S.hper || '30', est = S.hest || 'todos', lim = per === 'todo' ? 0 : Date.now() - (+per) * 864e5;
  const abierto = a => ['NUEVO', 'OT ABIERTA', 'EN REVISIÓN'].includes(a.est);
  return L.filter(a => a.id !== 'Sin enviar' && (a.t || 0) >= lim)
    .filter(a => est === 'todos' || (est === 'abiertos' ? abierto(a) : est === 'parados' ? a.parado : a.est === est))
    .filter(a => !q || norm([a.id, a.ot, a.eq, a.falla, a.por, a.mec, a.txt].join(' ')).includes(q))
    .sort((a, b) => b.t - a.t);
}
function histList(L) {
  const l = histFiltrados(L);
  if (!l.length) return `<p class="meta" style="margin-top:14px">No hay avisos con esos filtros.</p>`;
  let mes = '', h = '';
  l.forEach(a => {
    const d = new Date(a.t), m = MESES[d.getMonth()] + ' ' + d.getFullYear();
    if (m !== mes) { mes = m; const n = l.filter(x => { const y = new Date(x.t); return MESES[y.getMonth()] + ' ' + y.getFullYear() === m; }).length; h += `<div class="hmes">${m} · ${n} aviso${n === 1 ? '' : 's'}</div>`; }
    const resp = a.mec ? esc(String(a.mec).replace(/^Proveedor: /, 'Prov.: ')) : '';
    h += `<button type="button" class="hrow" data-sel="${esc(a.id)}"><span class="hd">${ddmm(a.t)}</span><span class="hm"><b>${esc(a.eq)}</b><small>${esc(a.id)}${a.ot ? ' · ' + esc(a.ot) : ''} · ${esc(a.falla)}${a.parado ? ' · <em>parado</em>' : ''}</small><small>Cargó ${esc(a.por)}${resp ? ' → ' + resp : ''}</small>${a.txt ? `<small class="ht">${esc(a.txt)}</small>` : ''}</span><span class="hp">${a.est === 'OT ABIERTA' ? `<span class="pill pB">En reparación${a.crit ? ' · ' + esc(a.crit) : ''}</span>` : pill(a)}</span></button>`;
  });
  return h;
}
function histCSV(L) {
  const l = histFiltrados(L), q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Aviso', 'Fecha', 'Equipo', 'Tipo de falla', 'Parado', 'Descripción', 'Cargó', 'Estado', 'OT', 'Decisión', 'Responsable', 'Criticidad', 'Costo repuestos', 'Mano de obra externa', 'Proveedor repuestos', 'Costo total']]
    .concat(l.map(a => [a.id, new Date(a.t).toLocaleString('es-AR', {hour12: false}), a.eq, a.falla, a.parado ? 'Sí' : 'No', a.txt, a.por, EST_TXT[a.est] || a.est, a.ot, a.dec, a.mec, a.crit, a.crep || '', a.cmo || '', a.prep || '', costoOT(a) || '']));
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const u = URL.createObjectURL(blob), el = document.createElement('a'); el.href = u; el.download = 'Historial_avisos_' + isoDay(new Date()) + '.csv'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}

/* ---------- notificaciones al celular (OneSignal) ---------- */
const OS_ID = window.MP_CONFIG && window.MP_CONFIG.onesignal;
const extId = n => String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent), instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let OSx = null;
function pushInit() {
  if (!OS_ID || !('Notification' in window) || !('serviceWorker' in navigator)) return;
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  OneSignalDeferred.push(async OS => {
    const base = location.pathname.replace(/[^/]*$/, '');
    try {
      await OS.init({appId: OS_ID, serviceWorkerPath: base.slice(1) + 'push/OneSignalSDKWorker.js', serviceWorkerParam: {scope: base + 'push/'}, autoResubscribe: true});
      OSx = OS; pushLogin(); OS.Notifications.addEventListener('permissionChange', () => draw()); draw();
    } catch (e) { console.warn('OneSignal', e); }
  });
  const sc = document.createElement('script'); sc.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; sc.defer = true; document.head.appendChild(sc);
}
function abrirAviso(id) { S.tab = role() === 'mec' ? 'misot' : ['ges', 'ver'].includes(role()) ? 'bandeja' : 'mios'; S.res = null; if ((S.data.avisos || []).some(a => a.id === id)) S.sel = id; else S.selWait = id; }
function pushLogin() { try { if (OSx && S.ses) OSx.login(extId(S.ses.u)); } catch (e) {} }
function pushLogout() { try { if (OSx) OSx.logout(); } catch (e) {} }
function pushCard() {
  if (!OS_ID) return '';
  const bell = svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>');
  if (esIOS && !instalada) return `<div class="card pushc"><span class="fico">${bell}</span><span><b>Notificaciones</b><small>En iPhone, primero instalá la app en la pantalla de inicio (Compartir → Agregar a inicio) y abrila desde el ícono.</small></span></div>`;
  if (!('Notification' in window) || !OSx) return '';
  const perm = Notification.permission;
  if (perm === 'granted' && OSx.User.PushSubscription.optedIn !== false) return '';
  if (perm === 'denied') return `<div class="card pushc"><span class="fico">${bell}</span><span><b>Notificaciones bloqueadas</b><small>Habilitalas en la configuración del navegador o del celular (Permisos → Notificaciones) para enterarte de tus OT.</small></span></div>`;
  return `<button class="card pushc" type="button" id="pushon"><span class="fico">${bell}</span><span><b>Activar notificaciones</b><small>${role() === 'mec' ? 'Enterate al instante cuando te asignen una OT.' : role() === 'ges' ? 'Enterate al instante de equipos parados y OT para revisar.' : 'Enterate cuando se resuelvan tus avisos.'}</small></span></button>`;
}

/* ---------- control semanal ---------- */
const camionetas = () => (S.data.equipos || []).filter(e => e.g === 'Camionetas');
const esCamioneta = e => !!e && e.g === 'Camionetas';
const misCamionetas = () => { const n = norm(me() && me().n); return n ? camionetas().filter(e => norm(e.asig).includes(n)) : []; };
const ultCtl = e => (S.data.ctl || {})[e.id];
const hechoSemana = e => { const u = ultCtl(e); return !!u && u.t >= lunes(); };
const sinControl = e => /FUERA DE (USO|SERVICIO)/i.test(e && e.est || '');
const estadoCtl = e => { const u = ultCtl(e); return sinControl(e) && !hechoSemana(e) ? `<span class="pill" style="background:#eceff1;color:#546e7a">Fuera de uso · no se pide</span>` : hechoSemana(e) ? `<span class="pill pS">✓ Hecho ${fmtDia(u.t)}</span>` : `<span class="pill pQ">Pendiente esta semana</span>`; };
function novedadesCk(c) {
  const n = [];
  CK_FLU.forEach((f, i) => { if (/no repuse/i.test(c.flu[i])) n.push(f + ' bajo, no se repuso'); });
  CK_EST.forEach((f, i) => { if (/observ/i.test(c.est[i])) n.push(f + ': con observación'); });
  if (/^s/i.test(c.test)) n.push('Testigo encendido en el tablero');
  if (c.obs.trim()) n.push('Observación: ' + c.obs.trim());
  return n;
}
function fallaDeNovedades(c) {
  const t = new Set();
  if (CK_FLU.some((f, i) => /no repuse/i.test(c.flu[i]))) t.add('Fuga de fluidos');
  if (/observ/i.test(c.est[0])) t.add('Cubiertas');
  if (/observ/i.test(c.est[1]) || /^s/i.test(c.test)) t.add('Eléctrico/electrónico');
  if (/observ/i.test(c.est[2])) t.add('Otro');
  if (!t.size) t.add('Otro');
  return t.size > 1 ? 'Falla múltiple' : [...t][0];
}
function ckList() {
  const q = norm(S.kq), l = camionetas().filter(e => !q || norm(e.n + e.asig).includes(q));
  return l.length ? `<div class="egrid">${l.map(e => eqCard(e, 'data-keq')).join('')}</div>` : '<p class="meta">No encontré esa camioneta.</p>';
}

function ordenOT(a, b) { return (a.obj || 9e15) - (b.obj || 9e15) || (a.crit || 'Z').localeCompare(b.crit || 'Z'); }
function vence(a) {
  if (!a.obj) return '<span class="meta">Sin fecha objetivo</span>';
  const h = new Date(); h.setHours(0, 0, 0, 0); const d = Math.round((new Date(a.obj).setHours(0, 0, 0, 0) - h) / 864e5);
  return d < 0 ? `<span class="due r">${d === -1 ? 'Venció ayer' : 'Venció hace ' + (-d) + ' días'}</span>` : d === 0 ? '<span class="due a">Para hoy</span>' : `<span class="meta">${d === 1 ? 'Para mañana' : 'Para el ' + fmtDia(a.obj)}</span>`;
}
function otCard(a, conMec) {
  const tm = S.timers[a.id];
  return `<button class="card oc c${a.crit || 'X'}" type="button" data-sel="${esc(a.id)}"><div class="k"><span class="eq">${esc(a.eq)}</span>${a.est === 'EN REVISIÓN' ? pill(a) : `<span class="pill p${a.crit}">${esc(a.crit || '?')}${a.parado ? ' · Parado' : ''}</span>`}</div>
<div class="meta">${esc(a.falla)} · ${esc(a.ot)}${conMec && a.mec ? ' · ' + esc(a.mec) : ''}</div>
${a.rev ? `<div class="note" style="color:#9a6700">Devuelta: ${esc(a.rev)}</div>` : ''}
<div class="k" style="margin-top:4px">${a.est === 'EN REVISIÓN' ? `<span class="meta">Terminó ${esc(a.cerro)} · ${fmt(a.tCierre)}</span>` : vence(a)}${tm ? `<span class="pill pR">${tm.start ? '● En curso' : 'Pausada'}</span>` : '<span class="meta">›</span>'}</div></button>`;
}
const estPill = s => { s = String(s || '').toUpperCase(); return !s ? '' : s.includes('FUERA') ? '<span class="pill pP">Fuera de uso</span>' : s.includes('ALERTA') ? '<span class="pill pB">En alerta</span>' : s.includes('RELEV') ? '<span class="pill pS">En relevamiento</span>' : '<span class="pill pOk">Disponible</span>'; };
function fichaList() { return eqPicker(S.fq, 'data-ficha', 'No encontré ese equipo.'); }
const ICO = {
  alerta: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
  check: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  gauge: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/></svg>',
  ficha: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6"/></svg>'
};
/* ---------- cronómetro ---------- */
const tmrSeg = t => t ? Math.floor((t.acc || 0) + (t.start ? (Date.now() - t.start) / 1000 : 0)) : 0;
const hms = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(pad2).join(':');
const saveTimers = () => sv('mp_timers', S.timers);
function cronometro(a) {
  const t = S.timers[a.id];
  if (!t) return `<button class="go" style="margin-top:12px" type="button" data-tmr="start">▶ Iniciar trabajo</button><p class="note" style="margin:6px 0 0">El cronómetro sigue aunque cierres la app o no haya señal.</p>`;
  return `<div class="kpi" style="text-align:center;margin-top:12px"><span>${t.start ? 'Trabajando' : 'En pausa'}</span><b id="tmr" style="font-size:34px;font-variant-numeric:tabular-nums">${hms(tmrSeg(t))}</b>
<div style="display:flex;gap:8px;justify-content:center;margin-top:6px">${t.start ? '<button class="net" type="button" data-tmr="pause">❚❚ Pausa</button>' : '<button class="net" type="button" data-tmr="resume">▶ Seguir</button>'}<button class="net" type="button" data-tmr="stop">■ Terminé</button></div></div>`;
}
setInterval(() => { const e2 = $('tmr2'); if (e2 && S.tarea && S.tarea.start) e2.textContent = hms(tmrSeg(S.tarea)); }, 1000);
setInterval(() => { const el = $('tmr'); if (!el || !S.sel) return; const t = S.timers[S.sel]; if (t && t.start) el.textContent = hms(tmrSeg(t)); }, 1000);
/* ---------- firma ---------- */
function initFirma() {
  const cv = $('sig'); if (!cv || cv.dataset.ok) return; cv.dataset.ok = 1;
  const r = cv.getBoundingClientRect(), k = window.devicePixelRatio || 1;
  cv.width = r.width * k; cv.height = r.height * k;
  const g = cv.getContext('2d'); g.scale(k, k); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14201a';
  if (S.cierre.firma) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, r.width, r.height); im.src = S.cierre.firma; }
  let on = false, last = null;
  const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', e => { on = true; last = pt(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!on) return; const p = pt(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; });
  const fin = () => { if (!on) return; on = false; const c2 = document.createElement('canvas'); c2.width = 600; c2.height = 600 * cv.height / cv.width; const g2 = c2.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c2.width, c2.height); g2.drawImage(cv, 0, 0, c2.width, c2.height); S.cierre.firma = c2.toDataURL('image/jpeg', 0.8); };
  cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
}
/* ---------- revisión (Gestión) ---------- */
function revision(a) {
  const R = S.revd && S.revd.id === a.id ? S.revd : (S.revd = {id: a.id, act: true, motivo: '', crep: a.crep || '', cmo: a.cmo || '', prep: a.prep || ''});
  return `<button class="back" type="button" data-back>← Bandeja</button>
<div class="doc"><div class="hd"><b>${esc(a.ot)} · para revisar</b><img src="logo.png" alt="Grupo MP"></div>
<dl><dt>Equipo</dt><dd>${esc(a.eq)}</dd><dt>Falla</dt><dd>${esc(a.falla)}${a.parado ? ' · equipo parado' : ''}\n${esc(a.txt)}</dd>
<dt>Trabajo</dt><dd>${esc(a.trab)}</dd><dt>Tiempo</dt><dd>${esc(a.horas || '—')} h × ${esc(a.pers || 1)} = ${nf((+a.horas || 0) * (+a.pers || 1))} horas-hombre</dd>
<dt>Repuestos</dt><dd>${esc(a.rep || '—')}</dd><dt>Lectura</dt><dd>${esc(a.hor || '—')}</dd><dt>Estado final</dt><dd><b>${esc(a.estFin)}</b></dd>
<dt>Terminó</dt><dd>${esc(a.cerro)} · ${fmt(a.tCierre)}</dd>${a.fotosC ? `<dt>Fotos</dt><dd>${fotosLinks(a.fotosC)}</dd>` : ''}${a.firma ? `<dt>Firma</dt><dd><a href="${esc(String(a.firma).split('\n')[0])}" target="_blank" rel="noopener">Ver firma</a></dd>` : ''}</dl></div>
<div class="costbox"><div class="two"><div><label for="r-crep">Costo de repuestos ($)</label><input id="r-crep" data-r="crep" inputmode="numeric" placeholder="0" value="${esc(R.crep)}"></div><div><label for="r-cmo">Mano de obra externa ($)</label><input id="r-cmo" data-r="cmo" inputmode="numeric" placeholder="0" value="${esc(R.cmo)}"></div></div>
<label for="r-prep">Proveedor de los repuestos</label><input id="r-prep" data-r="prep" list="r-preps" value="${esc(R.prep)}"><datalist id="r-preps">${provsRep().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
<div class="costtot"><span>Total de la OT</span><b id="r-tot">${plata(aNum(R.crep) + aNum(R.cmo))}</b></div></div>
<label style="display:flex;gap:10px;align-items:center;font-weight:500;margin-top:14px"><input type="checkbox" id="r-act" style="width:22px;min-height:22px;height:22px" ${R.act ? 'checked' : ''}> Actualizar el estado del equipo en la planilla</label>
<button class="go" type="button" id="aprob">Aprobar y cerrar OT</button>
<label for="r-mot">¿Hay que corregir algo?</label><textarea id="r-mot" placeholder="Ej.: falta la foto del trabajo terminado">${esc(R.motivo)}</textarea>
<button class="ghost" type="button" id="devol">Devolver al mecánico</button>`;
}
/* ---------- seguimiento ---------- */
function seguimiento(a) {
  const pasos = a.est === 'DESCARTADO' ? [['Aviso cargado', a.t, a.por], ['Descartado por Mantenimiento', a.tOt, a.ges]] :
    [['Aviso cargado', a.t, a.por], [a.ot ? a.ot + ' asignada' : 'OT asignada', a.tOt, a.mec], ['Trabajo terminado', a.est === 'EN REVISIÓN' || a.est === 'CERRADA' ? a.tCierre : null, a.cerro], ['Revisado y cerrado', a.est === 'CERRADA' ? (a.tAprob || a.tCierre) : null, a.aprobo]];
  const hecho = pasos.map(p => !!p[1]), act = hecho.lastIndexOf(true);
  return `<div class="card"><b>Seguimiento</b><div class="tl2">${pasos.map((p, i) => `<div class="st ${hecho[i] ? 'hecho' : ''} ${i === act ? 'cur' : ''}"><i></i><div><div style="font-weight:${i === act ? 700 : 500}">${esc(p[0])}</div><div class="meta">${p[1] ? fmt(p[1]) + (p[2] ? ' · ' + esc(p[2]) : '') : 'Pendiente'}</div></div></div>`).join('')}</div></div>`;
}
const misAvisos = L => L.filter(a => norm(a.por) === norm(me().n));
function novedades(L) { return misAvisos(L).filter(a => !a.pend && (S.seen[a.id] ?? 'NUEVO') !== a.est); }
function marcarVisto(a) { if (a && !a.pend && S.seen[a.id] !== a.est) { S.seen[a.id] = a.est; sv('mp_seen', S.seen); } }

/* ---------- tareas fuera de OT (mecánicos) ---------- */
const TIPOS_T = ['Búsqueda de repuestos', 'Compra o pago a proveedor', 'Trámite administrativo', 'Llevar o retirar de taller externo', 'Traslado de equipo o vehículo', 'Orden y limpieza del taller', 'Capacitación o reunión', 'Ayuda a otro sector', 'Otro'];
const fh = n => String(Math.round((+n || 0) * 100) / 100).replace('.', ',') + ' h';
function actsAll() {
  const l = (S.data.acts || []).slice(), ids = new Set(l.map(a => a.cid));
  S.cola.filter(it => it.a === 'actividad' && !ids.has(it.cid)).forEach(it => l.push({...it.body, t: it.body.fin || it.body.ini || it.t, mec: me().n, cid: it.cid, pend: true}));
  return l.sort((a, b) => b.t - a.t);
}
function horasMec(n, desde) {
  const ot = avisos().filter(a => (a.est === 'CERRADA' || a.est === 'EN REVISIÓN') && norm(a.cerro) === norm(n) && (a.tCierre || 0) >= desde).reduce((s, a) => s + (+a.horas || 0), 0);
  const ac = actsAll().filter(a => norm(a.mec) === norm(n) && a.t >= desde);
  const tipos = {}; ac.forEach(a => tipos[a.tipo] = (tipos[a.tipo] || 0) + (+a.horas || 0));
  return {ot, otras: ac.reduce((s, a) => s + (+a.horas || 0), 0), tipos};
}
const saveTarea = () => sv('mp_tarea', S.tarea);
function formTarea() {
  const f = S.tform, misOT = avisos().filter(a => a.est === 'OT ABIERTA' && norm(a.mec) === norm(me().n));
  return `<div class="h3">${f.manual ? 'Cargar una tarea ya hecha' : 'Terminar la tarea'}</div>
<label>Tipo de tarea</label><div class="chips">${TIPOS_T.map(t => `<button type="button" data-ttipo="${esc(t)}" aria-pressed="${f.tipo === t}">${t}</button>`).join('')}</div>
<label for="t-txt">¿Qué hiciste?</label><textarea id="t-txt" data-tf="txt" placeholder="Ej.: fui a buscar filtros y aceite para el service del Lonking">${esc(f.txt || '')}</textarea>
<label for="t-lug">Lugar o proveedor <span class="note">(opcional)</span></label><input id="t-lug" data-tf="lugar" placeholder="Ej.: Florindo repuestos, Banco, Finning" value="${esc(f.lugar || '')}">
<label for="t-ot">¿Es para alguna OT? <span class="note">(opcional)</span></label><select id="t-ot" data-tf="ot"><option value="">No / ninguna</option>${misOT.map(a => `<option value="${esc(a.ot + ' · ' + a.eq)}" ${f.ot === a.ot + ' · ' + a.eq ? 'selected' : ''}>${esc(a.ot)} · ${esc(a.eq)}</option>`).join('')}</select>
<div class="two">${f.manual ? `<div><label for="t-fe">Fecha</label><input id="t-fe" data-tf="fecha" type="date" value="${esc(f.fecha)}"></div>` : ''}<div><label for="t-h">Horas</label><input id="t-h" data-tf="horas" type="number" inputmode="decimal" step="0.25" min="0" value="${esc(f.horas)}"></div></div>
<button class="go" type="button" id="tsave">Guardar tarea</button><button class="ghost" type="button" id="tcancel">Cancelar</button>`;
}

const V = {
inicio() {
  const mias = misCamionetas(), e = S.draft.eq && eqById(S.draft.eq);
  const ico = (p) => `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  return `<div class="h3">Hola, ${esc(me().n.split(' ')[0])}</div><p class="meta" style="margin:-6px 0 12px">¿Qué querés hacer?</p>
${pushCard()}
${e && S.draft.qr ? `<div class="card"><div class="meta">Equipo leído por QR</div><div class="eq">${esc(e.n)}</div></div>` : ''}
<button class="big" type="button" data-go="nuevo"><span class="bi a">${ico('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>')}</span><span><b>Aviso de falla</b><small>Algo no anda en un equipo: avisale a Mantenimiento</small></span></button>
${(() => { const n = ['rep', 'ver'].includes(role()) ? novedades(avisos()).length : 0; return n ? `<button class="card" type="button" data-tab="mios" style="background:#e8f1ec;border-color:#b9d3c3"><b>🔔 ${n} ${n > 1 ? 'novedades' : 'novedad'} en tus avisos</b><div class="meta">Tocá para ver cómo van</div></button>` : ''; })()}
<button class="big" type="button" data-go="control"><span class="bi g">${ico('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>')}</span><span><b>Control semanal</b><small>Camionetas: kilometraje, fluidos y estado general</small></span></button>
<button class="big" type="button" data-go="ficha"><span class="bi n">${ICO.ficha}</span><span><b>Ficha de un equipo</b><small>Estado, horómetro o km, service e historial</small></span></button>
${mias.length ? `<div class="meta" style="margin:16px 0 6px;font-weight:600">Tus camionetas</div>` + mias.map(c => `<button class="card" type="button" data-ckgo="${esc(c.id)}"><div class="k"><span class="eq" style="font-size:15px">${esc(c.n)}</span>${estadoCtl(c)}</div><div class="meta">${ultCtl(c) ? 'Último control: ' + fmtD(ultCtl(c).t) + ' · ' + esc(ultCtl(c).por) : 'Sin controles cargados'}</div></button>`).join('') : ''}`;
},
control() {
  const c = S.ck, e = c.eq && eqById(c.eq), mias = misCamionetas();
  if (!e) return `<button class="back" type="button" data-tab="inicio">← Inicio</button><div class="h3">Control semanal</div>
${mias.length ? `<label>Tus camionetas</label><div class="egrid">${mias.map(m => eqCard(m, 'data-keq')).join('')}</div>` : ''}
<label for="k-q">${mias.length ? 'Otra camioneta' : '¿Qué camioneta?'}</label><input id="k-q" type="search" placeholder="Patente, modelo o usuario" value="${esc(S.kq || '')}" autocomplete="off">
<div id="klist" style="margin-top:10px">${ckList()}</div>`;
  const u = ultCtl(e), row = (lbl, opts, key, i) => `<div style="margin-top:10px"><div class="meta" style="font-weight:600;margin-bottom:6px">${lbl}</div><div class="chips">${opts.map(o => `<button type="button" data-${key}="${i}|${esc(o)}" aria-pressed="${c[key][i] === o}">${o}</button>`).join('')}</div></div>`;
  return `<button class="back" type="button" data-tab="inicio">← Inicio</button><div class="h3">Control semanal</div>
<div class="card"><div class="k"><div><div class="meta">${c.qr ? 'Camioneta leída por QR' : 'Camioneta'}</div><div class="eq">${esc(e.n)}</div><div class="meta">${esc(e.asig || 'Sin asignar')}</div></div><button class="net" type="button" data-kcambiar>Cambiar</button></div>
<div class="meta" style="margin-top:6px">${u ? 'Último control: ' + fmtD(u.t) + ' · ' + esc(u.por) : 'Todavía no tiene controles cargados'}</div></div>
<label for="k-km">Kilometraje actual (km)</label><input id="k-km" type="number" inputmode="numeric" min="0" step="1" placeholder="Solo números, sin puntos" value="${esc(c.km)}">${lecHint(e)}
<label>Control de fluidos</label>${CK_FLU.map((f, i) => row(f, CK_FLU_O, 'flu', i)).join('')}
<label>Estado general</label>${CK_EST.map((f, i) => row(f, CK_EST_O, 'est', i)).join('')}
<label>¿Hay testigos encendidos en el tablero?</label><div class="chips"><button type="button" data-test="No" aria-pressed="${c.test === 'No'}">No</button><button type="button" data-test="Sí" aria-pressed="${c.test === 'Sí'}">Sí</button></div>
<label for="k-obs">Observaciones <span class="note">(opcional)</span></label><textarea id="k-obs" placeholder="Ruidos, pérdidas, golpes, testigo encendido…">${esc(c.obs)}</textarea>
<button class="go" type="button" id="ksend">${S.online ? 'Enviar control' : 'Guardar y enviar con señal'}</button>`;
},
nuevo() {
  const d = S.draft, e = d.eq && eqById(d.eq);
  const canScan = 'BarcodeDetector' in window && navigator.mediaDevices;
  return `<button class="back" type="button" data-tab="inicio">← Inicio</button><div class="h3">Aviso de falla</div>
${e ? `<div class="card"><div class="k"><div><div class="meta">${d.qr ? 'Equipo leído por QR' : 'Equipo elegido'}</div><div class="eq">${esc(e.n)}</div><div class="meta">${esc(e.g)}${e.loc ? ' · ' + esc(e.loc) : ''}</div></div><button class="net" type="button" data-cambiar>Cambiar</button></div></div>` : `
<label>¿Qué equipo?</label>
${canScan ? '<button class="go" style="margin-top:0" type="button" id="scan">Escanear QR del equipo</button><p class="meta" style="text-align:center;margin:10px 0 4px">o buscalo en la lista</p>' : '<p class="meta" style="margin:0 0 8px">Si el equipo tiene QR, leelo con la cámara del celular. Si no, buscalo acá:</p>'}
<input id="f-q" type="search" placeholder="Escribí patente, modelo o finca" value="${esc(S.q)}" autocomplete="off">
${S.recent && eqById(S.recent) ? `<div class="meta" style="margin-top:10px">Último que usaste</div><div class="egrid" style="margin-top:6px">${eqCard(eqById(S.recent), 'data-eq')}</div>` : ''}
<div id="eqlist">${eqList()}</div>`}
${e && e.med ? `<label for="f-lec">${lecLabel(e)} <span class="note">(opcional)</span></label><input id="f-lec" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Lectura del tablero" value="${esc(d.lec)}">${lecHint(e)}` : ''}
<label>Tipo de falla</label><div class="fgrid">${FALLAS.map(f => `<button type="button" class="fcard" data-falla="${f}" aria-pressed="${d.falla === f}"><span class="fico">${svg(FICO[f] || FICO.Otro)}</span><span>${f.replace('/', '/<wbr>')}</span></button>`).join('')}</div>
<label>¿El equipo puede seguir trabajando?</label><div class="pgrid"><button type="button" class="pcard pa" data-par="no" aria-pressed="${d.parado === 'no'}"><span class="fico">${svg('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.01"/>')}</span><span><b>Sí, con alerta</b><small>Funciona, pero con la falla</small></span></button><button type="button" class="pcard pp" data-par="si" aria-pressed="${d.parado === 'si'}"><span class="fico">${svg('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>')}</span><span><b>No, está parado</b><small>No se puede usar · urgente</small></span></button></div>
<label for="f-txt">Descripción de la falla</label><textarea id="f-txt" placeholder="Ej.: pérdida de aceite debajo del motor">${esc(d.txt)}</textarea>
<label>Fotos (opcional, hasta 3)</label>
<div class="photos">${d.fotos.map((u, i) => `<div class="ph"><img alt="Foto ${i + 1}" src="${u}"><button type="button" data-delf="${i}" aria-label="Quitar foto">✕</button></div>`).join('')}${d.fotos.length < 3 ? '<label class="addph" style="margin:0">+ Foto<input type="file" accept="image/*" data-foto="draft" hidden></label>' : ''}</div>
<button class="go" type="button" id="send">${S.online ? 'Enviar aviso' : 'Guardar y enviar con señal'}</button>`;
},
mios(L) {
  const l = L.filter(a => norm(a.por) === norm(me().n)).sort((a, b) => b.t - a.t);
  if (S.sel) return detalle(L.find(a => a.id === S.sel), 'Mis avisos');
  const nov = new Set(novedades(L).map(a => a.id));
  return `<div class="h3">Mis avisos</div>` + (l.length ? l.map(a => cardAviso(a, `${nov.has(a.id) ? '<span class="pill pR" style="margin-top:4px">Novedad</span> ' : ''}<div class="meta">${a.pend ? 'Se envía cuando haya señal' : EST_TXT[a.est] || a.est}${a.ot && a.est !== 'NUEVO' ? ' · ' + esc(a.ot) : ''}</div>`)).join('') : vacio('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', 'Todavía no cargaste avisos', 'Cuando algo no ande en un equipo, avisá desde Inicio.'));
},
tareas() {
  if (S.tform) return formTarea();
  const lun = lunes(), hoy0 = new Date().setHours(0, 0, 0, 0), h = horasMec(me().n, hoy0), w = horasMec(me().n, lun), t = S.tarea;
  const list = actsAll().filter(a => norm(a.mec) === norm(me().n)).slice(0, 25);
  let dia = '';
  return `<div class="h3">Otras tareas</div><p class="meta" style="margin:-6px 0 12px">Todo lo que hacés fuera de las OT: repuestos, pagos, trámites, traslados…</p>
<div class="two"><div class="kpi"><span>Hoy</span><b style="font-size:22px">${fh(h.ot + h.otras)}</b><span>${fh(h.ot)} en OT · ${fh(h.otras)} otras</span></div><div class="kpi"><span>Esta semana</span><b style="font-size:22px">${fh(w.ot + w.otras)}</b><span>${fh(w.ot)} en OT · ${fh(w.otras)} otras</span></div></div>
${t ? `<div class="card" style="margin-top:12px;border-color:var(--g)"><div class="meta">${t.start ? 'Tarea en curso' : 'Tarea en pausa'}</div><div class="eq">${esc(t.tipo)}</div>
<div style="text-align:center"><b id="tmr2" style="font-size:34px;font-variant-numeric:tabular-nums">${hms(tmrSeg(t))}</b></div>
<div style="display:flex;gap:8px;justify-content:center;margin-top:6px">${t.start ? '<button class="net" type="button" data-tt="pause">❚❚ Pausa</button>' : '<button class="net" type="button" data-tt="resume">▶ Seguir</button>'}<button class="net" type="button" data-tt="stop">■ Terminé</button><button class="net" type="button" data-tt="cancel">Descartar</button></div></div>`
  : `<div class="meta" style="margin:14px 0 6px;font-weight:600">¿Qué vas a hacer? Tocá y arranca el cronómetro</div><div class="chips">${TIPOS_T.map(x => `<button type="button" data-tini="${esc(x)}">${x}</button>`).join('')}</div>
<button class="ghost" type="button" id="tmanual">Cargar una tarea ya hecha</button>`}
<div class="meta" style="margin:16px 0 6px;font-weight:600">Últimas tareas</div>
${list.length ? list.map(a => { const d = fmtDia(a.t), hd = d !== dia ? `<div class="meta" style="margin:10px 0 4px">${d}</div>` : ''; dia = d;
  return hd + `<div class="card" style="padding:10px 12px"><div class="k"><b>${esc(a.tipo)}</b><span class="pill ${a.pend ? 'pQ' : 'pS'}">${a.pend ? 'Sin enviar' : fh(a.horas)}</span></div>${a.txt ? `<div class="meta">${esc(a.txt)}</div>` : ''}<div class="meta">${[a.lugar, a.ot].filter(Boolean).map(esc).join(' · ')}</div></div>`; }).join('')
  : vacio('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>', 'Sin tareas cargadas', 'Cuando salgas a buscar repuestos o a hacer un trámite, registralo acá.')}`;
},
hist(L) {
    if (S.sel) { const a = L.find(x => x.id === S.sel); if (a) return detalle(a, 'Historial'); S.sel = null; }
    const l = histFiltrados(L), per = S.hper || '30', est = S.hest || 'todos';
    const P = [['7', '7 días'], ['30', '30 días'], ['90', '3 meses'], ['365', '1 año'], ['todo', 'Todo']];
    const E = [['todos', 'Todos'], ['abiertos', 'Abiertos'], ['parados', 'Parados'], ['CERRADA', 'Resueltos'], ['DESCARTADO', 'Descartados']];
    const n = f => l.filter(f).length;
    return `<div class="h3">Historial de avisos</div>
<input id="h-q" type="search" placeholder="Buscar por equipo, aviso, OT, falla o persona" value="${esc(S.hq || '')}" autocomplete="off">
<div class="efl">${P.map(([k, t]) => `<button type="button" data-hper="${k}" aria-pressed="${per === k}">${t}</button>`).join('')}</div>
<div class="efl" style="margin-top:0">${E.map(([k, t]) => `<button type="button" data-hest="${k}" aria-pressed="${est === k}">${t}</button>`).join('')}</div>
<div class="hkpi"><div><b>${l.length}</b><small>avisos</small></div><div><b>${n(a => ['NUEVO', 'OT ABIERTA', 'EN REVISIÓN'].includes(a.est))}</b><small>abiertos</small></div><div><b>${n(a => a.est === 'CERRADA')}</b><small>resueltos</small></div><div><b>${n(a => a.parado)}</b><small>con equipo parado</small></div></div>
<button type="button" class="ghost" id="hcsv" style="margin:4px 0 6px">Descargar en Excel (CSV)</button>
<div id="hlist">${histList(L)}</div>`;
  },
bandeja(L) {
  if (S.sel) {
    const a = L.find(x => x.id === S.sel);
    if (!a) { S.sel = null; return V.bandeja(L); }
    if (role() !== 'ges') return detalle(a, 'Gestión');
    if (a.est === 'NUEVO') return gestion(a);
    if (a.est === 'EN REVISIÓN' && !a.pend) return revision(a);
    if (a.est === 'OT ABIERTA' && S.cerrando) return cerrar(a, 'Bandeja');
    return detalle(a, 'Bandeja');
  }
  const F = [['NUEVO', 'Nuevos'], ['EN REVISIÓN', 'En revisión'], ['OT ABIERTA', 'OT abiertas'], ['CERRADA', 'Cerradas'], ['DESCARTADO', 'Descartados']];
  const l = L.filter(a => a.est === S.filter).sort((a, b) => S.filter === 'NUEVO' ? (b.parado - a.parado) || (a.t - b.t) : S.filter === 'OT ABIERTA' ? ordenOT(a, b) : (b.tAprob || b.tCierre || b.t) - (a.tAprob || a.tCierre || a.t));
  return `<div class="seg">${F.map(([k, t]) => { const n = L.filter(a => a.est === k).length; return `<button type="button" data-f="${k}" aria-pressed="${S.filter === k}">${t} · ${n}</button>`; }).join('')}</div>` +
    (l.length ? l.map(a => S.filter === 'OT ABIERTA' || S.filter === 'EN REVISIÓN' ? otCard(a, true) : cardAviso(a, a.mec ? `<div class="meta">→ ${esc(a.mec)} · ${esc(a.dec)}</div>` : '')).join('') : vacio('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>', '¡Todo al día!', 'No hay nada en esta lista.'));
},
tablero(L) {
  const TODO = L; L = L.filter(a => (a.t || 0) >= Date.now() - 60 * 864e5 || ['NUEVO', 'OT ABIERTA', 'EN REVISIÓN'].includes(a.est));
  const ab = L.filter(a => a.est === 'NUEVO' || a.est === 'OT ABIERTA');
  const conOt = L.filter(a => a.tOt && a.t), cerr = L.filter(a => a.est === 'CERRADA' && a.tCierre && a.tOt);
  const prom = (l, f) => l.length ? l.reduce((s, a) => s + f(a), 0) / l.length : null;
  const hOt = prom(conOt, a => (a.tOt - a.t) / 36e5), dCi = prom(cerr, a => (a.tCierre - a.tOt) / 864e5);
  const venc = L.filter(a => a.est === 'OT ABIERTA' && a.obj && a.obj < Date.now() - 864e5 / 2).length;
  const cnt = {}; L.forEach(a => cnt[a.eq] = (cnt[a.eq] || 0) + 1);
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top[0] ? top[0][1] : 1;
  const mec = {}; L.filter(a => a.est === 'OT ABIERTA').forEach(a => mec[a.mec] = (mec[a.mec] || 0) + 1);
  const hs = L.filter(a => a.est === 'CERRADA').reduce((s, a) => s + (+a.horas || 0) * (+a.pers || 1), 0);
  const n1 = x => x == null ? '—' : x.toLocaleString('es-AR', {maximumFractionDigits: 1});
  return `<div class="h3">Tablero · últimos 60 días</div>
<div class="two"><div class="kpi"><b>${ab.length}</b><span>abiertos · ${ab.filter(a => a.parado).length} con equipo parado</span></div><div class="kpi"><b>${venc}</b><span>OT vencidas (pasó la fecha objetivo)</span></div>
<div class="kpi"><b>${n1(hOt)} h</b><span>de aviso a OT (promedio)</span></div><div class="kpi"><b>${n1(dCi)} d</b><span>de OT a cierre (promedio)</span></div></div>
${graficos(TODO)}
<div class="card" style="margin-top:10px"><b>Abiertos por criticidad</b>${['A', 'B', 'C'].map(c => `<div class="k meta" style="margin-top:8px"><span>${CRIT[c]}</span><span class="pill p${c}">${ab.filter(a => a.crit === c).length}</span></div>`).join('')}<div class="k meta" style="margin-top:8px"><span>Sin clasificar</span><span class="pill pS">${ab.filter(a => !a.crit).length}</span></div></div>
<div class="card"><b>OT abiertas por responsable</b>${Object.keys(mec).length ? Object.entries(mec).map(([m, n]) => `<div class="k meta" style="margin-top:8px"><span>${esc(m || 'Sin asignar')}</span><b>${n}</b></div>`).join('') : '<div class="meta" style="margin-top:6px">Ninguna.</div>'}<div class="meta" style="margin-top:10px">Horas-hombre en OT cerradas: <b>${n1(hs)} h</b></div></div>
<div class="card"><b>Equipos con más avisos</b>${top.length ? top.map(([e, n]) => `<div class="meta" style="margin-top:8px">${esc(e)} · ${n}</div><div class="bar"><i style="width:${n / mx * 100}%;background:var(--a)"></i></div>`).join('') : '<div class="meta" style="margin-top:6px">Todavía no hay avisos.</div>'}</div>
${(() => { const ms = S.data.mecanicos || []; if (!ms.length) return ''; const d7 = Date.now() - 7 * 864e5;
  const rows = ms.map(m => ({m, h: horasMec(m.n, d7)})), mx = Math.max(1, ...rows.map(r => r.h.ot + r.h.otras));
  return `<div class="card"><b>Ocupación de mecánicos · últimos 7 días</b><div class="meta" style="margin-top:2px"><span style="color:var(--g)">■</span> en OT · <span style="color:var(--b)">■</span> otras tareas</div>` + rows.map(({m, h}) => `<div style="margin-top:10px"><div class="k meta"><span><b style="color:var(--ink)">${esc(m.n)}</b></span><span>${fh(h.ot + h.otras)}</span></div>
<div class="bar" style="display:flex"><i style="width:${h.ot / mx * 100}%"></i><i style="width:${h.otras / mx * 100}%;background:var(--b)"></i></div>
<div class="note">${fh(h.ot)} en OT${h.otras ? ' · ' + Object.entries(h.tipos).sort((a, b) => b[1] - a[1]).map(([t, v]) => esc(t) + ' ' + fh(v)).join(' · ') : ''}</div></div>`).join('') + '</div>'; })()}
${(() => { const fu = camionetas().filter(sinControl), cs = camionetas().filter(c => !sinControl(c)); if (!cs.length) return ''; const ok = cs.filter(hechoSemana), pend = cs.filter(c => !hechoSemana(c)); return `<div class="card"><b>Control semanal de camionetas</b><div class="meta" style="margin-top:6px">${ok.length} de ${cs.length} hechos esta semana${fu.length ? ` · ${fu.length} fuera de uso no se piden` : ''}</div><div class="bar"><i style="width:${ok.length / cs.length * 100}%"></i></div>${pend.length ? `<div class="meta" style="margin-top:10px;font-weight:600">Pendientes</div>` + pend.map(c => `<div class="k meta" style="margin-top:6px"><span>${esc(c.n)}</span><span>${esc(c.asig || 'Sin asignar')}</span></div>`).join('') : ''}</div>`; })()}
<p class="note">Datos al ${fmt(S.data.hora)}. Todo queda en la hoja APP AVISOS de RODADOS.</p>`;
},
misot(L) {
  if (S.sel) { const a = L.find(x => x.id === S.sel); return a ? (a.est === 'OT ABIERTA' ? cerrar(a, 'Mis OT') : detalle(a, 'Mis OT')) : (S.sel = null, V.misot(L)); }
  const mias = L.filter(a => a.est === 'OT ABIERTA' && norm(a.mec) === norm(me().n)).sort(ordenOT);
  const hoy0 = new Date(); hoy0.setHours(0, 0, 0, 0); const fin = hoy0.getTime() + 864e5;
  const venc = mias.filter(a => a.obj && a.obj < hoy0.getTime()), hoy = mias.filter(a => !a.obj || a.obj < fin);
  const F = [['todas', 'Todas', mias], ['hoy', 'Para hoy', hoy], ['venc', 'Vencidas', venc]];
  const f = F.find(x => x[0] === S.otf) || F[0];
  return `<div class="h3">Mis OT</div><div class="seg">${F.map(([k, t, l]) => `<button type="button" data-otf="${k}" aria-pressed="${f[0] === k}">${t} · ${l.length}</button>`).join('')}</div>` +
    (f[2].length ? f[2].map(a => otCard(a, false)).join('') : (mias.length ? vacio('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', 'Nada en este filtro', '') : vacio('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>', '¡Todo al día!', 'No tenés OT pendientes. Cuando te asignen una, aparece acá.')));
},
hechas(L) {
  if (S.sel) return detalle(L.find(a => a.id === S.sel), 'Terminadas');
  const l = L.filter(a => (a.est === 'CERRADA' || a.est === 'EN REVISIÓN') && (norm(a.mec) === norm(me().n) || norm(a.cerro) === norm(me().n))).sort((a, b) => (b.tCierre || 0) - (a.tCierre || 0));
  return `<div class="h3">OT terminadas</div>` + (l.length ? l.map(a => `<button class="card" type="button" data-sel="${esc(a.id)}"><div class="k"><span class="id">${esc(a.ot)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.trab)}</div><div class="meta">${fmtD(a.tCierre)} · ${a.est === 'EN REVISIÓN' ? 'esperando aprobación' : 'Ver OT →'}</div></button>`).join('') : vacio('<path d="M9 11l3 3L22 4"/>', 'Todavía no terminaste OT', ''));
},
ficha() {
  const e = S.ficha && eqById(S.ficha);
  if (!e) return `<button class="back" type="button" data-tab="inicio">← Inicio</button><div class="h3">Ficha de equipo</div>
<input id="fq" type="search" placeholder="Patente, modelo o finca" value="${esc(S.fq || '')}" autocomplete="off"><div id="fqlist" style="margin-top:10px">${fichaList()}</div>`;
  const u = unidad(e), rest = e.prox && e.lec ? e.prox - e.lec : null;
  const pr = rest == null ? '<span class="meta">Sin dato</span>' : rest < 0 ? `<b style="color:#b3261e">Vencido ${nf(-rest)} ${u}</b>` : `<b style="color:${rest < (u === 'km' ? 1000 : 50) ? '#9a6700' : 'var(--g)'}">En ${nf(rest)} ${u}</b>`;
  const h = (S.data.hist || {})[e.id] || [], abierta = h.find(x => x.est === 'OT ABIERTA' || x.est === 'NUEVO' || x.est === 'EN REVISIÓN');
  const u2 = ultCtl(e);
  return `<button class="back" type="button" data-tab="inicio">← Inicio</button>
<div class="card"><div class="fhero">${fotoFicha(e)}<div style="flex:1;min-width:0"><div class="k"><div><div class="eq" style="font-size:19px">${esc(e.n)}</div><div class="meta">${esc(e.g)}${e.loc ? ' · ' + esc(e.loc) : ''}</div></div>${estPill(e.est)}</div></div></div>
<div class="two" style="margin-top:10px"><div class="kpi" style="background:var(--bg)"><span>${e.med === 'Km' ? 'Kilometraje' : 'Horómetro'}</span><b style="font-size:20px">${e.lec ? nf(e.lec) + ' ' + u : '—'}</b><span>${e.lecF ? fmtD(e.lecF) : ''}</span></div>
<div class="kpi" style="background:var(--bg)"><span>Próximo service</span><div style="font-size:16px;margin-top:4px">${pr}</div><span>${e.prox ? 'a los ' + nf(e.prox) + ' ' + u : ''}</span></div></div>
${esCamioneta(e) ? `<div class="meta" style="margin-top:8px">Control semanal: ${u2 ? fmtD(u2.t) + ' · ' + esc(u2.por) : 'sin controles'} ${estadoCtl(e)}</div>` : ''}</div>
<div class="two"><button class="big sm" type="button" data-fav="${esc(e.id)}"><span class="bi a">${ICO.alerta}</span><span><b>Aviso</b></span></button>
${esCamioneta(e) ? `<button class="big sm" type="button" data-ckgo="${esc(e.id)}"><span class="bi g">${ICO.check}</span><span><b>Control</b></span></button>` : `<button class="big sm" type="button" data-lecopen><span class="bi g">${ICO.gauge}</span><span><b>Lectura</b></span></button>`}</div>
<div class="card" id="lecbox" ${S.lecOpen || esCamioneta(e) ? '' : 'hidden'}><label for="l-val" style="margin-top:0">${lecLabel(e)}</label><div style="display:flex;gap:8px"><input id="l-val" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Lectura del tablero"><button class="net" type="button" id="lsend" style="min-height:46px;padding:0 16px">Guardar</button></div></div>
${resumenFicha(e)}
<div class="meta" style="margin:14px 0 6px;font-weight:600">Historial del equipo</div>
${abierta ? `<div class="note" style="margin-bottom:6px">Tiene un trabajo abierto: <b>${esc(abierta.ot || abierta.id)}</b></div>` : ''}
${h.length || e.lecF || u2 ? lineaTiempo(e, h, u2) : '<p class="meta">Todavía no hay trabajos cargados desde la app.</p>'}`;
}

};

function gestion(a) {
  const e = eqById(a.eqId) || {};
  const mecs = (S.data.mecanicos || []).slice().sort((x, y) => ((y.area === e.area) - (x.area === e.area)));
  const g = S.gdraft && S.gdraft.id === a.id ? S.gdraft : (S.gdraft = {id: a.id, crit: a.parado ? 'A' : '', estHoja: a.parado ? 'fuera' : 'sin', dec: DEC[0], mec: mecs[0] ? mecs[0].n : '', prov: '', obj: ''});
  const ext = g.dec === 'Proveedor externo', cev = g.dec === 'Taller Cevil';
  const provs = [...new Set(avisos().map(x => String(x.mec || '')).filter(m => /^Proveedor: /.test(m)).map(m => m.slice(11)))].sort();
  if (!g.obj) { const d = new Date(); d.setDate(d.getDate() + ({A: 0, B: 2, C: 7}[g.crit] ?? 2)); g.obj = isoDay(d); }
  return `<button class="back" type="button" data-back>← Bandeja</button>
<div class="card"><div class="k"><span class="id">${esc(a.id)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)}${a.parado ? ' · <b style="color:var(--a)">equipo parado</b>' : ''} · ${esc(a.por)} · ${fmt(a.t)}</div><p style="margin:8px 0 0;white-space:pre-wrap">${esc(a.txt || '(sin comentario)')}</p>${a.fotos ? `<div class="meta" style="margin-top:6px">${fotosLinks(a.fotos)}</div>` : ''}</div>
${a.pend ? '<p class="meta">Este aviso todavía no llegó al servidor.</p>' : `
<label>Criticidad</label><div class="chips">${Object.entries(CRIT).map(([k, t]) => `<button type="button" data-crit="${k}" aria-pressed="${g.crit === k}">${t}</button>`).join('')}</div>
<label for="g-dec">Decisión</label><select id="g-dec">${DEC.map(o => `<option ${o === g.dec ? 'selected' : ''}>${o}</option>`).join('')}</select>
${cev ? `<div class="note" style="margin-top:10px">La OT queda a cargo del <b>Taller Cevil</b>, sin asignar a un mecánico de la app. Cuando terminen el trabajo, abrila desde la Bandeja y tocá <b>Cerrar esta OT</b>.</div>` : ext ? `<label for="g-prov">Proveedor que lo resuelve</label><input id="g-prov" list="g-provs" placeholder="Ej.: Concesionario, gomería, taller eléctrico…" value="${esc(g.prov)}"><datalist id="g-provs">${provs.map(p => `<option value="${esc(p)}">`).join('')}</datalist><div class="note" style="margin-top:6px">No se asigna a ningún mecánico. La OT queda a cargo de Mantenimiento: cuando el proveedor termine, abrila desde la Bandeja y tocá <b>Cerrar esta OT</b>.</div>` : `<label for="g-mec">Mecánico responsable</label><select id="g-mec">${mecs.map(m => `<option ${m.n === g.mec ? 'selected' : ''} value="${esc(m.n)}">${esc(m.n)} · ${esc(m.area)}</option>`).join('')}</select>`}
<label for="g-obj">Fecha objetivo</label><input id="g-obj" type="date" value="${g.obj}">
<label>Estado del equipo en la planilla</label><div class="chips">${[['sin', 'Sin cambios'], ['alerta', 'En alerta'], ['fuera', 'Fuera de uso']].map(([k, t]) => `<button type="button" data-esth="${k}" aria-pressed="${g.estHoja === k}">${t}</button>`).join('')}</div>${e.est ? `<div class="note" style="margin-top:6px">Hoy figura: <b>${esc(e.est)}</b></div>` : ''}
<button class="go" type="button" id="mkot">${g.dec === 'Descartar' ? 'Descartar aviso' : 'Crear OT'}</button>`}`;
}

function cerrar(a, back) {
  const c = S.cierre.id === a.id ? S.cierre : (S.cierre = {id: a.id, fotos: [], act: true, trab: '', horas: '', pers: '1', rep: '', hor: '', est: 'Operativo', firma: '', crep: '', cmo: '', prep: ''});
  const ges = role() === 'ges';
  return `<button class="back" type="button" data-back>← ${back}</button>
<div class="card oc c${a.crit || 'X'}"><div class="k"><span class="id">${esc(a.ot)} · ${esc(a.id)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)} · avisó ${esc(a.por)} el ${fmt(a.t)}</div><p style="margin:6px 0 0;white-space:pre-wrap">${esc(a.txt)}</p>${a.fotos ? `<div class="meta" style="margin-top:6px">${fotosLinks(a.fotos)}</div>` : ''}<div style="margin-top:6px">${vence(a)}</div>
${a.rev ? `<div class="err" style="background:#fff3cd;color:#6b4e00">Devuelta por Mantenimiento: ${esc(a.rev)}</div>` : ''}</div>
${cronometro(a)}
<div class="h3" style="margin-top:16px">${ges ? 'Cerrar la OT' : 'Terminar el trabajo'}</div>
<label for="c-trab">Trabajo realizado</label><textarea id="c-trab" data-c="trab" placeholder="Qué se hizo">${esc(c.trab)}</textarea>
<div class="two"><div><label for="c-h">Horas de trabajo</label><input id="c-h" data-c="horas" type="number" inputmode="decimal" step="0.25" min="0" value="${esc(c.horas)}"></div><div><label for="c-p">Personas</label><input id="c-p" data-c="pers" type="number" inputmode="numeric" min="1" value="${esc(c.pers)}"></div></div>
<label for="c-rep">Repuestos y N° de pedido</label><input id="c-rep" data-c="rep" placeholder="Ej.: lámpara 24V · PC 8593" value="${esc(c.rep)}">
<div class="costbox"><div class="two"><div><label for="c-crep">Costo de repuestos ($)</label><input id="c-crep" data-c="crep" inputmode="numeric" placeholder="0" value="${esc(c.crep)}"></div><div><label for="c-cmo">Mano de obra externa ($)</label><input id="c-cmo" data-c="cmo" inputmode="numeric" placeholder="0" value="${esc(c.cmo)}"></div></div>
<label for="c-prep">Proveedor de los repuestos</label><input id="c-prep" data-c="prep" list="c-preps" placeholder="Ej.: El Emporio · Dim Toledo SRL" value="${esc(c.prep)}"><datalist id="c-preps">${provsRep().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
<div class="costtot"><span>Total de la OT</span><b id="c-tot">${plata(aNum(c.crep) + aNum(c.cmo))}</b></div><p class="note" style="margin:4px 0 0">Opcional. Si no sabés el costo, dejalo vacío y lo completa Mantenimiento.</p></div>
<label for="c-hor">${lecLabel(eqById(a.eqId))}</label><input id="c-hor" data-c="hor" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Lectura del tablero" value="${esc(c.hor)}">${lecHint(eqById(a.eqId))}
<label>Fotos del trabajo (hasta 3)</label>
<div class="photos">${c.fotos.map((u, i) => `<div class="ph"><img alt="Foto ${i + 1}" src="${u}"><button type="button" data-delc="${i}" aria-label="Quitar foto">✕</button></div>`).join('')}${c.fotos.length < 3 ? '<label class="addph" style="margin:0">+ Foto<input type="file" accept="image/*" data-foto="cierre" hidden></label>' : ''}</div>
<label for="c-est">¿Cómo queda el equipo?</label><select id="c-est" data-c="est">${['Operativo', 'Operativo con observación', 'Sigue parado'].map(o => `<option ${o === c.est ? 'selected' : ''}>${o}</option>`).join('')}</select>
${ges ? `<label style="display:flex;gap:10px;align-items:center;font-weight:500;margin-top:12px"><input type="checkbox" id="c-act" style="width:22px;min-height:22px;height:22px" ${c.act ? 'checked' : ''}> Actualizar el estado del equipo en la planilla</label>` : ''}
<label>Firma ${ges ? '<span class="note">(opcional)</span>' : 'del mecánico'}</label>
<div class="sigbox"><canvas id="sig" aria-label="Espacio para firmar con el dedo"></canvas><button class="net" type="button" id="sigclr">Borrar</button><span class="note">Firmá con el dedo</span></div>
<button class="go" type="button" id="close">${ges ? 'Cerrar OT' : 'Terminar y enviar a revisión'}</button>`;
}

function detalle(a, back) {
  if (!a) { S.sel = null; return V[S.tab](avisos()); }
  marcarVisto(a);
  const cerrada = a.est === 'CERRADA', trab = cerrada || a.est === 'EN REVISIÓN';
  return `<button class="back" type="button" data-back>← ${back}</button>
${seguimiento(a)}
<div class="doc"><div class="hd"><b>${cerrada ? 'Orden de trabajo ' + esc(a.ot) : a.est === 'EN REVISIÓN' ? esc(a.ot) + ' · en revisión' : a.ot ? esc(a.ot) + ' · en curso' : 'Aviso ' + esc(a.id)}</b><img src="logo.png" alt="Grupo MP"></div>
<dl><dt>Equipo</dt><dd>${esc(a.eq)}</dd><dt>Aviso</dt><dd>${esc(a.id)} · ${esc(a.por)} · ${fmt(a.t)}</dd><dt>Falla</dt><dd>${esc(a.falla)}${a.parado ? ' · equipo parado' : ''}\n${esc(a.txt)}</dd>
${a.fotos ? `<dt>Fotos aviso</dt><dd>${fotosLinks(a.fotos)}</dd>` : ''}
<dt>Estado</dt><dd>${esc(EST_TXT[a.est] || a.est)}${a.pend ? ' (sin enviar)' : ''}</dd>
${a.crit ? `<dt>Criticidad</dt><dd>${CRIT[a.crit] || esc(a.crit)}</dd>` : ''}${a.dec ? `<dt>Decisión</dt><dd>${esc(a.dec)}${a.ges ? ' · ' + esc(a.ges) + ' · ' + fmt(a.tOt) : ''}</dd>` : ''}
${a.mec ? `<dt>${/^(Proveedor: |Taller Cevil)/.test(a.mec) ? 'Responsable' : 'Mecánico'}</dt><dd>${esc(a.mec)}${a.obj ? ' · para el ' + fmtD(a.obj) : ''}</dd>` : ''}
${trab ? `<dt>Trabajo</dt><dd>${esc(a.trab)}</dd><dt>Tiempo</dt><dd>${esc(a.horas || '—')} h · ${esc(a.pers || 1)} persona${+a.pers > 1 ? 's' : ''}</dd><dt>Repuestos</dt><dd>${esc(a.rep || '—')}</dd>${costoOT(a) ? `<dt>Costo</dt><dd>${a.crep ? 'Repuestos ' + plata(a.crep) + (a.prep ? ' (' + esc(a.prep) + ')' : '') : ''}${a.crep && a.cmo ? ' · ' : ''}${a.cmo ? 'Mano de obra ' + plata(a.cmo) : ''} · <b>${plata(costoOT(a))}</b></dd>` : ''}<dt>Horómetro / km</dt><dd>${esc(a.hor || '—')}</dd><dt>Estado final</dt><dd>${esc(a.estFin)}</dd><dt>Terminó</dt><dd>${esc(a.cerro)} · ${fmt(a.tCierre)}</dd>${a.aprobo ? `<dt>Aprobó</dt><dd>${esc(a.aprobo)} · ${fmt(a.tAprob)}</dd>` : ''}${a.fotosC ? `<dt>Fotos trabajo</dt><dd>${fotosLinks(a.fotosC)}</dd>` : ''}` : ''}</dl></div>
${cerrada && a.pdf ? `<a class="go noprint" style="display:block;text-align:center;text-decoration:none" href="${esc(a.pdf)}" target="_blank" rel="noopener">Ver PDF de la OT</a>` : ''}
${cerrada ? '<button class="ghost noprint" type="button" id="print">Imprimir esta pantalla</button>' : ''}
${role() === 'ges' && a.est === 'OT ABIERTA' && !a.pend ? '<button class="go noprint" type="button" id="gclose">Cerrar esta OT (proveedor externo u otro)</button>' : ''}`;
}

/* ---------- fotos ---------- */
function achicar(file) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const M = 1280, k = Math.min(1, M / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.7)); };
    img.onerror = () => ko(new Error('foto')); img.src = url;
  });
}

/* ---------- QR ---------- */
function eqDeTexto(t) {
  t = String(t || '');
  try { const u = new URL(t); const p = u.searchParams.get('eq'); if (p) t = p; } catch (e) {}
  return eqById(t.trim());
}
async function escanear() {
  let st;
  try { st = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}}); } catch (e) { toast('No pude abrir la cámara. Buscá el equipo en la lista.'); return; }
  const box = document.createElement('div'); box.className = 'scan';
  box.innerHTML = '<p>Apuntá al QR del equipo</p><video playsinline muted></video><button class="go" type="button" style="margin:12px;width:auto">Cancelar</button>';
  document.body.appendChild(box);
  const v = box.querySelector('video'); v.srcObject = st; await v.play().catch(() => {});
  const det = new BarcodeDetector({formats: ['qr_code']}); let fin = false;
  const stop = () => { fin = true; st.getTracks().forEach(t => t.stop()); box.remove(); };
  box.querySelector('button').onclick = stop;
  (async function loop() {
    if (fin) return;
    try { const r = await det.detect(v); if (r[0]) { const e = eqDeTexto(r[0].rawValue); if (e) { stop(); elegirEq(e.id, true); return; } else toast('Ese QR no es de un equipo cargado.'); } } catch (e) {}
    setTimeout(loop, 300);
  })();
}
function elegirEq(id, qr) { keep(); S.draft.eq = id; S.draft.qr = !!qr; S.q = ''; S.tab = 'nuevo'; S.sel = null; draw(); }

/* ---------- eventos ---------- */
let tt;
function toast(m) {
  const t = $('toast'); if (!t) return;
  const warn = /^(Elegí|Poné|Marcá|Completá|Escribí|Firmá|Pará|Contá|No |Sin |Ese QR)/.test(m);
  t.className = 'toast ' + (warn ? 'warn' : 'good');
  t.innerHTML = `<span class="ti">${warn ? '!' : '✓'}</span><span>${esc(m)}</span>`;
  t.hidden = false; requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(tt); tt = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 250); }, warn ? 4000 : 5000);
}
function keep() {
  const t = $('f-txt'); if (t) S.draft.txt = t.value;
  const lq = $('f-lec'); if (lq) S.draft.lec = lq.value;
  const kk = $('k-km'); if (kk) S.ck.km = kk.value;
  const ko = $('k-obs'); if (ko) S.ck.obs = ko.value;
  const g = S.gdraft; if (g && $('g-dec')) { g.dec = $('g-dec').value; if ($('g-mec')) g.mec = $('g-mec').value; if ($('g-prov')) g.prov = $('g-prov').value.trim(); g.obj = $('g-obj').value; }
}
function salir(m) { pushLogout(); S.res = null; S.ses = null; S.pin = ''; S.sel = null; S.msg = m || ''; localStorage.removeItem('mp_ses'); draw(); }

async function entrar() {
  const u = S.lu; if (!u) { S.msg = 'Elegí tu nombre.'; draw(); return; }
  S.busy = true; S.msg = ''; draw();
  try {
    const j = await api({a: 'login', u, p: S.pin});
    if (!j.ok) { S.msg = j.error || 'No se pudo ingresar.'; S.pin = ''; }
    else { S.ses = {u, p: S.pin, user: j.user}; S.data = {equipos: j.equipos, mecanicos: j.mecanicos, avisos: j.avisos, ctl: j.ctl || {}, hist: j.hist || {}, acts: j.acts || [], stats: j.stats || {}, hora: j.hora}; sv('mp_ses', S.ses); sv('mp_data', S.data); sv('mp_lastuser', u); S.lu = u; S.pin = ''; S.tab = ''; pushLogin(); if (S.pendAv) { abrirAviso(S.pendAv); S.pendAv = null; } if (S.pendEq) { const pe = eqById(S.pendEq); if (pe) { S.draft.eq = pe.id; S.draft.qr = true; S.ficha = pe.id; S.tab = 'ficha'; } S.pendEq = null; } }
  } catch (e) { S.msg = 'Sin señal. La primera vez tenés que ingresar con conexión.'; S.pin = ''; }
  S.busy = false; draw();
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
  if (t.id === 'pushon') { try { await OSx.Notifications.requestPermission(); await OSx.User.PushSubscription.optIn(); } catch (x) {} pushLogin(); draw(); if (Notification.permission === 'granted') toast('Listo: vas a recibir notificaciones en este celular.'); return; }
  if ('eqg' in d) { S.eqg = d.eqg; const box = $('eqlist') || $('fqlist'); if (box) box.innerHTML = $('eqlist') ? eqList() : fichaList(); return; }
  if (S.res && (d.tab || d.go || 'ctlaviso' in d)) S.res = null;
  if (d.lu) { S.lu = d.lu; S.pin = ''; S.msg = ''; S.lq = ''; return draw(); }
  if (t.id === 'l-cambiar') { S.lu = ''; S.pin = ''; S.msg = ''; draw(); const q = $('l-q'); if (q) q.focus(); return; }
  if (d.k) { S.pin = d.k === '⌫' ? S.pin.slice(0, -1) : (S.pin + d.k).slice(0, 4); S.msg = ''; draw(); if (S.pin.length === 4) entrar(); return; }
  if (t.id === 'enter') return entrar();
  if (t.id === 'retry') { await cargarUsuarios(); return draw(); }
  if (t.id === 'out') { if (S.cola.length && !confirm('Hay envíos guardados sin mandar. Si salís, se mandan cuando vuelvas a entrar. ¿Salir igual?')) return; return salir(); }
  if (t.id === 'net') { toast(S.online ? 'Actualizando…' : 'Buscando señal…'); return sync(); }
  if (d.tab) { S.tab = d.tab; S.sel = null; S.cerrando = false; return draw(); }
  if (t.id === 'scan') return escanear();
  if (d.eq) return elegirEq(d.eq, false);
  if (d.go === 'ficha') S.ficha = null;
  if (d.go) { keep(); S.tab = d.go; S.sel = null; if (d.go === 'control' && S.draft.qr && esCamioneta(eqById(S.draft.eq)) && !S.ck.eq) { S.ck.eq = S.draft.eq; S.ck.qr = true; } return draw(); }
  if (d.ficha) { S.ficha = d.ficha; S.lecOpen = false; return draw(); }
  if (d.fav) { S.draft = blank(); S.draft.eq = d.fav; S.draft.qr = true; S.tab = 'nuevo'; return draw(); }
  if ('lecopen' in d) { S.lecOpen = true; draw(true); const l = $('l-val'); if (l) l.focus(); return; }
  if (t.id === 'lsend') {
    const e = eqById(S.ficha), v = $('l-val').value;
    if (!(+v > 0)) return toast('Escribí la lectura.');
    await encolar('lectura', {eqId: e.id, valor: v, t: Date.now()});
    if (!e.lec || +v > e.lec) { e.lec = +v; e.lecF = Date.now(); sv('mp_data', S.data); }
    S.lecOpen = false; toast('Lectura guardada' + (S.online ? '.' : ': se envía cuando haya señal.')); return draw(true);
  }
  if (d.otf) { S.otf = d.otf; return draw(); }
  if (d.tini) { S.tarea = {tipo: d.tini, start: Date.now(), acc: 0, ini: Date.now()}; saveTarea(); toast('Cronómetro en marcha: ' + d.tini + '.'); return draw(); }
  if (d.tt) {
    const tm = S.tarea; if (!tm) return;
    if (d.tt === 'pause' && tm.start) { tm.acc += (Date.now() - tm.start) / 1000; tm.start = null; }
    if (d.tt === 'resume') tm.start = Date.now();
    if (d.tt === 'cancel') { if (!confirm('¿Descartar esta tarea sin guardarla?')) return; S.tarea = null; }
    if (d.tt === 'stop') { const seg = tmrSeg(tm); S.tform = {tipo: tm.tipo, horas: String(Math.max(0.25, Math.round(seg / 900) / 4)), ini: tm.ini, fin: Date.now(), txt: '', lugar: '', ot: ''}; }
    saveTarea(); return draw();
  }
  if (t.id === 'tmanual') { S.tform = {manual: true, tipo: '', horas: '', fecha: isoDay(new Date()), txt: '', lugar: '', ot: ''}; return draw(); }
  if (d.ttipo) { document.querySelectorAll('[data-tf]').forEach(i => S.tform[i.dataset.tf] = i.value); S.tform.tipo = d.ttipo; return draw(true); }
  if (t.id === 'tcancel') { S.tform = null; return draw(); }
  if (t.id === 'tsave') {
    const f = S.tform; document.querySelectorAll('[data-tf]').forEach(i => f[i.dataset.tf] = i.value);
    if (!f.tipo) return toast('Elegí el tipo de tarea.');
    if (!(+f.horas > 0)) return toast('Poné las horas de la tarea.');
    const fin = f.manual ? new Date(f.fecha + 'T12:00').getTime() : f.fin;
    await encolar('actividad', {tipo: f.tipo, txt: (f.txt || '').trim(), lugar: (f.lugar || '').trim(), ot: f.ot || '', horas: f.horas, ini: f.manual ? null : f.ini, fin});
    if (!f.manual) { S.tarea = null; saveTarea(); }
    S.tform = null; toast('Tarea guardada: ' + f.tipo + ' · ' + fh(f.horas) + '.'); return draw();
  }
  if (d.tmr) {
    const id = S.sel, now = Date.now(); let tm = S.timers[id];
    if (d.tmr === 'start') S.timers[id] = {acc: 0, start: now};
    if (d.tmr === 'pause' && tm && tm.start) { tm.acc += (now - tm.start) / 1000; tm.start = null; }
    if (d.tmr === 'resume' && tm) tm.start = now;
    if (d.tmr === 'stop' && tm) {
      keep(); document.querySelectorAll('[data-c]').forEach(i => S.cierre[i.dataset.c] = i.value);
      const seg = tmrSeg(tm); tm.acc = seg; tm.start = null;
      S.cierre.horas = String(Math.max(0.25, Math.round(seg / 900) / 4));
      toast('Tiempo registrado: ' + hms(seg) + ' → ' + S.cierre.horas + ' h. Podés corregirlo si hace falta.');
    }
    saveTimers(); return draw(true);
  }
  if (t.id === 'sigclr') { S.cierre.firma = ''; return draw(true); }
  if (t.id === 'aprob') {
    const a = avisos().find(x => x.id === S.sel); if (!a) return;
    const R = S.revd || {}; await encolar('aprobar', {id: a.id, actHoja: !!($('r-act') && $('r-act').checked), crep: aNum(R.crep), cmo: aNum(R.cmo), prep: String(R.prep || '').trim()});
    S.sel = null; S.revd = null; toast(a.ot + ' aprobada y cerrada.'); return draw();
  }
  if (t.id === 'devol') {
    const a = avisos().find(x => x.id === S.sel), m = ($('r-mot').value || '').trim();
    if (!m) return toast('Escribí qué hay que corregir.');
    await encolar('devolver', {id: a.id, motivo: m});
    S.sel = null; S.revd = null; toast(a.ot + ' devuelta a ' + a.mec + '.'); return draw();
  }
  if (d.ckgo) { keep(); S.ck = blankCk(); S.ck.eq = d.ckgo; S.tab = 'control'; return draw(); }
  if (d.keq) { keep(); S.ck.eq = d.keq; S.ck.qr = false; S.kq = ''; return draw(); }
  if ('kcambiar' in d) { keep(); S.ck.eq = null; return draw(); }
  if (d.flu || d.est) { keep(); const k = d.flu ? 'flu' : 'est', [i, v] = (d.flu || d.est).split('|'); S.ck[k][+i] = v; return draw(true); }
  if (d.test) { keep(); S.ck.test = d.test; return draw(true); }
  if (t.id === 'ksend') {
    keep(); const c = S.ck, e = eqById(c.eq);
    if (!e) return toast('Elegí la camioneta.');
    if (!(+c.km > 0)) return toast('Poné el kilometraje actual.');
    if (c.flu.some(x => !x) || c.est.some(x => !x) || !c.test) return toast('Completá fluidos, estado general y testigos.');
    t.disabled = true;
    await encolar('control', {eqId: e.id, km: c.km, flu: c.flu, est: c.est, test: c.test, obs: c.obs.trim(), t: Date.now()});
    S.data.ctl = S.data.ctl || {}; S.data.ctl[e.id] = {t: Date.now(), por: me().n, km: +c.km}; sv('mp_data', S.data);
    const nov = novedadesCk(c); S.ckHecho = {c: JSON.parse(JSON.stringify(c)), nov};
    S.ck = blankCk();
    S.res = `<div class="ok">${OKANIM}<b>Control registrado</b><p>${esc(e.n)} · ${nf(c.km)} km${S.online ? '' : '<br>No hay señal: se envía solo cuando vuelva la conexión.'}</p></div>` +
      (nov.length ? `<div class="card" style="margin-top:12px"><b>Marcaste novedades</b>${nov.map(x => `<div class="meta" style="margin-top:4px">• ${esc(x)}</div>`).join('')}<p class="meta" style="margin:8px 0 0">Si hace falta que Mantenimiento lo revise, generá el aviso con estos datos.</p><button class="go" type="button" data-ctlaviso>Generar aviso de falla</button></div>` : '') +
      `<button class="ghost" type="button" data-tab="inicio">Volver al inicio</button>`;
    return draw();
  }
  if ('ctlaviso' in d && S.ckHecho) {
    const c = S.ckHecho.c; S.draft = blank(); S.draft.eq = c.eq; S.draft.falla = fallaDeNovedades(c); S.draft.lec = c.km;
    S.draft.txt = S.ckHecho.nov.join('. '); S.ckHecho = null; S.tab = 'nuevo'; return draw();
  }
  if ('cambiar' in d) { keep(); S.draft.eq = null; return draw(); }
  if (d.falla) { keep(); S.draft.falla = d.falla; return draw(true); }
  if (d.par) { keep(); S.draft.parado = d.par; return draw(true); }
  if (d.delf) { keep(); S.draft.fotos.splice(+d.delf, 1); return draw(true); }
  if (d.delc) { S.cierre.fotos.splice(+d.delc, 1); return draw(true); }
  if (d.f) { S.filter = d.f; return draw(); }
  if (d.hsel) { if (!(avisos() || []).some(a => a.id === d.hsel)) return toast('Ese aviso es de otra persona: lo ve Mantenimiento.'); if (['ges', 'ver'].includes(role())) { S.tab = 'hist'; S.sel = d.hsel; S.res = null; } else abrirAviso(d.hsel); return draw(); }
  if (d.hper) { S.hper = d.hper; return draw(true); }
  if (d.hest) { S.hest = d.hest; return draw(true); }
  if (t.id === 'hcsv') { histCSV(avisos()); return; }
  if (d.sel) { S.sel = d.sel; S.cerrando = false; return draw(); }
  if ('back' in d) { keep(); S.sel = null; S.cerrando = false; return draw(); }
  if (d.esth) { keep(); S.gdraft.estHoja = d.esth; return draw(true); }
  if (d.crit) { keep(); S.gdraft.crit = d.crit; const dd = new Date(); dd.setDate(dd.getDate() + {A: 0, B: 2, C: 7}[d.crit]); S.gdraft.obj = isoDay(dd); return draw(true); }
  if (t.id === 'print') return window.print();
  if (t.id === 'gclose') { S.cerrando = true; return draw(); }
  if (t.id === 'send') {
    keep(); const dr = S.draft, eq = eqById(dr.eq);
    if (!eq) return toast('Elegí el equipo: escaneá el QR o buscalo en la lista.');
    if (!dr.falla || !dr.parado) return toast('Marcá el tipo de falla y si el equipo puede seguir trabajando.');
    t.disabled = true;
    const it = await encolar('aviso', {eqId: eq.id, eq: eq.n, falla: dr.falla, parado: dr.parado === 'si', txt: dr.txt.trim(), lec: dr.lec, fotos: dr.fotos, t: Date.now()});
    S.recent = eq.id; sv('mp_recent', eq.id); S.draft = blank();
    S.res = `<div class="ok">${OKANIM}<b>Aviso cargado</b><p>${S.online ? 'Se está enviando a Mantenimiento' + (dr.parado === 'si' ? ' como urgente' : '') + '.' : 'No hay señal: quedó guardado en el celular y se envía solo cuando vuelva la conexión.'}</p></div><button class="ghost" type="button" data-tab="${role() === 'rep' ? 'mios' : TABS[role()][0][0]}">Ver mis avisos</button><button class="go" type="button" data-tab="nuevo">Cargar otro aviso</button>`;
    return draw();
  }
  if (t.id === 'mkot') {
    keep(); const g = S.gdraft;
    if (!g.crit) return toast('Elegí la criticidad.');
    const ext = g.dec === 'Proveedor externo', cev = g.dec === 'Taller Cevil';
    if (ext && !g.prov) return toast('Escribí qué proveedor lo resuelve.');
    if (!ext && !cev && g.dec !== 'Descartar' && !g.mec) return toast('Elegí el mecánico.');
    const resp = ext ? 'Proveedor: ' + g.prov : cev ? 'Taller Cevil' : g.mec;
    await encolar('gestionar', {id: g.id, crit: g.crit, dec: g.dec, mec: resp, obj: g.obj, estHoja: g.estHoja});
    S.gdraft = null; S.sel = null; toast(g.dec === 'Descartar' ? 'Aviso descartado.' : ext ? 'OT creada a cargo de ' + g.prov + '.' : cev ? 'OT creada a cargo del Taller Cevil.' : 'OT creada y asignada a ' + g.mec + '.'); return draw();
  }
  if (t.id === 'close') {
    const c = S.cierre; document.querySelectorAll('[data-c]').forEach(i => c[i.dataset.c] = i.value);
    if (!c.trab.trim()) return toast('Contá qué trabajo se hizo.');
    if (!(+c.horas > 0)) return toast('Poné las horas de trabajo o usá el cronómetro.');
    const tm = S.timers[c.id]; if (tm && tm.start) return toast('Pará el cronómetro con "Terminé" antes de cerrar.');
    if (role() !== 'ges' && !c.firma) return toast('Firmá en el recuadro antes de terminar.');
    await encolar('cerrar', {id: c.id, trab: c.trab.trim(), horas: c.horas, pers: c.pers, rep: c.rep, hor: c.hor, est: c.est, crep: aNum(c.crep), cmo: aNum(c.cmo), prep: (c.prep || '').trim(), actHoja: !!($('c-act') ? $('c-act').checked : c.act), fotos: c.fotos, firma: c.firma, t: Date.now()});
    delete S.timers[c.id]; saveTimers();
    S.cierre = {fotos: []}; S.sel = null; S.cerrando = false; toast(role() === 'ges' ? 'OT cerrada.' : 'Trabajo terminado: queda en revisión de Mantenimiento.'); return draw();
  }
});
document.addEventListener('input', e => {
  if (['f-txt', 'f-lec', 'k-km', 'k-obs', 'g-prov', 'g-obj'].includes(e.target.id)) keep(); // guardar al escribir: un refresco en segundo plano no borra el texto
  if (e.target.id === 'h-q') { S.hq = e.target.value; $('hlist').innerHTML = histList(avisos()); return; }
  if (e.target.id === 'f-q') { S.q = e.target.value; $('eqlist').innerHTML = eqList(); }
  if (e.target.id === 'k-q') { S.kq = e.target.value; $('klist').innerHTML = ckList(); }
  if (e.target.id === 'l-q') { S.lq = e.target.value; $('l-list').innerHTML = listaUsuarios(); }
  if (e.target.id === 'fq') { S.fq = e.target.value; $('fqlist').innerHTML = fichaList(); }
  if (e.target.id === 'r-mot' && S.revd) S.revd.motivo = e.target.value;
  if (e.target.dataset && e.target.dataset.tf && S.tform) S.tform[e.target.dataset.tf] = e.target.value;
  if (e.target.dataset.c && S.cierre) S.cierre[e.target.dataset.c] = e.target.value;
  if ((e.target.id === 'c-crep' || e.target.id === 'c-cmo') && $('c-tot')) $('c-tot').textContent = plata(aNum(S.cierre.crep) + aNum(S.cierre.cmo));
  if (e.target.dataset.r && S.revd) { S.revd[e.target.dataset.r] = e.target.value; if ($('r-tot')) $('r-tot').textContent = plata(aNum(S.revd.crep) + aNum(S.revd.cmo)); }
});
document.addEventListener('change', async e => {
  if (['g-mec', 'g-obj', 'f-lec', 'k-km'].includes(e.target.id)) keep();
  if (e.target.id === 'c-act' && S.cierre) { S.cierre.act = e.target.checked; return; }
  if (e.target.id === 'r-act' && S.revd) { S.revd.act = e.target.checked; return; }
  if (e.target.dataset && e.target.dataset.efoto && e.target.files[0]) {
    const id = e.target.dataset.efoto;
    try { const u = await achicar(e.target.files[0]); (S.fotoEq = S.fotoEq || {})[id] = u; await encolar('fotoEquipo', {eqId: id, foto: u}); toast('Foto guardada. Queda en la ficha del equipo.'); } catch (x) { toast('No pude leer esa foto.'); }
    return draw(true);
  }
  if (e.target.id === 'g-dec' && S.gdraft) { keep(); const sc = document.getElementById('view').scrollTop; draw(); document.getElementById('view').scrollTop = sc; return; }
  const f = e.target.dataset && e.target.dataset.foto; if (!f || !e.target.files[0]) return;
  keep();
  try { const u = await achicar(e.target.files[0]); (f === 'draft' ? S.draft.fotos : S.cierre.fotos).push(u); } catch (x) { toast('No pude leer esa foto.'); }
  draw(true);
});

// PIN con el teclado de la compu (números, Borrar y Enter)
document.addEventListener('keydown', e => {
  if (S.ses || !S.lu || S.busy || e.ctrlKey || e.metaKey || e.altKey) return;
  const tg = e.target && e.target.tagName; if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT') return;
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); if (S.pin.length < 4) { S.pin += e.key; S.msg = ''; draw(); if (S.pin.length === 4) entrar(); } }
  else if (e.key === 'Backspace') { e.preventDefault(); S.pin = S.pin.slice(0, -1); draw(); }
  else if (e.key === 'Enter' && S.pin.length === 4) { e.preventDefault(); entrar(); }
});
window.addEventListener('online', () => { S.online = true; sync(); });
window.addEventListener('offline', () => setOnline(false));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 60000);

/* ---------- inicio ---------- */
(async () => {
  const qeq = new URLSearchParams(location.search).get('eq'), qav = new URLSearchParams(location.search).get('av');
  if (qeq || qav) { history.replaceState(null, '', location.pathname); }
  if (qav) { if (S.ses) abrirAviso(qav); else S.pendAv = qav; }
  S.cola = await colaAll().catch(() => []);
  if (qeq) { if (S.ses && eqById(qeq)) { S.draft.eq = eqById(qeq).id; S.draft.qr = true; S.ficha = eqById(qeq).id; S.tab = 'ficha'; } else S.pendEq = qeq; }
  draw();
  if (!S.ses) { await cargarUsuarios(); draw(); }
  else sync();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  pushInit();
})();
})();
