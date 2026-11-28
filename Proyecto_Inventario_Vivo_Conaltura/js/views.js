// Módulo 3: Navegación y renderizado de las 10 vistas del sistema (con Roles, Solicitudes, CSV y Librería)

// ==========================================
// NAVIGATION & MAIN RENDER
// ==========================================
const VIEW_META = {
  dashboard: ["Dashboard Ejecutivo & Ciclo de Vida", "Valoración en tiempo real filtrada por rol, gráficos SVG (InventarioSDK) y alertas clave"],
  inventario: ["Inventario por Rol & Consulta de Reutilización", "Muestra automáticamente el inventario correspondiente al rol activo con validaciones y QR"],
  solicitudes: ["Módulo de Solicitudes & Abastecimiento", "Gestión de solicitudes de dotación, reposición y traslado con detección de stock reutilizable"],
  caminos: ["Translados & Saldos", "Reglas comunes y medibles para traslado, bodega, venta en saldos y baja (Cierre Proyecto C)"],
  proyectos: ["Proyectos, Agrupaciones y Responsables", "Configuración de espacios de exhibición y reasignación con Acta Digital de Entrega"],
  movimientos: ["Trazabilidad e Historial de Movimientos", "Registro inmutable de compras, importaciones CSV, traslados, reparaciones, novedades y bajas"],
  actas: ["Importación de Nuevos Inventarios en CSV & Actas", "Carga masiva desde archivos CSV con validación en vivo (InventarioSDK.csv) y limpieza de Acta A"],
  libreria: ["Librería de Catálogo Estándar & InventarioSDK", "Catálogo reutilizable de elementos, plantillas CSV y documentación de la librería JS local"],
  verificacion: ["Verificación Física y Conciliación (CU14)", "Conteo físico de AGR-C-AM1 contra sistema y resolución guiada de diferencias"],
  calidad: ["Auditoría de Errores Sembrados & Guía CU01–CU14", "Detección en vivo de errores de calidad del kit Excel y lista de chequeo interactiva"]
};

function goView(v, opts = {}) {
  ui.view = v;
  if (opts.invOnlyReuse !== undefined) ui.invOnlyReuse = opts.invOnlyReuse;
  if (opts.invSearch !== undefined) ui.invSearch = opts.invSearch;
  if (opts.invProj !== undefined) ui.invProj = opts.invProj;
  if (opts.invAgr !== undefined) ui.invAgr = opts.invAgr;
  if (opts.invEg !== undefined) ui.invEg = opts.invEg;
  if (opts.caminosTab !== undefined) ui.caminosTab = opts.caminosTab;
  if (opts.calidadTab !== undefined) ui.calidadTab = opts.calidadTab;
  if (opts.actasTab !== undefined) ui.actasTab = opts.actasTab;
  if (opts.libTab !== undefined) ui.libTab = opts.libTab;
  ui.invPage = 1;
  render();
}

document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => goView(btn.dataset.view));
});
$("#roleSelect").addEventListener("change", e => {
  ui.role = e.target.value;
  ui.roleGlobalConsult = false;
  ui.invProj = "ALL";
  ui.invAgr = "ALL";
  ui.invPage = 1;
  const p = getActiveRoleProfile();
  const cnt = getRoleScopedInventory().length;
  toast(`Rol activo: ${p.label} · Mostrando ${cnt} elementos correspondientes.`, "ok");
  render();
});

function renderRoleStrip() {
  const p = getActiveRoleProfile();
  if (p.key === "ADMIN") return "";
  const scoped = getRoleScopedInventory();
  const toggleBtn = p.canConsultGlobal ? `
    <button class="btn btn-sm btn-amber" onclick="ui.roleGlobalConsult=!ui.roleGlobalConsult;ui.invPage=1;render()">
      ${ui.roleGlobalConsult ? hi('viewfinder-circle') + ' Volver al foco del rol' : hi('globe-alt') + ' Activar consulta global (' + state.inventario.length + ')'}
    </button>` : "";
  return `<div class="role-strip">
    <div>
      <strong>${hi('user-circle')} Vista filtrada por rol: ${esc(p.label)}</strong>
      <small>${esc(p.description)} · Mostrando <strong>${scoped.length}</strong> de ${state.inventario.length} registros totales.</small>
    </div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      ${toggleBtn}
      <button class="btn btn-sm btn-role-reset" onclick="document.getElementById('roleSelect').value='ADMIN';ui.role='ADMIN';ui.roleGlobalConsult=false;render()">Ver todos los roles</button>
    </div>
  </div>`;
}

function render() {
  const activeEl = document.activeElement;
  const activeId = activeEl && activeEl.id ? activeEl.id : null;
  const selStart = activeEl && typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;
  const selEnd = activeEl && typeof activeEl.selectionEnd === "number" ? activeEl.selectionEnd : null;

  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === ui.view));
  const [title, sub] = VIEW_META[ui.view] || ["Immostock", ""];
  $("#viewTitle").textContent = title;
  $("#viewSubtitle").textContent = sub;
  updateBadges();

  const root = $("#appContent");
  if (ui.view === "dashboard") root.innerHTML = renderDashboard();
  else if (ui.view === "inventario") root.innerHTML = renderInventario();
  else if (ui.view === "solicitudes") root.innerHTML = renderSolicitudes();
  else if (ui.view === "caminos") root.innerHTML = renderCaminos();
  else if (ui.view === "proyectos") root.innerHTML = renderProyectos();
  else if (ui.view === "movimientos") root.innerHTML = renderMovimientos();
  else if (ui.view === "actas") root.innerHTML = renderActas();
  else if (ui.view === "libreria") root.innerHTML = renderLibreria();
  else if (ui.view === "verificacion") root.innerHTML = renderVerificacion();
  else if (ui.view === "calidad") root.innerHTML = renderCalidad();

  if (activeId) {
    const nextEl = document.getElementById(activeId);
    if (nextEl) {
      nextEl.focus();
      if (selStart !== null && typeof nextEl.setSelectionRange === "function") {
        try { nextEl.setSelectionRange(selStart, selEnd); } catch (e) {}
      }
    }
  }
}

// ==========================================
// 1. DASHBOARD
// ==========================================
function renderDashboard() {
  const scopedInv = getRoleScopedInventory();
  const scopedAgrs = getRoleScopedAgrupaciones();
  const m = calcMetrics(scopedInv);
  const errs = auditErrors();
  const pendSol = (state.solicitudes || []).filter(s => s.Estado === "Pendiente" || s.Estado === "En revisión").length;
  const maxProjVal = Math.max(...Object.values(m.byProj).map(x => x.valorActivo), 1);
  const maxCatVal = Math.max(...Object.values(m.byCat), 1);
  const topRep = [...scopedInv].filter(i => Number(i.Reparaciones) > 0).sort((a,b) => b.Reparaciones - a.Reparaciones).slice(0, 6);

  const visibleProjects = state.proyectos.filter(p => ui.role === "ADMIN" || ui.roleGlobalConsult || (m.byProj[p.Proyecto_ID] && m.byProj[p.Proyecto_ID].count > 0));
  const projBars = visibleProjects.map(p => {
    const stat = m.byProj[p.Proyecto_ID] || { count: 0, unidades: 0, valorActivo: 0 };
    const pct = (stat.valorActivo / maxProjVal) * 100;
    const col = p.Etapa === "En cierre" ? "#C25546" : (p.Etapa === "En lanzamiento" ? "#4ba83b" : (p.Proyecto_ID === "BOD" ? "#2D6A73" : "#006838"));
    return `<div class="bar-row" onclick="goView('inventario',{invProj:'${p.Proyecto_ID}',invOnlyReuse:false})" title="Clic para ver el inventario de ${esc(p.Nombre)}">
      <div><strong>${esc(p.Nombre)}</strong><div style="font-size:11.5px;color:var(--muted)">${esc(p.Etapa)} · ${stat.count} elem.</div></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${col}"></div></div>
      <div class="bar-val">${fmtCOP(stat.valorActivo)}</div>
    </div>`;
  }).join("");

  const catEntries = Object.entries(m.byCat).sort((a,b) => b[1] - a[1]);
  const catBars = catEntries.map(([cat, val]) => {
    const pct = (val / maxCatVal) * 100;
    return `<div class="bar-row" onclick="ui.invCat='${esc(cat)}';goView('inventario',{invOnlyReuse:false})">
      <div><strong>${esc(cat)}</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:var(--gradient-conaltura-cta)"></div></div>
      <div class="bar-val">${fmtCOP(val)}</div>
    </div>`;
  }).join("");

  const egColors = {
    "Asignado": "#006838",
    "En bodega": "#2D6A73",
    "En lista de saldos": "#8dc63f",
    "En tránsito": "#1b8a4b",
    "Pendiente de llegada": "#4ba83b",
    "En reparación": "#C58A32",
    "De baja": "#C25546",
    "Vendido en saldos": "#7B9387"
  };
  const donutSegs = Object.entries(m.byEg).sort((a,b) => b[1] - a[1]).map(([k,v]) => ({
    label: k,
    value: v,
    color: egColors[k] || "#006838"
  }));
  const donutHtml = InventarioSDK.charts.renderDonutSVG(donutSegs, {
    size: 165,
    stroke: 24,
    centerValue: m.totalRows,
    centerLabel: "Elementos"
  });

  const agrRows = scopedAgrs.map(a => {
    const items = scopedInv.filter(i => i.Agrupacion_ID === a.Agrupacion_ID);
    const activeItems = items.filter(i => i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos");
    const valAct = activeItems.reduce((s,i) => s + Number(i.Valor_total_COP || (i.Cantidad * (i.Valor_unitario_COP||0)) || 0), 0);
    const damaged = items.filter(i => i.Estado_fisico === "Dañado").length;
    const pCls = a.Estado === "Activa" ? "p-green" : a.Estado === "En cierre" ? "p-coral" : a.Estado === "En montaje" ? "p-purple" : "p-gray";
    return `<tr>
      <td><strong class="mono">${esc(a.Agrupacion_ID)}</strong></td>
      <td>${esc(a.Proyecto_ID)} · ${esc(a.Tipo)} ${a.Tipologia && a.Tipologia !== '—' ? '('+esc(a.Tipologia)+')' : ''}</td>
      <td><span class="pill ${pCls}">${esc(a.Estado)}</span></td>
      <td>${esc(getRespName(a.Responsable_ID))}</td>
      <td class="r">${activeItems.length}</td>
      <td class="r">${damaged > 0 ? `<span class="pill p-coral">${damaged}</span>` : '0'}</td>
      <td class="r"><strong>${fmtCOP(valAct)}</strong></td>
    </tr>`;
  }).join("");

  return `
    ${renderRoleStrip()}
    ${errs.length > 0 ? `
    <div class="banner banner-coral">
      <div><strong>${hi('shield-check')} Auditoría en vivo:</strong> Se detectaron <strong>${errs.length} inconsistencias de calidad</strong> sembradas en los datos del kit (duplicados, cantidad 0, fechas futuras, valores vacíos y movimiento sin código).</div>
      <button class="btn btn-danger btn-sm" onclick="goView('calidad',{calidadTab:'errores'})">Revisar y corregir →</button>
    </div>` : `
    <div class="banner banner-green">
      <div><strong>${hi('check-circle')} Calidad del dato al 100%:</strong> Todas las inconsistencias sembradas han sido corregidas y las validaciones preventivas están activas.</div>
      <button class="btn btn-sm" onclick="goView('calidad',{calidadTab:'casos'})">Ver Casos de Uso →</button>
    </div>`}

    <div class="grid g-kpi" style="margin-bottom:16px">
      <div class="kpi">
        <span class="kpi-label">Valor Inventario Activo</span>
        <span class="kpi-val">${fmtCOP(m.valorActivo)}</span>
        <span class="kpi-sub">${m.totalRows} filas (${fmtNum(m.unidades)} uds.) · Excluye ${fmtCOP(m.valorBajas)} en bajas</span>
      </div>
      <div class="kpi amber">
        <span class="kpi-label">Solicitudes Pendientes</span>
        <span class="kpi-val">${pendSol} activas</span>
        <span class="kpi-sub"><a href="#" onclick="goView('solicitudes');return false">Ver ${(state.solicitudes||[]).length} solicitudes →</a></span>
      </div>
      <div class="kpi green">
        <span class="kpi-label">Bodega + Saldos</span>
        <span class="kpi-val">${fmtCOP(m.valorBodega + m.valorSaldos)}</span>
        <span class="kpi-sub">Disponibles p/ reuso: <strong>${m.reuseCount}</strong> elem.</span>
      </div>
      <div class="kpi slate">
        <span class="kpi-label">Antigüedad & Reparaciones</span>
        <span class="kpi-val">${m.avgAge.toFixed(1)} años</span>
        <span class="kpi-sub">${m.repTotal} reparaciones · ${m.bodegaOld} en bodega > ${state.rules.maxAniosBodegaSaldos}a</span>
      </div>
      <div class="kpi coral">
        <span class="kpi-label">Exactitud Conteo Físico</span>
        <span class="kpi-val">${m.verPct.toFixed(1)}%</span>
        <span class="kpi-sub">AGR-C-AM1 (${m.verOk}/${m.verTotal} filas conciliadas)</span>
      </div>
    </div>

    <div class="grid g-2" style="margin-bottom:16px">
      <div class="card">
        <div class="card-title"><span>Distribución por Situación de Gestión</span><span class="pill p-blue">InventarioSDK.charts</span></div>
        ${donutHtml}
        <div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border)">
          <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">VALOR ACTIVO POR PROYECTO (CLIC PARA FILTRAR)</div>
          ${projBars || '<p style="color:var(--muted);font-size:13px">Sin proyectos activos para este rol.</p>'}
        </div>
      </div>

      <div class="card">
        <div class="card-title"><span>Valor activo por Categoría</span><span style="font-size:12px;color:var(--muted)">Top inversión del rol</span></div>
        ${catBars || '<p style="color:var(--muted);font-size:13px">Sin categorías registradas en esta vista.</p>'}
      </div>
    </div>

    <div class="grid g-2" style="margin-bottom:16px">
      <div class="card">
        <div class="card-title">
          <span>Indicadores de Ciclo de Vida</span>
          <button class="btn btn-sm btn-amber" onclick="goView('caminos',{caminosTab:'cierre'})">Ejecutar cierre Proyecto C →</button>
        </div>
        <div class="grid g-2" style="margin-bottom:12px">
          <div style="background:var(--paper);padding:11px;border-radius:10px">
            <div style="font-size:11.5px;color:var(--muted);font-weight:700">VALOR EN ESTADO DAÑADO</div>
            <div style="font-size:19px;font-weight:800;color:var(--coral)">${fmtCOP(m.valorDanado)}</div>
          </div>
          <div style="background:var(--paper);padding:11px;border-radius:10px">
            <div style="font-size:11.5px;color:var(--muted);font-weight:700">ROTACIÓN HISTÓRICA</div>
            <div style="font-size:19px;font-weight:800">${state.movimientos.length} movs.</div>
          </div>
        </div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">ELEMENTOS CON MAYOR DESGASTE / REPARACIONES</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Código</th><th>Elemento</th><th>Agrupación</th><th class="r">Rep.</th><th>Estado</th></tr></thead>
            <tbody>
              ${topRep.map(it => `<tr>
                <td class="mono"><a href="#" onclick="openItemDetail('${it._uid}');return false">${esc(it.Codigo)}</a></td>
                <td>${esc(it.Elemento)}</td>
                <td class="mono">${esc(it.Agrupacion_ID)}</td>
                <td class="r"><strong>${it.Reparaciones}</strong></td>
                <td><span class="pill ${it.Estado_fisico==='Dañado'?'p-coral':'p-amber'}">${esc(it.Estado_fisico||'N/A')}</span></td>
              </tr>`).join("") || `<tr><td colspan="5" class="empty-state">Sin elementos con reparaciones en este rol.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span>Valoración por Agrupación (CU11)</span>
          <button class="btn btn-sm" onclick="goView('proyectos')">Gestionar agrupaciones →</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Agrupación</th><th>Espacio</th><th>Estado</th><th>Responsable</th><th class="r">Elem.</th><th class="r">Dañ.</th><th class="r">Valor Activo</th></tr></thead>
            <tbody>${agrRows || `<tr><td colspan="7" class="empty-state">Sin agrupaciones asignadas.</td></tr>`}</tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 2. INVENTARIO MAESTRO (FILTRADO POR ROL)
// ==========================================
function getFilteredInventory() {
  const q = ui.invSearch.trim().toLowerCase();
  const base = getRoleScopedInventory();
  return base.filter(it => {
    if (ui.invOnlyReuse) {
      const okLoc = it.Estado_gestion === "En bodega" || (it.Proyecto_ID === "PRY-C" && it.Estado_gestion === "Asignado");
      if (!okLoc || it.Estado_fisico !== "Bueno") return false;
    }
    if (ui.invProj !== "ALL" && it.Proyecto_ID !== ui.invProj) return false;
    if (ui.invAgr !== "ALL" && it.Agrupacion_ID !== ui.invAgr) return false;
    if (ui.invCat !== "ALL" && it.Categoria !== ui.invCat) return false;
    if (ui.invEf !== "ALL" && (it.Estado_fisico || "N/A") !== ui.invEf) return false;
    if (ui.invEg !== "ALL" && it.Estado_gestion !== ui.invEg) return false;
    if (q) {
      const hay = `${it.Codigo} ${it.Elemento} ${it.Espacio} ${it.Proveedor} ${it.Agrupacion_ID} ${it.Observaciones||''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderInventario() {
  const list = getFilteredInventory();
  const scopedAgrs = getRoleScopedAgrupaciones();
  const scopedProjIds = new Set(scopedAgrs.map(a => a.Proyecto_ID));
  const scopedProjs = state.proyectos.filter(p => ui.role === "ADMIN" || ui.roleGlobalConsult || scopedProjIds.has(p.Proyecto_ID));

  const totalPages = Math.max(1, Math.ceil(list.length / ui.invPerPage));
  if (ui.invPage > totalPages) ui.invPage = totalPages;
  const start = (ui.invPage - 1) * ui.invPerPage;
  const slice = list.slice(start, start + ui.invPerPage);
  const sumVal = list.filter(i => i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos")
                     .reduce((s,i) => s + Number(i.Valor_total_COP || (i.Cantidad * (i.Valor_unitario_COP||0)) || 0), 0);

  const dupCodes = new Set();
  const seen = new Set();
  state.inventario.forEach(i => { if (seen.has(i.Codigo)) dupCodes.add(i.Codigo); seen.add(i.Codigo); });
  const validAgrs = new Set(state.agrupaciones.map(a => a.Agrupacion_ID));

  const rows = slice.map(it => {
    const hasErr = dupCodes.has(it.Codigo) || !it.Cantidad || !it.Valor_unitario_COP || !validAgrs.has(it.Agrupacion_ID) || (it.Fecha_compra && it.Fecha_compra > TODAY_STR);
    const efCol = it.Estado_fisico === "Bueno" ? "#006838" : it.Estado_fisico === "Regular" ? "#C58A32" : it.Estado_fisico === "Dañado" ? "#C25546" : "#7B9387";
    const egCls = it.Estado_gestion === "Asignado" ? "p-green" : it.Estado_gestion === "En bodega" ? "p-blue" : it.Estado_gestion === "En lista de saldos" ? "p-amber" : it.Estado_gestion === "De baja" ? "p-coral" : it.Estado_gestion === "En tránsito" ? "p-purple" : "p-gray";
    const vt = it.Valor_total_COP ?? (it.Valor_unitario_COP ? it.Valor_unitario_COP * it.Cantidad : null);
    return `<tr class="${hasErr ? 'row-error' : ''}">
      <td class="mono"><strong>${esc(it.Codigo)}</strong>${hasErr ? ` <span title="Contiene error de calidad sembrado" style="color:var(--coral)">${hi('exclamation-triangle')}</span>` : ''}</td>
      <td>
        <strong>${esc(it.Elemento)}</strong>
        <div style="font-size:11.5px;color:var(--muted)">${esc(it.Categoria)} · ${esc(it.Espacio)}</div>
      </td>
      <td><span class="mono">${esc(it.Agrupacion_ID)}</span><div style="font-size:11.5px;color:var(--muted)">${esc(it.Proyecto_ID)}</div></td>
      <td class="r">${it.Cantidad}</td>
      <td><span class="dot" style="background:${efCol}"></span>${esc(it.Estado_fisico || "N/A")}</td>
      <td><span class="pill ${egCls}">${esc(it.Estado_gestion)}</span></td>
      <td class="r">${fmtCOP(vt)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-sm" onclick="openItemDetail('${it._uid}')" title="Ficha, QR y trazabilidad">${hi('eye')} Ficha</button>
          <button class="btn btn-sm" onclick="openIncidentModal('${it._uid}')" title="Reportar daño, pérdida o reparación">${hi('exclamation-triangle')}</button>
          <button class="btn btn-sm" onclick="openNewSolicitudModal({elemento:'${esc(it.Elemento)}',categoria:'${esc(it.Categoria)}',agr:'${esc(it.Agrupacion_ID)}',espacio:'${esc(it.Espacio)}',valor:${Number(it.Valor_unitario_COP||250000)},tipo:'Reposición por daño/pérdida'})" title="Crear solicitud para este elemento">${hi('clipboard-document-list')}</button>
          <button class="btn btn-sm" onclick="openEditItemModal('${it._uid}')" title="Editar">${hi('pencil-square')}</button>
          <button class="btn btn-sm" style="color:var(--coral)" onclick="openDeleteDuplicateModal('${it._uid}')" title="Eliminar registro duplicado o erróneo (no es baja)">${hi('trash')}</button>
        </div>
      </td>
    </tr>`;
  }).join("");

  return `
    ${renderRoleStrip()}
    <div class="card">
      <div class="filters">
        <input id="invSearchInput" class="input input-search" placeholder="Buscar código, elemento (ej. sofa, cuadro, tablet), espacio..." value="${esc(ui.invSearch)}" oninput="ui.invSearch=this.value;ui.invPage=1;render()">
        <select class="select" onchange="ui.invProj=this.value;ui.invAgr='ALL';ui.invPage=1;render()">
          <option value="ALL">Proyectos del rol (${scopedProjs.length})</option>
          ${scopedProjs.map(p => `<option value="${esc(p.Proyecto_ID)}" ${ui.invProj===p.Proyecto_ID?'selected':''}>${esc(p.Nombre)} (${esc(p.Etapa)})</option>`).join("")}
        </select>
        <select class="select" onchange="ui.invAgr=this.value;ui.invPage=1;render()">
          <option value="ALL">Agrupaciones del rol (${scopedAgrs.length})</option>
          ${scopedAgrs.filter(a=>ui.invProj==='ALL'||a.Proyecto_ID===ui.invProj).map(a => `<option value="${esc(a.Agrupacion_ID)}" ${ui.invAgr===a.Agrupacion_ID?'selected':''}>${esc(a.Agrupacion_ID)} · ${esc(a.Tipo)}</option>`).join("")}
        </select>
        <select class="select" onchange="ui.invCat=this.value;ui.invPage=1;render()">
          <option value="ALL">Todas las categorías</option>
          ${CATEGORIAS.map(c => `<option value="${esc(c)}" ${ui.invCat===c?'selected':''}>${esc(c)}</option>`).join("")}
        </select>
        <select class="select" onchange="ui.invEg=this.value;ui.invPage=1;render()">
          <option value="ALL">Toda situación</option>
          ${ESTADOS_GESTION.map(e => `<option value="${esc(e)}" ${ui.invEg===e?'selected':''}>${esc(e)}</option>`).join("")}
        </select>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button class="btn btn-sm ${ui.invOnlyReuse ? 'btn-green' : ''}" onclick="ui.invOnlyReuse=!ui.invOnlyReuse;ui.invPage=1;render()">
            ${hi('arrow-path')} ${ui.invOnlyReuse ? 'Mostrando reutilizables (Bodega + PRY-C)' : 'Filtrar reutilizables (CU12)'}
          </button>
          <button class="btn btn-sm" onclick="ui.invSearch='';ui.invProj='ALL';ui.invAgr='ALL';ui.invCat='ALL';ui.invEf='ALL';ui.invEg='ALL';ui.invOnlyReuse=false;ui.invPage=1;render()">Limpiar filtros</button>
          <span style="font-size:12.5px;color:var(--muted)"><strong>${list.length}</strong> registros · Valor activo: <strong>${fmtCOP(sumVal)}</strong></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm" onclick="goView('actas',{actasTab:'csv'})">${hi('arrow-up-tray')} Importar CSV</button>
          <button class="btn btn-sm btn-amber" onclick="openNewSolicitudModal()">${hi('clipboard-document-list')} Nueva solicitud</button>
          <button class="btn btn-sm btn-primary" onclick="openNewItemModal()">+ Registrar elemento</button>
        </div>
      </div>

      ${ui.invOnlyReuse ? `<div class="banner banner-green"><div><strong>${hi('arrow-path')} Modo Compras Inteligentes (CU12):</strong> Mostrando elementos en estado <strong>Bueno</strong> disponibles en <strong>Bodega Central</strong> o en el <strong>Proyecto C (En cierre)</strong>.</div></div>` : ''}

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Código</th><th>Elemento y espacio</th><th>Agrupación</th><th class="r">Cant.</th><th>Estado físico</th><th>Situación</th><th class="r">Valor total</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="8" class="empty-state">No hay elementos que coincidan con el rol y filtros actuales.</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="pager">
        <div>Mostrando ${list.length ? start+1 : 0}–${Math.min(start+ui.invPerPage, list.length)} de ${list.length}</div>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="btn btn-sm" ${ui.invPage<=1?'disabled':''} onclick="ui.invPage--;render()">${hi('arrow-left')} Anterior</button>
          <span>Página ${ui.invPage} de ${totalPages}</span>
          <button class="btn btn-sm" ${ui.invPage>=totalPages?'disabled':''} onclick="ui.invPage++;render()">Siguiente ${hi('arrow-right')}</button>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// 3. MÓDULO DE SOLICITUDES (NUEVO)
// ==========================================
function renderSolicitudes() {
  const p = getActiveRoleProfile();
  const base = InventarioSDK.rbac.filterSolicitudes(state.solicitudes || [], ui.role, ui.solOnlyMine);
  const q = ui.solSearch.trim().toLowerCase();
  const list = base.filter(s => {
    if (ui.solEstado !== "ALL" && s.Estado !== ui.solEstado) return false;
    if (ui.solTipo !== "ALL" && s.Tipo !== ui.solTipo) return false;
    if (q) {
      const hay = `${s.Sol_ID} ${s.Elemento} ${s.Categoria} ${s.Agrupacion_destino} ${s.Justificacion} ${s.Solicitante_ID}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const allSol = state.solicitudes || [];
  const pend = allSol.filter(s => s.Estado === "Pendiente" || s.Estado === "En revisión").length;
  const aprob = allSol.filter(s => s.Estado === "Aprobada" || s.Estado === "En tránsito").length;
  const atend = allSol.filter(s => s.Estado === "Atendida").length;
  const valEnCurso = allSol.filter(s => s.Estado !== "Atendida" && s.Estado !== "Rechazada").reduce((acc, s) => acc + Number(s.Valor_estimado_COP || 0), 0);

  const canApprove = p.canApproveRequests;

  const rows = list.map(s => {
    const matches = findReusableMatches(s.Elemento, s.Categoria);
    const stCls = s.Estado === "Atendida" ? "p-green" : s.Estado === "Aprobada" || s.Estado === "En tránsito" ? "p-blue" : s.Estado === "Rechazada" ? "p-coral" : "p-amber";
    const prioCls = s.Prioridad === "Alta" ? "p-coral" : s.Prioridad === "Media" ? "p-amber" : "p-gray";
    const isOpen = s.Estado !== "Atendida" && s.Estado !== "Rechazada";

    return `<tr>
      <td>
        <strong class="mono">${esc(s.Sol_ID)}</strong>
        <div style="font-size:11px;color:var(--muted)">${esc(s.Fecha)}</div>
      </td>
      <td>
        <strong>${esc(s.Elemento)}</strong> <span class="pill p-gray">×${s.Cantidad}</span>
        <div style="font-size:11.5px;color:var(--muted)">${esc(s.Tipo)} · ${esc(s.Categoria)}</div>
      </td>
      <td>
        <span class="mono"><strong>${esc(s.Agrupacion_destino)}</strong></span>
        <div style="font-size:11.5px;color:var(--muted)">${esc(s.Espacio_destino)} · ${esc(s.Solicitante_ID)}</div>
      </td>
      <td><span class="pill ${prioCls}">${esc(s.Prioridad)}</span></td>
      <td>
        <span class="pill ${stCls}">${esc(s.Estado)}</span>
        ${s.Codigo_asignado ? `<div class="mono" style="font-size:11px;margin-top:2px">Ref: ${esc(s.Codigo_asignado)}</div>` : ''}
      </td>
      <td>
        ${matches.length > 0 ? `<span class="pill p-green">${hi('arrow-path')} ${matches.length} en Bodega/PRY-C</span>` : `<span class="pill p-gray">Sin stock reuso</span>`}
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px">Est: ${fmtCOP(s.Valor_estimado_COP)}</div>
      </td>
      <td>
        <div class="actions">
          <button class="btn btn-sm" onclick="openSolicitudDetailModal('${s.Sol_ID}')" title="Ver detalle e historial">${hi('eye')}</button>
          ${isOpen && canApprove && (s.Estado === "Pendiente" || s.Estado === "En revisión") ? `<button class="btn btn-sm btn-primary" onclick="updateSolicitudEstado('${s.Sol_ID}','Aprobada')" title="Aprobar solicitud">${hi('check-circle')} Aprobar</button>` : ''}
          ${isOpen && canApprove ? `<button class="btn btn-sm btn-green" onclick="openFulfillSolicitudModal('${s.Sol_ID}')" title="Atender por reutilización o compra">${hi('paper-airplane')} Atender</button>` : ''}
          ${isOpen && canApprove ? `<button class="btn btn-sm" style="color:var(--coral)" onclick="rejectSolicitud('${s.Sol_ID}')" title="Rechazar">${hi('x-mark')}</button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join("");

  return `
    ${renderRoleStrip()}
    <div class="grid g-kpi" style="margin-bottom:14px">
      <div class="kpi amber"><span class="kpi-label">Pendientes / En revisión</span><span class="kpi-val">${pend}</span><span class="kpi-sub">Requieren validación comercial o compras</span></div>
      <div class="kpi"><span class="kpi-label">Aprobadas / En tránsito</span><span class="kpi-val">${aprob}</span><span class="kpi-sub">Listas para despacho o entrega</span></div>
      <div class="kpi green"><span class="kpi-label">Solicitudes Atendidas</span><span class="kpi-val">${atend}</span><span class="kpi-sub">Con trazabilidad en inventario</span></div>
      <div class="kpi slate"><span class="kpi-label">Presupuesto en Trámite</span><span class="kpi-val">${fmtCOP(valEnCurso)}</span><span class="kpi-sub">Ahorro priorizando reutilización</span></div>
    </div>

    <div class="card">
      <div class="filters">
        <input id="solSearchInput" class="input input-search" placeholder="Buscar SOL-ID, elemento, destino o justificación..." value="${esc(ui.solSearch)}" oninput="ui.solSearch=this.value;render()">
        <select class="select" onchange="ui.solEstado=this.value;render()">
          <option value="ALL">Todos los estados</option>
          ${SOLICITUD_ESTADOS.map(e => `<option value="${esc(e)}" ${ui.solEstado===e?'selected':''}>${esc(e)}</option>`).join("")}
        </select>
        <select class="select" onchange="ui.solTipo=this.value;render()">
          <option value="ALL">Todos los tipos</option>
          ${SOLICITUD_TIPOS.map(t => `<option value="${esc(t)}" ${ui.solTipo===t?'selected':''}>${esc(t)}</option>`).join("")}
        </select>
        ${ui.role !== "ADMIN" ? `<label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;cursor:pointer"><input type="checkbox" ${ui.solOnlyMine?'checked':''} onchange="ui.solOnlyMine=this.checked;render()"> Solo mi rol</label>` : ''}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        <div style="font-size:12.5px;color:var(--muted)">
          Mostrando <strong>${list.length}</strong> solicitudes · ${canApprove ? 'Tu rol <strong>puede aprobar y despachar</strong> solicitudes.' : 'Tu rol puede <strong>crear y hacer seguimiento</strong> a solicitudes de su espacio.'}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm" onclick="exportCSV('solicitudes')">${hi('arrow-down-tray')} Exportar CSV</button>
          <button class="btn btn-sm" onclick="goView('libreria',{libTab:'catalogo'})">${hi('book-open')} Elegir desde Librería</button>
          <button class="btn btn-sm btn-amber" onclick="openNewSolicitudModal()">+ Nueva solicitud</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Solicitud</th><th>Requerimiento</th><th>Destino / Solicitante</th><th>Prioridad</th><th>Estado</th><th>Disponibilidad / Est.</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            ${rows || `<tr><td colspan="7" class="empty-state">No hay solicitudes con los filtros seleccionados.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ==========================================
// 4. LOS 4 CAMINOS & SALDOS
// ==========================================
function renderCaminos() {
  const r = state.rules;
  const inTransit = state.inventario.filter(i => i.Estado_gestion === "En tránsito");
  const saldos = state.inventario.filter(i => i.Estado_gestion === "En lista de saldos");
  const vendidos = state.inventario.filter(i => i.Estado_gestion === "Vendido en saldos");

  let content = "";

  if (ui.caminosTab === "cierre") {
    const scope = state.inventario.filter(i => {
      if (ui.caminosAgr === "PRY-C") return i.Proyecto_ID === "PRY-C" && i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos";
      if (ui.caminosAgr === "AGR-BOD") return i.Agrupacion_ID === "AGR-BOD" && i.Estado_gestion === "En bodega";
      return i.Agrupacion_ID === ui.caminosAgr && i.Estado_gestion !== "De baja";
    });

    const summary = { Traslado: 0, Bodega: 0, "Venta en saldos": 0, Baja: 0 };
    const evaluated = scope.map(it => {
      const ev = evaluateRoad(it);
      if (summary[ev.road] !== undefined) summary[ev.road]++;
      return { it, ev };
    });

    content = `
      <div class="rule-box">
        <div class="field">
          <label>Reparaciones máx. antes de Baja</label>
          <input class="input" type="number" min="1" max="10" value="${r.maxReparacionesBaja}" onchange="state.rules.maxReparacionesBaja=+this.value||2;saveState();render()">
          <span class="hint">Si Dañado y rep. ≥ umbral → Baja</span>
        </div>
        <div class="field">
          <label>Antigüedad máx. para Saldos (años)</label>
          <input class="input" type="number" step="0.5" min="0.5" max="10" value="${r.maxAniosBodegaSaldos}" onchange="state.rules.maxAniosBodegaSaldos=+this.value||2.5;saveState();render()">
          <span class="hint">Elementos antiguos con valor → Saldos</span>
        </div>
        <div class="field">
          <label>Valor mín. rentable de traslado (COP)</label>
          <input class="input" type="number" step="50000" min="0" value="${r.minValorTraslado}" onchange="state.rules.minValorTraslado=+this.value||0;saveState();render()">
          <span class="hint">Debajo del mínimo prioriza bodega/baja</span>
        </div>
        <div class="field">
          <label>Espacio a evaluar</label>
          <select class="select" onchange="ui.caminosAgr=this.value;ui.selectedBatch.clear();render()">
            <option value="PRY-C" ${ui.caminosAgr==='PRY-C'?'selected':''}>Todo Proyecto C (En cierre · 15 dic)</option>
            <option value="AGR-C-SV" ${ui.caminosAgr==='AGR-C-SV'?'selected':''}>AGR-C-SV · Sala de ventas C</option>
            <option value="AGR-C-AM1" ${ui.caminosAgr==='AGR-C-AM1'?'selected':''}>AGR-C-AM1 · Apto modelo C</option>
            <option value="AGR-BOD" ${ui.caminosAgr==='AGR-BOD'?'selected':''}>AGR-BOD · Bodega central</option>
          </select>
        </div>
      </div>

      <div class="grid g-kpi" style="margin-bottom:14px">
        <div class="kpi green"><span class="kpi-label">Sugerido: Traslado a PRY-D</span><span class="kpi-val">${summary.Traslado}</span></div>
        <div class="kpi slate"><span class="kpi-label">Sugerido: Bodega Central</span><span class="kpi-val">${summary.Bodega}</span></div>
        <div class="kpi amber"><span class="kpi-label">Sugerido: Venta en Saldos</span><span class="kpi-val">${summary["Venta en saldos"]}</span></div>
        <div class="kpi coral"><span class="kpi-label">Sugerido: Baja</span><span class="kpi-val">${summary.Baja}</span></div>
      </div>

      <div class="banner banner-blue">
        <div><strong>${hi('cube')} Acciones por lote (CU05 / CU06):</strong> Selecciona elementos con las casillas (o usa el botón rápido de 10 elementos) para despacharlos en tránsito hacia <strong>AGR-D-SV</strong>.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm" onclick="selectTop10ForTransfer()">${hi('check-circle')} Seleccionar 10 recomendados (CU06)</button>
          <button class="btn btn-sm btn-primary" ${ui.selectedBatch.size===0?'disabled':''} onclick="executeBatchTransfer()">${hi('truck')} Trasladar seleccionados (${ui.selectedBatch.size}) → AGR-D-SV</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th></th><th>Código</th><th>Elemento</th><th>Físico / Edad / Rep.</th><th class="r">Valor</th><th>Camino sugerido & Regla</th><th>Decidir camino</th></tr></thead>
          <tbody>
            ${evaluated.slice(0, 60).map(({it, ev}) => {
              const checked = ui.selectedBatch.has(it._uid) ? "checked" : "";
              return `<tr>
                <td><input type="checkbox" ${checked} onchange="toggleBatch('${it._uid}',this.checked)"></td>
                <td class="mono"><strong>${esc(it.Codigo)}</strong><div style="font-size:11px;color:var(--muted)">${esc(it.Agrupacion_ID)}</div></td>
                <td><strong>${esc(it.Elemento)}</strong><div style="font-size:11.5px;color:var(--muted)">${esc(it.Categoria)} · Cant: ${it.Cantidad}</div></td>
                <td>${esc(it.Estado_fisico||'N/A')} · ${yearsOld(it.Fecha_compra).toFixed(1)}a · ${it.Reparaciones||0} rep.</td>
                <td class="r">${fmtCOP(it.Valor_total_COP)}</td>
                <td><span class="pill ${ev.badge}">${ev.road}</span><div style="font-size:11.5px;color:var(--muted);margin-top:2px">${esc(ev.reason)}</div></td>
                <td>
                  <div class="actions">
                    <button class="btn btn-sm" onclick="openRoadModal('${it._uid}','Traslado')" title="Trasladar">${hi('truck')}</button>
                    <button class="btn btn-sm" onclick="openRoadModal('${it._uid}','Bodega')" title="Enviar a bodega">${hi('building-storefront')}</button>
                    <button class="btn btn-sm" onclick="openRoadModal('${it._uid}','Saldos')" title="Pasar a saldos">${hi('tag')}</button>
                    <button class="btn btn-sm" style="color:var(--coral)" onclick="openRoadModal('${it._uid}','Baja')" title="Dar de baja">${hi('no-symbol')}</button>
                  </div>
                </td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      ${evaluated.length > 60 ? `<p style="font-size:12px;color:var(--muted);margin-top:8px">Mostrando los primeros 60 de ${evaluated.length} elementos en este espacio.</p>` : ''}
    `;
  } else if (ui.caminosTab === "transito") {
    content = `
      <div class="banner banner-blue">
        <div><strong>${hi('truck')} Elementos En Tránsito (${inTransit.length}):</strong> Al despachar un traslado el elemento entra en estado <em>En tránsito</em> hasta que el responsable del espacio destino confirma el recibo físico (CU06).</div>
        ${inTransit.length > 0 ? `<button class="btn btn-green btn-sm" onclick="confirmAllTransit()">${hi('check-circle')} Confirmar recibo de todos (${inTransit.length})</button>` : ''}
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Código</th><th>Elemento</th><th>Destino asignado</th><th class="r">Cant.</th><th class="r">Valor</th><th>Acción</th></tr></thead>
          <tbody>
            ${inTransit.map(it => `<tr>
              <td class="mono"><strong>${esc(it.Codigo)}</strong></td>
              <td>${esc(it.Elemento)} <span style="color:var(--muted);font-size:12px">(${esc(it.Categoria)})</span></td>
              <td class="mono">${esc(it.Agrupacion_ID)} · ${esc(it.Espacio)}</td>
              <td class="r">${it.Cantidad}</td>
              <td class="r">${fmtCOP(it.Valor_total_COP)}</td>
              <td><button class="btn btn-sm btn-green" onclick="confirmReceive('${it._uid}')">${hi('check-circle')} Confirmar recibo</button></td>
            </tr>`).join("") || `<tr><td colspan="6" class="empty-state">No hay elementos en tránsito en este momento.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else {
    const valSaldos = saldos.reduce((s,i)=>s+Number(i.Valor_total_COP||0),0);
    const valVendidos = vendidos.reduce((s,i)=>s+Number(i.Valor_venta_COP||i.Valor_total_COP||0),0);
    content = `
      <div class="grid g-kpi" style="margin-bottom:14px">
        <div class="kpi amber"><span class="kpi-label">En lista de saldos (CU07)</span><span class="kpi-val">${saldos.length} elem.</span><span class="kpi-sub">Valor ref.: ${fmtCOP(valSaldos)}</span></div>
        <div class="kpi green"><span class="kpi-label">Vendidos en saldos</span><span class="kpi-val">${vendidos.length} elem.</span><span class="kpi-sub">Recuperado: ${fmtCOP(valVendidos)}</span></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Código</th><th>Elemento</th><th>Categoría</th><th>Físico</th><th class="r">Cant.</th><th class="r">Valor Ref.</th><th class="r">Precio Sug. (40%)</th><th>Acción</th></tr></thead>
          <tbody>
            ${saldos.map(it => {
              const vt = Number(it.Valor_total_COP || 0);
              return `<tr>
                <td class="mono"><strong>${esc(it.Codigo)}</strong></td>
                <td>${esc(it.Elemento)}</td>
                <td>${esc(it.Categoria)}</td>
                <td><span class="pill p-amber">${esc(it.Estado_fisico||'Regular')}</span></td>
                <td class="r">${it.Cantidad}</td>
                <td class="r">${fmtCOP(vt)}</td>
                <td class="r"><strong>${fmtCOP(vt*0.4)}</strong></td>
                <td><button class="btn btn-sm btn-amber" onclick="openSellSaldoModal('${it._uid}')">${hi('banknotes')} Registrar venta</button></td>
              </tr>`;
            }).join("") || `<tr><td colspan="8" class="empty-state">No hay elementos pendientes en la lista de saldos.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="card">
      <div class="subtabs">
        <button class="subtab ${ui.caminosTab==='cierre'?'active':''}" onclick="ui.caminosTab='cierre';render()">${hi('adjustments-horizontal')} Motor de Reglas & Cierre (CU05/CU06)</button>
        <button class="subtab ${ui.caminosTab==='transito'?'active':''}" onclick="ui.caminosTab='transito';render()">${hi('truck')} En Tránsito (${inTransit.length})</button>
        <button class="subtab ${ui.caminosTab==='saldos'?'active':''}" onclick="ui.caminosTab='saldos';render()">${hi('tag')} Lista de Saldos (${saldos.length}) (CU07)</button>
      </div>
      ${content}
    </div>
  `;
}

// ==========================================
// 5. PROYECTOS, AGRUPACIONES Y RESPONSABLES
// ==========================================
function renderProyectos() {
  const scopedAgrs = getRoleScopedAgrupaciones();
  const agrCards = scopedAgrs.map(a => {
    const items = state.inventario.filter(i => i.Agrupacion_ID === a.Agrupacion_ID && i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos");
    const val = items.reduce((s,i)=>s+Number(i.Valor_total_COP||0),0);
    const pCls = a.Estado === "Activa" ? "p-green" : a.Estado === "En cierre" ? "p-coral" : a.Estado === "En montaje" ? "p-purple" : "p-gray";
    return `<div class="card" style="padding:15px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div>
          <span class="mono" style="font-size:12px;color:var(--muted)">${esc(a.Agrupacion_ID)} · ${esc(a.Proyecto_ID)}</span>
          <h3 style="font-size:16px;margin-top:2px">${esc(a.Tipo)} ${a.Tipologia && a.Tipologia!=='—' ? '· '+esc(a.Tipologia) : ''}</h3>
        </div>
        <span class="pill ${pCls}">${esc(a.Estado)}</span>
      </div>
      <p style="font-size:12.5px;color:var(--muted);margin-top:8px"><strong>Responsable:</strong> ${esc(getRespName(a.Responsable_ID))}</p>
      <p style="font-size:12px;color:var(--muted)">Apertura: ${a.Fecha_apertura || 'Por definir'} ${a.Fecha_cierre_prevista ? '· Cierre: '+a.Fecha_cierre_prevista : ''}</p>
      <div style="display:flex;justify-content:space-between;margin:12px 0;padding:10px;background:var(--paper);border-radius:10px">
        <div><div style="font-size:11px;color:var(--muted)">ELEMENTOS</div><strong>${items.length}</strong></div>
        <div style="text-align:right"><div style="font-size:11px;color:var(--muted)">VALOR ACTIVO</div><strong>${fmtCOP(val)}</strong></div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm" onclick="goView('inventario',{invAgr:'${a.Agrupacion_ID}',invProj:'ALL',invOnlyReuse:false})">${hi('cube')} Ver inventario</button>
        <button class="btn btn-sm btn-amber" onclick="openConfigAgrModal('${a.Agrupacion_ID}')">${hi('cog-6-tooth')} Configurar</button>
        <button class="btn btn-sm btn-primary" onclick="openReassignModal('${a.Agrupacion_ID}')">${hi('arrow-path')} Reasignar (CU02)</button>
      </div>
    </div>`;
  }).join("");

  return `
    ${renderRoleStrip()}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
      <div><strong>${state.proyectos.length} Proyectos</strong> · Mostrando <strong>${scopedAgrs.length}</strong> agrupaciones para este rol.</div>
      <button class="btn btn-primary" onclick="openConfigAgrModal(null)">+ Nueva agrupación (CU01)</button>
    </div>

    <div class="grid g-3" style="margin-bottom:18px">${agrCards}</div>

    <div class="grid g-2">
      <div class="card">
        <div class="card-title"><span>Directorio de Roles y Permisos (RBAC)</span></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Rol</th><th>Cargo de referencia</th><th>Acción rápida</th></tr></thead>
            <tbody>
              ${state.responsables.map(r => `<tr>
                <td class="mono"><strong>${esc(r.Responsable_ID)}</strong></td>
                <td>${esc(r.Rol)}</td>
                <td>${esc(r['Cargo de referencia'])}<div style="font-size:11px;color:var(--muted)">${esc(r['Agrupaciones a cargo'])}</div></td>
                <td><button class="btn btn-sm ${ui.role===r.Responsable_ID?'btn-amber':''}" onclick="switchRole('${r.Responsable_ID}')">${ui.role===r.Responsable_ID?'Activo ' + hi('check'):'Simular rol'}</button></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-title"><span>Actas Digitales de Entrega / Reasignación (CU02)</span></div>
        ${state.actasEntrega.length ? state.actasEntrega.map(ac => `
          <div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:8px;background:var(--paper)">
            <div style="display:flex;justify-content:space-between"><strong>${esc(ac.id)} · ${esc(ac.agrupacion)}</strong><span class="mono">${ac.fecha}</span></div>
            <div style="font-size:12.5px;margin-top:4px">Entrega: <strong>${esc(ac.anterior)}</strong> → Recibe: <strong>${esc(ac.nuevo)}</strong></div>
            <div style="font-size:12px;color:var(--muted);margin-top:4px">${ac.elementos} elementos activos (${ac.danados} dañados) · Valor recibido: <strong>${fmtCOP(ac.valor)}</strong></div>
            ${ac.nota ? `<div style="font-size:12px;margin-top:4px"><em>"${esc(ac.nota)}"</em></div>` : ''}
          </div>
        `).join("") : `<div class="empty-state">Aún no se han generado actas de reasignación en esta sesión. Usa el botón <strong>"${hi('arrow-path')} Reasignar (CU02)"</strong> en <code>AGR-B-SV</code> o <code>AGR-B-AM1</code> para generar una constancia digital.</div>`}
      </div>
    </div>
  `;
}

// ==========================================
// 6. TRAZABILIDAD Y MOVIMIENTOS
// ==========================================
function renderMovimientos() {
  const tipos = [...new Set(state.movimientos.map(m => m.Tipo))].sort();
  const q = ui.movSearch.trim().toLowerCase();
  const list = [...state.movimientos].reverse().filter(m => {
    if (ui.movTipo !== "ALL" && m.Tipo !== ui.movTipo) return false;
    if (q) {
      const hay = `${m.Mov_ID} ${m.Codigo||''} ${m.Tipo} ${m.Origen} ${m.Destino} ${m.Motivo||''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const missingMovs = state.movimientos.filter(m => !m.Codigo);

  return `
    ${missingMovs.length > 0 ? `
      <div class="banner banner-coral">
        <div><strong>${hi('exclamation-triangle')} Movimiento sin elemento identificado (CU13):</strong> El registro <strong>${missingMovs.map(m=>m.Mov_ID).join(", ")}</strong> no tiene código de elemento asignado. El sistema bloquea nuevos movimientos sin código y permite regularizar el histórico aquí.</div>
        <button class="btn btn-danger btn-sm" onclick="openFixMovementModal('${missingMovs[0].Mov_ID}')">Corregir ${missingMovs[0].Mov_ID} →</button>
      </div>` : ''}

    <div class="card">
      <div class="filters">
        <input id="movSearchInput" class="input input-search" placeholder="Buscar Mov_ID, código (ej. EL-00524), origen, destino o motivo..." value="${esc(ui.movSearch)}" oninput="ui.movSearch=this.value;render()">
        <select class="select" onchange="ui.movTipo=this.value;render()">
          <option value="ALL">Todos los tipos (${state.movimientos.length})</option>
          ${tipos.map(t => `<option value="${esc(t)}" ${ui.movTipo===t?'selected':''}>${esc(t)}</option>`).join("")}
        </select>
        <button class="btn btn-sm" onclick="exportCSV('movimientos')">${hi('arrow-down-tray')} Exportar Movimientos CSV</button>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Fecha</th><th>Código</th><th>Tipo</th><th>Origen → Destino</th><th>Registra</th><th>Motivo / Soporte</th><th>Notificado</th></tr></thead>
          <tbody>
            ${list.slice(0, 120).map(m => {
              const noCod = !m.Codigo;
              const tCls = m.Tipo.includes("pérdida") || m.Tipo === "Baja" ? "p-coral" : m.Tipo.includes("saldos") ? "p-amber" : m.Tipo === "Traslado" ? "p-purple" : m.Tipo.includes("CSV") ? "p-green" : "p-blue";
              return `<tr class="${noCod ? 'row-error' : ''}">
                <td class="mono"><strong>${esc(m.Mov_ID)}</strong></td>
                <td class="mono">${esc(m.Fecha)}</td>
                <td class="mono">${noCod ? `<button class="btn btn-sm btn-danger" onclick="openFixMovementModal('${m.Mov_ID}')">${hi('exclamation-triangle')} Sin código</button>` : `<strong>${esc(m.Codigo)}</strong>`}</td>
                <td><span class="pill ${tCls}">${esc(m.Tipo)}</span></td>
                <td>${esc(m.Origen)} → <strong>${esc(m.Destino)}</strong></td>
                <td class="mono">${esc(m['Registra (Responsable_ID)'])}</td>
                <td>${esc(m.Motivo)}</td>
                <td class="mono" style="font-size:11.5px">${esc(m.Notificado_a || '—')}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ==========================================
// 7. IMPORTACIÓN CSV & CARGA ASISTIDA DE ACTAS
// ==========================================
function evaluateCSVPreview() {
  if (!ui.csvRawText.trim()) return null;
  const parsed = InventarioSDK.csv.parse(ui.csvRawText);
  const existing = new Set(state.inventario.map(i => i.Codigo));
  let seq = 601;
  state.inventario.forEach(it => {
    const m = String(it.Codigo || "").match(/^EL-(\d+)$/);
    if (m) seq = Math.max(seq, parseInt(m[1], 10));
  });
  const nextCodeFn = () => { seq++; return "EL-" + String(seq).padStart(5, "0"); };

  const results = parsed.rows.map(r => InventarioSDK.validators.validateCSVRow(r, {
    agrupaciones: state.agrupaciones,
    existingCodes: existing,
    todayStr: TODAY_STR,
    categorias: CATEGORIAS,
    estadosFisicos: ESTADOS_FISICOS,
    estadosGestion: ESTADOS_GESTION,
    fallbackAgr: ui.csvFallbackAgr,
    nextCodeFn
  }));

  const valid = results.filter(x => x.valid);
  const withWarn = valid.filter(x => x.warnings.length > 0);
  const invalid = results.filter(x => !x.valid);
  const totalVal = valid.reduce((s, x) => s + Number(x.normalized.Valor_total_COP || 0), 0);

  return { parsed, results, valid, withWarn, invalid, totalVal };
}

function analyzeActa() {
  const rows = state.acta;
  const clean = [];
  const discarded = [];
  const dupCounts = {};

  rows.forEach((r, idx) => {
    const elem = r.Elemento ? String(r.Elemento).trim() : "";
    const esp = r.Espacio ? String(r.Espacio).trim() : "";
    const cant = Number(r['Cant.'] || 0);
    const obs = r.Observaciones ? String(r.Observaciones).trim() : "";
    if (!elem || !cant || isNaN(cant) || esp.toLowerCase().startsWith("fuente:")) {
      discarded.push({ fila: idx + 2, espacio: esp || "(vacío)", motivo: esp.toLowerCase().startsWith("fuente:") ? "Nota de pie de página suelta" : "Fila vacía sin elemento ni cantidad" });
      return;
    }
    const normName = elem.charAt(0).toUpperCase() + elem.slice(1).toLowerCase();
    const key = `${esp.toUpperCase()}||${normName.toLowerCase()}`;
    dupCounts[key] = (dupCounts[key] || 0) + 1;

    let estadoGestion = "Asignado";
    let estadoFisico = "Bueno";
    let reparaciones = 0;
    let notaLimpia = obs;
    if (obs.toLowerCase().includes("aun no esta")) {
      estadoGestion = "Pendiente de llegada";
      estadoFisico = "N/A";
    } else if (obs.toLowerCase().includes("reparada")) {
      reparaciones = 1;
    }
    clean.push({
      fila: r['#'] || idx + 1,
      espacio: esp.toUpperCase(),
      elemento: normName,
      cantidad: cant,
      estadoFisico,
      estadoGestion,
      reparaciones,
      observaciones: notaLimpia,
      key
    });
  });

  let finalList = clean;
  let mergedCount = 0;
  if (ui.actaGroupDupes) {
    const map = new Map();
    clean.forEach(item => {
      if (map.has(item.key) && !item.observaciones) {
        map.get(item.key).cantidad += item.cantidad;
        mergedCount++;
      } else {
        map.set(item.key + (item.observaciones ? "||" + item.fila : ""), { ...item });
      }
    });
    finalList = [...map.values()];
  }

  return { rawCount: rows.length, clean, finalList, discarded, mergedCount };
}

function renderActas() {
  let body = "";

  if (ui.actasTab === "csv") {
    const preview = evaluateCSVPreview();
    body = `
      <div class="banner banner-blue">
        <div><strong>${hi('arrow-up-tray')} Importación de Nuevos Inventarios en CSV (InventarioSDK.csv):</strong> Sube un archivo <code>.csv</code> (separado por coma <code>,</code> o punto y coma <code>;</code> de Excel) o pega filas directamente. El sistema valida códigos, agrupaciones, cantidades, valores y fechas antes de incorporar los registros.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm" onclick="downloadCSVTemplate()">${hi('arrow-down-tray')} Descargar Plantilla CSV</button>
          <button class="btn btn-sm btn-amber" onclick="loadSampleCSV()">${hi('beaker')} Cargar ejemplo CSV</button>
        </div>
      </div>

      <div class="dropzone" ondragover="event.preventDefault();this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="handleCSVDrop(event)">
        <div style="margin-bottom:6px">${hi('document-text', 'ui-icon-lg')}</div>
        <div style="font-weight:700;margin-bottom:4px">Arrastra aquí tu archivo <code>.csv</code> o selecciónalo desde tu equipo</div>
        <div style="font-size:12.5px;color:var(--muted);margin-bottom:12px">
          Columnas reconocidas: <span class="mono">Codigo, Agrupacion_ID, Espacio, Elemento, Categoria, Cantidad, Estado_fisico, Estado_gestion, Valor_unitario_COP, Fecha_compra, Proveedor, Observaciones</span>
        </div>
        <input type="file" id="csvFileInput" accept=".csv,text/csv" style="display:none" onchange="handleCSVFileSelect(this)">
        <button class="btn btn-primary" onclick="document.getElementById('csvFileInput').click()">${hi('folder-open')} Seleccionar archivo CSV</button>
        ${ui.csvFilename ? `<div style="margin-top:8px"><span class="pill p-green">Archivo cargado: ${esc(ui.csvFilename)}</span></div>` : ''}
      </div>

      <div class="form-grid" style="margin-bottom:14px">
        <div class="field">
          <label>Agrupación destino por defecto (si alguna fila CSV viene sin Agrupacion_ID)</label>
          <select class="select" onchange="ui.csvFallbackAgr=this.value;render()">
            ${state.agrupaciones.map(a => `<option value="${esc(a.Agrupacion_ID)}" ${ui.csvFallbackAgr===a.Agrupacion_ID?'selected':''}>${esc(a.Agrupacion_ID)} · ${esc(a.Proyecto_ID)} (${esc(a.Tipo)})</option>`).join("")}
          </select>
        </div>
        <div class="field" style="justify-content:flex-end">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:18px">
            <input type="checkbox" ${ui.csvSkipErrors?'checked':''} onchange="ui.csvSkipErrors=this.checked;render()">
            Permitir importar filas válidas omitiendo las que tengan errores bloqueantes
          </label>
        </div>
        <div class="field full">
          <label>O pega / edita el contenido CSV directamente:</label>
          <textarea id="csvPasteArea" class="textarea mono" rows="4" placeholder="Agrupacion_ID,Espacio,Elemento,Categoria,Cantidad,Valor_unitario_COP,Fecha_compra,Proveedor&#10;AGR-D-SV,SALA DE ESPERA,Sofá modular gris,Mobiliario,2,1850000,2026-11-20,Proveedor Mobiliario 01" oninput="ui.csvRawText=this.value;render()">${esc(ui.csvRawText)}</textarea>
        </div>
      </div>

      ${preview ? `
        <div class="grid g-kpi" style="margin-bottom:14px">
          <div class="kpi"><span class="kpi-label">Filas leídas (Delim: "${esc(preview.parsed.delimiter)}")</span><span class="kpi-val">${preview.results.length}</span></div>
          <div class="kpi green"><span class="kpi-label">Válidas para importar</span><span class="kpi-val">${preview.valid.length}</span><span class="kpi-sub">Valor total: ${fmtCOP(preview.totalVal)}</span></div>
          <div class="kpi amber"><span class="kpi-label">Con ajustes automáticos</span><span class="kpi-val">${preview.withWarn.length}</span><span class="kpi-sub">Códigos/nombres normalizados</span></div>
          <div class="kpi coral"><span class="kpi-label">Con errores bloqueantes</span><span class="kpi-val">${preview.invalid.length}</span><span class="kpi-sub">${preview.invalid.length ? 'Revisa el detalle en la tabla' : 'Cero errores'}</span></div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <strong>Vista previa y validación fila por fila</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm" onclick="ui.csvRawText='';ui.csvFilename='';render()">Limpiar CSV</button>
            <button class="btn btn-green" ${(preview.valid.length === 0 || (!ui.csvSkipErrors && preview.invalid.length > 0)) ? 'disabled' : ''} onclick="confirmCSVImport()">${hi('check-circle')} Confirmar e importar ${preview.valid.length} elementos</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>Línea</th><th>Estado</th><th>Código</th><th>Elemento</th><th>Agrupación / Espacio</th><th class="r">Cant.</th><th class="r">Valor Total</th><th>Diagnóstico de validación</th></tr></thead>
            <tbody>
              ${preview.results.slice(0, 80).map(r => {
                const it = r.normalized;
                const trCls = !r.valid ? "row-error" : (r.warnings.length ? "row-warn" : "row-ok");
                const pill = !r.valid ? `<span class="pill p-coral">${hi('no-symbol')} Error</span>` : (r.warnings.length ? `<span class="pill p-amber">${hi('bolt')} Auto-ajustado</span>` : `<span class="pill p-green">${hi('check')} Válida</span>`);
                const msgsHtml = [...r.errors.map(e => `<span class="inline-flex items-center gap-1 text-[#8F3226]">${hi('x-circle')}${esc(e)}</span>`), ...r.warnings.map(w => `<span class="inline-flex items-center gap-1 text-[#7A5218]">${hi('bolt')}${esc(w)}</span>`)].join(" · ") || "Sin novedades";
                return `<tr class="${trCls}">
                  <td class="mono">#${r.line}</td>
                  <td>${pill}</td>
                  <td class="mono"><strong>${esc(it.Codigo)}</strong></td>
                  <td><strong>${esc(it.Elemento || '(vacío)')}</strong><div style="font-size:11px;color:var(--muted)">${esc(it.Categoria)}</div></td>
                  <td><span class="mono">${esc(it.Agrupacion_ID)}</span><div style="font-size:11px;color:var(--muted)">${esc(it.Espacio)}</div></td>
                  <td class="r">${it.Cantidad}</td>
                  <td class="r">${fmtCOP(it.Valor_total_COP)}</td>
                  <td style="font-size:12px">${msgsHtml}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state">Carga un archivo <code>.csv</code> o pulsa <strong>"${hi('beaker')} Cargar ejemplo CSV"</strong> para ver la validación en vivo.</div>`}
    `;
  } else {
    const res = analyzeActa();
    const shown = res.finalList.filter(x => ui.actaFilter === "OBS" ? !!x.observaciones : true);
    body = `
      <div class="banner banner-blue">
        <div><strong>${hi('document-arrow-down')} Asistente de Migración de Actas (CU04):</strong> Procesa el acta real del Proyecto A (<code>Acta_Proyecto_A</code>), limpia filas vacías y notas sueltas, detecta duplicados y traduce observaciones manuales a campos estructurados.</div>
      </div>

      <div class="grid g-kpi" style="margin-bottom:14px">
        <div class="kpi"><span class="kpi-label">Filas leídas del Acta</span><span class="kpi-val">${res.rawCount}</span></div>
        <div class="kpi coral"><span class="kpi-label">Filas vacías / notas descartadas</span><span class="kpi-val">${res.discarded.length}</span><span class="kpi-sub">Ej: fila #108 BAÑO HABITACIONES</span></div>
        <div class="kpi amber"><span class="kpi-label">Duplicados consolidados</span><span class="kpi-val">${res.mergedCount}</span><span class="kpi-sub">Ej: Tabla de picar x2 en COCINA</span></div>
        <div class="kpi green"><span class="kpi-label">Registros limpios listos</span><span class="kpi-val">${res.finalList.length}</span><span class="kpi-sub">Con estados estructurados</span></div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:pointer">
            <input type="checkbox" ${ui.actaGroupDupes?'checked':''} onchange="ui.actaGroupDupes=this.checked;render()">
            Consolidar elementos idénticos por espacio
          </label>
          <select class="select" onchange="ui.actaFilter=this.value;render()">
            <option value="ALL" ${ui.actaFilter==='ALL'?'selected':''}>Mostrar todos (${res.finalList.length})</option>
            <option value="OBS" ${ui.actaFilter==='OBS'?'selected':''}>Solo con observaciones convertidas (${res.finalList.filter(x=>x.observaciones).length})</option>
          </select>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <select class="select" onchange="ui.actaTargetAgr=this.value">
            ${state.agrupaciones.map(a => `<option value="${esc(a.Agrupacion_ID)}" ${ui.actaTargetAgr===a.Agrupacion_ID?'selected':''}>Destino: ${esc(a.Agrupacion_ID)} (${esc(a.Estado)})</option>`).join("")}
          </select>
          <button class="btn btn-green" onclick="importCleanActa()">${hi('paper-airplane')} Simular carga masiva al destino</button>
        </div>
      </div>

      <div style="margin-bottom:12px;background:var(--coral-soft);padding:10px 12px;border-radius:9px;font-size:12.5px">
        <strong>Filas bloqueadas automáticamente por el limpiador:</strong>
        ${res.discarded.map(d => `<span class="pill p-coral" style="margin-left:6px">Fila ${d.fila} (${esc(d.espacio)}): ${esc(d.motivo)}</span>`).join("")}
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Espacio</th><th>Elemento normalizado</th><th class="r">Cant.</th><th>Estado físico</th><th>Situación detectada</th><th class="r">Rep.</th><th>Observación original</th></tr></thead>
          <tbody>
            ${shown.slice(0, 50).map(x => `<tr>
              <td class="mono">${x.fila}</td>
              <td>${esc(x.espacio)}</td>
              <td><strong>${esc(x.elemento)}</strong></td>
              <td class="r">${x.cantidad}</td>
              <td>${esc(x.estadoFisico)}</td>
              <td><span class="pill ${x.estadoGestion==='Pendiente de llegada'?'p-amber':'p-green'}">${esc(x.estadoGestion)}</span></td>
              <td class="r">${x.reparaciones}</td>
              <td>${esc(x.observaciones || '—')}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="card">
      <div class="subtabs">
        <button class="subtab ${ui.actasTab==='csv'?'active':''}" onclick="ui.actasTab='csv';render()">${hi('arrow-up-tray')} Importar Nuevos Inventarios (CSV)</button>
        <button class="subtab ${ui.actasTab==='acta_a'?'active':''}" onclick="ui.actasTab='acta_a';render()">${hi('document-arrow-down')} Carga Asistida Acta Proyecto A (CU04)</button>
      </div>
      ${body}
    </div>
  `;
}

// ==========================================
// 8. LIBRERÍA DE CATÁLOGO & INVENTARIOSDK (NUEVO)
// ==========================================
function renderLibreria() {
  const catalogList = InventarioSDK.catalog.buildFromInventory(state.inventario, state.catalogoPersonalizado);
  const q = ui.libSearch.trim().toLowerCase();
  const filtered = catalogList.filter(c => {
    if (ui.libCat !== "ALL" && c.categoria !== ui.libCat) return false;
    if (q) {
      const hay = `${c.elemento} ${c.categoria} ${c.espacioTipico} ${c.proveedorSugerido}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  let body = "";
  if (ui.libTab === "catalogo") {
    body = `
      <div class="filters">
        <input id="libSearchInput" class="input input-search" placeholder="Buscar en la librería estándar (ej. Sofa, Lámpara, Mesa, Tablet)..." value="${esc(ui.libSearch)}" oninput="ui.libSearch=this.value;render()">
        <select class="select" onchange="ui.libCat=this.value;render()">
          <option value="ALL">Todas las categorías (${catalogList.length} ítems estándar)</option>
          ${CATEGORIAS.map(c => `<option value="${esc(c)}" ${ui.libCat===c?'selected':''}>${esc(c)}</option>`).join("")}
        </select>
        <button class="btn btn-primary" onclick="openNewCatalogItemModal()">+ Nuevo ítem en librería</button>
      </div>

      <div class="grid g-3">
        ${filtered.slice(0, 36).map(item => `
          <div class="cat-card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <div>
                <span class="pill p-blue">${esc(item.categoria)}</span>
                ${item.esPersonalizado ? `<span class="pill p-purple" style="margin-left:4px">Personalizado</span>` : ''}
                <h4 style="font-size:15px;margin-top:6px">${esc(item.elemento)}</h4>
              </div>
              ${item.disponibleReuso > 0 ? `<span class="pill p-green">${hi('arrow-path')} ${item.disponibleReuso} disp.</span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--muted)">
              Espacio típico: <strong>${esc(item.espacioTipico)}</strong> · En uso: <strong>${item.usos}</strong> uds.<br>
              Proveedor frecuente: ${esc(item.proveedorSugerido)}
            </div>
            <div style="background:var(--paper);padding:8px 10px;border-radius:8px;display:flex;justify-content:space-between;align-items:center">
              <div><div style="font-size:10.5px;color:var(--muted)">VALOR PROMEDIO REF.</div><strong>${fmtCOP(item.valorPromedio)}</strong></div>
              <div style="text-align:right;font-size:11px;color:var(--muted)">Rango:<br>${fmtCOP(item.valorMin)} – ${fmtCOP(item.valorMax)}</div>
            </div>
            <div style="display:flex;gap:6px;margin-top:auto">
              <button class="btn btn-sm btn-primary" style="flex:1;justify-content:center" onclick="openNewItemModal({elemento:'${esc(item.elemento)}',categoria:'${esc(item.categoria)}',espacio:'${esc(item.espacioTipico)}',valor:${item.valorPromedio},proveedor:'${esc(item.proveedorSugerido)}'})">+ Al inventario</button>
              <button class="btn btn-sm btn-amber" style="flex:1;justify-content:center" onclick="openNewSolicitudModal({elemento:'${esc(item.elemento)}',categoria:'${esc(item.categoria)}',espacio:'${esc(item.espacioTipico)}',valor:${item.valorPromedio}})">${hi('clipboard-document-list')} Solicitar</button>
            </div>
          </div>
        `).join("") || `<div class="empty-state" style="grid-column:1/-1">No se encontraron elementos en el catálogo con ese filtro.</div>`}
      </div>
      ${filtered.length > 36 ? `<p style="font-size:12px;color:var(--muted);margin-top:10px">Mostrando los 36 ítems más frecuentes de ${filtered.length} encontrados. Usa el buscador para filtrar más.</p>` : ''}
    `;
  } else {
    const mAll = calcMetrics(state.inventario);
    const catSegs = Object.entries(mAll.byCat).sort((a,b) => b[1] - a[1]).slice(0, 6).map(([k,v]) => ({
      label: k,
      value: v,
      displayValue: fmtCOP(v)
    }));
    const catDonut = InventarioSDK.charts.renderDonutSVG(catSegs, {
      size: 175,
      stroke: 26,
      centerValue: "Top 6",
      centerLabel: "Categorías"
    });

    body = `
      <div class="banner banner-blue">
        <div><strong>${hi('puzzle-piece')} Librería Local Integrada: <code>lib/inventario-sdk.js</code> (v${InventarioSDK.version})</strong><br>
        Librería JavaScript reutilizable y sin dependencias externas, diseñada para operar 100% offline en navegador o integrarse en otros proyectos de Immostock.</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm btn-amber" onclick="downloadCSVTemplate()">${hi('arrow-down-tray')} Plantilla CSV</button>
          <button class="btn btn-sm" onclick="exportCSV('inventario')">${hi('arrow-down-tray')} Inventario CSV</button>
          <button class="btn btn-sm" onclick="exportCSV('solicitudes')">${hi('arrow-down-tray')} Solicitudes CSV</button>
        </div>
      </div>

      <div class="grid g-2" style="margin-bottom:16px">
        <div class="card" style="background:var(--paper)">
          <h4 style="margin-bottom:10px">Módulos disponibles en <code>window.InventarioSDK</code></h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Módulo</th><th>Métodos principales</th><th>Uso en el sistema</th></tr></thead>
              <tbody>
                <tr><td class="mono"><strong>SDK.csv</strong></td><td class="mono">parse(), stringify(), detectDelimiter(), buildTemplateCSV()</td><td>Importación/exportación CSV con soporte Excel (<code>;</code> y <code>,</code>).</td></tr>
                <tr><td class="mono"><strong>SDK.validators</strong></td><td class="mono">normalizeName(), validateCSVRow(), parseNumber()</td><td>Validación preventiva de duplicados, fechas, precios y llaves foráneas.</td></tr>
                <tr><td class="mono"><strong>SDK.rbac</strong></td><td class="mono">getProfile(), filterInventory(), filterSolicitudes()</td><td>Muestra el inventario y permisos exactos de cada rol (RESP-01..09).</td></tr>
                <tr><td class="mono"><strong>SDK.charts</strong></td><td class="mono">renderDonutSVG()</td><td>Gráficos vectoriales SVG ligeros y responsivos sin CDN.</td></tr>
                <tr><td class="mono"><strong>SDK.qr</strong></td><td class="mono">generateSVG()</td><td>Etiquetas QR discretas deterministas por código <code>EL-XXXXX</code>.</td></tr>
                <tr><td class="mono"><strong>SDK.catalog</strong></td><td class="mono">buildFromInventory()</td><td>Genera el catálogo estándar con rangos de valor y stock de reuso.</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <h4 style="margin-bottom:10px">Demo en vivo · <code>InventarioSDK.charts.renderDonutSVG()</code></h4>
          ${catDonut}
          <div style="margin-top:14px">
            <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">EJEMPLO DE USO EN OTROS PROYECTOS</div>
            <pre class="code-block">&lt;script src="lib/inventario-sdk.js"&gt;&lt;/script&gt;
&lt;script&gt;
  // 1. Parsear CSV (detecta , o ; automáticamente)
  const { rows } = InventarioSDK.csv.parse(textoCSV);

  // 2. Filtrar inventario según el rol del usuario
  const miInv = InventarioSDK.rbac.filterInventory(inventario, "RESP-02");

  // 3. Generar gráfico SVG de dona
  el.innerHTML = InventarioSDK.charts.renderDonutSVG(datos);
&lt;/script&gt;</pre>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="card">
      <div class="subtabs">
        <button class="subtab ${ui.libTab==='catalogo'?'active':''}" onclick="ui.libTab='catalogo';render()">${hi('cube')} Catálogo Estándar de Elementos (${catalogList.length})</button>
        <button class="subtab ${ui.libTab==='sdk'?'active':''}" onclick="ui.libTab='sdk';render()">${hi('puzzle-piece')} Librería JS (InventarioSDK v${InventarioSDK.version}) & Plantillas</button>
      </div>
      ${body}
    </div>
  `;
}

// ==========================================
// 9. VERIFICACIÓN FÍSICA (CU14)
// ==========================================
function renderVerificacion() {
  const m = calcMetrics(state.inventario);
  const diffs = state.verificacion.filter(v => !v._resuelto && (Number(v.Diferencia) !== 0 || v.Codigo === "SIN CÓDIGO" || v.Observacion));
  const okCount = state.verificacion.length - diffs.length;

  return `
    <div class="grid g-kpi" style="margin-bottom:14px">
      <div class="kpi ${m.verPct>=99?'green':'coral'}"><span class="kpi-label">Exactitud del Inventario</span><span class="kpi-val">${m.verPct.toFixed(1)}%</span><span class="kpi-sub">${okCount} de ${state.verificacion.length} filas conciliadas</span></div>
      <div class="kpi coral"><span class="kpi-label">Pendientes por conciliar</span><span class="kpi-val">${diffs.length}</span><span class="kpi-sub">Faltantes, sin código y nombres distintos</span></div>
      <div class="kpi"><span class="kpi-label">Agrupación verificada</span><span class="kpi-val mono">AGR-C-AM1</span><span class="kpi-sub">Apto modelo Proyecto C · 2026-11-05</span></div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>Discrepancias detectadas en el conteo físico (CU14)</span>
        ${diffs.length > 0 ? `<button class="btn btn-sm btn-green" onclick="resolveAllVerificacion()">${hi('bolt')} Conciliar todas las novedades (${diffs.length})</button>` : `<span class="pill p-green">${hi('check-circle')} Conciliación al 100%</span>`}
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Código</th><th>Elemento</th><th>Espacio</th><th class="r">Reg.</th><th class="r">Enc.</th><th class="r">Dif.</th><th>Hallazgo</th><th>Acción correctiva</th></tr></thead>
          <tbody>
            ${state.verificacion.map(v => {
              const isDiff = !v._resuelto && (Number(v.Diferencia) !== 0 || v.Codigo === "SIN CÓDIGO" || v.Observacion);
              let actionBtn = `<span class="pill p-green">${hi('check')} Conciliado</span>`;
              if (isDiff) {
                if (v.Codigo === "SIN CÓDIGO") {
                  actionBtn = `<button class="btn btn-sm btn-amber" onclick="resolveVerItem('${v._vid}','create')">+ Dar de alta</button>`;
                } else if (Number(v.Diferencia) < 0) {
                  actionBtn = `<button class="btn btn-sm btn-primary" onclick="resolveVerItem('${v._vid}','bodega')">${hi('building-storefront')} Regularizar traslado a bodega</button>`;
                } else {
                  actionBtn = `<button class="btn btn-sm" onclick="resolveVerItem('${v._vid}','rename')">${hi('pencil-square')} Estandarizar nombre</button>`;
                }
              }
              return `<tr class="${isDiff ? 'row-error' : ''}">
                <td class="mono"><strong>${esc(v.Codigo)}</strong></td>
                <td>${esc(v.Elemento)}</td>
                <td>${esc(v.Espacio)}</td>
                <td class="r">${v.Cantidad_registrada}</td>
                <td class="r">${v.Cantidad_encontrada}</td>
                <td class="r"><strong>${v.Diferencia > 0 ? '+'+v.Diferencia : v.Diferencia}</strong></td>
                <td>${esc(v.Observacion || (v._resuelto ? 'Conciliado en sistema' : 'OK'))}</td>
                <td>${actionBtn}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ==========================================
// 10. AUDITORÍA DE CALIDAD & CU01-CU14
// ==========================================
function renderCalidad() {
  const issues = auditErrors();
  let body = "";

  if (ui.calidadTab === "errores") {
    body = `
      <div class="banner ${issues.length ? 'banner-amber' : 'banner-green'}">
        <div><strong>${issues.length ? `${hi('magnifying-glass')} ${issues.length} errores detectados en la base de datos` : hi('check-circle') + ' Base de datos 100% depurada'}:</strong> La hoja <code>LEEME</code> incluyó errores sembrados de operación real. Aquí puedes corregirlos individualmente o demostrar cómo los formularios y el importador CSV impiden que vuelvan a ocurrir.</div>
        ${issues.length ? `<button class="btn btn-green btn-sm" onclick="fixAllSeededErrors()">${hi('wrench-screwdriver')} Corregir todos los errores automáticamente</button>` : ''}
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tipo de error</th><th>Sev.</th><th>Registro</th><th>Detalle encontrado</th><th>Cómo lo previene el sistema</th><th>Acción</th></tr></thead>
          <tbody>
            ${issues.map(e => `<tr>
              <td><strong>${esc(e.tipo)}</strong></td>
              <td><span class="pill ${e.severidad==='Alta'?'p-coral':e.severidad==='Media'?'p-amber':'p-gray'}">${e.severidad}</span></td>
              <td class="mono">${esc(e.registro)}</td>
              <td>${esc(e.detalle)}</td>
              <td style="font-size:12px;color:var(--muted)">${esc(e.prevencion)}</td>
              <td><button class="btn btn-sm btn-primary" onclick="${e.fixAction}">${esc(e.fixLabel)}</button></td>
            </tr>`).join("") || `<tr><td colspan="6" class="empty-state">${hi('sparkles')} No quedan errores de calidad en la base de datos.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  } else if (ui.calidadTab === "casos") {
    const cuDeepLinks = {
      CU01: "goView('proyectos')",
      CU02: "openReassignModal('AGR-B-SV')",
      CU03: "openNewItemModal()",
      CU04: "goView('actas',{actasTab:'acta_a'})",
      CU05: "goView('caminos',{caminosTab:'cierre'})",
      CU06: "goView('caminos',{caminosTab:'cierre'})",
      CU07: "goView('caminos',{caminosTab:'saldos'})",
      CU08: "goView('inventario',{invProj:'PRY-B',invSearch:'jarron',invOnlyReuse:false})",
      CU09: "goView('inventario',{invSearch:'sofa',invOnlyReuse:false})",
      CU10: "goView('solicitudes')",
      CU11: "goView('dashboard')",
      CU12: "goView('solicitudes')",
      CU13: "goView('movimientos')",
      CU14: "goView('verificacion')"
    };
    const doneCount = Object.values(state.cuDone).filter(Boolean).length;
    body = `
      <div class="banner banner-blue">
        <div><strong>${hi('clipboard-document-check')} Checklist de Validación (CU01–CU14):</strong> Progreso validado para tu sustentación: <strong>${doneCount} / ${state.casos_uso.length}</strong> casos probados.</div>
      </div>
      <div class="grid g-2">
        ${state.casos_uso.map(cu => {
          const isDone = !!state.cuDone[cu.ID];
          return `<div class="cu-card ${isDone?'done':''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div><span class="pill p-blue mono">${esc(cu.ID)}</span> <strong style="margin-left:4px">${esc(cu.Funcionalidad)}</strong></div>
              <span class="pill p-gray">${esc(cu['Rol que lo vive'])}</span>
            </div>
            <p style="font-size:13px"><strong>Situación:</strong> ${esc(cu['Situación'])}</p>
            <p style="font-size:12.5px;color:var(--muted)"><strong>Debe resolver:</strong> ${esc(cu['Qué debería resolver la solución'])}</p>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:8px;border-top:1px dashed var(--border)">
              <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;cursor:pointer">
                <input type="checkbox" ${isDone?'checked':''} onchange="state.cuDone['${cu.ID}']=this.checked;saveState();render()">
                ${isDone ? 'Validado ' + hi('check') : 'Marcar como probado'}
              </label>
              <button class="btn btn-sm btn-amber" onclick="${cuDeepLinks[cu.ID]||"goView('dashboard')"}">Probar en vivo →</button>
            </div>
          </div>`;
        }).join("")}
      </div>
    `;
  } else {
    const q6 = [
      ["1. ¿Qué atributos identifican y valoran cada elemento?", "Código único inmutable (EL-XXXXX), nombre normalizado, categoría, agrupación y espacio exacto, cantidad, estado físico, estado de gestión, valor unitario/total, fecha de compra, proveedor, conteo de reparaciones, foto de referencia y bitácora de movimientos."],
      ["2. ¿Qué se registra por unidad vs. por cantidad?", "Activos de alto valor, mobiliario, tecnología, electrodomésticos y piezas con trazabilidad de reparación se registran como unidad individual (Cant.=1) o con su código único. Utilería/consumibles homogéneos (ej. 10 velas, ganchos, libros decorativos) se registran por lote con cantidad editable y verificación física."],
      ["3. ¿Cómo identificar un objeto en exhibición sin dañar su estética?", "Etiquetas micro-QR térmicas transparentes o adhesivos discretos ubicados en zonas no visibles (parte inferior de la base, reverso de cuadros, bajo el sofá) enlazados al código EL-XXXXX (generadas con InventarioSDK.qr), complementados con foto individual."],
      ["4. ¿Cómo cargar las actas e inventarios existentes sin volver a contar todo?", "Mediante el módulo Importar CSV & Actas: se suben archivos .csv con validación automática por fila o se procesa el acta real del Proyecto A (CU04) eliminando filas vacías y convirtiendo observaciones en estados estructurados."],
      ["5. ¿Quién se entera ante una pérdida o solicitud y en cuánto tiempo?", "Notificación inmediata al Responsable del espacio, Área Comercial (RESP-08), Compras (RESP-07) y Administración y Finanzas (RESP-09), con trazabilidad en el Módulo de Solicitudes y Centro de Alertas."],
      ["6. ¿Qué informes e indicadores de ciclo de vida necesita cada rol?", "Cada rol accede directamente a su inventario correspondiente mediante RBAC (InventarioSDK.rbac): Finanzas ve valoración y saldos; Compras ve stock reutilizable y pendientes; Bodega ve estanterías y tránsito; Responsables ven únicamente sus espacios a cargo."]
    ];
    body = `
      <div class="grid g-2">
        ${q6.map(([q,a]) => `<div class="card" style="background:var(--paper)">
          <h3 style="font-size:15px;margin-bottom:6px">${q}</h3>
          <p style="font-size:13.5px;color:var(--muted)">${a}</p>
        </div>`).join("")}
      </div>
    `;
  }

  return `
    <div class="card">
      <div class="subtabs">
        <button class="subtab ${ui.calidadTab==='errores'?'active':''}" onclick="ui.calidadTab='errores';render()">${hi('shield-check')} Errores Sembrados (${issues.length})</button>
        <button class="subtab ${ui.calidadTab==='casos'?'active':''}" onclick="ui.calidadTab='casos';render()">${hi('clipboard-document-check')} Casos de Uso (CU01–CU14)</button>
        <button class="subtab ${ui.calidadTab==='preguntas'?'active':''}" onclick="ui.calidadTab='preguntas';render()">${hi('light-bulb')} Respuestas a las 6 Preguntas Clave</button>
      </div>
      ${body}
    </div>
  `;
}
