/**
 * InventarioSDK v2.0.0 — Librería modular para Gestión de Inventario Vivo (Conaltura)
 * 100% autocontenida y compatible con ejecución offline (file://) y servidores web.
 *
 * Módulos incluidos:
 *  - InventarioSDK.csv        : Parser RFC-4180 (auto-detección , / ;), serializador UTF-8 BOM y plantillas
 *  - InventarioSDK.validators : Normalización de nombres y validación estricta de registros e importaciones
 *  - InventarioSDK.rbac       : Control de acceso y filtrado de inventario/agrupaciones/solicitudes por rol
 *  - InventarioSDK.charts     : Gráficos vectoriales SVG interactivos (Dona y Barras) sin dependencias externas
 *  - InventarioSDK.qr         : Generador determinista de etiquetas QR discretas en SVG
 *  - InventarioSDK.catalog    : Motor de librería de catálogo estándar derivado del inventario maestro
 */
(function (global) {
  "use strict";

  const VERSION = "2.0.0";

  // ---------------------------------------------------------------------------
  // 1. UTILIDADES BÁSICAS
  // ---------------------------------------------------------------------------
  function escHtml(s) {
    if (s === null || s === undefined) return "";
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function fmtCOP(n) {
    if (n === null || n === undefined || isNaN(n)) return "—";
    return "$" + Math.round(Number(n)).toLocaleString("es-CO");
  }

  function normalizeTextKey(s) {
    return String(s || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  // ---------------------------------------------------------------------------
  // 2. MÓDULO CSV (RFC-4180 + AUTO-DELIMITADOR , / ; + PLANTILLA)
  // ---------------------------------------------------------------------------
  const csv = {
    detectDelimiter(text) {
      const firstLine = (String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/).find(l => l.trim()) || "");
      const commas = (firstLine.match(/,/g) || []).length;
      const semis = (firstLine.match(/;/g) || []).length;
      return semis > commas ? ";" : ",";
    },

    parse(text, forcedDelimiter) {
      const clean = String(text || "").replace(/^\uFEFF/, "").trim();
      if (!clean) return { headers: [], rows: [], delimiter: "," };
      const delim = forcedDelimiter || csv.detectDelimiter(clean);

      const matrix = [];
      let row = [];
      let field = "";
      let inQuotes = false;

      for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        const next = clean[i + 1];
        if (inQuotes) {
          if (ch === '"' && next === '"') {
            field += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            field += ch;
          }
        } else {
          if (ch === '"') {
            inQuotes = true;
          } else if (ch === delim) {
            row.push(field.trim());
            field = "";
          } else if (ch === "\r" && next === "\n") {
            row.push(field.trim());
            matrix.push(row);
            row = [];
            field = "";
            i++;
          } else if (ch === "\n" || ch === "\r") {
            row.push(field.trim());
            matrix.push(row);
            row = [];
            field = "";
          } else {
            field += ch;
          }
        }
      }
      if (field.length > 0 || row.length > 0) {
        row.push(field.trim());
        matrix.push(row);
      }

      const nonEmpty = matrix.filter(r => r.some(cell => String(cell).trim() !== ""));
      if (!nonEmpty.length) return { headers: [], rows: [], delimiter: delim };

      const headers = nonEmpty[0].map(h => h.replace(/^\uFEFF/, "").trim());
      const rows = nonEmpty.slice(1).map((cols, idx) => {
        const obj = { _csvLine: idx + 2 };
        headers.forEach((h, colIdx) => {
          obj[h] = cols[colIdx] !== undefined ? cols[colIdx].trim() : "";
        });
        return obj;
      });
      return { headers, rows, delimiter: delim };
    },

    stringify(rows, columns, delimiter) {
      const sep = delimiter || ",";
      if (!rows || !rows.length) return "";
      const cols = columns || Object.keys(rows[0]).filter(k => !k.startsWith("_") && k !== "Foto_URL");
      const lines = [cols.join(sep)];
      rows.forEach(r => {
        lines.push(cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(sep));
      });
      return "\uFEFF" + lines.join("\n");
    },

    download(filename, csvContent) {
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    },

    buildTemplateCSV() {
      const cols = [
        "Codigo", "Agrupacion_ID", "Espacio", "Elemento", "Categoria",
        "Cantidad", "Estado_fisico", "Estado_gestion", "Valor_unitario_COP",
        "Fecha_compra", "Proveedor", "Observaciones"
      ];
      const samples = [
        {
          Codigo: "",
          Agrupacion_ID: "AGR-D-SV",
          Espacio: "SALA DE ESPERA",
          Elemento: "Poltrona tapizada bouclé crema",
          Categoria: "Mobiliario",
          Cantidad: 2,
          Estado_fisico: "Bueno",
          Estado_gestion: "Asignado",
          Valor_unitario_COP: 1450000,
          Fecha_compra: "2026-11-18",
          Proveedor: "Proveedor Mobiliario 01",
          Observaciones: "Dotación inicial sala de ventas Proyecto D"
        },
        {
          Codigo: "",
          Agrupacion_ID: "AGR-D-AM1",
          Espacio: "COMEDOR",
          Elemento: "Lámpara colgante latón",
          Categoria: "Iluminación",
          Cantidad: 2,
          Estado_fisico: "Bueno",
          Estado_gestion: "Pendiente de llegada",
          Valor_unitario_COP: 480000,
          Fecha_compra: "2026-11-19",
          Proveedor: "Proveedor Iluminación 07",
          Observaciones: "Entrega programada próxima semana"
        },
        {
          Codigo: "",
          Agrupacion_ID: "AGR-D-AM1",
          Espacio: "SALA",
          Elemento: "Cuadro abstracto gran formato",
          Categoria: "Decoración",
          Cantidad: 3,
          Estado_fisico: "Bueno",
          Estado_gestion: "Asignado",
          Valor_unitario_COP: 320000,
          Fecha_compra: "2026-11-20",
          Proveedor: "Proveedor Arte 06",
          Observaciones: "Montaje apartamento modelo tipología 1"
        },
        {
          Codigo: "",
          Agrupacion_ID: "AGR-BOD",
          Espacio: "ESTANTERÍA A1",
          Elemento: "Set de cojines lino natural",
          Categoria: "Textiles",
          Cantidad: 6,
          Estado_fisico: "Bueno",
          Estado_gestion: "En bodega",
          Valor_unitario_COP: 95000,
          Fecha_compra: "2026-11-15",
          Proveedor: "Proveedor Textiles 03",
          Observaciones: "Stock de reposición rápida"
        }
      ];
      return csv.stringify(samples, cols, ",");
    }
  };

  // ---------------------------------------------------------------------------
  // 3. MÓDULO DE VALIDACIÓN Y NORMALIZACIÓN
  // ---------------------------------------------------------------------------
  const validators = {
    normalizeName(raw) {
      let s = String(raw || "").trim().replace(/\s+/g, " ");
      s = s.replace(/guirnarla/ig, "Guirnalda");
      if (!s) return "";
      return s.charAt(0).toUpperCase() + s.slice(1);
    },

    parseNumber(raw) {
      if (raw === null || raw === undefined || raw === "") return NaN;
      const cleaned = String(raw).replace(/[$COP\s]/gi, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
      return Number(cleaned);
    },

    pickField(row, aliases) {
      const keys = Object.keys(row || {});
      for (const alias of aliases) {
        const target = normalizeTextKey(alias);
        const found = keys.find(k => normalizeTextKey(k) === target);
        if (found !== undefined && row[found] !== "") return row[found];
      }
      return "";
    },

    validateCSVRow(row, ctx) {
      const errors = [];
      const warnings = [];
      const agrMap = new Map((ctx.agrupaciones || []).map(a => [String(a.Agrupacion_ID).toUpperCase(), a]));
      const catList = ctx.categorias || [];
      const efList = ctx.estadosFisicos || ["Bueno", "Regular", "Dañado", "N/A"];
      const egList = ctx.estadosGestion || ["Asignado", "En bodega", "Pendiente de llegada", "En tránsito", "En reparación", "En lista de saldos", "De baja"];
      const todayStr = ctx.todayStr || "2026-11-21";

      const rawCod = validators.pickField(row, ["Codigo", "Código", "ID", "Cod"]).toUpperCase();
      let cod = rawCod;
      if (!cod) {
        cod = ctx.nextCodeFn();
        warnings.push(`Código autogenerado: ${cod}`);
      } else if (ctx.existingCodes && ctx.existingCodes.has(cod)) {
        const oldCod = cod;
        cod = ctx.nextCodeFn();
        warnings.push(`Código ${oldCod} duplicado → reasignado a ${cod}`);
      }
      if (ctx.existingCodes) ctx.existingCodes.add(cod);

      const rawElem = validators.pickField(row, ["Elemento", "Nombre", "Descripcion", "Descripción", "Item"]);
      const elemento = validators.normalizeName(rawElem);
      if (!elemento) errors.push("Falta el nombre del elemento.");

      let rawAgr = validators.pickField(row, ["Agrupacion_ID", "Agrupacion", "Agrupación", "Ubicacion_ID"]).toUpperCase();
      if (!rawAgr && ctx.fallbackAgr) {
        rawAgr = ctx.fallbackAgr.toUpperCase();
        warnings.push(`Agrupación asignada por defecto: ${rawAgr}`);
      }
      const agrObj = agrMap.get(rawAgr);
      if (!agrObj) errors.push(`Agrupación "${rawAgr || '(vacía)'}" no existe en el sistema.`);

      const espacio = (validators.pickField(row, ["Espacio", "Zona", "Estanteria", "Estantería", "Ambiente"]) || "GENERAL").toUpperCase();

      const rawCat = validators.pickField(row, ["Categoria", "Categoría", "Familia"]);
      let categoria = catList.find(c => normalizeTextKey(c) === normalizeTextKey(rawCat));
      if (!categoria) {
        categoria = "Mobiliario";
        warnings.push(`Categoría "${rawCat || 'vacía'}" ajustada a Mobiliario.`);
      }

      const cant = parseInt(validators.parseNumber(validators.pickField(row, ["Cantidad", "Cant", "Cant."])), 10);
      if (isNaN(cant) || cant < 1) errors.push(`Cantidad inválida (${cant || 0}); debe ser ≥ 1.`);

      const valUnit = validators.parseNumber(validators.pickField(row, ["Valor_unitario_COP", "Valor_unitario", "Valor", "Precio", "Costo"]));
      if (isNaN(valUnit) || valUnit <= 0) errors.push("Valor_unitario_COP vacío o ≤ 0.");

      const rawEf = validators.pickField(row, ["Estado_fisico", "Estado físico", "Condicion", "Condición"]);
      let estadoFisico = efList.find(e => normalizeTextKey(e) === normalizeTextKey(rawEf)) || "Bueno";

      const rawEg = validators.pickField(row, ["Estado_gestion", "Estado gestión", "Situacion", "Situación"]);
      let defaultEg = agrObj && agrObj.Proyecto_ID === "BOD" ? "En bodega" : "Asignado";
      let estadoGestion = egList.find(e => normalizeTextKey(e) === normalizeTextKey(rawEg)) || defaultEg;
      if (estadoGestion === "Pendiente de llegada") estadoFisico = null;

      let fechaCompra = validators.pickField(row, ["Fecha_compra", "Fecha compra", "Fecha"]) || todayStr;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaCompra)) {
        warnings.push(`Fecha "${fechaCompra}" normalizada a ${todayStr}.`);
        fechaCompra = todayStr;
      } else if (fechaCompra > todayStr) {
        errors.push(`Fecha de compra futura (${fechaCompra} > ${todayStr}).`);
      }

      const proveedor = validators.pickField(row, ["Proveedor", "Marca", "Origen"]) || "Importación CSV";
      const obs = validators.pickField(row, ["Observaciones", "Notas", "Comentario"]) || "Importado mediante CSV";

      return {
        line: row._csvLine || 0,
        valid: errors.length === 0,
        errors,
        warnings,
        normalized: {
          Codigo: cod,
          Proyecto_ID: agrObj ? agrObj.Proyecto_ID : "",
          Agrupacion_ID: agrObj ? agrObj.Agrupacion_ID : rawAgr,
          Espacio: espacio,
          Elemento: elemento,
          Categoria: categoria,
          Cantidad: isNaN(cant) ? 0 : cant,
          Estado_fisico: estadoFisico === "N/A" ? null : estadoFisico,
          Estado_gestion: estadoGestion,
          Valor_unitario_COP: isNaN(valUnit) ? 0 : Math.round(valUnit),
          Valor_total_COP: (!isNaN(cant) && !isNaN(valUnit)) ? Math.round(cant * valUnit) : 0,
          Fecha_compra: fechaCompra,
          Proveedor: proveedor,
          Reparaciones: 0,
          Foto_URL: null,
          Observaciones: obs
        }
      };
    }
  };

  // ---------------------------------------------------------------------------
  // 4. MÓDULO RBAC (CONTROL DE ROLES E INVENTARIO CORRESPONDIENTE)
  // ---------------------------------------------------------------------------
  const ROLE_PROFILES = {
    "ADMIN": {
      key: "ADMIN",
      respId: "RESP-06",
      area: "Dirección / Demo Completa",
      label: "Todos los roles (Vista completa)",
      agrs: null,
      strictScope: false,
      canConsultGlobal: true,
      canApproveRequests: true,
      canImportCSV: true,
      canManageSaldos: true,
      description: "Acceso total a los 5 proyectos, 10 agrupaciones, bodega, aprobaciones e importación."
    },
    "RESP-01": {
      key: "RESP-01",
      respId: "RESP-01",
      area: "Responsable del espacio",
      label: "Responsable Proyecto A (RESP-01 · AGR-A-AM1)",
      agrs: ["AGR-A-AM1"],
      strictScope: true,
      canConsultGlobal: false,
      canApproveRequests: false,
      canImportCSV: true,
      canManageSaldos: false,
      description: "Visualiza y gestiona únicamente el Apartamento Modelo del Proyecto A (AGR-A-AM1)."
    },
    "RESP-02": {
      key: "RESP-02",
      respId: "RESP-02",
      area: "Responsable del espacio",
      label: "Responsable Proyecto B Líder (RESP-02 · SV y AM1)",
      agrs: ["AGR-B-SV", "AGR-B-AM1"],
      strictScope: true,
      canConsultGlobal: false,
      canApproveRequests: false,
      canImportCSV: true,
      canManageSaldos: false,
      description: "Visualiza y gestiona únicamente la Sala de Ventas y Apto Modelo 1 del Proyecto B."
    },
    "RESP-03": {
      key: "RESP-03",
      respId: "RESP-03",
      area: "Responsable del espacio",
      label: "Responsable Proyecto B Tipología 2 (RESP-03 · AGR-B-AM2)",
      agrs: ["AGR-B-AM2"],
      strictScope: true,
      canConsultGlobal: false,
      canApproveRequests: false,
      canImportCSV: true,
      canManageSaldos: false,
      description: "Visualiza y gestiona únicamente el Apartamento Modelo Tipología 2 del Proyecto B."
    },
    "RESP-04": {
      key: "RESP-04",
      respId: "RESP-04",
      area: "Responsable del espacio",
      label: "Responsable Proyecto C en Cierre (RESP-04 · SV y AM1)",
      agrs: ["AGR-C-SV", "AGR-C-AM1"],
      strictScope: true,
      canConsultGlobal: false,
      canApproveRequests: false,
      canImportCSV: false,
      canManageSaldos: false,
      description: "Visualiza únicamente el inventario en cierre del Proyecto C (AGR-C-SV y AGR-C-AM1)."
    },
    "RESP-05": {
      key: "RESP-05",
      respId: "RESP-05",
      area: "Responsable del espacio",
      label: "Responsable Proyecto D en Montaje (RESP-05 · SV y AM1/AM2)",
      agrs: ["AGR-D-SV", "AGR-D-AM1", "AGR-D-AM2"],
      strictScope: true,
      canConsultGlobal: false,
      canApproveRequests: false,
      canImportCSV: true,
      canManageSaldos: false,
      description: "Visualiza únicamente los espacios en lanzamiento/montaje del Proyecto D."
    },
    "RESP-06": {
      key: "RESP-06",
      respId: "RESP-06",
      area: "Administración de bodega",
      label: "Administración de bodega (RESP-06 · AGR-BOD + Tránsito)",
      agrs: ["AGR-BOD"],
      strictScope: true,
      canConsultGlobal: true,
      canApproveRequests: true,
      canImportCSV: true,
      canManageSaldos: true,
      description: "Muestra Bodega Central (AGR-BOD), elementos En tránsito y elementos En cierre disponibles."
    },
    "RESP-07": {
      key: "RESP-07",
      respId: "RESP-07",
      area: "Compras",
      label: "Compras (RESP-07 · Reutilizable, Pendientes y Reparación)",
      agrs: null,
      strictScope: false,
      canConsultGlobal: true,
      canApproveRequests: true,
      canImportCSV: true,
      canManageSaldos: false,
      description: "Foco operativo en stock reutilizable (Bodega + PRY-C), Pendientes de llegada y En reparación."
    },
    "RESP-08": {
      key: "RESP-08",
      respId: "RESP-08",
      area: "Área comercial",
      label: "Área comercial (RESP-08 · Espacios de exhibición activos)",
      agrs: null,
      strictScope: false,
      canConsultGlobal: true,
      canApproveRequests: true,
      canImportCSV: false,
      canManageSaldos: false,
      description: "Muestra las salas de ventas y apartamentos modelo activos y en montaje (PRY-A, B, C, D)."
    },
    "RESP-09": {
      key: "RESP-09",
      respId: "RESP-09",
      area: "Administración y finanzas",
      label: "Administración y finanzas (RESP-09 · Saldos, Bajas y Valoración)",
      agrs: null,
      strictScope: false,
      canConsultGlobal: true,
      canApproveRequests: true,
      canImportCSV: false,
      canManageSaldos: true,
      description: "Enfoque en control patrimonial: lista de saldos, ventas, bajas y valoración global."
    }
  };

  const rbac = {
    profiles: ROLE_PROFILES,

    getProfile(roleKey) {
      return ROLE_PROFILES[roleKey] || ROLE_PROFILES["ADMIN"];
    },

    filterInventory(items, roleKey, showGlobalConsult) {
      const p = rbac.getProfile(roleKey);
      if (p.key === "ADMIN") return items;
      if (showGlobalConsult && p.canConsultGlobal) return items;

      if (p.key === "RESP-06") {
        // Bodega + En tránsito + En lista de saldos + Vendidos en saldos
        return items.filter(it =>
          it.Agrupacion_ID === "AGR-BOD" ||
          it.Proyecto_ID === "BOD" ||
          it.Estado_gestion === "En tránsito" ||
          it.Estado_gestion === "En lista de saldos"
        );
      }
      if (p.key === "RESP-07") {
        // Compras: reutilizable en bodega / cierre + pendientes de llegada + en reparación
        return items.filter(it =>
          it.Estado_gestion === "En bodega" ||
          it.Estado_gestion === "Pendiente de llegada" ||
          it.Estado_gestion === "En reparación" ||
          it.Proyecto_ID === "PRY-C" ||
          it.Proyecto_ID === "PRY-D"
        );
      }
      if (p.key === "RESP-08") {
        // Comercial: espacios de exhibición (excluye bodega)
        return items.filter(it => it.Proyecto_ID !== "BOD");
      }
      if (p.key === "RESP-09") {
        // Finanzas: saldos, bajas, vendidos, dañados y bodega
        return items.filter(it =>
          it.Estado_gestion === "En lista de saldos" ||
          it.Estado_gestion === "Vendido en saldos" ||
          it.Estado_gestion === "De baja" ||
          it.Estado_fisico === "Dañado" ||
          it.Proyecto_ID === "BOD"
        );
      }
      if (Array.isArray(p.agrs)) {
        return items.filter(it => p.agrs.includes(it.Agrupacion_ID));
      }
      return items;
    },

    filterAgrupaciones(agrupaciones, roleKey, showGlobalConsult) {
      const p = rbac.getProfile(roleKey);
      if (p.key === "ADMIN" || (showGlobalConsult && p.canConsultGlobal)) return agrupaciones;
      if (p.key === "RESP-08") return agrupaciones.filter(a => a.Proyecto_ID !== "BOD");
      if (p.key === "RESP-07" || p.key === "RESP-09") return agrupaciones;
      if (Array.isArray(p.agrs)) return agrupaciones.filter(a => p.agrs.includes(a.Agrupacion_ID));
      return agrupaciones;
    },

    filterSolicitudes(solicitudes, roleKey, onlyMine) {
      const p = rbac.getProfile(roleKey);
      if (p.key === "ADMIN" || !onlyMine) return solicitudes;
      if (Array.isArray(p.agrs) && p.key !== "RESP-06") {
        return solicitudes.filter(s => s.Solicitante_ID === p.respId || p.agrs.includes(s.Agrupacion_destino));
      }
      if (p.key === "RESP-06") {
        return solicitudes.filter(s => s.Tipo === "Traslado interno" || s.Tipo === "Dotación nuevo espacio" || s.Origen_sugerido === "Bodega / Reutilización");
      }
      if (p.key === "RESP-07") {
        return solicitudes.filter(s => s.Tipo === "Solicitud de compra" || s.Tipo === "Reposición por daño/pérdida" || s.Estado === "Pendiente" || s.Estado === "Aprobada");
      }
      return solicitudes;
    }
  };

  // ---------------------------------------------------------------------------
  // 5. MÓDULO DE GRÁFICOS VECTORIALES SVG (ZERO-DEPENDENCY)
  // ---------------------------------------------------------------------------
  const charts = {
    palette: ["#006838", "#1b8a4b", "#4ba83b", "#8dc63f", "#2D6A73", "#C58A32", "#C25546", "#004d29"],

    renderDonutSVG(segments, opts) {
      const size = (opts && opts.size) || 170;
      const stroke = (opts && opts.stroke) || 24;
      const centerLabel = (opts && opts.centerLabel) || "Total";
      const total = segments.reduce((s, x) => s + Number(x.value || 0), 0);
      const centerValue = (opts && opts.centerValue !== undefined) ? opts.centerValue : total;

      const r = (size - stroke) / 2;
      const c = 2 * Math.PI * r;
      let offset = 0;

      const circles = total > 0 ? segments.map((seg, idx) => {
        const val = Number(seg.value || 0);
        if (val <= 0) return "";
        const frac = val / total;
        const dash = frac * c;
        const color = seg.color || charts.palette[idx % charts.palette.length];
        const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash.toFixed(2)} ${(c - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${escHtml(seg.label)}: ${val} (${(frac * 100).toFixed(1)}%)</title></circle>`;
        offset += dash;
        return el;
      }).join("") : `<circle cx="${size / 2}" cy="${size / 2}" r="${r.toFixed(2)}" fill="none" stroke="#DAE7DF" stroke-width="${stroke}"/>`;

      const legend = segments.map((seg, idx) => {
        const val = Number(seg.value || 0);
        const pct = total > 0 ? ((val / total) * 100).toFixed(1) : "0.0";
        const color = seg.color || charts.palette[idx % charts.palette.length];
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;padding:4px 0;color:var(--ink-2)">
          <span style="display:flex;align-items:center;gap:4px"><span class="dot" style="background:${color}"></span>${escHtml(seg.label)}</span>
          <span class="mono" style="color:var(--ink);font-weight:500">${seg.displayValue || val} <span style="color:var(--muted);font-weight:400">(${pct}%)</span></span>
        </div>`;
      }).join("");

      return `<div style="display:flex;align-items:center;gap:22px;flex-wrap:wrap">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex:none">
          ${circles}
          <text x="50%" y="47%" text-anchor="middle" font-size="18" font-weight="600" fill="#162920">${escHtml(centerValue)}</text>
          <text x="50%" y="61%" text-anchor="middle" font-size="11.5" font-weight="500" fill="#526B5E">${escHtml(centerLabel)}</text>
        </svg>
        <div style="flex:1 1 180px;min-width:170px">${legend}</div>
      </div>`;
    }
  };

  // ---------------------------------------------------------------------------
  // 6. MÓDULO QR SVG DETERMINISTA
  // ---------------------------------------------------------------------------
  const qr = {
    generateSVG(text, px) {
      const dim = px || 72;
      let hash = 0;
      const str = String(text || "EL-00000");
      for (let i = 0; i < str.length; i++) hash = ((hash << 5) - hash) + str.charCodeAt(i);
      const size = 9;
      let rects = "";
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
          const bit = corner
            ? ((x === 1 && y === 1) || (x === 7 && y === 1) || (x === 1 && y === 7) ? 0 : 1)
            : (((hash >> ((x * size + y) % 24)) ^ (x * 7 + y * 13)) & 1);
          if (bit) rects += `<rect x="${x * 7 + 4}" y="${y * 7 + 4}" width="6" height="6" rx="1" fill="#004d29"/>`;
        }
      }
      return `<svg width="${dim}" height="${dim}" viewBox="0 0 72 72" style="background:#FFFFFF;border-radius:8px;border:1px solid #DAE7DF;flex:none">${rects}</svg>`;
    }
  };

  // ---------------------------------------------------------------------------
  // 7. MÓDULO CATÁLOGO / LIBRERÍA DE ELEMENTOS ESTÁNDAR
  // ---------------------------------------------------------------------------
  const catalog = {
    buildFromInventory(inventory, customItems) {
      const map = new Map();
      (inventory || []).forEach(it => {
        const name = validators.normalizeName(it.Elemento);
        if (!name) return;
        const key = `${normalizeTextKey(name)}||${normalizeTextKey(it.Categoria)}`;
        if (!map.has(key)) {
          map.set(key, {
            id: "CAT-" + String(map.size + 1).padStart(3, "0"),
            elemento: name,
            categoria: it.Categoria || "Mobiliario",
            espacioTipico: it.Espacio || "GENERAL",
            valores: [],
            proveedores: {},
            usos: 0,
            disponibleReuso: 0,
            esPersonalizado: false
          });
        }
        const entry = map.get(key);
        entry.usos += Number(it.Cantidad || 1);
        if (it.Valor_unitario_COP && Number(it.Valor_unitario_COP) > 0) {
          entry.valores.push(Number(it.Valor_unitario_COP));
        }
        if (it.Proveedor) {
          entry.proveedores[it.Proveedor] = (entry.proveedores[it.Proveedor] || 0) + 1;
        }
        if ((it.Estado_gestion === "En bodega" || (it.Proyecto_ID === "PRY-C" && it.Estado_gestion === "Asignado")) && it.Estado_fisico === "Bueno") {
          entry.disponibleReuso += Number(it.Cantidad || 1);
        }
      });

      const list = [...map.values()].map(e => {
        const avg = e.valores.length ? Math.round(e.valores.reduce((a, b) => a + b, 0) / e.valores.length) : 250000;
        const min = e.valores.length ? Math.min(...e.valores) : avg;
        const max = e.valores.length ? Math.max(...e.valores) : avg;
        const topProv = Object.entries(e.proveedores).sort((a, b) => b[1] - a[1])[0];
        return {
          id: e.id,
          elemento: e.elemento,
          categoria: e.categoria,
          espacioTipico: e.espacioTipico,
          valorPromedio: avg,
          valorMin: min,
          valorMax: max,
          proveedorSugerido: topProv ? topProv[0] : "Proveedor Mobiliario 01",
          usos: e.usos,
          disponibleReuso: e.disponibleReuso,
          esPersonalizado: false
        };
      });

      (customItems || []).forEach(c => {
        list.unshift({
          ...c,
          esPersonalizado: true
        });
      });

      return list.sort((a, b) => (b.esPersonalizado ? 1 : 0) - (a.esPersonalizado ? 1 : 0) || b.usos - a.usos);
    }
  };

  // ---------------------------------------------------------------------------
  // 8. MÓDULO DE ÍCONOS HEROICONS V2 OUTLINE (ESTILO UNIFORME SIDEBAR)
  // ---------------------------------------------------------------------------
  const ICON_PATHS = {
    "adjustments-horizontal": "M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75",
    "arrow-down-tray": "M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3",
    "arrow-left": "M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18",
    "arrow-path": "M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99",
    "arrow-right": "M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3",
    "arrow-up-tray": "M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5",
    "banknotes": "M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3 0h.008v.008H18V10.5Zm-12 0h.008v.008H6V10.5Z",
    "beaker": "M9.75 3.104v5.714a2.25 2.25 0 0 1-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 0 1 4.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0 1 12 15a9.065 9.065 0 0 0-6.23-.693L5 14.5m14.8.8 1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0 1 12 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5",
    "bell": "M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0",
    "bolt": "m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z",
    "book-open": "M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25",
    "building-storefront": "M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z",
    "camera": "M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316ZM16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z",
    "check": "m4.5 12.75 6 6 9-13.5",
    "check-circle": "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    "clipboard-document-check": "M11.35 3.836c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m8.9-4.414c.376.023.75.05 1.124.08 1.131.094 1.976 1.057 1.976 2.192V16.5A2.25 2.25 0 0 1 18 18.75h-2.25m-7.5-10.5H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V18.75m-7.5-10.5h6.375c.621 0 1.125.504 1.125 1.125v9.375m-8.25-3 1.5 1.5 3-3.75",
    "clipboard-document-list": "M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z",
    "clock": "M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    "cog-6-tooth": "M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    "cube": "m21 7.5-9-5.25L3 7.5m18 0-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
    "document-arrow-down": "M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m.75 12 3 3m0 0 3-3m-3 3v-6m-1.5-9H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z",
    "document-check": "M10.125 2.25h-4.5c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125v-9M10.125 2.25h.375a9 9 0 0 1 9 9v.375M10.125 2.25A3.375 3.375 0 0 1 13.5 5.625v1.5c0 .621.504 1.125 1.125 1.125h1.5a3.375 3.375 0 0 1 3.375 3.375M9 15l2.25 2.25L15 12",
    "document-text": "M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z",
    "exclamation-circle": "M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z",
    "exclamation-triangle": "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z",
    "eye": "M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    "folder-open": "M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 0 0-1.883 2.542l.857 6a2.25 2.25 0 0 0 2.227 1.932H19.05a2.25 2.25 0 0 0 2.227-1.932l.857-6a2.25 2.25 0 0 0-1.883-2.542m-16.5 0V6A2.25 2.25 0 0 1 6 3.75h3.879a1.5 1.5 0 0 1 1.06.44l2.122 2.12a1.5 1.5 0 0 0 1.06.44H18A2.25 2.25 0 0 1 20.25 9v.776",
    "globe-alt": "M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 0 1 3 12c0-1.605.42-3.113 1.157-4.418",
    "inbox-arrow-down": "M9 3.75H6.912a2.25 2.25 0 0 0-2.15 1.588L2.35 13.177a2.25 2.25 0 0 0-.1.661V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 0 0-2.15-1.588H15M2.25 13.5h3.86a2.25 2.25 0 0 1 2.012 1.244l.256.512a2.25 2.25 0 0 0 2.013 1.244h3.218a2.25 2.25 0 0 0 2.013-1.244l.256-.512a2.25 2.25 0 0 1 2.013-1.244h3.859M12 3v8.25m0 0-3-3m3 3 3-3",
    "information-circle": "m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z",
    "light-bulb": "M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18",
    "magnifying-glass": "m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z",
    "no-symbol": "M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636",
    "paper-airplane": "M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5",
    "pencil-square": "m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10",
    "puzzle-piece": "M14.25 6.087c0-.355.186-.676.401-.959.221-.29.349-.634.349-1.003 0-1.036-1.007-1.875-2.25-1.875s-2.25.84-2.25 1.875c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 0 1-.657.643 48.39 48.39 0 0 1-4.163-.3c.186 1.613.293 3.25.315 4.907a.656.656 0 0 1-.658.663v0c-.355 0-.676-.186-.959-.401a1.647 1.647 0 0 0-1.003-.349c-1.036 0-1.875 1.007-1.875 2.25s.84 2.25 1.875 2.25c.369 0 .713-.128 1.003-.349.283-.215.604-.401.959-.401v0c.31 0 .555.26.532.57a48.039 48.039 0 0 1-.642 5.056c1.518.19 3.058.309 4.616.354a.64.64 0 0 0 .657-.643v0c0-.355-.186-.676-.401-.959a1.647 1.647 0 0 1-.349-1.003c0-1.035 1.008-1.875 2.25-1.875 1.243 0 2.25.84 2.25 1.875 0 .369-.128.713-.349 1.003-.215.283-.4.604-.4.959v0c0 .333.277.599.61.58a48.1 48.1 0 0 0 5.427-.63 48.05 48.05 0 0 0 .582-4.717.532.532 0 0 0-.533-.57v0c-.355 0-.676.186-.959.401-.29.221-.634.349-1.003.349-1.035 0-1.875-1.007-1.875-2.25s.84-2.25 1.875-2.25c.37 0 .713.128 1.003.349.283.215.604.401.96.401v0a.656.656 0 0 0 .658-.663 48.422 48.422 0 0 0-.37-5.36c-1.886.342-3.81.574-5.766.689a.578.578 0 0 1-.61-.58v0Z",
    "shield-check": "M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z",
    "shopping-cart": "M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z",
    "sparkles": "M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456ZM16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z",
    "tag": "M9.568 3H5.25A2.25 2.25 0 0 0 3 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 0 0 5.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 0 0 9.568 3Z M6 6h.008v.008H6V6Z",
    "trash": "m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0",
    "truck": "M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12",
    "user-circle": "M17.982 18.725A7.488 7.488 0 0 0 12 15.75a7.488 7.488 0 0 0-5.982 2.975m11.963 0a9 9 0 1 0-11.963 0m11.963 0A8.966 8.966 0 0 1 12 21a8.966 8.966 0 0 1-5.982-2.275M15 9.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    "viewfinder-circle": "M7.5 3.75H6A2.25 2.25 0 0 0 3.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0 1 20.25 6v1.5m0 9V18A2.25 2.25 0 0 1 18 20.25h-1.5m-9 0H6A2.25 2.25 0 0 1 3.75 18v-1.5M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    "wrench-screwdriver": "M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437 1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008Z",
    "x-circle": "m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    "x-mark": "M6 18 18 6M6 6l12 12"
  };

  const icons = {
    svg(name, extraClass) {
      const d = ICON_PATHS[name] || ICON_PATHS["information-circle"];
      const cls = extraClass ? `ui-icon ${extraClass}` : "ui-icon";
      return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75" stroke="currentColor" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="${d}" /></svg>`;
    }
  };

  global.hi = icons.svg;

  global.InventarioSDK = {
    version: VERSION,
    modules: ["csv", "validators", "rbac", "charts", "qr", "catalog", "icons"],
    utils: { escHtml, fmtCOP, normalizeTextKey },
    csv,
    validators,
    rbac,
    charts,
    qr,
    catalog,
    icons
  };
})(window);
