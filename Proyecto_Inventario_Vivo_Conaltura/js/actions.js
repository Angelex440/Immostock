// Módulo 4: Modales, validaciones CRUD, solicitudes, importación CSV, librería, traslados y exportación

function switchRole(roleKey) {
  ui.role = roleKey;
  ui.roleGlobalConsult = false;
  ui.invProj = "ALL";
  ui.invAgr = "ALL";
  ui.invPage = 1;
  const sel = $("#roleSelect");
  if (sel) sel.value = roleKey;
  const p = getActiveRoleProfile();
  toast(`Rol cambiado a: ${p.label} (${getRoleScopedInventory().length} elementos).`, "ok");
  render();
}

// ==========================================
// MODALS & INTERACTIVE ACTIONS (INVENTARIO)
// ==========================================
function generateMiniQR(text) {
  return InventarioSDK.qr.generateSVG(text, 72);
}

function openItemDetail(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const hist = state.movimientos.filter(m => m.Codigo === it.Codigo).reverse();
  const ev = evaluateRoad(it);
  const agr = getAgr(it.Agrupacion_ID);

  openModal(
    `Ficha de Elemento · ${it.Codigo}`,
    `
    <div class="grid g-2" style="margin-bottom:14px">
      <div>
        <h3 style="font-size:20px;margin-bottom:4px">${esc(it.Elemento)}</h3>
        <p style="font-size:13px;color:var(--muted);margin-bottom:10px">${esc(it.Categoria)} · ${esc(it.Agrupacion_ID)} (${esc(it.Espacio)})</p>
        <div class="qr-card">
          ${generateMiniQR(it.Codigo)}
          <div>
            <div style="font-size:11px;font-weight:700;color:var(--muted)">ETIQUETA DISCRETA QR (InventarioSDK.qr)</div>
            <div class="mono" style="font-size:16px;font-weight:800">${esc(it.Codigo)}</div>
            <div style="font-size:12px;color:var(--muted)">Responsable: ${esc(getRespName(agr ? agr.Responsable_ID : null))}</div>
          </div>
        </div>
      </div>
      <div>
        ${it.Foto_URL ? `<img src="${it.Foto_URL}" class="photo-preview" alt="Foto del elemento">` : `
          <div style="height:125px;border:1px dashed var(--border);border-radius:10px;display:grid;place-items:center;color:var(--muted);background:var(--paper);text-align:center;padding:10px">
            <div>${hi('camera')} Sin foto individual aún<div style="font-size:11.5px;margin-top:4px">Puedes adjuntar una foto desde "Editar"</div></div>
          </div>`}
        <div style="margin-top:10px;padding:10px;background:var(--amber-soft);border-radius:10px;font-size:12.5px">
          <strong>Recomendación Motor de Reglas:</strong> <span class="pill ${ev.badge}">${ev.road}</span><br>${esc(ev.reason)}
        </div>
      </div>
    </div>

    <div class="grid g-3" style="margin-bottom:14px">
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">ESTADO FÍSICO</div><strong>${esc(it.Estado_fisico||'N/A')}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">SITUACIÓN</div><strong>${esc(it.Estado_gestion)}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">CANT. / VALOR TOTAL</div><strong>${it.Cantidad} · ${fmtCOP(it.Valor_total_COP)}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">COMPRA / ANTIGÜEDAD</div><strong>${it.Fecha_compra||'—'} (${yearsOld(it.Fecha_compra).toFixed(1)}a)</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">PROVEEDOR</div><strong>${esc(it.Proveedor||'—')}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">REPARACIONES</div><strong>${it.Reparaciones||0}</strong></div>
    </div>

    <h4 style="font-size:13.5px;margin-bottom:8px">${hi('clock')} Trazabilidad del elemento (${hist.length} movimientos)</h4>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Origen → Destino</th><th>Motivo</th></tr></thead>
        <tbody>
          ${hist.map(h => `<tr><td class="mono">${h.Fecha}</td><td><strong>${esc(h.Tipo)}</strong></td><td>${esc(h.Origen)} → ${esc(h.Destino)}</td><td>${esc(h.Motivo)}</td></tr>`).join("") || `<tr><td colspan="4" class="empty-state">Sin movimientos adicionales registrados.</td></tr>`}
        </tbody>
      </table>
    </div>
    `,
    `<button class="btn" onclick="openIncidentModal('${it._uid}')">${hi('exclamation-triangle')} Reportar novedad</button>
     <button class="btn btn-amber" onclick="openEditItemModal('${it._uid}')">${hi('pencil-square')} Editar / Foto</button>
     <button class="btn btn-primary" onclick="closeModal()">Cerrar</button>`
  );
}

function openNewItemModal(prefill) {
  openItemFormModal(null, prefill || null);
}

function openEditItemModal(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  openItemFormModal(it || null, null);
}

function openItemFormModal(it, prefill) {
  const isEdit = !!it;
  const code = isEdit ? it.Codigo : nextCodigo();
  const scopedAgrs = getRoleScopedAgrupaciones();
  const defaultAgr = (scopedAgrs.length ? scopedAgrs[0].Agrupacion_ID : "AGR-D-SV");
  const agrVal = isEdit ? it.Agrupacion_ID : ((prefill && prefill.agr) || defaultAgr);

  openModal(
    isEdit ? `Editar Elemento · ${it.Codigo}` : `Registrar Nuevo Elemento (CU03)`,
    `
    <div class="banner banner-blue" style="margin-bottom:12px">
      <div><strong>${hi('shield-check')} Validación Preventiva Activa:</strong> Código único, agrupación existente con proyecto automático, cantidad ≥ 1, valor > 0, fecha ≤ hoy y nombre normalizado.</div>
    </div>
    <form id="itemForm" class="form-grid" onsubmit="saveItemForm(event,'${isEdit ? it._uid : ''}')">
      <div class="field">
        <label>Código único *</label>
        <input class="input mono" id="f_codigo" value="${esc(code)}" ${isEdit?'':'readonly'} required>
        <span class="err" id="e_codigo"></span>
      </div>
      <div class="field">
        <label>Nombre del elemento *</label>
        <input class="input" id="f_elemento" placeholder="Ej. Poltrona en tela gris" value="${esc(isEdit ? it.Elemento : (prefill && prefill.elemento || ''))}" required>
        <span class="err" id="e_elemento"></span>
      </div>
      <div class="field">
        <label>Agrupación (define el Proyecto automáticamente) *</label>
        <select class="select" id="f_agr" required>
          ${state.agrupaciones.map(a => `<option value="${esc(a.Agrupacion_ID)}" ${agrVal===a.Agrupacion_ID?'selected':''}>${esc(a.Agrupacion_ID)} · ${esc(a.Proyecto_ID)} (${esc(a.Tipo)} ${a.Tipologia!=='—'?a.Tipologia:''})</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Espacio / Estantería *</label>
        <input class="input" id="f_espacio" placeholder="Ej. SALA DE ESPERA, COCINA, ESTANTERÍA B2" value="${esc(isEdit ? it.Espacio : (prefill && prefill.espacio || 'SALA DE ESPERA'))}" required>
      </div>
      <div class="field">
        <label>Categoría *</label>
        <select class="select" id="f_cat" required>
          ${CATEGORIAS.map(c => `<option value="${esc(c)}" ${(isEdit?it.Categoria:(prefill && prefill.categoria || 'Mobiliario'))===c?'selected':''}>${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Proveedor</label>
        <input class="input" id="f_prov" placeholder="Ej. Proveedor Mobiliario 01" value="${esc(isEdit ? (it.Proveedor||'') : (prefill && prefill.proveedor || 'Proveedor Mobiliario 01'))}">
      </div>
      <div class="field">
        <label>Cantidad (≥ 1) *</label>
        <input class="input" type="number" min="1" id="f_cant" value="${isEdit ? (it.Cantidad||1) : 1}" required>
        <span class="err" id="e_cant"></span>
      </div>
      <div class="field">
        <label>Valor unitario COP (> 0) *</label>
        <input class="input" type="number" min="1000" step="1000" id="f_val" value="${isEdit ? (it.Valor_unitario_COP||'') : (prefill && prefill.valor || 1200000)}" required>
        <span class="err" id="e_val"></span>
      </div>
      <div class="field">
        <label>Estado físico *</label>
        <select class="select" id="f_ef">
          ${ESTADOS_FISICOS.map(e => `<option value="${esc(e)}" ${(isEdit?(it.Estado_fisico||'N/A'):'Bueno')===e?'selected':''}>${esc(e)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Situación de gestión *</label>
        <select class="select" id="f_eg">
          ${ESTADOS_GESTION.map(e => `<option value="${esc(e)}" ${(isEdit?it.Estado_gestion:'Asignado')===e?'selected':''}>${esc(e)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Fecha de compra (≤ ${TODAY_STR}) *</label>
        <input class="input" type="date" max="${TODAY_STR}" id="f_fecha" value="${isEdit ? (it.Fecha_compra||TODAY_STR) : TODAY_STR}" required>
        <span class="err" id="e_fecha"></span>
      </div>
      <div class="field">
        <label>Reparaciones acumuladas</label>
        <input class="input" type="number" min="0" id="f_rep" value="${isEdit ? (it.Reparaciones||0) : 0}">
      </div>
      <div class="field full">
        <label>Fotografía de referencia (opcional, se guarda en local)</label>
        <input class="input" type="file" accept="image/*" id="f_foto" onchange="previewUploadPhoto(this)">
        <input type="hidden" id="f_foto_data" value="${isEdit && it.Foto_URL ? it.Foto_URL : ''}">
        <div id="f_foto_preview" style="margin-top:6px">${isEdit && it.Foto_URL ? `<img src="${it.Foto_URL}" class="photo-preview">` : ''}</div>
      </div>
      <div class="field full">
        <label>Observaciones</label>
        <textarea class="textarea" rows="2" id="f_obs">${esc(isEdit ? (it.Observaciones||'') : '')}</textarea>
      </div>
    </form>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="document.getElementById('itemForm').requestSubmit()">${hi('inbox-arrow-down')} Guardar elemento</button>`
  );
}

function previewUploadPhoto(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    $("#f_foto_data").value = e.target.result;
    $("#f_foto_preview").innerHTML = `<img src="${e.target.result}" class="photo-preview">`;
  };
  reader.readAsDataURL(file);
}

function saveItemForm(ev, uid) {
  ev.preventDefault();
  const cod = $("#f_codigo").value.trim().toUpperCase();
  const elem = InventarioSDK.validators.normalizeName($("#f_elemento").value);
  const agrId = $("#f_agr").value;
  const agr = getAgr(agrId);
  const cant = parseInt($("#f_cant").value, 10);
  const val = parseFloat($("#f_val").value);
  const fecha = $("#f_fecha").value;

  let ok = true;
  $("#e_codigo").textContent = ""; $("#e_cant").textContent = ""; $("#e_val").textContent = ""; $("#e_fecha").textContent = "";
  const dup = state.inventario.find(x => x.Codigo === cod && x._uid !== uid);
  if (dup) { $("#e_codigo").textContent = `El código ${cod} ya existe en el inventario.`; ok = false; }
  if (!cant || cant < 1) { $("#e_cant").textContent = "La cantidad debe ser mínimo 1."; ok = false; }
  if (!val || val <= 0) { $("#e_val").textContent = "El valor unitario debe ser mayor a 0."; ok = false; }
  if (!fecha || fecha > TODAY_STR) { $("#e_fecha").textContent = `La fecha no puede ser posterior a ${TODAY_STR}.`; ok = false; }
  if (!ok) return;

  const data = {
    Codigo: cod,
    Proyecto_ID: agr ? agr.Proyecto_ID : "PRY-D",
    Agrupacion_ID: agrId,
    Espacio: $("#f_espacio").value.trim().toUpperCase(),
    Elemento: elem,
    Categoria: $("#f_cat").value,
    Cantidad: cant,
    Estado_fisico: $("#f_ef").value === "N/A" ? null : $("#f_ef").value,
    Estado_gestion: $("#f_eg").value,
    Valor_unitario_COP: val,
    Valor_total_COP: cant * val,
    Fecha_compra: fecha,
    Proveedor: $("#f_prov").value.trim() || "Sin especificar",
    Reparaciones: parseInt($("#f_rep").value, 10) || 0,
    Foto_URL: $("#f_foto_data").value || null,
    Observaciones: $("#f_obs").value.trim() || null
  };

  if (uid) {
    const idx = state.inventario.findIndex(x => x._uid === uid);
    state.inventario[idx] = { ...state.inventario[idx], ...data };
    toast(`Elemento ${cod} actualizado correctamente.`, "ok");
  } else {
    state.inventario.unshift({ _uid: "ROW-" + Date.now(), ...data });
    addMovimiento({
      codigo: cod,
      tipo: "Ingreso por compra",
      origen: data.Proveedor,
      destino: agrId,
      motivo: "Dotación del espacio (Registro digital validado)",
      notificado: [agr && agr.Responsable_ID ? agr.Responsable_ID : "RESP-05"]
    });
    toast(`Elemento ${cod} (${elem}) creado y registrado en trazabilidad.`, "ok");
  }
  saveState();
  closeModal();
  render();
}

function openIncidentModal(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  openModal(
    `Reportar Novedad, Daño o Pérdida (CU08 / CU10)`,
    `
    <p style="margin-bottom:12px"><strong>${esc(it.Codigo)} · ${esc(it.Elemento)}</strong> en <span class="mono">${esc(it.Agrupacion_ID)}</span> (${esc(it.Espacio)})</p>
    <div class="form-grid">
      <div class="field full">
        <label>Tipo de reporte *</label>
        <select class="select" id="inc_tipo">
          <option value="Reporte de novedad">Daño en exhibición → Retirar a reparación (CU08)</option>
          <option value="Baja">Daño irreparable → Dar de baja inmediata con soporte (CU08)</option>
          <option value="Reporte de pérdida">Pérdida / Faltante en espacio → Alerta urgente (CU10)</option>
        </select>
      </div>
      <div class="field full">
        <label>Descripción / Soporte del reporte *</label>
        <textarea class="textarea" rows="3" id="inc_motivo" placeholder="Ej. Se rompió durante visita de cliente; se retira de exhibición hoy y se solicita reposición."></textarea>
      </div>
      <div class="field full">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="checkbox" id="inc_auto_sol" checked>
          Crear automáticamente solicitud de reposición en el Módulo de Solicitudes
        </label>
      </div>
      <div class="field full">
        <label>Evidencia fotográfica (opcional)</label>
        <input class="input" type="file" accept="image/*" onchange="previewUploadPhoto(this)">
        <input type="hidden" id="f_foto_data" value="${it.Foto_URL || ''}">
        <div id="f_foto_preview" style="margin-top:6px"></div>
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-danger" onclick="submitIncident('${it._uid}')">${hi('bell')} Registrar y notificar áreas</button>`
  );
}

function submitIncident(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const tipo = $("#inc_tipo").value;
  const motivo = $("#inc_motivo").value.trim() || "Reporte registrado desde el espacio";
  const autoSol = $("#inc_auto_sol") && $("#inc_auto_sol").checked;
  const foto = $("#f_foto_data").value;
  if (foto) it.Foto_URL = foto;

  let notifs = ["RESP-08", "RESP-09"];
  let destino = it.Agrupacion_ID;

  if (tipo === "Reporte de novedad") {
    it.Estado_fisico = "Dañado";
    it.Estado_gestion = "En reparación";
    it.Reparaciones = Number(it.Reparaciones || 0) + 1;
    destino = "Taller / Reparación";
    notifs = ["RESP-06", "RESP-07", "RESP-08"];
  } else if (tipo === "Baja") {
    it.Estado_fisico = "Dañado";
    it.Estado_gestion = "De baja";
    destino = "Baja definitiva";
    notifs = ["RESP-07", "RESP-08", "RESP-09"];
  } else {
    it.Estado_fisico = "Dañado";
    it.Estado_gestion = "De baja";
    destino = "Pérdida reportada";
    notifs = ["RESP-06", "RESP-07", "RESP-08", "RESP-09"];
  }
  it.Observaciones = motivo;

  addMovimiento({
    codigo: it.Codigo,
    tipo,
    origen: it.Agrupacion_ID,
    destino,
    motivo,
    notificado: notifs
  });

  if (autoSol) {
    const solId = nextSolId();
    state.solicitudes.unshift({
      Sol_ID: solId,
      Fecha: TODAY_STR,
      Solicitante_ID: activeRoleRespId(),
      Tipo: "Reposición por daño/pérdida",
      Agrupacion_destino: it.Agrupacion_ID,
      Espacio_destino: it.Espacio,
      Elemento: it.Elemento,
      Categoria: it.Categoria,
      Cantidad: it.Cantidad || 1,
      Prioridad: "Alta",
      Estado: "Pendiente",
      Valor_estimado_COP: Number(it.Valor_total_COP || it.Valor_unitario_COP || 250000),
      Origen_sugerido: findReusableMatches(it.Elemento, it.Categoria).length ? "Bodega / Reutilización" : "Compra nueva",
      Codigo_asignado: it.Codigo,
      Justificacion: `Reposición automática tras ${tipo} (${it.Codigo}): ${motivo}`,
      Historial: [{ fecha: TODAY_STR, actor: activeRoleRespId(), nota: `Generada automáticamente desde ${tipo}.` }]
    });
  }

  saveState();
  closeModal();
  toast(`${tipo} registrado para ${it.Codigo}${autoSol ? ' + solicitud de reposición creada' : ''}.`, "ok");
  render();
}

function openDeleteDuplicateModal(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  openModal(
    `Eliminar Registro Erróneo / Duplicado (CU09)`,
    `
    <div class="banner banner-amber">
      <div><strong>Importante:</strong> Eliminar un registro solo aplica para <strong>errores de digitación o duplicados</strong>. Si el elemento físico se dañó o se perdió, debes usar <strong>"Dar de baja"</strong> para conservar su trazabilidad contable.</div>
    </div>
    <p style="margin-bottom:10px">Elemento a depurar: <strong>${esc(it.Codigo)} · ${esc(it.Elemento)}</strong> (${esc(it.Agrupacion_ID)}, Valor: ${fmtCOP(it.Valor_total_COP)})</p>
    <div class="field">
      <label>Motivo de eliminación por error *</label>
      <input class="input" id="del_motivo" value="Registro duplicado por error de digitación (CU09)">
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-danger" onclick="confirmDeleteDuplicate('${it._uid}')">${hi('trash')} Eliminar registro duplicado</button>`
  );
}

function confirmDeleteDuplicate(uid) {
  const idx = state.inventario.findIndex(x => x._uid === uid);
  if (idx === -1) return;
  const [removed] = state.inventario.splice(idx, 1);
  state.eliminados.push({ ...removed, fechaElim: TODAY_STR, motivo: $("#del_motivo").value.trim() });
  saveState();
  closeModal();
  toast(`Registro duplicado ${removed.Codigo} eliminado (separado de bajas contables).`, "ok");
  render();
}

// ==========================================
// SOLICITUDES ACTIONS (NUEVO MÓDULO)
// ==========================================
function openNewSolicitudModal(prefill) {
  const p = prefill || {};
  const scopedAgrs = getRoleScopedAgrupaciones();
  const defAgr = p.agr || (scopedAgrs.length ? scopedAgrs[0].Agrupacion_ID : "AGR-D-SV");
  const defElem = p.elemento || "";
  const defCat = p.categoria || "Mobiliario";
  const defEsp = p.espacio || "SALA";
  const defVal = p.valor || 650000;
  const defTipo = p.tipo || "Dotación nuevo espacio";

  openModal(
    `Crear Nueva Solicitud · ${nextSolId()}`,
    `
    <form id="solForm" class="form-grid" onsubmit="saveSolicitudForm(event)">
      <div class="field">
        <label>Tipo de solicitud *</label>
        <select class="select" id="s_tipo">
          ${SOLICITUD_TIPOS.map(t => `<option value="${esc(t)}" ${defTipo===t?'selected':''}>${esc(t)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Prioridad *</label>
        <select class="select" id="s_prio">
          ${SOLICITUD_PRIORIDADES.map(pr => `<option value="${pr}" ${pr==='Media'?'selected':''}>${pr}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Agrupación destino *</label>
        <select class="select" id="s_agr">
          ${state.agrupaciones.map(a => `<option value="${esc(a.Agrupacion_ID)}" ${defAgr===a.Agrupacion_ID?'selected':''}>${esc(a.Agrupacion_ID)} · ${esc(a.Proyecto_ID)} (${esc(a.Tipo)})</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Espacio destino *</label>
        <input class="input" id="s_espacio" value="${esc(defEsp)}" required>
      </div>
      <div class="field">
        <label>Elemento solicitado *</label>
        <input class="input" id="s_elemento" placeholder="Ej. Sofa, Cuadros, Tablet, Lámpara..." value="${esc(defElem)}" oninput="checkSolicitudStockHint()" required>
      </div>
      <div class="field">
        <label>Categoría *</label>
        <select class="select" id="s_cat" onchange="checkSolicitudStockHint()">
          ${CATEGORIAS.map(c => `<option value="${esc(c)}" ${defCat===c?'selected':''}>${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Cantidad solicitada *</label>
        <input class="input" type="number" min="1" id="s_cant" value="1" required>
      </div>
      <div class="field">
        <label>Valor unitario estimado (COP)</label>
        <input class="input" type="number" min="10000" step="10000" id="s_val" value="${defVal}">
      </div>
      <div class="field full" id="solStockHintBox"></div>
      <div class="field full">
        <label>Justificación / Observaciones *</label>
        <textarea class="textarea" rows="2" id="s_just" placeholder="Describe por qué se requiere el elemento..." required></textarea>
      </div>
    </form>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-amber" onclick="document.getElementById('solForm').requestSubmit()">${hi('clipboard-document-list')} Enviar solicitud</button>`
  );
  checkSolicitudStockHint();
}

function checkSolicitudStockHint() {
  const box = $("#solStockHintBox");
  if (!box) return;
  const elem = ($("#s_elemento") && $("#s_elemento").value || "").trim();
  const cat = $("#s_cat") && $("#s_cat").value;
  if (!elem) { box.innerHTML = ""; return; }
  const matches = findReusableMatches(elem, cat);
  if (matches.length > 0) {
    box.innerHTML = `<div class="banner banner-green" style="margin-bottom:0">
      <div><strong>${hi('arrow-path')} ¡Reutilización detectada!</strong> Existen <strong>${matches.length}</strong> coincidencias en estado <em>Bueno</em> en Bodega o Proyecto C en cierre (ej. ${matches.slice(0,3).map(m => `${m.Codigo} en ${m.Agrupacion_ID}`).join(", ")}). Se recomendará traslado antes de comprar.</div>
    </div>`;
  } else {
    box.innerHTML = `<div class="banner banner-amber" style="margin-bottom:0">
      <div><strong>${hi('shopping-cart')} Sin stock reutilizable exacto:</strong> No hay coincidencias en Bodega ni Proyecto C. La solicitud se enrutará a <strong>Compras (RESP-07)</strong>.</div>
    </div>`;
  }
}

function saveSolicitudForm(ev) {
  ev.preventDefault();
  const elem = InventarioSDK.validators.normalizeName($("#s_elemento").value);
  const cat = $("#s_cat").value;
  const cant = Math.max(1, parseInt($("#s_cant").value, 10) || 1);
  const valUnit = Math.max(0, Number($("#s_val").value || 0));
  const agr = $("#s_agr").value;
  const matches = findReusableMatches(elem, cat);
  const solId = nextSolId();
  const actor = activeRoleRespId();

  const sol = {
    Sol_ID: solId,
    Fecha: TODAY_STR,
    Solicitante_ID: actor,
    Tipo: $("#s_tipo").value,
    Agrupacion_destino: agr,
    Espacio_destino: $("#s_espacio").value.trim().toUpperCase(),
    Elemento: elem,
    Categoria: cat,
    Cantidad: cant,
    Prioridad: $("#s_prio").value,
    Estado: "Pendiente",
    Valor_estimado_COP: cant * valUnit,
    Origen_sugerido: matches.length ? "Bodega / Reutilización" : "Compra nueva",
    Codigo_asignado: null,
    Justificacion: $("#s_just").value.trim(),
    Historial: [{ fecha: TODAY_STR, actor, nota: `Solicitud creada (${matches.length ? matches.length + ' opciones de reuso' : 'requiere compra'}).` }]
  };

  state.solicitudes.unshift(sol);
  addNotification("Nueva Solicitud", solId, `${actor} solicitó ${cant}× ${elem} para ${agr} (${sol.Prioridad}).`, ["RESP-06", "RESP-07", "RESP-08"]);
  saveState();
  closeModal();
  toast(`Solicitud ${solId} registrada y notificada a Compras / Bodega.`, "ok");
  goView("solicitudes");
}

function openSolicitudDetailModal(solId) {
  const s = state.solicitudes.find(x => x.Sol_ID === solId);
  if (!s) return;
  const matches = findReusableMatches(s.Elemento, s.Categoria);
  openModal(
    `Detalle de Solicitud · ${s.Sol_ID}`,
    `
    <div class="grid g-3" style="margin-bottom:14px">
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">ELEMENTO Y CANT.</div><strong>${esc(s.Elemento)} ×${s.Cantidad}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">DESTINO</div><strong class="mono">${esc(s.Agrupacion_destino)} · ${esc(s.Espacio_destino)}</strong></div>
      <div style="background:var(--paper);padding:10px;border-radius:9px"><div style="font-size:11px;color:var(--muted)">ESTADO / PRIORIDAD</div><strong>${esc(s.Estado)} (${esc(s.Prioridad)})</strong></div>
    </div>
    <p style="margin-bottom:12px"><strong>Solicitante:</strong> ${esc(getRespName(s.Solicitante_ID))} · <strong>Valor estimado:</strong> ${fmtCOP(s.Valor_estimado_COP)}</p>
    <p style="margin-bottom:12px"><strong>Justificación:</strong> ${esc(s.Justificacion)}</p>
    ${matches.length ? `<div class="banner banner-green"><div><strong>${hi('arrow-path')} Stock disponible en Bodega / Cierre (${matches.length}):</strong> ${matches.slice(0,5).map(m => `${m.Codigo} (${m.Agrupacion_ID}, ${fmtCOP(m.Valor_total_COP)})`).join(" · ")}</div></div>` : ''}
    <h4 style="font-size:13.5px;margin-bottom:6px">Bitácora de estados</h4>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Fecha</th><th>Actor</th><th>Nota</th></tr></thead>
        <tbody>
          ${(s.Historial || []).map(h => `<tr><td class="mono">${esc(h.fecha)}</td><td class="mono">${esc(h.actor)}</td><td>${esc(h.nota)}</td></tr>`).join("")}
        </tbody>
      </table>
    </div>
    `,
    `<button class="btn btn-primary" onclick="closeModal()">Cerrar</button>`
  );
}

function updateSolicitudEstado(solId, newEstado, customNota) {
  const s = state.solicitudes.find(x => x.Sol_ID === solId);
  if (!s) return;
  const actor = activeRoleRespId();
  s.Estado = newEstado;
  s.Historial = s.Historial || [];
  s.Historial.push({ fecha: TODAY_STR, actor, nota: customNota || `Estado actualizado a ${newEstado}.` });
  addNotification("Solicitud " + newEstado, solId, `${solId} (${s.Elemento}) pasó a estado: ${newEstado}.`, [s.Solicitante_ID, "RESP-06", "RESP-07"]);
  saveState();
  toast(`Solicitud ${solId} marcada como ${newEstado}.`, "ok");
  render();
}

function rejectSolicitud(solId) {
  const motivo = prompt("Motivo del rechazo de la solicitud " + solId + ":", "No priorizado en el presupuesto del proyecto");
  if (motivo === null) return;
  updateSolicitudEstado(solId, "Rechazada", "Rechazada: " + (motivo.trim() || "Sin observación"));
}

function openFulfillSolicitudModal(solId) {
  const s = state.solicitudes.find(x => x.Sol_ID === solId);
  if (!s) return;
  const matches = findReusableMatches(s.Elemento, s.Categoria);
  openModal(
    `Atender Solicitud · ${s.Sol_ID} (${s.Elemento} ×${s.Cantidad})`,
    `
    <p style="margin-bottom:12px">Destino: <strong class="mono">${esc(s.Agrupacion_destino)}</strong> (${esc(s.Espacio_destino)}) · Solicitante: ${esc(s.Solicitante_ID)}</p>
    <div class="form-grid">
      <div class="field full">
        <label>Modo de atención *</label>
        <select class="select" id="ful_mode" onchange="document.getElementById('ful_reuse_box').style.display=this.value==='reuse'?'block':'none';document.getElementById('ful_buy_box').style.display=this.value==='buy'?'block':'none';">
          ${matches.length ? `<option value="reuse">Atender por Reutilización (Trasladar desde Bodega / Proyecto C)</option>` : ''}
          <option value="buy">Atender por Compra Nueva (Crear registro en inventario)</option>
        </select>
      </div>
      <div class="field full" id="ful_reuse_box" style="display:${matches.length?'block':'none'}">
        <label>Selecciona el elemento disponible a trasladar *</label>
        <select class="select" id="ful_item_uid">
          ${matches.map(m => `<option value="${esc(m._uid)}">${esc(m.Codigo)} · ${esc(m.Elemento)} (${esc(m.Agrupacion_ID)} · Cant: ${m.Cantidad} · ${fmtCOP(m.Valor_total_COP)})</option>`).join("")}
        </select>
      </div>
      <div class="field full" id="ful_buy_box" style="display:${matches.length?'none':'block'}">
        <label>Proveedor de compra nueva *</label>
        <input class="input" id="ful_prov" value="Proveedor Mobiliario 01">
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-green" onclick="confirmFulfillSolicitud('${s.Sol_ID}')">${hi('paper-airplane')} Confirmar y actualizar inventario</button>`
  );
}

function confirmFulfillSolicitud(solId) {
  const s = state.solicitudes.find(x => x.Sol_ID === solId);
  if (!s) return;
  const mode = $("#ful_mode").value;
  const agr = getAgr(s.Agrupacion_destino);
  const actor = activeRoleRespId();

  if (mode === "reuse") {
    const uid = $("#ful_item_uid").value;
    const it = state.inventario.find(x => x._uid === uid);
    if (!it) return;
    const prevAgr = it.Agrupacion_ID;
    it.Agrupacion_ID = s.Agrupacion_destino;
    it.Proyecto_ID = agr ? agr.Proyecto_ID : "PRY-D";
    it.Espacio = s.Espacio_destino;
    it.Estado_gestion = "En tránsito";
    addMovimiento({
      codigo: it.Codigo,
      tipo: "Traslado",
      origen: prevAgr,
      destino: s.Agrupacion_destino,
      motivo: `Atención de solicitud ${s.Sol_ID} por reutilización`,
      notificado: [s.Solicitante_ID, "RESP-06"]
    });
    s.Estado = "En tránsito";
    s.Codigo_asignado = it.Codigo;
    s.Historial.push({ fecha: TODAY_STR, actor, nota: `Despachado ${it.Codigo} desde ${prevAgr} (En tránsito).` });
    toast(`Solicitud ${s.Sol_ID} atendida por reutilización: ${it.Codigo} despachado En tránsito.`, "ok");
  } else {
    const cod = nextCodigo();
    const prov = ($("#ful_prov").value || "Proveedor Compra Directa").trim();
    const valUnit = Math.max(50000, Math.round((s.Valor_estimado_COP || 300000) / Math.max(1, s.Cantidad)));
    state.inventario.unshift({
      _uid: "ROW-" + Date.now(),
      Codigo: cod,
      Proyecto_ID: agr ? agr.Proyecto_ID : "PRY-D",
      Agrupacion_ID: s.Agrupacion_destino,
      Espacio: s.Espacio_destino,
      Elemento: s.Elemento,
      Categoria: s.Categoria,
      Cantidad: s.Cantidad,
      Estado_fisico: "Bueno",
      Estado_gestion: "Asignado",
      Valor_unitario_COP: valUnit,
      Valor_total_COP: valUnit * s.Cantidad,
      Fecha_compra: TODAY_STR,
      Proveedor: prov,
      Reparaciones: 0,
      Foto_URL: null,
      Observaciones: `Compra generada desde solicitud ${s.Sol_ID}`
    });
    addMovimiento({
      codigo: cod,
      tipo: "Ingreso por compra",
      origen: prov,
      destino: s.Agrupacion_destino,
      motivo: `Atención de solicitud ${s.Sol_ID} por compra nueva`,
      notificado: [s.Solicitante_ID, "RESP-07"]
    });
    s.Estado = "Atendida";
    s.Codigo_asignado = cod;
    s.Historial.push({ fecha: TODAY_STR, actor, nota: `Atendida mediante compra nueva: creado ${cod}.` });
    toast(`Solicitud ${s.Sol_ID} atendida: creado elemento ${cod} en ${s.Agrupacion_destino}.`, "ok");
  }

  saveState();
  closeModal();
  render();
}

// ==========================================
// IMPORTACIÓN CSV ACTIONS (NUEVO)
// ==========================================
function downloadCSVTemplate() {
  const content = InventarioSDK.csv.buildTemplateCSV();
  InventarioSDK.csv.download("Plantilla_Importacion_Inventario.csv", content);
  toast("Plantilla CSV descargada. Ábrela en Excel o súbela directamente.", "ok");
}

function loadSampleCSV() {
  ui.csvRawText = InventarioSDK.csv.buildTemplateCSV().replace(/^\uFEFF/, "");
  ui.csvFilename = "Plantilla_Ejemplo_Proyecto_D.csv";
  toast("CSV de ejemplo cargado con 4 elementos listos para validar.", "ok");
  render();
}

function handleCSVFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    ui.csvRawText = String(e.target.result || "");
    ui.csvFilename = file.name;
    toast(`Archivo "${file.name}" leído correctamente.`, "ok");
    render();
  };
  reader.readAsText(file, "UTF-8");
}

function handleCSVDrop(ev) {
  ev.preventDefault();
  ev.currentTarget.classList.remove("dragover");
  const file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    ui.csvRawText = String(e.target.result || "");
    ui.csvFilename = file.name;
    toast(`Archivo "${file.name}" cargado mediante arrastrar y soltar.`, "ok");
    render();
  };
  reader.readAsText(file, "UTF-8");
}

function confirmCSVImport() {
  const preview = evaluateCSVPreview();
  if (!preview || !preview.valid.length) return;
  if (!ui.csvSkipErrors && preview.invalid.length > 0) {
    toast("Hay filas con errores bloqueantes. Corrígelas o activa la opción de omitir errores.", "err");
    return;
  }

  let added = 0;
  preview.valid.forEach((r, idx) => {
    const it = { _uid: "ROW-CSV-" + Date.now() + "-" + idx, ...r.normalized };
    state.inventario.unshift(it);
    addMovimiento({
      codigo: it.Codigo,
      tipo: "Importación CSV",
      origen: it.Proveedor || "Archivo CSV",
      destino: it.Agrupacion_ID,
      motivo: `Carga masiva CSV (${ui.csvFilename || 'texto pegado'})`,
      notificado: []
    });
    added++;
  });

  addNotification("Importación CSV", `${added} elementos`, `Se importaron ${added} nuevos elementos desde ${ui.csvFilename || 'CSV'} por valor de ${fmtCOP(preview.totalVal)}.`, ["RESP-06", "RESP-07", "RESP-09"]);
  ui.csvRawText = "";
  ui.csvFilename = "";
  saveState();
  toast(`¡Éxito! Se importaron ${added} elementos al inventario maestro.`, "ok");
  goView("inventario");
}

// ==========================================
// LIBRERÍA / CATÁLOGO ACTIONS (NUEVO)
// ==========================================
function openNewCatalogItemModal() {
  openModal(
    `Agregar Ítem Estándar a la Librería`,
    `
    <form id="catForm" class="form-grid" onsubmit="saveCatalogItemForm(event)">
      <div class="field">
        <label>Nombre estándar del elemento *</label>
        <input class="input" id="c_elem" placeholder="Ej. Silla auxiliar roble" required>
      </div>
      <div class="field">
        <label>Categoría *</label>
        <select class="select" id="c_cat">
          ${CATEGORIAS.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Espacio típico *</label>
        <input class="input" id="c_esp" value="SALA" required>
      </div>
      <div class="field">
        <label>Valor de referencia COP *</label>
        <input class="input" type="number" min="10000" step="10000" id="c_val" value="550000" required>
      </div>
      <div class="field full">
        <label>Proveedor sugerido</label>
        <input class="input" id="c_prov" value="Proveedor Mobiliario 01">
      </div>
    </form>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="document.getElementById('catForm').requestSubmit()">${hi('book-open')} Guardar en librería</button>`
  );
}

function saveCatalogItemForm(ev) {
  ev.preventDefault();
  const val = Number($("#c_val").value || 250000);
  state.catalogoPersonalizado.unshift({
    id: "CAT-CUSTOM-" + Date.now(),
    elemento: InventarioSDK.validators.normalizeName($("#c_elem").value),
    categoria: $("#c_cat").value,
    espacioTipico: $("#c_esp").value.trim().toUpperCase(),
    valorPromedio: val,
    valorMin: Math.round(val * 0.85),
    valorMax: Math.round(val * 1.15),
    proveedorSugerido: $("#c_prov").value.trim() || "Sin especificar",
    usos: 0,
    disponibleReuso: 0,
    esPersonalizado: true
  });
  saveState();
  closeModal();
  toast("Elemento estándar agregado a la Librería.", "ok");
  render();
}

// ==========================================
// 4 CAMINOS ACTIONS
// ==========================================
function toggleBatch(uid, checked) {
  if (checked) ui.selectedBatch.add(uid);
  else ui.selectedBatch.delete(uid);
  render();
}

function selectTop10ForTransfer() {
  ui.selectedBatch.clear();
  const candidates = state.inventario.filter(i => i.Proyecto_ID === "PRY-C" && i.Estado_gestion === "Asignado" && i.Estado_fisico === "Bueno" && i.Categoria !== "Material comercial").slice(0, 10);
  candidates.forEach(c => ui.selectedBatch.add(c._uid));
  toast(`${candidates.length} elementos seleccionados listos para traslado a AGR-D-SV.`, "ok");
  render();
}

function executeBatchTransfer() {
  if (!ui.selectedBatch.size) return;
  let moved = 0;
  ui.selectedBatch.forEach(uid => {
    const it = state.inventario.find(x => x._uid === uid);
    if (!it) return;
    const prevAgr = it.Agrupacion_ID;
    it.Proyecto_ID = "PRY-D";
    it.Agrupacion_ID = "AGR-D-SV";
    it.Estado_gestion = "En tránsito";
    addMovimiento({
      codigo: it.Codigo,
      tipo: "Traslado",
      origen: prevAgr,
      destino: "AGR-D-SV",
      motivo: "Traslado en lote por cierre del Proyecto C (CU06)",
      notificado: ["RESP-05", "RESP-06"]
    });
    moved++;
  });
  ui.selectedBatch.clear();
  saveState();
  toast(`${moved} elementos despachados En Tránsito hacia AGR-D-SV.`, "ok");
  ui.caminosTab = "transito";
  render();
}

function openRoadModal(uid, road) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const destField = road === "Traslado" ? `
    <div class="field full">
      <label>Agrupación destino *</label>
      <select class="select" id="rd_dest">
        ${state.agrupaciones.filter(a => a.Agrupacion_ID !== it.Agrupacion_ID && a.Agrupacion_ID !== "AGR-BOD").map(a => `<option value="${esc(a.Agrupacion_ID)}" ${a.Agrupacion_ID==='AGR-D-SV'?'selected':''}>${esc(a.Agrupacion_ID)} · ${esc(a.Tipo)} (${esc(a.Estado)})</option>`).join("")}
      </select>
    </div>` : (road === "Bodega" ? `
    <div class="field full">
      <label>Ubicación en Bodega Central (Estantería) *</label>
      <input class="input" id="rd_est" value="ESTANTERÍA C1">
    </div>` : "");

  openModal(
    `Aplicar Camino: ${road} · ${it.Codigo}`,
    `
    <p style="margin-bottom:10px"><strong>${esc(it.Elemento)}</strong> (${esc(it.Agrupacion_ID)} · ${fmtCOP(it.Valor_total_COP)})</p>
    <div class="form-grid">
      ${destField}
      <div class="field full">
        <label>Justificación / Regla aplicada *</label>
        <textarea class="textarea" id="rd_motivo" rows="2">${esc(evaluateRoad(it).reason)}</textarea>
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="executeSingleRoad('${it._uid}','${road}')">Confirmar ${road}</button>`
  );
}

function executeSingleRoad(uid, road) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const prevAgr = it.Agrupacion_ID;
  const motivo = $("#rd_motivo").value.trim() || `Decisión de cierre: ${road}`;

  if (road === "Traslado") {
    const dest = $("#rd_dest").value;
    const agr = getAgr(dest);
    it.Agrupacion_ID = dest;
    it.Proyecto_ID = agr ? agr.Proyecto_ID : "PRY-D";
    it.Estado_gestion = "En tránsito";
    addMovimiento({ codigo: it.Codigo, tipo: "Traslado", origen: prevAgr, destino: dest, motivo, notificado: ["RESP-06", agr && agr.Responsable_ID ? agr.Responsable_ID : "RESP-05"] });
  } else if (road === "Bodega") {
    it.Agrupacion_ID = "AGR-BOD";
    it.Proyecto_ID = "BOD";
    it.Espacio = ($("#rd_est").value || "ESTANTERÍA C1").toUpperCase();
    it.Estado_gestion = "En bodega";
    addMovimiento({ codigo: it.Codigo, tipo: "Envío a bodega", origen: prevAgr, destino: "AGR-BOD", motivo, notificado: ["RESP-06", "RESP-07"] });
  } else if (road === "Saldos") {
    it.Agrupacion_ID = "AGR-BOD";
    it.Proyecto_ID = "BOD";
    it.Estado_gestion = "En lista de saldos";
    addMovimiento({ codigo: it.Codigo, tipo: "Paso a lista de saldos", origen: prevAgr, destino: "Lista de saldos", motivo, notificado: ["RESP-09"] });
  } else {
    it.Estado_gestion = "De baja";
    it.Estado_fisico = "Dañado";
    addMovimiento({ codigo: it.Codigo, tipo: "Baja", origen: prevAgr, destino: "Baja definitiva", motivo, notificado: ["RESP-08", "RESP-09"] });
  }
  saveState();
  closeModal();
  toast(`${it.Codigo} procesado hacia: ${road}.`, "ok");
  render();
}

function confirmReceive(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  it.Estado_gestion = "Asignado";
  addMovimiento({
    codigo: it.Codigo,
    tipo: "Traslado",
    origen: "En tránsito",
    destino: it.Agrupacion_ID,
    motivo: "Confirmación de recibo físico en espacio destino (CU06)",
    notificado: ["RESP-06"]
  });
  // Also close linked request if any
  (state.solicitudes || []).forEach(s => {
    if (s.Codigo_asignado === it.Codigo && s.Estado === "En tránsito") {
      s.Estado = "Atendida";
      s.Historial.push({ fecha: TODAY_STR, actor: activeRoleRespId(), nota: "Recibo físico confirmado en destino." });
    }
  });
  saveState();
  toast(`Recibo confirmado: ${it.Codigo} ahora está Asignado en ${it.Agrupacion_ID}.`, "ok");
  render();
}

function confirmAllTransit() {
  const list = state.inventario.filter(i => i.Estado_gestion === "En tránsito");
  list.forEach(it => {
    it.Estado_gestion = "Asignado";
    addMovimiento({ codigo: it.Codigo, tipo: "Traslado", origen: "En tránsito", destino: it.Agrupacion_ID, motivo: "Confirmación masiva de recibo en destino (CU06)", notificado: ["RESP-06"] });
  });
  saveState();
  toast(`${list.length} elementos confirmados como Asignados.`, "ok");
  render();
}

function openSellSaldoModal(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const sug = Math.round((it.Valor_total_COP || 0) * 0.4);
  openModal(
    `Registrar Venta en Saldos (CU07) · ${it.Codigo}`,
    `
    <p style="margin-bottom:10px"><strong>${esc(it.Elemento)}</strong> · Valor de referencia: ${fmtCOP(it.Valor_total_COP)}</p>
    <div class="form-grid">
      <div class="field">
        <label>Valor de venta acordado (COP) *</label>
        <input class="input" type="number" id="sal_val" value="${sug}">
      </div>
      <div class="field">
        <label>Comprador / Referencia de recibo *</label>
        <input class="input" id="sal_comp" value="Venta interna colaboradores / Saldos">
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-green" onclick="confirmSellSaldo('${it._uid}')">${hi('banknotes')} Confirmar venta</button>`
  );
}

function confirmSellSaldo(uid) {
  const it = state.inventario.find(x => x._uid === uid);
  if (!it) return;
  const valVenta = Number($("#sal_val").value || 0);
  const comp = $("#sal_comp").value.trim() || "Comprador saldos";
  it.Estado_gestion = "Vendido en saldos";
  it.Valor_venta_COP = valVenta;
  addMovimiento({
    codigo: it.Codigo,
    tipo: "Venta en saldos",
    origen: "Lista de saldos",
    destino: comp,
    motivo: `Vendido por ${fmtCOP(valVenta)} (CU07)`,
    notificado: ["RESP-09"]
  });
  saveState();
  closeModal();
  toast(`Venta registrada para ${it.Codigo} por ${fmtCOP(valVenta)}.`, "ok");
  render();
}

// ==========================================
// PROYECTOS / AGRUPACIONES / RESPONSABLES
// ==========================================
function openConfigAgrModal(agrId) {
  const a = agrId ? getAgr(agrId) : null;
  openModal(
    a ? `Configurar Agrupación · ${a.Agrupacion_ID} (CU01)` : `Crear Nueva Agrupación (CU01)`,
    `
    <div class="form-grid">
      <div class="field">
        <label>Agrupacion_ID *</label>
        <input class="input mono" id="ag_id" value="${esc(a ? a.Agrupacion_ID : 'AGR-D-AM3')}" ${a?'readonly':''}>
      </div>
      <div class="field">
        <label>Proyecto *</label>
        <select class="select" id="ag_prj" ${a?'disabled':''}>
          ${state.proyectos.map(p => `<option value="${esc(p.Proyecto_ID)}" ${(a?a.Proyecto_ID:'PRY-D')===p.Proyecto_ID?'selected':''}>${esc(p.Proyecto_ID)} · ${esc(p.Nombre)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Tipo *</label>
        <select class="select" id="ag_tipo">
          ${["Sala de ventas","Apartamento modelo","Bodega"].map(t => `<option value="${t}" ${(a?a.Tipo:'Apartamento modelo')===t?'selected':''}>${t}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Tipología</label>
        <input class="input" id="ag_tip" value="${esc(a ? a.Tipologia : 'Tipología 3')}">
      </div>
      <div class="field">
        <label>Estado *</label>
        <select class="select" id="ag_est">
          ${ESTADOS_AGR.map(e => `<option value="${e}" ${(a?a.Estado:'En montaje')===e?'selected':''}>${e}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Responsable asignado *</label>
        <select class="select" id="ag_resp">
          <option value="">Sin asignar</option>
          ${state.responsables.map(r => `<option value="${esc(r.Responsable_ID)}" ${(a?a.Responsable_ID:'RESP-05')===r.Responsable_ID?'selected':''}>${esc(r.Responsable_ID)} · ${esc(r['Cargo de referencia'])}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Fecha apertura</label>
        <input class="input" type="date" id="ag_ap" value="${a && a.Fecha_apertura ? a.Fecha_apertura : '2027-02-01'}">
      </div>
      <div class="field">
        <label>Fecha cierre prevista</label>
        <input class="input" type="date" id="ag_ci" value="${a && a.Fecha_cierre_prevista ? a.Fecha_cierre_prevista : ''}">
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="saveAgrModal('${agrId||''}')">${hi('inbox-arrow-down')} Guardar agrupación</button>`
  );
}

function saveAgrModal(agrId) {
  const id = $("#ag_id").value.trim().toUpperCase();
  if (!id) return;
  const payload = {
    Agrupacion_ID: id,
    Proyecto_ID: $("#ag_prj").value,
    Tipo: $("#ag_tipo").value,
    Tipologia: $("#ag_tip").value.trim() || "—",
    Estado: $("#ag_est").value,
    Responsable_ID: $("#ag_resp").value || null,
    Fecha_apertura: $("#ag_ap").value || null,
    Fecha_cierre_prevista: $("#ag_ci").value || null
  };
  if (agrId) {
    const idx = state.agrupaciones.findIndex(x => x.Agrupacion_ID === agrId);
    state.agrupaciones[idx] = { ...state.agrupaciones[idx], ...payload };
    toast(`Agrupación ${id} actualizada (${payload.Estado}).`, "ok");
  } else {
    if (getAgr(id)) { toast("Ese Agrupacion_ID ya existe.", "err"); return; }
    state.agrupaciones.push({ ...payload, Elementos: 0, Valor_referencia_COP: 0 });
    toast(`Nueva agrupación ${id} creada y lista para recibir inventario.`, "ok");
  }
  saveState();
  closeModal();
  render();
}

function openReassignModal(agrId) {
  const a = getAgr(agrId);
  if (!a) return;
  const items = state.inventario.filter(i => i.Agrupacion_ID === agrId && i.Estado_gestion !== "De baja");
  const damaged = items.filter(i => i.Estado_fisico === "Dañado").length;
  const val = items.reduce((s,i)=>s+Number(i.Valor_total_COP||0),0);

  openModal(
    `Reasignar Responsable + Acta Digital (CU02) · ${agrId}`,
    `
    <div class="banner banner-blue">
      <div>Al confirmar el cambio, el sistema genera un <strong>Acta Digital de Entrega/Recibo</strong> con el inventario exacto (${items.length} elementos activos, ${damaged} dañados, valor ${fmtCOP(val)}).</div>
    </div>
    <div class="form-grid">
      <div class="field">
        <label>Responsable saliente</label>
        <input class="input" value="${esc(getRespName(a.Responsable_ID))}" readonly>
      </div>
      <div class="field">
        <label>Nuevo responsable que recibe *</label>
        <select class="select" id="re_new">
          ${state.responsables.map(r => `<option value="${esc(r.Responsable_ID)}" ${r.Responsable_ID===a.Responsable_ID?'selected':''}>${esc(r.Responsable_ID)} · ${esc(r['Cargo de referencia'])}</option>`).join("")}
        </select>
      </div>
      <div class="field full">
        <label>Observaciones de entrega / novedades al recibir</label>
        <textarea class="textarea" id="re_nota" rows="2">Entrega conforme con verificación de estados en plataforma Immostock.</textarea>
      </div>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="confirmReassign('${agrId}')">${hi('pencil-square')} Firmar Acta Digital y Reasignar</button>`
  );
}

function confirmReassign(agrId) {
  const a = getAgr(agrId);
  const newId = $("#re_new").value;
  const oldName = getRespName(a.Responsable_ID);
  const newName = getRespName(newId);
  const items = state.inventario.filter(i => i.Agrupacion_ID === agrId && i.Estado_gestion !== "De baja");
  const damaged = items.filter(i => i.Estado_fisico === "Dañado").length;
  const val = items.reduce((s,i)=>s+Number(i.Valor_total_COP||0),0);

  a.Responsable_ID = newId;
  state.actasEntrega.unshift({
    id: "ACTA-" + String(state.actasEntrega.length + 1).padStart(3, "0"),
    fecha: TODAY_STR,
    agrupacion: agrId,
    anterior: oldName,
    nuevo: newName,
    elementos: items.length,
    danados: damaged,
    valor: val,
    nota: $("#re_nota").value.trim()
  });
  addNotification("Acta de Entrega", agrId, `Reasignación de ${agrId}: ${oldName} → ${newName} (${items.length} elem., ${fmtCOP(val)})`, [newId, "RESP-08"]);
  saveState();
  closeModal();
  toast(`Acta digital generada y responsabilidad de ${agrId} actualizada.`, "ok");
  render();
}

// ==========================================
// SEEDED ERROR FIXERS & MOVIMIENTO CU13
// ==========================================
function openFixMovementModal(movId) {
  const mv = state.movimientos.find(m => m.Mov_ID === movId);
  if (!mv) return;
  const plantas = state.inventario.filter(i => i.Proyecto_ID === "PRY-B" && (i.Categoria === "Plantas y materas" || String(i.Elemento).toLowerCase().includes("planta")));
  openModal(
    `Corregir Movimiento Sin Código (CU13) · ${movId}`,
    `
    <div class="banner banner-coral">
      <div><strong>Motivo original:</strong> "${esc(mv.Motivo)}" (${esc(mv.Origen)} → ${esc(mv.Destino)}, ${esc(mv.Fecha)})</div>
    </div>
    <div class="field">
      <label>Selecciona el elemento exacto que se trasladó *</label>
      <select class="select" id="fix_mv_cod">
        ${plantas.map(p => `<option value="${esc(p.Codigo)}">${esc(p.Codigo)} · ${esc(p.Elemento)} (${esc(p.Agrupacion_ID)} · ${esc(p.Espacio)})</option>`).join("")}
      </select>
    </div>
    `,
    `<button class="btn" onclick="closeModal()">Cancelar</button>
     <button class="btn btn-primary" onclick="confirmFixMovement('${movId}')">${hi('check-circle')} Vincular y regularizar</button>`
  );
}

function confirmFixMovement(movId) {
  const mv = state.movimientos.find(m => m.Mov_ID === movId);
  const cod = $("#fix_mv_cod").value;
  if (!mv || !cod) return;
  mv.Codigo = cod;
  mv.Motivo = `Regularizado (CU13): trasladado con código ${cod} confirmado.`;
  saveState();
  closeModal();
  toast(`Movimiento ${movId} vinculado a ${cod}.`, "ok");
  render();
}

function fixDuplicateCode(cod) {
  const matches = state.inventario.filter(i => i.Codigo === cod);
  if (matches.length < 2) return;
  const newCod = nextCodigo();
  matches[1].Codigo = newCod;
  saveState();
  toast(`Código duplicado resuelto: "${matches[1].Elemento}" reasignado a ${newCod}.`, "ok");
  render();
}

function fixItemQuick(uid, kind) {
  const it = state.inventario.find(i => i._uid === uid);
  if (!it) return;
  if (kind === "qty") {
    it.Cantidad = 1;
    it.Valor_total_COP = it.Valor_unitario_COP || 180000;
  } else if (kind === "val") {
    const defaults = { Mobiliario: 1200000, Iluminación: 350000, Decoración: 180000, Textiles: 220000, "Plantas y materas": 190000 };
    it.Valor_unitario_COP = defaults[it.Categoria] || 200000;
    it.Valor_total_COP = (it.Cantidad || 1) * it.Valor_unitario_COP;
  } else if (kind === "date") {
    it.Fecha_compra = "2026-02-14";
  } else if (kind === "agr") {
    it.Agrupacion_ID = "AGR-B-AM2";
    it.Proyecto_ID = "PRY-B";
  } else if (kind === "proj") {
    const a = getAgr(it.Agrupacion_ID);
    if (a) it.Proyecto_ID = a.Proyecto_ID;
  }
  saveState();
  toast(`Error corregido en ${it.Codigo}.`, "ok");
  render();
}

function fixAllNames() {
  state.inventario.forEach(it => {
    it.Elemento = InventarioSDK.validators.normalizeName(it.Elemento);
  });
  saveState();
  toast("Todos los nombres fueron normalizados y corregidos.", "ok");
  render();
}

function fixAllSeededErrors() {
  const seen = new Set();
  state.inventario.forEach(it => {
    if (seen.has(it.Codigo)) it.Codigo = nextCodigo();
    seen.add(it.Codigo);
    if (!it.Cantidad || it.Cantidad <= 0) it.Cantidad = 1;
    if (!it.Valor_unitario_COP || it.Valor_unitario_COP <= 0) it.Valor_unitario_COP = 250000;
    it.Valor_total_COP = it.Cantidad * it.Valor_unitario_COP;
    if (it.Fecha_compra && it.Fecha_compra > TODAY_STR) it.Fecha_compra = "2026-02-14";
    if (!getAgr(it.Agrupacion_ID)) { it.Agrupacion_ID = "AGR-B-AM2"; it.Proyecto_ID = "PRY-B"; }
    const a = getAgr(it.Agrupacion_ID);
    if (a && a.Proyecto_ID !== it.Proyecto_ID) it.Proyecto_ID = a.Proyecto_ID;
    it.Elemento = InventarioSDK.validators.normalizeName(it.Elemento);
  });
  state.movimientos.forEach(m => {
    if (!m.Codigo) {
      const p = state.inventario.find(i => i.Proyecto_ID === "PRY-B" && i.Categoria === "Plantas y materas");
      m.Codigo = p ? p.Codigo : "EL-00178";
      m.Motivo = `Regularizado automáticamente con código ${m.Codigo}.`;
    }
  });
  saveState();
  toast("Todos los errores sembrados fueron depurados y validados.", "ok");
  render();
}

// ==========================================
// ACTA IMPORT & VERIFICACION RESOLVER
// ==========================================
function importCleanActa() {
  const res = analyzeActa();
  const dest = ui.actaTargetAgr;
  const agr = getAgr(dest);
  if (!agr) return;
  if (dest === "AGR-A-AM1") {
    toast(`Validación lista: ${res.finalList.length} elementos limpios del Acta A verificados contra AGR-A-AM1. Selecciona AGR-D-AM1 o AGR-D-AM2 si deseas clonar una dotación nueva.`, "ok");
    return;
  }
  let added = 0;
  res.finalList.slice(0, 15).forEach(x => {
    const cod = nextCodigo();
    state.inventario.unshift({
      _uid: "ROW-" + Date.now() + "-" + added,
      Codigo: cod,
      Proyecto_ID: agr.Proyecto_ID,
      Agrupacion_ID: dest,
      Espacio: x.espacio,
      Elemento: x.elemento,
      Categoria: "Mobiliario",
      Cantidad: x.cantidad,
      Estado_fisico: x.estadoFisico === "N/A" ? null : x.estadoFisico,
      Estado_gestion: x.estadoGestion,
      Valor_unitario_COP: 350000,
      Valor_total_COP: 350000 * x.cantidad,
      Fecha_compra: TODAY_STR,
      Proveedor: "Carga masiva acta",
      Reparaciones: x.reparaciones,
      Foto_URL: null,
      Observaciones: x.observaciones || "Importado vía Carga Asistida (CU04)"
    });
    added++;
  });
  saveState();
  toast(`Se importaron ${added} elementos limpios de muestra a ${dest}.`, "ok");
  render();
}

function resolveVerItem(vid, mode) {
  const v = state.verificacion.find(x => x._vid === vid);
  if (!v) return;
  if (mode === "bodega") {
    const it = state.inventario.find(i => i.Codigo === v.Codigo);
    if (it) {
      it.Agrupacion_ID = "AGR-BOD";
      it.Proyecto_ID = "BOD";
      it.Estado_gestion = "En bodega";
      addMovimiento({ codigo: it.Codigo, tipo: "Envío a bodega", origen: "AGR-C-AM1", destino: "AGR-BOD", motivo: "Regularización por verificación física (CU14)", notificado: ["RESP-06"] });
    }
  } else if (mode === "create") {
    const cod = nextCodigo();
    state.inventario.unshift({
      _uid: "ROW-" + Date.now(),
      Codigo: cod,
      Proyecto_ID: "PRY-C",
      Agrupacion_ID: "AGR-C-AM1",
      Espacio: v.Espacio,
      Elemento: v.Elemento,
      Categoria: "Decoración",
      Cantidad: v.Cantidad_encontrada || 1,
      Estado_fisico: v.Estado_encontrado || "Bueno",
      Estado_gestion: "Asignado",
      Valor_unitario_COP: 280000,
      Valor_total_COP: 280000 * (v.Cantidad_encontrada || 1),
      Fecha_compra: TODAY_STR,
      Proveedor: "Alta por conteo físico",
      Reparaciones: 0,
      Foto_URL: null,
      Observaciones: "Incorporado tras verificación física AGR-C-AM1 (CU14)"
    });
    v.Codigo = cod;
  } else if (mode === "rename") {
    const it = state.inventario.find(i => i.Codigo === v.Codigo);
    if (it) it.Elemento = v.Elemento;
  }
  v._resuelto = true;
  v.Diferencia = 0;
  v.Cantidad_registrada = v.Cantidad_encontrada;
  v.Observacion = "Conciliado en plataforma";
  saveState();
  toast(`Novedad de ${v.Elemento} conciliada.`, "ok");
  render();
}

function resolveAllVerificacion() {
  state.verificacion.forEach(v => {
    const isDiff = !v._resuelto && (Number(v.Diferencia) !== 0 || v.Codigo === "SIN CÓDIGO" || v.Observacion);
    if (!isDiff) return;
    if (v.Codigo === "SIN CÓDIGO") resolveVerItem(v._vid, "create");
    else if (Number(v.Diferencia) < 0) resolveVerItem(v._vid, "bodega");
    else resolveVerItem(v._vid, "rename");
  });
}

// ==========================================
// NOTIFICATIONS & EXPORT (VIA INVENTARIOSDK)
// ==========================================
function openNotifModal() {
  const list = getRoleNotifications();
  list.forEach(n => n.leida = true);
  saveState();
  const p = getActiveRoleProfile();
  openModal(
    `Centro de Notificaciones · ${p.label}`,
    list.length ? list.slice(0, 25).map(n => `
      <div style="border-bottom:1px solid var(--border);padding:10px 0">
        <div style="display:flex;justify-content:space-between;gap:8px">
          <span class="pill ${n.tipo.includes('pérdida')||n.tipo==='Baja'?'p-coral':'p-amber'}">${esc(n.tipo)}</span>
          <span class="mono" style="font-size:11.5px;color:var(--muted)">${esc(n.fecha)} · Para: ${esc(n.destinatarios.join(", "))}</span>
        </div>
        <p style="font-size:13px;margin-top:5px">${esc(n.mensaje)}</p>
      </div>
    `).join("") : `<div class="empty-state">No hay notificaciones para este rol.</div>`,
    `<button class="btn btn-primary" onclick="closeModal()">Entendido</button>`
  );
}

function exportCSV(which) {
  let data = state.inventario;
  let cols = null;
  if (which === "movimientos") {
    data = state.movimientos;
  } else if (which === "solicitudes") {
    data = (state.solicitudes || []).map(s => ({
      Sol_ID: s.Sol_ID,
      Fecha: s.Fecha,
      Solicitante_ID: s.Solicitante_ID,
      Tipo: s.Tipo,
      Agrupacion_destino: s.Agrupacion_destino,
      Espacio_destino: s.Espacio_destino,
      Elemento: s.Elemento,
      Categoria: s.Categoria,
      Cantidad: s.Cantidad,
      Prioridad: s.Prioridad,
      Estado: s.Estado,
      Valor_estimado_COP: s.Valor_estimado_COP,
      Origen_sugerido: s.Origen_sugerido,
      Codigo_asignado: s.Codigo_asignado || "",
      Justificacion: s.Justificacion
    }));
  } else {
    data = getRoleScopedInventory();
  }
  if (!data.length) { toast("No hay registros para exportar en esta vista.", "err"); return; }
  const content = InventarioSDK.csv.stringify(data, cols);
  InventarioSDK.csv.download(`Inventario_Vivo_${which}_${ui.role}_${TODAY_STR}.csv`, content);
  toast(`Archivo CSV de ${which} descargado (${data.length} filas).`, "ok");
}

// Boot
render();
