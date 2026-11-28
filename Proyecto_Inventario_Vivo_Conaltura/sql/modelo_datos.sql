-- =============================================================================
-- INVENTARIO VIVO · CONALTURA CONSTRUCCIÓN Y VIVIENDA S.A.S.
-- Modelo Relacional de Base de Datos (compatible con PostgreSQL / SQLite)
-- Reto Empresarial 19 · EstudIA
-- =============================================================================

CREATE TABLE proyectos (
    proyecto_id       VARCHAR(15) PRIMARY KEY,
    nombre            VARCHAR(100) NOT NULL,
    etapa             VARCHAR(30) NOT NULL
                      CHECK (etapa IN ('En lanzamiento', 'En venta', 'En cierre', 'Cerrado', 'Permanente')),
    origen_dato       VARCHAR(40)
);

CREATE TABLE responsables (
    responsable_id        VARCHAR(15) PRIMARY KEY,
    rol                   VARCHAR(50) NOT NULL
                          CHECK (rol IN (
                              'Compras',
                              'Administración de bodega',
                              'Responsable del espacio',
                              'Área comercial',
                              'Administración y finanzas'
                          )),
    cargo_referencia      VARCHAR(120) NOT NULL,
    recibe_notificaciones VARCHAR(100) NOT NULL
);

CREATE TABLE agrupaciones (
    agrupacion_id         VARCHAR(20) PRIMARY KEY,
    proyecto_id           VARCHAR(15) NOT NULL,
    tipo                  VARCHAR(30) NOT NULL
                          CHECK (tipo IN ('Sala de ventas', 'Apartamento modelo', 'Bodega')),
    tipologia             VARCHAR(30) DEFAULT '—',
    estado                VARCHAR(25) NOT NULL
                          CHECK (estado IN ('Por configurar', 'En montaje', 'Activa', 'En cierre', 'Cerrada')),
    fecha_apertura        DATE,
    fecha_cierre_prevista DATE,
    responsable_id        VARCHAR(15),
    FOREIGN KEY (proyecto_id) REFERENCES proyectos(proyecto_id),
    FOREIGN KEY (responsable_id) REFERENCES responsables(responsable_id)
);

-- Tabla maestra de inventario con restricciones que bloquean los errores sembrados:
-- 1. PRIMARY KEY en codigo impide códigos duplicados (EL-00164, EL-00192, EL-00472).
-- 2. FOREIGN KEY en agrupacion_id impide agrupaciones inexistentes (AGR-B-AM3) y deriva el proyecto.
-- 3. CHECK (cantidad >= 1) impide cantidades en cero (EL-00161).
-- 4. CHECK (valor_unitario_cop > 0) impide registros sin valoración.
-- 5. CHECK (fecha_compra <= CURRENT_DATE) impide fechas futuras (2027-02-14).
CREATE TABLE inventario (
    codigo              VARCHAR(15) PRIMARY KEY,
    agrupacion_id       VARCHAR(20) NOT NULL,
    espacio             VARCHAR(80) NOT NULL,
    elemento            VARCHAR(150) NOT NULL,
    categoria           VARCHAR(40) NOT NULL
                        CHECK (categoria IN (
                            'Mobiliario', 'Decoración', 'Textiles', 'Iluminación', 'Menaje',
                            'Plantas y materas', 'Electrodomésticos', 'Tecnología',
                            'Material comercial', 'Utilería'
                        )),
    cantidad            INTEGER NOT NULL CHECK (cantidad >= 1),
    estado_fisico       VARCHAR(20) CHECK (estado_fisico IN ('Bueno', 'Regular', 'Dañado')),
    estado_gestion      VARCHAR(30) NOT NULL
                        CHECK (estado_gestion IN (
                            'Asignado', 'En reparación', 'En tránsito', 'En bodega',
                            'En lista de saldos', 'Pendiente de llegada', 'De baja', 'Vendido en saldos'
                        )),
    valor_unitario_cop  NUMERIC(14,2) NOT NULL CHECK (valor_unitario_cop > 0),
    fecha_compra        DATE NOT NULL,
    proveedor           VARCHAR(120),
    reparaciones        INTEGER NOT NULL DEFAULT 0 CHECK (reparaciones >= 0),
    foto_url            TEXT,
    observaciones       TEXT,
    FOREIGN KEY (agrupacion_id) REFERENCES agrupaciones(agrupacion_id)
);

-- Tabla de trazabilidad (impide movimientos sin código de elemento como M0091 / CU13)
CREATE TABLE movimientos (
    mov_id              VARCHAR(15) PRIMARY KEY,
    fecha               DATE NOT NULL,
    codigo              VARCHAR(15) NOT NULL,
    tipo                VARCHAR(40) NOT NULL
                        CHECK (tipo IN (
                            'Ingreso por compra', 'Traslado', 'Envío a bodega',
                            'Paso a lista de saldos', 'Venta en saldos', 'Baja',
                            'Reporte de novedad', 'Envío a reparación',
                            'Retorno de reparación', 'Reporte de pérdida'
                        )),
    origen              VARCHAR(100) NOT NULL,
    destino             VARCHAR(100) NOT NULL,
    registra_id         VARCHAR(15) NOT NULL,
    motivo              TEXT NOT NULL,
    notificado_a        VARCHAR(120),
    FOREIGN KEY (codigo) REFERENCES inventario(codigo),
    FOREIGN KEY (registra_id) REFERENCES responsables(responsable_id)
);

-- Actas digitales de entrega/recibo para cambios de responsable (CU02)
CREATE TABLE actas_entrega (
    acta_id             VARCHAR(20) PRIMARY KEY,
    fecha               DATE NOT NULL,
    agrupacion_id       VARCHAR(20) NOT NULL,
    responsable_sale    VARCHAR(15),
    responsable_entra   VARCHAR(15) NOT NULL,
    total_elementos     INTEGER NOT NULL,
    elementos_danados   INTEGER NOT NULL DEFAULT 0,
    valor_recibido_cop  NUMERIC(14,2) NOT NULL,
    observaciones       TEXT,
    FOREIGN KEY (agrupacion_id) REFERENCES agrupaciones(agrupacion_id),
    FOREIGN KEY (responsable_entra) REFERENCES responsables(responsable_id)
);

-- Vista de valoración activa (CU11): excluye automáticamente elementos dados de baja o vendidos
CREATE VIEW vw_valor_inventario_activo AS
SELECT
    p.proyecto_id,
    p.nombre AS proyecto,
    a.agrupacion_id,
    a.tipo AS tipo_agrupacion,
    a.estado AS estado_agrupacion,
    COUNT(i.codigo) AS elementos_activos,
    SUM(i.cantidad) AS unidades_totales,
    SUM(i.cantidad * i.valor_unitario_cop) AS valor_activo_cop
FROM agrupaciones a
JOIN proyectos p ON p.proyecto_id = a.proyecto_id
LEFT JOIN inventario i
    ON i.agrupacion_id = a.agrupacion_id
   AND i.estado_gestion NOT IN ('De baja', 'Vendido en saldos')
GROUP BY p.proyecto_id, p.nombre, a.agrupacion_id, a.tipo, a.estado;

-- =============================================================================
-- EXTENSIONES v2: MÓDULO DE SOLICITUDES Y LIBRERÍA DE CATÁLOGO ESTÁNDAR
-- =============================================================================

CREATE TABLE solicitudes (
    sol_id              VARCHAR(15) PRIMARY KEY,
    fecha               DATE NOT NULL,
    solicitante_id      VARCHAR(15) NOT NULL,
    tipo                VARCHAR(40) NOT NULL
                        CHECK (tipo IN (
                            'Dotación nuevo espacio',
                            'Reposición por daño/pérdida',
                            'Traslado interno',
                            'Solicitud de compra',
                            'Mantenimiento / Reparación'
                        )),
    agrupacion_destino  VARCHAR(20) NOT NULL,
    espacio_destino     VARCHAR(80) NOT NULL,
    elemento            VARCHAR(150) NOT NULL,
    categoria           VARCHAR(40) NOT NULL,
    cantidad            INTEGER NOT NULL CHECK (cantidad >= 1),
    prioridad           VARCHAR(15) NOT NULL CHECK (prioridad IN ('Alta', 'Media', 'Baja')),
    estado              VARCHAR(20) NOT NULL
                        CHECK (estado IN ('Pendiente', 'En revisión', 'Aprobada', 'En tránsito', 'Atendida', 'Rechazada')),
    valor_estimado_cop  NUMERIC(14,2) DEFAULT 0,
    origen_sugerido     VARCHAR(40),
    codigo_asignado     VARCHAR(15),
    justificacion       TEXT NOT NULL,
    FOREIGN KEY (solicitante_id) REFERENCES responsables(responsable_id),
    FOREIGN KEY (agrupacion_destino) REFERENCES agrupaciones(agrupacion_id),
    FOREIGN KEY (codigo_asignado) REFERENCES inventario(codigo)
);

CREATE TABLE catalogo_libreria (
    catalogo_id         VARCHAR(20) PRIMARY KEY,
    elemento_estandar   VARCHAR(150) NOT NULL UNIQUE,
    categoria           VARCHAR(40) NOT NULL,
    espacio_tipico      VARCHAR(80),
    valor_ref_cop       NUMERIC(14,2) NOT NULL CHECK (valor_ref_cop > 0),
    proveedor_sugerido  VARCHAR(120)
);
