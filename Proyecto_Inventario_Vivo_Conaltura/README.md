# Inventario Vivo · Conaltura Construcción y Vivienda S.A.S. (v2.0)

Aplicación web interactiva modular desarrollada para la gestión digital del inventario de salas de ventas, apartamentos modelo y bodega central, con **control de inventario por rol**, **módulo de solicitudes**, **importación masiva de CSV**, **librería reutilizable (`InventarioSDK`)** y cobertura completa de los casos `CU01`–`CU14`.

## Estructura del proyecto

```text
Proyecto_Inventario_Vivo_Conaltura/
├── index.html                        # Punto de entrada de la aplicación web
├── README.md                         # Documentación técnica y guía de uso
├── css/
│   └── styles.css                    # Hoja de estilos responsiva
├── lib/
│   └── inventario-sdk.js             # Librería JS reutilizable (CSV, Validadores, RBAC, Gráficos SVG, QR, Catálogo)
├── js/
│   ├── store.js                      # Estado global, solicitudes, persistencia localStorage y bitácora
│   ├── engine.js                     # Auditoría de calidad, motor de 4 caminos, búsqueda de reuso y KPIs por rol
│   ├── views.js                      # Renderizado de las 10 vistas funcionales
│   └── actions.js                    # Modales CRUD, flujo de solicitudes, importador CSV, librería y exportación
├── data/
│   ├── kit_datos.js                  # Base de datos precargada para ejecución offline sin CORS
│   ├── kit_datos.json                # Respaldo estructurado en formato JSON
│   └── plantilla_importacion.csv     # Plantilla lista para probar la importación de nuevos inventarios en CSV
├── sql/
│   └── modelo_datos.sql              # Esquema relacional DDL (incluye tablas solicitudes y catalogo_libreria)
└── scripts/
    └── convertir_excel_a_js.py       # Script Python ETL para regenerar datos desde Excel
```

## Novedades de la versión 2.0

1. **Módulo de Solicitudes (`📝 Solicitudes`):**
   - Creación de solicitudes de dotación, reposición por daño/pérdida, traslado interno, compra o mantenimiento.
   - Detección en tiempo real de stock reutilizable en **Bodega Central (`AGR-BOD`)** y **Proyecto C (En cierre)** antes de autorizar compras nuevas.
   - Flujo completo: `Pendiente` → `Aprobada` → `En tránsito` / `Atendida` (por traslado de reutilización o compra nueva que registra el activo y su movimiento automáticamente) o `Rechazada`.
   - Generación automática de solicitud al reportar un daño o pérdida en exhibición.

2. **Inventario correspondiente por Rol (`InventarioSDK.rbac`):**
   - Selector en la barra superior con todos los cargos del kit (`RESP-01` a `RESP-09` + `ADMIN`).
   - Los responsables de espacio (`RESP-01`..`RESP-05`) visualizan únicamente las agrupaciones y elementos a su cargo en Dashboard, Inventario Maestro y Proyectos.
   - Áreas transversales (`RESP-06` Bodega, `RESP-07` Compras, `RESP-08` Comercial, `RESP-09` Finanzas) ven su foco operativo y cuentan con interruptor para activar la consulta global.

3. **Importación de nuevos inventarios en CSV (`📥 Importar CSV & Actas`):**
   - Soporta carga de archivo `.csv` (arrastrar y soltar o botón), pegado directo de texto y detección automática de delimitador `,` o `;` (Excel en español).
   - Validación en vivo fila por fila (códigos duplicados, agrupación válida, cantidad ≥ 1, valor > 0, fecha ≤ hoy, normalización de nombres).
   - Incluye plantilla descargable (`data/plantilla_importacion.csv`) y botón de carga de ejemplo en un clic.

4. **Librería reutilizable y Catálogo Estándar (`lib/inventario-sdk.js` + `📚 Librería & Catálogo`):**
   - **Librería JS (`window.InventarioSDK`):** 6 módulos autocontenidos (`csv`, `validators`, `rbac`, `charts`, `qr`, `catalog`) con gráficos SVG sin dependencias externas ni CDN.
   - **Catálogo Estándar:** consolida precios promedio/rango, proveedor sugerido y disponibilidad de reuso, permitiendo crear elementos o solicitudes en un clic.

## Cómo ejecutar en tu equipo

1. Descomprime `Proyecto_Inventario_Vivo_Conaltura-v2.zip`.
2. Abre **`index.html`** con doble clic en **Google Chrome**, **Microsoft Edge** o **Firefox** (100% funcional sin internet).
3. Para editarlo, abre la carpeta en **Visual Studio Code** (opcionalmente con *Live Server*).
