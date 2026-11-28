// Módulo 1: Estado global, persistencia en localStorage, utilidades, solicitudes y bitácora

const STORAGE_KEY = "inventario_vivo_conaltura_v2";
const TODAY_STR = "2026-11-21";

const CATEGORIAS = [
  "Mobiliario","Decoración","Textiles","Iluminación","Menaje",
  "Plantas y materas","Electrodomésticos","Tecnología","Material comercial","Utilería"
];
const ESTADOS_FISICOS = ["Bueno","Regular","Dañado","N/A"];
const ESTADOS_GESTION = [
  "Asignado","En reparación","En tránsito","En bodega",
  "En lista de saldos","Pendiente de llegada","De baja","Vendido en saldos"
];
const ESTADOS_AGR = ["Por configurar","En montaje","Activa","En cierre","Cerrada"];

const SOLICITUD_TIPOS = [
  "Dotación nuevo espacio",
  "Reposición por daño/pérdida",
  "Traslado interno",
  "Solicitud de compra",
  "Mantenimiento / Reparación"
];
const SOLICITUD_ESTADOS = [
  "Pendiente",
  "En revisión",
  "Aprobada",
  "En tránsito",
  "Atendida",
  "Rechazada"
];
const SOLICITUD_PRIORIDADES = ["Alta", "Media", "Baja"];

let state = loadState();
let ui = {
  view: "dashboard",
  role: "ADMIN",
  roleGlobalConsult: false,
  invSearch: "",
  invProj: "ALL",
  invAgr: "ALL",
  invCat: "ALL",
  invEf: "ALL",
  invEg: "ALL",
  invOnlyReuse: false,
  invPage: 1,
  invPerPage: 25,
  caminosTab: "cierre",
  caminosAgr: "PRY-C",
  selectedBatch: new Set(),
  movSearch: "",
  movTipo: "ALL",
  calidadTab: "errores",
  actasTab: "csv",
  actaGroupDupes: true,
  actaTargetAgr: "AGR-A-AM1",
  actaFilter: "ALL",
  csvRawText: "",
  csvFilename: "",
  csvFallbackAgr: "AGR-D-SV",
  csvSkipErrors: true,
  solSearch: "",
  solEstado: "ALL",
  solTipo: "ALL",
  solOnlyMine: false,
  libTab: "catalogo",
  libSearch: "",
  libCat: "ALL"
};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.solicitudes)) parsed.solicitudes = createInitialSolicitudes();
      if (!Array.isArray(parsed.catalogoPersonalizado)) parsed.catalogoPersonalizado = [];
      return parsed;
    }
  } catch (e) { console.warn("localStorage unavailable", e); }
  return createFreshState();
}

function createInitialSolicitudes() {
  return [
    {
      Sol_ID: "SOL-001",
      Fecha: "2026-11-18",
      Solicitante_ID: "RESP-05",
      Tipo: "Dotación nuevo espacio",
      Agrupacion_destino: "AGR-D-SV",
      Espacio_destino: "SALA DE ESPERA",
      Elemento: "Sofa",
      Categoria: "Mobiliario",
      Cantidad: 2,
      Prioridad: "Alta",
      Estado: "Pendiente",
      Valor_estimado_COP: 3600000,
      Origen_sugerido: "Bodega / Reutilización",
      Codigo_asignado: null,
      Justificacion: "Dotación de apertura Sala de Ventas Proyecto D (CU12: validar disponibilidad en PRY-C antes de comprar).",
      Historial: [{ fecha: "2026-11-18", actor: "RESP-05", nota: "Solicitud creada para montaje de Proyecto D." }]
    },
    {
      Sol_ID: "SOL-002",
      Fecha: "2026-11-19",
      Solicitante_ID: "RESP-05",
      Tipo: "Dotación nuevo espacio",
      Agrupacion_destino: "AGR-D-AM1",
      Espacio_destino: "SALA",
      Elemento: "Cuadros",
      Categoria: "Decoración",
      Cantidad: 6,
      Prioridad: "Media",
      Estado: "En revisión",
      Valor_estimado_COP: 1260000,
      Origen_sugerido: "Bodega / Reutilización",
      Codigo_asignado: null,
      Justificacion: "Requerimiento de 6 cuadros para apartamento modelo Proyecto D (CU12: hay stock en bodega y cierre C).",
      Historial: [
        { fecha: "2026-11-19", actor: "RESP-05", nota: "Solicitud creada." },
        { fecha: "2026-11-20", actor: "RESP-07", nota: "Compras revisando reutilización en bodega." }
      ]
    },
    {
      Sol_ID: "SOL-003",
      Fecha: "2026-11-20",
      Solicitante_ID: "RESP-02",
      Tipo: "Reposición por daño/pérdida",
      Agrupacion_destino: "AGR-B-SV",
      Espacio_destino: "ZONA DE NEGOCIACIÓN",
      Elemento: "Tablet de recorrido virtual",
      Categoria: "Tecnología",
      Cantidad: 1,
      Prioridad: "Alta",
      Estado: "Pendiente",
      Valor_estimado_COP: 2128000,
      Origen_sugerido: "Bodega / Reutilización",
      Codigo_asignado: null,
      Justificacion: "Reposición urgente por faltante reportado al abrir sala de ventas Proyecto B (CU10).",
      Historial: [{ fecha: "2026-11-20", actor: "RESP-02", nota: "Reportado faltante en apertura." }]
    },
    {
      Sol_ID: "SOL-004",
      Fecha: "2026-11-17",
      Solicitante_ID: "RESP-02",
      Tipo: "Mantenimiento / Reparación",
      Agrupacion_destino: "AGR-B-AM1",
      Espacio_destino: "ESTUDIO",
      Elemento: "Cuadros",
      Categoria: "Decoración",
      Cantidad: 4,
      Prioridad: "Media",
      Estado: "Aprobada",
      Valor_estimado_COP: 832000,
      Origen_sugerido: "Bodega / Reutilización",
      Codigo_asignado: "EL-00224",
      Justificacion: "Reposición temporal mientras regresan de reparación los cuadros dañados en visita (CU08).",
      Historial: [
        { fecha: "2026-11-17", actor: "RESP-02", nota: "Retirados de exhibición por daño." },
        { fecha: "2026-11-18", actor: "RESP-08", nota: "Aprobada reposición comercial." }
      ]
    },
    {
      Sol_ID: "SOL-005",
      Fecha: "2026-11-11",
      Solicitante_ID: "RESP-05",
      Tipo: "Solicitud de compra",
      Agrupacion_destino: "AGR-D-SV",
      Espacio_destino: "CAFETERÍA",
      Elemento: "Cafetera",
      Categoria: "Electrodomésticos",
      Cantidad: 1,
      Prioridad: "Baja",
      Estado: "Atendida",
      Valor_estimado_COP: 2672000,
      Origen_sugerido: "Compra nueva",
      Codigo_asignado: "EL-00522",
      Justificacion: "Dotación estación de café para atención de compradores en lanzamiento Proyecto D.",
      Historial: [
        { fecha: "2026-11-11", actor: "RESP-05", nota: "Solicitud creada." },
        { fecha: "2026-11-12", actor: "RESP-07", nota: "Atendida mediante compra nueva EL-00522." }
      ]
    }
  ];
}

function createFreshState() {
  const clone = JSON.parse(JSON.stringify(INITIAL_KIT));
  const notifs = [];
  clone.movimientos.slice(-18).reverse().forEach((m, idx) => {
    if (m.Notificado_a || m.Tipo === "Reporte de pérdida" || m.Tipo === "Reporte de novedad" || m.Tipo === "Baja") {
      notifs.push({
        id: "N-" + (100 + idx),
        fecha: m.Fecha || TODAY_STR,
        tipo: m.Tipo,
        codigo: m.Codigo || "SIN CÓDIGO",
        mensaje: `${m.Tipo}: ${m.Codigo || 'Elemento sin código'} (${m.Origen} → ${m.Destino}). ${m.Motivo || ''}`,
        destinatarios: m.Notificado_a ? String(m.Notificado_a).split(",").map(s=>s.trim()) : ["RESP-08","RESP-09"],
        leida: idx > 4
      });
    }
  });
  return {
    proyectos: clone.proyectos,
    agrupaciones: clone.agrupaciones,
    responsables: clone.responsables,
    inventario: clone.inventario,
    movimientos: clone.movimientos,
    acta: clone.acta,
    verificacion: clone.verificacion,
    casos_uso: clone.casos_uso,
    diccionario: clone.diccionario,
    solicitudes: createInitialSolicitudes(),
    catalogoPersonalizado: [],
    eliminados: [],
    actasEntrega: [],
    notificaciones: notifs,
    cuDone: {},
    rules: {
      maxReparacionesBaja: 2,
      maxAniosBodegaSaldos: 2.5,
      minValorTraslado: 150000,
      priorizarProyectoMontaje: true
    }
  };
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  updateBadges();
}

function resetAllData() {
  if (!confirm("¿Restablecer todos los datos originales del kit Excel? Se perderán los cambios locales de esta sesión.")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = createFreshState();
  ui.selectedBatch.clear();
  ui.csvRawText = "";
  ui.csvFilename = "";
  toast("Datos restablecidos al kit original de Excel.", "ok");
  render();
}

// Helpers
const $ = s => document.querySelector(s);
const esc = s => InventarioSDK.utils.escHtml(s);
const fmtCOP = n => InventarioSDK.utils.fmtCOP(n);
const fmtNum = n => Math.round(Number(n || 0)).toLocaleString("es-CO");

function getActiveRoleProfile() {
  return InventarioSDK.rbac.getProfile(ui.role);
}

function getRoleScopedInventory() {
  return InventarioSDK.rbac.filterInventory(state.inventario, ui.role, ui.roleGlobalConsult);
}

function getRoleScopedAgrupaciones() {
  return InventarioSDK.rbac.filterAgrupaciones(state.agrupaciones, ui.role, ui.roleGlobalConsult);
}

function yearsOld(dateStr) {
  if (!dateStr) return 0;
  const d = new Date(dateStr + "T00:00:00");
  const now = new Date(TODAY_STR + "T00:00:00");
  if (isNaN(d)) return 0;
  return Math.max(0, (now - d) / (1000 * 60 * 60 * 24 * 365.25));
}

function getRespName(id) {
  if (!id) return "Sin asignar";
  const r = state.responsables.find(x => x.Responsable_ID === id);
  return r ? `${r['Cargo de referencia']} (${r.Responsable_ID})` : id;
}

function getAgr(id) {
  return state.agrupaciones.find(a => a.Agrupacion_ID === id);
}

function getProj(id) {
  return state.proyectos.find(p => p.Proyecto_ID === id);
}

function nextCodigo() {
  let maxN = 601;
  state.inventario.forEach(it => {
    const m = String(it.Codigo || "").match(/^EL-(\d+)$/);
    if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
  });
  return "EL-" + String(maxN + 1).padStart(5, "0");
}

function nextMovId() {
  let maxN = 123;
  state.movimientos.forEach(mv => {
    const m = String(mv.Mov_ID || "").match(/^M(\d+)$/);
    if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
  });
  return "M" + String(maxN + 1).padStart(4, "0");
}

function nextSolId() {
  let maxN = 0;
  (state.solicitudes || []).forEach(s => {
    const m = String(s.Sol_ID || "").match(/^SOL-(\d+)$/);
    if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
  });
  return "SOL-" + String(maxN + 1).padStart(3, "0");
}

function activeRoleRespId() {
  return getActiveRoleProfile().respId || "RESP-06";
}

function addNotification(tipo, codigo, mensaje, destinatarios) {
  state.notificaciones.unshift({
    id: "N-" + Date.now() + Math.floor(Math.random() * 100),
    fecha: TODAY_STR,
    tipo,
    codigo,
    mensaje,
    destinatarios,
    leida: false
  });
}

function addMovimiento({codigo, tipo, origen, destino, registra, motivo, notificado}) {
  const mv = {
    Mov_ID: nextMovId(),
    Fecha: TODAY_STR,
    Codigo: codigo,
    Tipo: tipo,
    Origen: origen,
    Destino: destino,
    "Registra (Responsable_ID)": registra || activeRoleRespId(),
    Motivo: motivo || "",
    Notificado_a: Array.isArray(notificado) ? notificado.join(", ") : (notificado || null)
  };
  state.movimientos.push(mv);
  if (notificado && notificado.length) {
    addNotification(tipo, codigo, `${tipo} · ${codigo}: ${origen} → ${destino}. ${motivo || ''}`, Array.isArray(notificado) ? notificado : [notificado]);
  }
  return mv;
}

function toast(msg, type = "") {
  const w = $("#toastWrap");
  const el = document.createElement("div");
  el.className = "toast " + type;
  const iconName = type === "ok" ? "check-circle" : type === "err" ? "exclamation-circle" : "information-circle";
  el.innerHTML = `${hi(iconName, "ui-icon-toast")}<span>${esc(msg)}</span>`;
  w.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

function openModal(title, bodyHtml, footHtml = "") {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = bodyHtml;
  $("#modalFoot").innerHTML = footHtml;
  $("#modalBackdrop").classList.add("open");
}

function closeModal() {
  $("#modalBackdrop").classList.remove("open");
}
$("#modalBackdrop").addEventListener("click", e => { if (e.target === $("#modalBackdrop")) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
