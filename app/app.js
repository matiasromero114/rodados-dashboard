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

const FALLAS = ['Fuga de fluidos', 'Ruido anormal', 'Frenos', 'Motor', 'Hidráulico', 'Cubiertas', 'Eléctrico/electrónico', 'Neumático (aire)', 'Falla múltiple', 'Otro'];
const CRIT = {A: 'A · parado o seguridad', B: 'B · funciona con falla', C: 'C · mejora o detalle'};
const DEC = ['Taller propio', 'Proveedor externo', 'Esperar repuesto', 'Hacer en el próximo service', 'Descartar'];
const TABS = {
  rep: [['inicio', 'Inicio'], ['mios', 'Mis avisos']],
  mec: [['misot', 'Mis OT'], ['inicio', 'Inicio'], ['hechas', 'Cerradas']],
  ges: [['bandeja', 'Bandeja'], ['inicio', 'Inicio'], ['tablero', 'Tablero']]
};
const EST_TXT = {'NUEVO': 'Esperando revisión', 'OT ABIERTA': 'En reparación', 'CERRADA': 'Resuelto', 'DESCARTADO': 'Descartado'};

const blank = () => ({eq: null, qr: false, falla: '', parado: '', txt: '', fotos: [], lec: ''});
const blankCk = () => ({eq: null, qr: false, km: '', flu: ['', '', ''], est: ['', '', ''], test: '', obs: ''});
const CK_FLU = ['Aceite de motor', 'Refrigerante', 'Líquido de frenos'], CK_FLU_O = ['OK', 'Bajo (repuse)', 'Bajo (no repuse)'];
const CK_EST = ['Cubiertas', 'Luces', 'Carrocería'], CK_EST_O = ['Bien', 'Con observación'];
const SUB = ['nuevo', 'control'];   // pantallas que se abren desde Inicio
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
  pin: '', lu: ld('mp_lastuser', ''), online: navigator.onLine, msg: '', busy: false, cierre: {fotos: []}, pendEq: null, ck: blankCk()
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
    if (j.ok) { S.data = {equipos: j.equipos, mecanicos: j.mecanicos, avisos: j.avisos, ctl: j.ctl || {}, hora: j.hora}; S.ses.user = j.user; sv('mp_data', S.data); sv('mp_ses', S.ses); }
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
    if (it.a === 'cerrar') Object.assign(a, {trab: b.trab, horas: b.horas, pers: b.pers, rep: b.rep, hor: b.hor, estFin: b.est, tCierre: b.t, est: 'CERRADA', cerro: S.ses.user.n, pend: true});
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
  q.hidden = !S.ses || (!n && !S.msg);
  q.className = 'banner' + (n ? '' : ' info');
  q.textContent = n ? `${n} ${n > 1 ? 'envíos guardados' : 'envío guardado'} en el celular. Se mandan solos cuando haya señal.` : S.msg;
}

function draw(keepScroll, bg) {
  const logged = !!S.ses;
  $('top').hidden = !logged; $('tabs').hidden = !logged;
  chrome();
  if (!logged) { $('view').innerHTML = login(); return; }
  const tabs = TABS[role()];
  const cur = SUB.includes(S.tab) ? 'inicio' : S.tab;
  if (!tabs.some(t => t[0] === cur)) S.tab = tabs[0][0];
  $('who').textContent = `${me().n} · ${me().rol}`;
  const L = avisos();
  const badge = {bandeja: L.filter(a => a.est === 'NUEVO').length, misot: L.filter(a => a.est === 'OT ABIERTA' && norm(a.mec) === norm(me().n)).length};
  $('tabs').innerHTML = tabs.map(([k, l]) => `<button type="button" data-tab="${k}" ${(SUB.includes(S.tab) ? 'inicio' : S.tab) === k ? 'aria-current="page"' : ''}>${l}${badge[k] ? `<i>${badge[k]}</i>` : ''}</button>`).join('');
  const v = $('view'), y = v.scrollTop;
  if (bg && document.activeElement && v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; // no pisar lo que escribe
  v.innerHTML = S.res || V[S.tab](L);
  v.scrollTop = keepScroll ? y : 0;
}

function login() {
  const us = S.usuarios;
  if (!API) return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Falta conectar el servidor</h3><p>Pedile el enlace a Mantenimiento.</p></div>`;
  if (!us.length) return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Bienvenido</h3><p>La primera vez necesitás señal para bajar la lista de usuarios.</p><button class="go" type="button" id="retry">Reintentar</button></div>`;
  const sel = us.some(u => u.n === S.lu) ? S.lu : '';
  return `<div class="login"><img class="logo" src="logo.png" alt="Grupo MP"><h3>Hola, ¿quién sos?</h3><p>Elegí tu nombre y poné tu PIN de 4 números.</p>
<select id="l-user" aria-label="Usuario"><option value="">Elegí tu nombre…</option>${us.map(u => `<option ${u.n === sel ? 'selected' : ''} value="${esc(u.n)}">${esc(u.n)} · ${esc(u.rol)}</option>`).join('')}</select>
<div class="dots" aria-label="PIN">${[0, 1, 2, 3].map(i => `<i class="${i < S.pin.length ? 'on' : ''}"></i>`).join('')}</div>
<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => k ? `<button type="button" data-k="${k}" aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>` : '<span></span>').join('')}</div>
<button class="go" type="button" id="enter" ${S.pin.length < 4 || S.busy ? 'disabled' : ''}>${S.busy ? 'Ingresando…' : 'Ingresar'}</button>
${S.msg ? `<div class="err">${esc(S.msg)}</div>` : ''}
<img class="strip" src="strip.png" alt="Empresas del grupo"></div>`;
}

const pill = a => a.pend ? '<span class="pill pQ">Sin enviar</span>' : a.est === 'CERRADA' ? '<span class="pill pS">Cerrada</span>' : a.est === 'DESCARTADO' ? '<span class="pill pS">Descartado</span>' : a.crit ? `<span class="pill p${a.crit}">${a.crit}</span>` : (a.parado ? '<span class="pill pP">Parado</span>' : '<span class="pill pS">Nuevo</span>');
const fotosLinks = s => String(s || '').split('\n').filter(Boolean).map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">Foto ${i + 1}</a>`).join(' · ');
// Cada usuario ve la flota de su área (Industrial / Agrícola); Gestión y "Todas" ven todo.
const misEquipos = () => { const ar = norm(me() && me().area); const l = S.data.equipos || []; return !ar || ar === 'todas' ? l : l.filter(e => norm(e.area) === ar); };
const grupos = () => { const m = new Map(); for (const e of misEquipos()) { if (!m.has(e.g)) m.set(e.g, []); m.get(e.g).push(e); } return [...m]; };
const eqById = id => (S.data.equipos || []).find(e => norm(e.id) === norm(id));

function eqList() {
  const q = norm(S.q);
  const out = grupos().map(([g, l]) => { l = l.filter(e => !q || norm(e.n + e.id + e.loc + e.g).includes(q)); return l.length ? `<div class="meta" style="margin:12px 0 6px;font-weight:600">${esc(g)}</div><div class="chips">${l.map(e => `<button type="button" data-eq="${esc(e.id)}">${esc(e.n)}</button>`).join('')}</div>` : ''; }).join('');
  return out || '<p class="meta">No encontré ese equipo. Probá con la patente o el modelo.</p>';
}

function cardAviso(a, extra = '') {
  return `<button class="card" type="button" data-sel="${esc(a.id === 'Sin enviar' ? '' : a.id)}" ${a.id === 'Sin enviar' ? 'disabled' : ''}><div class="k"><span class="id">${esc(a.id)}${a.ot ? ' → ' + esc(a.ot) : ''}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)}${a.parado ? ' · <b style="color:var(--a)">equipo parado</b>' : ''} · ${esc(a.por)} · hace ${ago(a.t)}</div>${extra}</button>`;
}


/* ---------- control semanal ---------- */
const camionetas = () => (S.data.equipos || []).filter(e => e.g === 'Camionetas');
const esCamioneta = e => !!e && e.g === 'Camionetas';
const misCamionetas = () => { const n = norm(me() && me().n); return n ? camionetas().filter(e => norm(e.asig).includes(n)) : []; };
const ultCtl = e => (S.data.ctl || {})[e.id];
const hechoSemana = e => { const u = ultCtl(e); return !!u && u.t >= lunes(); };
const estadoCtl = e => { const u = ultCtl(e); return hechoSemana(e) ? `<span class="pill pS">✓ Hecho ${fmtDia(u.t)}</span>` : `<span class="pill pQ">Pendiente esta semana</span>`; };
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
  return l.length ? `<div class="chips">${l.map(e => `<button type="button" data-keq="${esc(e.id)}">${esc(e.n)}</button>`).join('')}</div>` : '<p class="meta">No encontré esa camioneta.</p>';
}

const V = {
inicio() {
  const mias = misCamionetas(), e = S.draft.eq && eqById(S.draft.eq);
  const ico = (p) => `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  return `<div class="h3">Hola, ${esc(me().n.split(' ')[0])}</div><p class="meta" style="margin:-6px 0 12px">¿Qué querés hacer?</p>
${e && S.draft.qr ? `<div class="card"><div class="meta">Equipo leído por QR</div><div class="eq">${esc(e.n)}</div></div>` : ''}
<button class="big" type="button" data-go="nuevo"><span class="bi a">${ico('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>')}</span><span><b>Aviso de falla</b><small>Algo no anda en un equipo: avisale a Mantenimiento</small></span></button>
<button class="big" type="button" data-go="control"><span class="bi g">${ico('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>')}</span><span><b>Control semanal</b><small>Camionetas: kilometraje, fluidos y estado general</small></span></button>
${mias.length ? `<div class="meta" style="margin:16px 0 6px;font-weight:600">Tus camionetas</div>` + mias.map(c => `<button class="card" type="button" data-ckgo="${esc(c.id)}"><div class="k"><span class="eq" style="font-size:15px">${esc(c.n)}</span>${estadoCtl(c)}</div><div class="meta">${ultCtl(c) ? 'Último control: ' + fmtD(ultCtl(c).t) + ' · ' + esc(ultCtl(c).por) : 'Sin controles cargados'}</div></button>`).join('') : ''}`;
},
control() {
  const c = S.ck, e = c.eq && eqById(c.eq), mias = misCamionetas();
  if (!e) return `<button class="back" type="button" data-tab="inicio">← Inicio</button><div class="h3">Control semanal</div>
${mias.length ? `<label>Tus camionetas</label><div class="chips">${mias.map(m => `<button type="button" data-keq="${esc(m.id)}">${esc(m.n)}</button>`).join('')}</div>` : ''}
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
${S.recent && eqById(S.recent) ? `<div class="meta" style="margin-top:10px">Último que usaste</div><div class="chips" style="margin-top:4px"><button type="button" data-eq="${esc(S.recent)}">${esc(eqById(S.recent).n)}</button></div>` : ''}
<div id="eqlist">${eqList()}</div>`}
${e && e.med ? `<label for="f-lec">${lecLabel(e)} <span class="note">(opcional)</span></label><input id="f-lec" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Lectura del tablero" value="${esc(d.lec)}">${lecHint(e)}` : ''}
<label>Tipo de falla</label><div class="chips">${FALLAS.map(f => `<button type="button" data-falla="${f}" aria-pressed="${d.falla === f}">${f}</button>`).join('')}</div>
<label>¿El equipo puede seguir trabajando?</label><div class="chips"><button type="button" data-par="no" aria-pressed="${d.parado === 'no'}">Sí, con alerta</button><button type="button" data-par="si" aria-pressed="${d.parado === 'si'}">No, está parado</button></div>
<label for="f-txt">Descripción de la falla</label><textarea id="f-txt" placeholder="Ej.: pérdida de aceite debajo del motor">${esc(d.txt)}</textarea>
<label>Fotos (opcional, hasta 3)</label>
<div class="photos">${d.fotos.map((u, i) => `<div class="ph"><img alt="Foto ${i + 1}" src="${u}"><button type="button" data-delf="${i}" aria-label="Quitar foto">✕</button></div>`).join('')}${d.fotos.length < 3 ? '<label class="addph" style="margin:0">+ Foto<input type="file" accept="image/*" data-foto="draft" hidden></label>' : ''}</div>
<button class="go" type="button" id="send">${S.online ? 'Enviar aviso' : 'Guardar y enviar con señal'}</button>`;
},
mios(L) {
  const l = L.filter(a => norm(a.por) === norm(me().n)).sort((a, b) => b.t - a.t);
  if (S.sel) return detalle(L.find(a => a.id === S.sel), 'Mis avisos');
  return `<div class="h3">Mis avisos</div>` + (l.length ? l.map(a => cardAviso(a, `<div class="meta">${a.pend ? 'Se envía cuando haya señal' : EST_TXT[a.est] || a.est}${a.ot && a.est !== 'NUEVO' ? ' · ' + esc(a.ot) : ''}</div>`)).join('') : '<p class="meta">Todavía no cargaste avisos.</p>');
},
bandeja(L) {
  if (S.sel) { const a = L.find(x => x.id === S.sel); return a ? (a.est === 'NUEVO' ? gestion(a) : a.est === 'OT ABIERTA' && S.cerrando ? cerrar(a, 'Bandeja') : detalle(a, 'Bandeja')) : (S.sel = null, V.bandeja(L)); }
  const F = [['NUEVO', 'Nuevos'], ['OT ABIERTA', 'OT abiertas'], ['CERRADA', 'Cerradas'], ['DESCARTADO', 'Descartados']];
  const l = L.filter(a => a.est === S.filter).sort((a, b) => S.filter === 'NUEVO' ? (b.parado - a.parado) || (a.t - b.t) : S.filter === 'OT ABIERTA' ? (a.crit || 'Z').localeCompare(b.crit || 'Z') || (a.obj || 0) - (b.obj || 0) : (b.tCierre || b.t) - (a.tCierre || a.t));
  return `<div class="seg">${F.map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${S.filter === k}">${t} · ${L.filter(a => a.est === k).length}</button>`).join('')}</div>` +
    (l.length ? l.map(a => cardAviso(a, a.mec ? `<div class="meta">→ ${esc(a.mec)} · ${esc(a.dec)}${a.obj ? ' · para el ' + fmtD(a.obj) : ''}</div>` : '')).join('') : '<p class="meta">No hay nada en esta lista.</p>');
},
tablero(L) {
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
<div class="card" style="margin-top:10px"><b>Abiertos por criticidad</b>${['A', 'B', 'C'].map(c => `<div class="k meta" style="margin-top:8px"><span>${CRIT[c]}</span><span class="pill p${c}">${ab.filter(a => a.crit === c).length}</span></div>`).join('')}<div class="k meta" style="margin-top:8px"><span>Sin clasificar</span><span class="pill pS">${ab.filter(a => !a.crit).length}</span></div></div>
<div class="card"><b>OT abiertas por mecánico</b>${Object.keys(mec).length ? Object.entries(mec).map(([m, n]) => `<div class="k meta" style="margin-top:8px"><span>${esc(m || 'Sin asignar')}</span><b>${n}</b></div>`).join('') : '<div class="meta" style="margin-top:6px">Ninguna.</div>'}<div class="meta" style="margin-top:10px">Horas-hombre en OT cerradas: <b>${n1(hs)} h</b></div></div>
<div class="card"><b>Equipos con más avisos</b>${top.length ? top.map(([e, n]) => `<div class="meta" style="margin-top:8px">${esc(e)} · ${n}</div><div class="bar"><i style="width:${n / mx * 100}%;background:var(--a)"></i></div>`).join('') : '<div class="meta" style="margin-top:6px">Todavía no hay avisos.</div>'}</div>
${(() => { const cs = camionetas(); if (!cs.length) return ''; const ok = cs.filter(hechoSemana), pend = cs.filter(c => !hechoSemana(c)); return `<div class="card"><b>Control semanal de camionetas</b><div class="meta" style="margin-top:6px">${ok.length} de ${cs.length} hechos esta semana</div><div class="bar"><i style="width:${ok.length / cs.length * 100}%"></i></div>${pend.length ? `<div class="meta" style="margin-top:10px;font-weight:600">Pendientes</div>` + pend.map(c => `<div class="k meta" style="margin-top:6px"><span>${esc(c.n)}</span><span>${esc(c.asig || 'Sin asignar')}</span></div>`).join('') : ''}</div>`; })()}
<p class="note">Datos al ${fmt(S.data.hora)}. Todo queda en la hoja APP AVISOS de RODADOS.</p>`;
},
misot(L) {
  if (S.sel) { const a = L.find(x => x.id === S.sel); return a ? (a.est === 'OT ABIERTA' ? cerrar(a, 'Mis OT') : detalle(a, 'Mis OT')) : (S.sel = null, V.misot(L)); }
  const l = L.filter(a => a.est === 'OT ABIERTA' && norm(a.mec) === norm(me().n)).sort((a, b) => (a.crit || 'Z').localeCompare(b.crit || 'Z') || (a.obj || 0) - (b.obj || 0));
  return `<div class="h3">Mis OT · ${l.length} pendiente${l.length === 1 ? '' : 's'}</div>` + (l.length ? l.map(a => `<button class="card" type="button" data-sel="${esc(a.id)}"><div class="k"><span class="id">${esc(a.ot)} · ${esc(a.id)}</span><span class="pill p${a.crit}">${CRIT[a.crit] || a.crit}</span></div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)} · ${esc(a.txt)}</div><div class="meta">${esc(a.dec)}${a.obj ? ' · para el ' + fmtD(a.obj) : ''}</div></button>`).join('') : '<p class="meta">No tenés OT pendientes. Cuando Gestión te asigne una, aparece acá.</p>');
},
hechas(L) {
  if (S.sel) return detalle(L.find(a => a.id === S.sel), 'Cerradas');
  const l = L.filter(a => a.est === 'CERRADA' && (norm(a.mec) === norm(me().n) || norm(a.cerro) === norm(me().n))).sort((a, b) => b.tCierre - a.tCierre);
  return `<div class="h3">OT cerradas</div>` + (l.length ? l.map(a => `<button class="card" type="button" data-sel="${esc(a.id)}"><div class="k"><span class="id">${esc(a.ot)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.trab)}</div><div class="meta">${fmtD(a.tCierre)} · Ver OT →</div></button>`).join('') : '<p class="meta">Todavía no cerraste OT.</p>');
}
};

function gestion(a) {
  const e = eqById(a.eqId) || {};
  const mecs = (S.data.mecanicos || []).slice().sort((x, y) => ((y.area === e.area) - (x.area === e.area)));
  const g = S.gdraft && S.gdraft.id === a.id ? S.gdraft : (S.gdraft = {id: a.id, crit: a.parado ? 'A' : '', estHoja: a.parado ? 'fuera' : 'sin', dec: DEC[0], mec: mecs[0] ? mecs[0].n : '', obj: ''});
  if (!g.obj) { const d = new Date(); d.setDate(d.getDate() + ({A: 0, B: 2, C: 7}[g.crit] ?? 2)); g.obj = isoDay(d); }
  return `<button class="back" type="button" data-back>← Bandeja</button>
<div class="card"><div class="k"><span class="id">${esc(a.id)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)}${a.parado ? ' · <b style="color:var(--a)">equipo parado</b>' : ''} · ${esc(a.por)} · ${fmt(a.t)}</div><p style="margin:8px 0 0;white-space:pre-wrap">${esc(a.txt || '(sin comentario)')}</p>${a.fotos ? `<div class="meta" style="margin-top:6px">${fotosLinks(a.fotos)}</div>` : ''}</div>
${a.pend ? '<p class="meta">Este aviso todavía no llegó al servidor.</p>' : `
<label>Criticidad</label><div class="chips">${Object.entries(CRIT).map(([k, t]) => `<button type="button" data-crit="${k}" aria-pressed="${g.crit === k}">${t}</button>`).join('')}</div>
<label for="g-dec">Decisión</label><select id="g-dec">${DEC.map(o => `<option ${o === g.dec ? 'selected' : ''}>${o}</option>`).join('')}</select>
<label for="g-mec">Mecánico responsable</label><select id="g-mec">${mecs.map(m => `<option ${m.n === g.mec ? 'selected' : ''} value="${esc(m.n)}">${esc(m.n)} · ${esc(m.area)}</option>`).join('')}</select>
<label for="g-obj">Fecha objetivo</label><input id="g-obj" type="date" value="${g.obj}">
<label>Estado del equipo en la planilla</label><div class="chips">${[['sin', 'Sin cambios'], ['alerta', 'En alerta'], ['fuera', 'Fuera de uso']].map(([k, t]) => `<button type="button" data-esth="${k}" aria-pressed="${g.estHoja === k}">${t}</button>`).join('')}</div>${e.est ? `<div class="note" style="margin-top:6px">Hoy figura: <b>${esc(e.est)}</b></div>` : ''}
<button class="go" type="button" id="mkot">${g.dec === 'Descartar' ? 'Descartar aviso' : 'Crear OT'}</button>`}`;
}

function cerrar(a, back) {
  const c = S.cierre.id === a.id ? S.cierre : (S.cierre = {id: a.id, fotos: [], act: true, trab: '', horas: '', pers: '1', rep: '', hor: '', est: 'Operativo'});
  return `<button class="back" type="button" data-back>← ${back}</button>
<div class="card"><div class="k"><span class="id">${esc(a.ot)} · ${esc(a.id)}</span>${pill(a)}</div><div class="eq">${esc(a.eq)}</div><div class="meta">${esc(a.falla)} · avisó ${esc(a.por)} el ${fmt(a.t)}</div><p style="margin:6px 0 0;white-space:pre-wrap">${esc(a.txt)}</p>${a.fotos ? `<div class="meta" style="margin-top:6px">${fotosLinks(a.fotos)}</div>` : ''}</div>
<div class="h3" style="margin-top:14px">Cerrar la OT</div>
<label for="c-trab">Trabajo realizado</label><textarea id="c-trab" data-c="trab" placeholder="Qué se hizo">${esc(c.trab)}</textarea>
<div class="two"><div><label for="c-h">Horas de trabajo</label><input id="c-h" data-c="horas" type="number" inputmode="decimal" step="0.5" min="0" value="${esc(c.horas)}"></div><div><label for="c-p">Personas</label><input id="c-p" data-c="pers" type="number" inputmode="numeric" min="1" value="${esc(c.pers)}"></div></div>
<label for="c-rep">Repuestos y N° de pedido</label><input id="c-rep" data-c="rep" placeholder="Ej.: lámpara 24V · PC 8593" value="${esc(c.rep)}">
<label for="c-hor">${lecLabel(eqById(a.eqId))}</label><input id="c-hor" data-c="hor" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Lectura del tablero" value="${esc(c.hor)}">${lecHint(eqById(a.eqId))}
<label>Fotos del trabajo (hasta 3)</label>
<div class="photos">${c.fotos.map((u, i) => `<div class="ph"><img alt="Foto ${i + 1}" src="${u}"><button type="button" data-delc="${i}" aria-label="Quitar foto">✕</button></div>`).join('')}${c.fotos.length < 3 ? '<label class="addph" style="margin:0">+ Foto<input type="file" accept="image/*" data-foto="cierre" hidden></label>' : ''}</div>
<label for="c-est">¿Cómo queda el equipo?</label><select id="c-est" data-c="est">${['Operativo', 'Operativo con observación', 'Sigue parado'].map(o => `<option ${o === c.est ? 'selected' : ''}>${o}</option>`).join('')}</select>
<label style="display:flex;gap:10px;align-items:center;font-weight:500;margin-top:12px"><input type="checkbox" id="c-act" style="width:22px;min-height:22px;height:22px" ${c.act ? 'checked' : ''}> Actualizar el estado del equipo en la planilla</label>
<button class="go" type="button" id="close">Cerrar OT</button>`;
}

function detalle(a, back) {
  if (!a) { S.sel = null; return V[S.tab](avisos()); }
  const cerrada = a.est === 'CERRADA';
  return `<button class="back" type="button" data-back>← ${back}</button>
<div class="doc"><div class="hd"><b>${cerrada ? 'Orden de trabajo ' + esc(a.ot) : a.ot ? esc(a.ot) + ' · en curso' : 'Aviso ' + esc(a.id)}</b><img src="logo.png" alt="Grupo MP"></div>
<dl><dt>Equipo</dt><dd>${esc(a.eq)}</dd><dt>Aviso</dt><dd>${esc(a.id)} · ${esc(a.por)} · ${fmt(a.t)}</dd><dt>Falla</dt><dd>${esc(a.falla)}${a.parado ? ' · equipo parado' : ''}\n${esc(a.txt)}</dd>
${a.fotos ? `<dt>Fotos aviso</dt><dd>${fotosLinks(a.fotos)}</dd>` : ''}
<dt>Estado</dt><dd>${esc(EST_TXT[a.est] || a.est)}${a.pend ? ' (sin enviar)' : ''}</dd>
${a.crit ? `<dt>Criticidad</dt><dd>${CRIT[a.crit] || esc(a.crit)}</dd>` : ''}${a.dec ? `<dt>Decisión</dt><dd>${esc(a.dec)}${a.ges ? ' · ' + esc(a.ges) + ' · ' + fmt(a.tOt) : ''}</dd>` : ''}
${a.mec ? `<dt>Mecánico</dt><dd>${esc(a.mec)}${a.obj ? ' · para el ' + fmtD(a.obj) : ''}</dd>` : ''}
${cerrada ? `<dt>Trabajo</dt><dd>${esc(a.trab)}</dd><dt>Tiempo</dt><dd>${esc(a.horas || '—')} h · ${esc(a.pers || 1)} persona${+a.pers > 1 ? 's' : ''}</dd><dt>Repuestos</dt><dd>${esc(a.rep || '—')}</dd><dt>Horómetro / km</dt><dd>${esc(a.hor || '—')}</dd><dt>Estado final</dt><dd>${esc(a.estFin)}</dd><dt>Cierre</dt><dd>${esc(a.cerro)} · ${fmt(a.tCierre)}</dd>${a.fotosC ? `<dt>Fotos trabajo</dt><dd>${fotosLinks(a.fotosC)}</dd>` : ''}` : ''}</dl></div>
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
function toast(m) { S.msg = m; chrome(); clearTimeout(tt); tt = setTimeout(() => { S.msg = ''; chrome(); }, 5000); }
function keep() {
  const t = $('f-txt'); if (t) S.draft.txt = t.value;
  const lq = $('f-lec'); if (lq) S.draft.lec = lq.value;
  const kk = $('k-km'); if (kk) S.ck.km = kk.value;
  const ko = $('k-obs'); if (ko) S.ck.obs = ko.value;
  const g = S.gdraft; if (g && $('g-dec')) { g.dec = $('g-dec').value; g.mec = $('g-mec') ? $('g-mec').value : ''; g.obj = $('g-obj').value; }
}
function salir(m) { S.res = null; S.ses = null; S.pin = ''; S.sel = null; S.msg = m || ''; localStorage.removeItem('mp_ses'); draw(); }

async function entrar() {
  const u = $('l-user').value; if (!u) { S.msg = 'Elegí tu nombre.'; draw(); return; }
  S.busy = true; S.msg = ''; draw();
  try {
    const j = await api({a: 'login', u, p: S.pin});
    if (!j.ok) { S.msg = j.error || 'No se pudo ingresar.'; S.pin = ''; }
    else { S.ses = {u, p: S.pin, user: j.user}; S.data = {equipos: j.equipos, mecanicos: j.mecanicos, avisos: j.avisos, ctl: j.ctl || {}, hora: j.hora}; sv('mp_ses', S.ses); sv('mp_data', S.data); sv('mp_lastuser', u); S.lu = u; S.pin = ''; S.tab = ''; if (S.pendEq) { const pe = eqById(S.pendEq); if (pe) { S.draft.eq = pe.id; S.draft.qr = true; S.tab = esCamioneta(pe) ? 'inicio' : 'nuevo'; } S.pendEq = null; } }
  } catch (e) { S.msg = 'Sin señal. La primera vez tenés que ingresar con conexión.'; S.pin = ''; }
  S.busy = false; draw();
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
  if (S.res && (d.tab || d.go || 'ctlaviso' in d)) S.res = null;
  if (d.k) { S.lu = $('l-user').value; S.pin = d.k === '⌫' ? S.pin.slice(0, -1) : (S.pin + d.k).slice(0, 4); S.msg = ''; draw(); if (S.pin.length === 4) entrar(); return; }
  if (t.id === 'enter') return entrar();
  if (t.id === 'retry') { await cargarUsuarios(); return draw(); }
  if (t.id === 'out') { if (S.cola.length && !confirm('Hay envíos guardados sin mandar. Si salís, se mandan cuando vuelvas a entrar. ¿Salir igual?')) return; return salir(); }
  if (t.id === 'net') { toast(S.online ? 'Actualizando…' : 'Buscando señal…'); return sync(); }
  if (d.tab) { S.tab = d.tab; S.sel = null; S.cerrando = false; return draw(); }
  if (t.id === 'scan') return escanear();
  if (d.eq) return elegirEq(d.eq, false);
  if (d.go) { keep(); S.tab = d.go; S.sel = null; if (d.go === 'control' && S.draft.qr && esCamioneta(eqById(S.draft.eq)) && !S.ck.eq) { S.ck.eq = S.draft.eq; S.ck.qr = true; } return draw(); }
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
    S.res = `<div class="ok"><b>Control registrado ✓</b><p>${esc(e.n)} · ${nf(c.km)} km${S.online ? '' : '<br>No hay señal: se envía solo cuando vuelva la conexión.'}</p></div>` +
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
    S.res = `<div class="ok"><b>Aviso cargado</b><p>${S.online ? 'Se está enviando a Mantenimiento' + (dr.parado === 'si' ? ' como urgente' : '') + '.' : 'No hay señal: quedó guardado en el celular y se envía solo cuando vuelva la conexión.'}</p></div><button class="ghost" type="button" data-tab="${role() === 'rep' ? 'mios' : TABS[role()][0][0]}">Ver mis avisos</button><button class="go" type="button" data-tab="nuevo">Cargar otro aviso</button>`;
    return draw();
  }
  if (t.id === 'mkot') {
    keep(); const g = S.gdraft;
    if (!g.crit) return toast('Elegí la criticidad.');
    if (g.dec !== 'Descartar' && !g.mec) return toast('Elegí el mecánico.');
    await encolar('gestionar', {id: g.id, crit: g.crit, dec: g.dec, mec: g.mec, obj: g.obj, estHoja: g.estHoja});
    S.gdraft = null; S.sel = null; toast(g.dec === 'Descartar' ? 'Aviso descartado.' : 'OT creada y asignada a ' + g.mec + '.'); return draw();
  }
  if (t.id === 'close') {
    const c = S.cierre; document.querySelectorAll('[data-c]').forEach(i => c[i.dataset.c] = i.value);
    if (!c.trab.trim()) return toast('Contá qué trabajo se hizo.');
    if (!(+c.horas > 0)) return toast('Poné las horas de trabajo.');
    await encolar('cerrar', {id: c.id, trab: c.trab.trim(), horas: c.horas, pers: c.pers, rep: c.rep, hor: c.hor, est: c.est, actHoja: !!($('c-act') ? $('c-act').checked : c.act), fotos: c.fotos, t: Date.now()});
    S.cierre = {fotos: []}; S.sel = null; S.cerrando = false; toast('OT cerrada.'); return draw();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'f-q') { S.q = e.target.value; $('eqlist').innerHTML = eqList(); }
  if (e.target.id === 'k-q') { S.kq = e.target.value; $('klist').innerHTML = ckList(); }
  if (e.target.dataset.c && S.cierre) S.cierre[e.target.dataset.c] = e.target.value;
});
document.addEventListener('change', async e => {
  if (e.target.id === 'c-act' && S.cierre) { S.cierre.act = e.target.checked; return; }
  const f = e.target.dataset && e.target.dataset.foto; if (!f || !e.target.files[0]) return;
  keep();
  try { const u = await achicar(e.target.files[0]); (f === 'draft' ? S.draft.fotos : S.cierre.fotos).push(u); } catch (x) { toast('No pude leer esa foto.'); }
  draw(true);
});

window.addEventListener('online', () => { S.online = true; sync(); });
window.addEventListener('offline', () => setOnline(false));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 60000);

/* ---------- inicio ---------- */
(async () => {
  const qeq = new URLSearchParams(location.search).get('eq');
  if (qeq) { history.replaceState(null, '', location.pathname); }
  S.cola = await colaAll().catch(() => []);
  if (qeq) { if (S.ses && eqById(qeq)) { S.draft.eq = eqById(qeq).id; S.draft.qr = true; S.tab = esCamioneta(eqById(qeq)) ? 'inicio' : 'nuevo'; } else S.pendEq = qeq; }
  draw();
  if (!S.ses) { await cargarUsuarios(); draw(); }
  else sync();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
