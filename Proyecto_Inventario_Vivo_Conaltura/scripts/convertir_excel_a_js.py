"""
Script ETL: Convierte Kit_datos_Reto_Inventario_Vivo.xlsx a data/kit_datos.js y data/kit_datos.json
Uso:
    python scripts/convertir_excel_a_js.py ruta/a/Kit_datos_Reto_Inventario_Vivo.xlsx
Requisitos:
    pip install pandas openpyxl
"""
import json
import math
import os
import sys
import pandas as pd


def clean_val(v):
    if pd.isna(v):
        return None
    if isinstance(v, pd.Timestamp):
        return v.strftime("%Y-%m-%d")
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        if v.is_integer():
            return int(v)
        return round(v, 4)
    return v


def df_to_records(df):
    return [{str(col).strip(): clean_val(row[col]) for col in df.columns} for _, row in df.iterrows()]


def main():
    excel_path = sys.argv[1] if len(sys.argv) > 1 else "Kit_datos_Reto_Inventario_Vivo.xlsx"
    if not os.path.exists(excel_path):
        print(f"Error: No se encontró el archivo {excel_path}")
        sys.exit(1)

    inventario = df_to_records(pd.read_excel(excel_path, sheet_name="Inventario"))
    for i, item in enumerate(inventario):
        item["_uid"] = f"ROW-{i+1:04d}"

    ver_raw = pd.read_excel(excel_path, sheet_name="Verificacion_fisica", header=2)
    verificacion = []
    for i, r in enumerate(df_to_records(ver_raw)):
        cod = r.get("Codigo")
        if cod is None or str(cod).startswith("Exactitud"):
            continue
        r["_vid"] = f"VER-{i+1:03d}"
        r["_resuelto"] = False
        verificacion.append(r)

    kit_data = {
        "proyectos": df_to_records(pd.read_excel(excel_path, sheet_name="Proyectos")),
        "agrupaciones": df_to_records(pd.read_excel(excel_path, sheet_name="Agrupaciones")),
        "responsables": df_to_records(pd.read_excel(excel_path, sheet_name="Responsables")),
        "inventario": inventario,
        "movimientos": df_to_records(pd.read_excel(excel_path, sheet_name="Movimientos")),
        "acta": df_to_records(pd.read_excel(excel_path, sheet_name="Acta_Proyecto_A")),
        "verificacion": verificacion,
        "casos_uso": df_to_records(pd.read_excel(excel_path, sheet_name="Casos_de_uso")),
        "diccionario": df_to_records(pd.read_excel(excel_path, sheet_name="Diccionario_datos")),
    }

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(base_dir, "data")
    os.makedirs(data_dir, exist_ok=True)

    json_path = os.path.join(data_dir, "kit_datos.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(kit_data, f, ensure_ascii=False, indent=2)

    js_path = os.path.join(data_dir, "kit_datos.js")
    kit_js = json.dumps(kit_data, ensure_ascii=False).replace("</", "<\/")
    with open(js_path, "w", encoding="utf-8") as f:
        f.write("// Base de datos inicial generada desde Kit_datos_Reto_Inventario_Vivo.xlsx\n")
        f.write(f"const INITIAL_KIT = {kit_js};\n")

    print(f"Archivos actualizados correctamente:\n - {json_path}\n - {js_path}")


if __name__ == "__main__":
    main()
