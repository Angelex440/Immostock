// Módulo 2: Auditoría de calidad de datos, motor de reglas (4 caminos) y KPIs por rol

// ==========================================
// SEEDED ERROR AUDITOR (LIVE)
// ==========================================
function auditErrors() {
  const issues = [];
  const inv = state.inventario;
  const agrIds = new Set(state.agrupaciones.map(a => a.Agrupacion_ID));
  const agrProjMap = Object.fromEntries(state.agrupaciones.map(a => [a.Agrupacion_ID, a.Proyecto_ID]));

  // 1. Códigos duplicados
  const codeCount = {};
  inv.forEach(it => { codeCount[it.Codigo] = (codeCount[it.Codigo] || 0) + 1; });
  Object.entries(codeCount).forEach(([cod, cnt]) => {
    if (cnt > 1) {
      const rows = inv.filter(it => it.Codigo === cod);
      issues.push({
        id: "ERR-DUP-" + cod,
        tipo: "Código duplicado",
        severidad: "Alta",
        registro: cod,
        detalle: `Aparece ${cnt} veces: ${rows.map(r => `${r.Elemento} (${r.Agrupacion_ID})`).join(" vs. ")}`,
        prevencion: "Índice único en Codigo y autogeneración consecutiva al crear elementos.",
        fixAction: `fixDuplicateCode('${cod}')`,
        fixLabel: "Reasignar código al duplicado"
      });
    }
  });

  // 2. Cantidad <= 0
  inv.filter(it => !it.Cantidad || Number(it.Cantidad) <= 0).forEach(it => {
    issues.push({
      id: "ERR-QTY-" + it._uid,
      tipo: "Cantidad inválida (≤ 0)",
      severidad: "Alta",
      registro: it.Codigo,
      detalle: `${it.Elemento} en ${it.Agrupacion_ID} tiene Cantidad = ${it.Cantidad}`,
      prevencion: "Validación numérica estricta Cantidad ≥ 1 en formulario y carga CSV.",
      fixAction: `fixItemQuick('${it._uid}','qty')`,
      fixLabel: "Ajustar a 1"
    });
  });

  // 3. Valor unitario vacío o <= 0
  inv.filter(it => it.Valor_unitario_COP === null || it.Valor_unitario_COP === undefined || Number(it.Valor_unitario_COP) <= 0).forEach(it => {
    issues.push({
      id: "ERR-VAL-" + it._uid,
      tipo: "Sin valor de referencia",
      severidad: "Media",
      registro: it.Codigo,
      detalle: `${it.Elemento} (${it.Categoria}, ${it.Agrupacion_ID}) sin Valor_unitario_COP.`,
      prevencion: "Campo obligatorio Valor_unitario_COP > 0 o estimado desde Librería de Catálogo.",
      fixAction: `fixItemQuick('${it._uid}','val')`,
      fixLabel: "Asignar valor sugerido"
    });
  });

  // 4. Fecha futura
  inv.filter(it => it.Fecha_compra && it.Fecha_compra > TODAY_STR).forEach(it => {
    issues.push({
      id: "ERR-DATE-" + it._uid,
      tipo: "Fecha de compra futura",
      severidad: "Media",
      registro: it.Codigo,
      detalle: `${it.Elemento} tiene Fecha_compra = ${it.Fecha_compra} (posterior a hoy ${TODAY_STR}).`,
      prevencion: "Restricción max=hoy en selector de fecha e importador CSV.",
      fixAction: `fixItemQuick('${it._uid}','date')`,
      fixLabel: "Corregir a fecha válida"
    });
  });

  // 5. Agrupación inexistente
  inv.filter(it => !agrIds.has(it.Agrupacion_ID)).forEach(it => {
    issues.push({
      id: "ERR-AGR-" + it._uid,
      tipo: "Agrupación inexistente",
      severidad: "Alta",
      registro: it.Codigo,
      detalle: `${it.Elemento} apunta a "${it.Agrupacion_ID}", que no existe en Agrupaciones.`,
      prevencion: "Llave foránea estricta hacia tabla Agrupaciones mediante lista desplegable.",
      fixAction: `fixItemQuick('${it._uid}','agr')`,
      fixLabel: "Mover a AGR-B-AM2"
    });
  });

  // 6. Proyecto vs Agrupación inconsistente
  inv.filter(it => agrIds.has(it.Agrupacion_ID) && agrProjMap[it.Agrupacion_ID] !== it.Proyecto_ID).forEach(it => {
    issues.push({
      id: "ERR-PRJ-" + it._uid,
      tipo: "Proyecto ≠ Agrupación",
      severidad: "Alta",
      registro: it.Codigo,
      detalle: `${it.Elemento} tiene Proyecto_ID=${it.Proyecto_ID} pero Agrupacion_ID=${it.Agrupacion_ID} pertenece a ${agrProjMap[it.Agrupacion_ID]}.`,
      prevencion: "Proyecto_ID se deriva automáticamente de la Agrupación seleccionada.",
      fixAction: `fixItemQuick('${it._uid}','proj')`,
      fixLabel: `Alinear a ${agrProjMap[it.Agrupacion_ID]}`
    });
  });

  // 7. Movimientos sin código
  state.movimientos.filter(m => !m.Codigo).forEach(m => {
    issues.push({
      id: "ERR-MOV-" + m.Mov_ID,
      tipo: "Movimiento sin elemento",
      severidad: "Alta",
      registro: m.Mov_ID,
      detalle: `Traslado ${m.Origen} → ${m.Destino} sin Codigo ("${m.Motivo}").`,
      prevencion: "Todo movimiento exige seleccionar un elemento existente con su Codigo (CU13).",
      fixAction: `openFixMovementModal('${m.Mov_ID}')`,
      fixLabel: "Vincular elemento"
    });
  });

  // 8. Inconsistencias de nombres
  const normMap = {};
  inv.forEach(it => {
    const raw = String(it.Elemento || "");
    const key = raw.trim().toLowerCase();
    if (!normMap[key]) normMap[key] = new Set();
    normMap[key].add(raw);
  });
  const typoItems = inv.filter(it => {
    const raw = String(it.Elemento || "");
    return raw !== raw.trim() || raw === raw.toUpperCase() && raw.length > 4 || raw.toLowerCase().includes("guirnarla") || normMap[raw.trim().toLowerCase()].size > 1;
  });
  if (typoItems.length > 0) {
    issues.push({
      id: "ERR-NAMES",
      tipo: "Nombres sin estandarizar / typos",
      severidad: "Baja",
      registro: `${typoItems.length} filas`,
      detalle: `Ejemplos: "LAMPARA DE TECHO ", "canasta" vs "Canasta", "Guirnarla de madera".`,
      prevencion: "Normalización automática (InventarioSDK.validators.normalizeName) en formularios y CSV.",
      fixAction: `fixAllNames()`,
      fixLabel: "Normalizar todos los nombres"
    });
  }

  return issues;
}

// ==========================================
// 4 CAMINOS DECISION ENGINE
// ==========================================
function evaluateRoad(item) {
  const r = state.rules;
  const age = yearsOld(item.Fecha_compra);
  const val = Number(item.Valor_total_COP || (item.Valor_unitario_COP * item.Cantidad) || 0);
  const hasMontaje = state.agrupaciones.some(a => a.Estado === "En montaje");
  const isMaterialComercial = item.Categoria === "Material comercial";

  if (item.Estado_gestion === "De baja") {
    return { road: "Baja", badge: "p-coral", reason: "Ya figura dado de baja; debe permanecer fuera del valor activo." };
  }
  if (item.Estado_gestion === "Vendido en saldos") {
    return { road: "Vendido", badge: "p-gray", reason: "Ya fue vendido en saldos." };
  }
  if (item.Estado_fisico === "Dañado" && Number(item.Reparaciones || 0) >= r.maxReparacionesBaja) {
    return { road: "Baja", badge: "p-coral", reason: `Estado Dañado con ${item.Reparaciones} reparaciones (umbral ≥ ${r.maxReparacionesBaja}).` };
  }
  if (item.Estado_fisico === "Dañado" && val < r.minValorTraslado) {
    return { road: "Baja", badge: "p-coral", reason: `Dañado y valor (${fmtCOP(val)}) inferior al mínimo rentable de reparación (${fmtCOP(r.minValorTraslado)}).` };
  }
  if (isMaterialComercial && item.Proyecto_ID === "PRY-C") {
    return { road: "Baja", badge: "p-coral", reason: "Material comercial específico del Proyecto C (renders/maqueta/pendones): no reutilizable en otro proyecto." };
  }
  if (item.Estado_fisico === "Regular" || age >= r.maxAniosBodegaSaldos) {
    if (val >= 100000) {
      return { road: "Venta en saldos", badge: "p-amber", reason: `Desgaste (${item.Estado_fisico || 'N/A'}) o antigüedad (${age.toFixed(1)} años ≥ ${r.maxAniosBodegaSaldos}), aún conserva valor comercial.` };
    }
    return { road: "Baja", badge: "p-coral", reason: `Antigüedad alta (${age.toFixed(1)} años) y bajo valor residual (${fmtCOP(val)}).` };
  }
  if (item.Estado_fisico === "Bueno" && r.priorizarProyectoMontaje && hasMontaje && val >= r.minValorTraslado && item.Proyecto_ID !== "PRY-D") {
    return { road: "Traslado", badge: "p-green", reason: `Buen estado, valor relevante (${fmtCOP(val)}) y existe proyecto en montaje (Proyecto D).` };
  }
  return { road: "Bodega", badge: "p-blue", reason: `Buen estado y reutilizable (${age.toFixed(1)} años); almacenar en Bodega Central para próximos lanzamientos.` };
}

// ==========================================
// REUSE STOCK FINDER (FOR SOLICITUDES)
// ==========================================
function findReusableMatches(elementoQuery, categoria) {
  const q = InventarioSDK.utils.normalizeTextKey(elementoQuery);
  return state.inventario.filter(it => {
    const okLoc = it.Estado_gestion === "En bodega" || (it.Proyecto_ID === "PRY-C" && it.Estado_gestion === "Asignado");
    if (!okLoc || it.Estado_fisico !== "Bueno") return false;
    if (q) {
      const nameNorm = InventarioSDK.utils.normalizeTextKey(it.Elemento);
      if (nameNorm.includes(q) || q.includes(nameNorm)) return true;
    }
    if (!q && categoria && it.Categoria === categoria) return true;
    return false;
  });
}

// ==========================================
// METRICS & BADGES
// ==========================================
function calcMetrics(sourceItems) {
  const inv = sourceItems || getRoleScopedInventory();
  let valorActivo = 0, valorBruto = 0, valorBajas = 0, valorBodega = 0, valorSaldos = 0, valorDanado = 0;
  let unidades = 0, repTotal = 0, ageSum = 0, ageCnt = 0;
  let reuseCount = 0, bodegaOld = 0;
  const byProj = {}, byCat = {}, byEg = {}, byEf = {};

  inv.forEach(it => {
    const qty = Number(it.Cantidad || 0);
    const vt = Number(it.Valor_total_COP || (qty * Number(it.Valor_unitario_COP || 0)) || 0);
    valorBruto += vt;
    const isOut = it.Estado_gestion === "De baja" || it.Estado_gestion === "Vendido en saldos";
    if (!isOut) {
      valorActivo += vt;
      unidades += qty;
    } else if (it.Estado_gestion === "De baja") {
      valorBajas += vt;
    }
    if (it.Estado_gestion === "En bodega") valorBodega += vt;
    if (it.Estado_gestion === "En lista de saldos") valorSaldos += vt;
    if (it.Estado_fisico === "Dañado") valorDanado += vt;

    if ((it.Estado_gestion === "En bodega" || (it.Proyecto_ID === "PRY-C" && it.Estado_gestion === "Asignado")) && it.Estado_fisico === "Bueno") {
      reuseCount++;
    }
    if (it.Estado_gestion === "En bodega" && yearsOld(it.Fecha_compra) >= state.rules.maxAniosBodegaSaldos) {
      bodegaOld++;
    }
    repTotal += Number(it.Reparaciones || 0);
    if (it.Fecha_compra && it.Fecha_compra <= TODAY_STR) {
      ageSum += yearsOld(it.Fecha_compra);
      ageCnt++;
    }

    const p = it.Proyecto_ID || "SIN-PRY";
    if (!byProj[p]) byProj[p] = { count: 0, unidades: 0, valorActivo: 0, bajas: 0 };
    byProj[p].count++;
    if (!isOut) { byProj[p].unidades += qty; byProj[p].valorActivo += vt; }
    else { byProj[p].bajas += vt; }

    const c = it.Categoria || "Sin categoría";
    byCat[c] = (byCat[c] || 0) + (isOut ? 0 : vt);

    const eg = it.Estado_gestion || "Sin estado";
    byEg[eg] = (byEg[eg] || 0) + 1;

    const ef = it.Estado_fisico || "Pendiente (N/A)";
    byEf[ef] = (byEf[ef] || 0) + 1;
  });

  const verOk = state.verificacion.filter(v => v._resuelto || (Number(v.Diferencia) === 0 && v.Codigo !== "SIN CÓDIGO" && !v.Observacion)).length;
  const verPct = state.verificacion.length ? (verOk / state.verificacion.length) * 100 : 100;

  return {
    totalRows: inv.length,
    unidades,
    valorActivo,
    valorBruto,
    valorBajas,
    valorBodega,
    valorSaldos,
    valorDanado,
    reuseCount,
    bodegaOld,
    repTotal,
    avgAge: ageCnt ? ageSum / ageCnt : 0,
    byProj,
    byCat,
    byEg,
    byEf,
    verPct,
    verOk,
    verTotal: state.verificacion.length
  };
}

function updateBadges() {
  const scoped = getRoleScopedInventory();
  const m = calcMetrics(scoped);
  const errs = auditErrors();
  const cierreCount = state.inventario.filter(i => i.Proyecto_ID === "PRY-C" && i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos").length;
  const pendSol = (state.solicitudes || []).filter(s => s.Estado === "Pendiente" || s.Estado === "En revisión").length;
  const catCount = InventarioSDK.catalog.buildFromInventory(state.inventario, state.catalogoPersonalizado).length;

  $("#nb-inv").textContent = scoped.length;
  $("#nb-sol").textContent = pendSol;
  $("#nb-sol").className = "nav-badge " + (pendSol > 0 ? "danger" : "");
  $("#nb-cierre").textContent = cierreCount;
  $("#nb-mov").textContent = state.movimientos.length;
  $("#nb-lib").textContent = catCount;
  $("#nb-ver").textContent = Math.round(m.verPct) + "%";
  $("#nb-err").textContent = errs.length;
  $("#nb-err").className = "nav-badge " + (errs.length > 0 ? "danger" : "");

  const unread = getRoleNotifications().filter(n => !n.leida).length;
  $("#notifCount").textContent = unread;
  $("#notifCount").style.display = unread > 0 ? "grid" : "none";
}

function getRoleNotifications() {
  if (ui.role === "ADMIN") return state.notificaciones;
  const rId = activeRoleRespId();
  return state.notificaciones.filter(n => n.destinatarios.includes(rId) || n.destinatarios.includes("TODOS"));
}
