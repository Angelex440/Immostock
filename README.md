# Immostock

**Gestión inteligente de inventario para salas de ventas, apartamentos modelo y bodega central.**

Immostock es una aplicación web modular diseñada para centralizar el ciclo de vida del mobiliario y los activos de proyectos inmobiliarios: desde su registro inicial o carga masiva en CSV hasta su asignación por responsable, solicitudes con detección de reutilización, gestión de **Translados & Saldos** al cierre de proyectos, verificación física y auditoría de calidad.

---

## Tabla de contenido

- [¿Qué problema soluciona?](#qué-problema-soluciona)
- [Funcionalidades principales](#funcionalidades-principales)
- [Stack tecnológico](#stack-tecnológico)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Diagramas de arquitectura y flujos](#diagramas-de-arquitectura-y-flujos)
- [Roles y control de acceso (RBAC)](#roles-y-control-de-acceso-rbac)
- [Instalación y ejecución local](#instalación-y-ejecución-local)
- [Importación masiva de CSV](#importación-masiva-de-csv)
- [Presentación del proyecto (QR)](#presentación-del-proyecto-qr)

---

## ¿Qué problema soluciona?

- **Elimina el desorden de hojas de cálculo dispersas:** unifica en una sola plataforma todos los activos de salas de ventas, apartamentos modelo y bodega central.
- **Evita compras duplicadas:** antes de aprobar una compra nueva, detecta automáticamente mobiliario reutilizable en buen estado en Bodega Central o en proyectos en proceso de cierre.
- **Clarifica la responsabilidad de cada espacio:** vincula cada elemento a un proyecto, agrupación y responsable con actas digitales de entrega y código QR individual.
- **Ordena el cierre de proyectos:** aplica reglas medibles para decidir qué mobiliario se traslada a nuevos lanzamientos, qué vuelve a bodega, qué se vende en saldos y qué se da de baja.

---

## Funcionalidades principales

| Módulo | Descripción |
| :--- | :--- |
| **Página de inicio (Home)** | Presenta la propuesta de valor de Immostock, métricas operativas en vivo, ciclo de vida y acceso directo al inicio de sesión. |
| **Inicio de sesión (Login)** | Formulario limpio de acceso que solicita únicamente **usuario** y **contraseña**, con persistencia de sesión en `localStorage` y asignación automática de rol. |
| **Dashboard & Ciclo de Vida** | KPIs en tiempo real, valoración total en COP, distribución por estado y gráficos SVG integrados sin librerías externas. |
| **Inventario por Rol** | Vista filtrada según el cargo activo (`ADMIN` o `RESP-01` a `RESP-09`), fichas detalladas con QR, búsqueda y edición CRUD. |
| **Solicitudes inteligentes** | Gestión de dotación, reposición por daño/pérdida, traslados, compras y mantenimiento con detección automática de stock reutilizable. |
| **Translados & Saldos** | Motor de reglas que evalúa estado físico, antigüedad, reparaciones y valor para recomendar traslado, bodega, venta en saldos o baja. |
| **Proyectos y Responsables** | Gestión de proyectos inmobiliarios, agrupaciones (salas de ventas, apartamentos modelo, bodega) y líderes asignados. |
| **Trazabilidad y Movimientos** | Bitácora histórica de ingresos, traslados, cambios de responsable, reparaciones, ventas en saldos y bajas. |
| **Importar CSV & Actas** | Carga masiva con detección automática de delimitador (`,` o `;`), validación fila por fila y generación de actas digitales de entrega. |
| **Librería & Catálogo** | Catálogo estándar de elementos con rangos de valor, proveedor sugerido y documentación del SDK interno (`InventarioSDK`). |
| **Verificación Física** | Conciliación de conteos físicos en sitio y seguimiento de porcentaje de verificación por proyecto. |
| **Auditoría & Casos (CU01–14)** | Revisión automática de integridad de datos, alertas de inconsistencias y verificación de los 14 casos de uso del sistema. |

---

## Stack tecnológico

| Capa | Tecnología | Uso en el proyecto |
| :--- | :--- | :--- |
| **Frontend** | HTML5, JavaScript (ES2022 modular clásico) | Interfaz de página única con vistas dinámicas, modales CRUD y renderizado reactivo sin frameworks pesados. |
| **Estilos** | Tailwind CSS v4 (`@tailwindcss/vite`) + CSS custom properties | Diseño responsivo, paleta botánica con degradados corporativos y componentes reutilizables. |
| **Iconografía y Tipografía** | Heroicons v2 (Outline SVG) + Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`) | Iconografía profesional consistente y jerarquía tipográfica optimizada para lectura y datos tabulares. |
| **Build & Dev Server** | Vite 8 (`vite.config.ts`) | Servidor de desarrollo en el puerto `3000`, compilación de producción y copia de activos estáticos en `dist/`. |
| **SDK Interno** | `InventarioSDK` (`lib/inventario-sdk.js`) | Librería autocontenida sin dependencias externas para parseo CSV, validadores, RBAC, gráficos SVG, generación de QR, catálogo e íconos. |
| **Persistencia y Datos** | `localStorage` + dataset local (`kit_datos.js` / `kit_datos.json`) | Almacenamiento de sesión, inventario, solicitudes y movimientos en el navegador con exportación instantánea a CSV. |
| **Base de Datos y ETL** | SQL DDL (`modelo_datos.sql`) + Python (`convertir_excel_a_js.py`) | Esquema relacional de referencia para despliegue con base de datos y script para convertir inventarios desde Excel. |
| **Calidad** | Node.js (`node --check`) + TypeScript (`devDependency`) | Validación sintáctica de todos los módulos JavaScript mediante `npm run lint`. |

---

## Estructura del proyecto

```text
.
├── package.json                                 # Dependencias y scripts (dev, build, preview, lint)
├── vite.config.ts                               # Configuración de Vite, Tailwind CSS v4 y copia de assets
├── metadata.json                                # Metadatos de la aplicación
├── .env.example                                 # Plantilla de variables de entorno
├── README.md                                    # Documentación principal del repositorio
└── Proyecto_Inventario_Vivo_Conaltura/          # Raíz de la aplicación web Immostock
    ├── index.html                               # Estructura HTML: Home Page, Login y Panel Principal
    ├── README.md                                # Notas técnicas del módulo
    ├── css/
    │   └── styles.css                           # Tailwind CSS v4, variables de color, degradados y componentes
    ├── lib/
    │   └── inventario-sdk.js                    # SDK local (CSV, validadores, RBAC, gráficos SVG, QR, catálogo e íconos)
    ├── js/
    │   ├── store.js                             # Estado global, inicialización, persistencia en localStorage y notificaciones
    │   ├── engine.js                            # Motor de reglas (Translados & Saldos), auditoría, reuso y KPIs por rol
    │   ├── views.js                             # Renderizado de las 10 vistas operativas del panel principal
    │   ├── actions.js                           # Acciones CRUD, modales, importación CSV, actas y exportación
    │   └── auth.js                              # Navegación entre Home, Login y Panel, sesión y mapeo de roles
    ├── data/
    │   ├── kit_datos.js                         # Datos precargados listos para operar sin CORS
    │   ├── kit_datos.json                       # Respaldo estructurado del dataset en JSON
    │   └── plantilla_importacion.csv            # Plantilla CSV de ejemplo para carga masiva
    ├── sql/
    │   └── modelo_datos.sql                     # Esquema relacional DDL de referencia
    └── scripts/
        └── convertir_excel_a_js.py              # Script ETL en Python para regenerar datos desde Excel
```

---

## Diagramas de arquitectura y flujos

### 1. Arquitectura modular del frontend

```mermaid
flowchart TB
  subgraph UI["Capa de Interfaz"]
    HTML["index.html<br/>(Home, Login y App Shell)"]
    CSS["css/styles.css<br/>(Tailwind CSS v4 + Temas)"]
  end

  subgraph APP["Módulos de Aplicación (js/)"]
    AUTH["auth.js<br/>Sesión y pantallas"]
    VIEWS["views.js<br/>10 vistas operativas"]
    ACTIONS["actions.js<br/>Modales CRUD, CSV y Exportación"]
    ENGINE["engine.js<br/>KPIs, Auditoría y Reglas"]
    STORE["store.js<br/>Estado global y bitácora"]
  end

  subgraph CORE["SDK y Datos"]
    SDK["lib/inventario-sdk.js<br/>CSV · Validadores · RBAC · SVG · QR · Catálogo"]
    DATA["data/kit_datos.js<br/>Dataset inicial"]
    LS[("localStorage<br/>Sesión e inventario vivo")]
  end

  HTML --> AUTH
  CSS --> HTML
  AUTH --> VIEWS
  VIEWS --> ENGINE
  ACTIONS --> STORE
  ACTIONS --> ENGINE
  VIEWS --> SDK
  ACTIONS --> SDK
  ENGINE --> STORE
  ENGINE --> SDK
  STORE --> DATA
  STORE <--> LS
  AUTH <--> LS
```

### 2. Flujo de acceso y navegación

```mermaid
flowchart LR
  START(("Inicio")) --> CHECK{"¿Sesión activa<br/>en localStorage?"}
  CHECK -- "No" --> HOME["Home Page<br/>Presentación de Immostock<br/>y métricas en vivo"]
  HOME -- "Clic en Iniciar sesión" --> LOGIN["Login Page<br/>Solo Usuario y Contraseña"]
  LOGIN -- "Validación y mapeo de rol" --> APP["Panel Principal Immostock<br/>10 módulos + Sidebar por porcentaje"]
  CHECK -- "Sí" --> APP
  APP -- "Ir al inicio" --> HOME
  APP -- "Cerrar sesión" --> HOME
```

### 3. Flujo de solicitudes y motor de Translados & Saldos

```mermaid
flowchart TD
  REQ["Nueva solicitud de dotación / reposición<br/>o cierre de proyecto"] --> REUSE{"¿Existe stock reutilizable<br/>en Bodega o Proyecto en cierre?"}
  REUSE -- "Sí" --> TRANS["Sugerir traslado interno<br/>(Ahorro de compra nueva)"]
  REUSE -- "No" --> BUY["Aprobar compra nueva<br/>y registrar activo"]

  TRANS --> MOV["Registrar movimiento y acta digital<br/>en trazabilidad"]
  BUY --> MOV

  CLOSE["Evaluación en Translados & Saldos<br/>(Estado, antigüedad, reparaciones, valor)"] --> R1["Traslado a proyecto nuevo"]
  CLOSE --> R2["Almacenamiento en Bodega Central"]
  CLOSE --> R3["Venta en Saldos"]
  CLOSE --> R4["Baja definitiva"]

  R1 --> MOV
  R2 --> MOV
  R3 --> MOV
  R4 --> MOV
```

---

## Roles y control de acceso (RBAC)

El sistema contempla **10 perfiles operativos** configurables desde el selector superior y detectados automáticamente al iniciar sesión según el usuario ingresado:

| Usuario / Rol | Alcance en Immostock |
| :--- | :--- |
| `ADMIN` *(o cualquier otro usuario)* | Vista completa de todos los proyectos, bodega, solicitudes, auditoría y configuración. |
| `RESP-01` a `RESP-05` | Responsables de salas de ventas y apartamentos modelo (ven únicamente las agrupaciones y activos asignados a su proyecto). |
| `RESP-06` | Administración de Bodega Central (`AGR-BOD`). |
| `RESP-07` | Compras (visibilidad de stock reutilizable y solicitudes pendientes). |
| `RESP-08` | Área Comercial (seguimiento de espacios activos). |
| `RESP-09` | Administración y Finanzas (valoración, saldos y bajas). |

---

## Instalación y ejecución local

### Requisitos previos

- **Node.js** 18 o superior
- **npm** (o `bun`)

### Pasos

1. **Clona el repositorio** e ingresa a la carpeta del proyecto:
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd <NOMBRE_DEL_REPOSITORIO>
   ```

2. **Instala las dependencias:**
   ```bash
   npm install
   ```

3. **Inicia el servidor de desarrollo:**
   ```bash
   npm run dev
   ```
   La aplicación quedará disponible en `http://localhost:3000`.

### Scripts disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Levanta el servidor local de Vite en el puerto `3000`. |
| `npm run build` | Compila los estilos con Tailwind CSS v4 y genera la versión de producción en `dist/`. |
| `npm run preview` | Previsualiza localmente el resultado compilado de `dist/`. |
| `npm run lint` | Ejecuta validación de sintaxis (`node --check`) sobre todos los módulos JavaScript. |

---

## Importación masiva de CSV

Immostock incluye una plantilla lista para usar en `Proyecto_Inventario_Vivo_Conaltura/data/plantilla_importacion.csv`. El importador soporta:

- Carga mediante arrastrar y soltar (`.csv`) o pegado directo de texto.
- Detección automática de separador coma (`,`) o punto y coma (`;`).
- Validación previa fila por fila: códigos duplicados, agrupaciones válidas, cantidades mínimas, valor positivo y fechas válidas.
- Exportación instantánea a CSV de **Inventario**, **Solicitudes** y **Movimientos**.

---

## Presentación del proyecto (QR)

Escanea el siguiente código QR (o haz clic en el enlace) para acceder a la presentación oficial de **Immostock**:

<p align="center">
  <a href="https://share.gemini.google/MH0ux9ytAc0N" target="_blank" rel="noopener noreferrer">
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=12&color=004d29&bgcolor=ffffff&data=https%3A%2F%2Fshare.gemini.google%2FMH0ux9ytAc0N" alt="Código QR - Presentación del proyecto Immostock" width="220" height="220" />
  </a>
</p>

<p align="center">
  <strong>Enlace directo:</strong> <a href="https://share.gemini.google/MH0ux9ytAc0N" target="_blank" rel="noopener noreferrer">https://share.gemini.google/MH0ux9ytAc0N</a>
</p>
