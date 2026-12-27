"""
Script de Unreal Editor (PythonScriptPlugin) para generar automáticamente el mapa base
/Game/Maps/Compostela997_Main a partir del plano real exportado en Content/Data/WorldLayout.json.

Uso dentro de Unreal Editor 5.4 / 5.5:
  Tools -> Execute Python Script -> seleccionar Content/Python/setup_compostela_level.py
"""

import json
import math
import os
import unreal

PROJECT_CONTENT = unreal.Paths.project_content_dir()
LAYOUT_PATH = os.path.join(PROJECT_CONTENT, "Data", "WorldLayout.json")
MAP_ASSET_PATH = "/Game/Maps/Compostela997_Main"


def load_layout():
    if not os.path.exists(LAYOUT_PATH):
        raise FileNotFoundError(
            f"No se encontró {LAYOUT_PATH}. Ejecuta primero `node tools/export_to_ue5.mjs`."
        )
    with open(LAYOUT_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def spawn_box(mesh_cube, label, folder, loc, scale_cm, yaw_deg=0.0):
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    actor = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(loc[0], loc[1], loc[2]),
        unreal.Rotator(0.0, yaw_deg, 0.0),
    )
    actor.set_actor_label(label)
    actor.set_folder_path(folder)
    smc = actor.static_mesh_component
    smc.set_static_mesh(mesh_cube)
    # El cubo básico de UE mide 100x100x100 cm
    actor.set_actor_scale3d(
        unreal.Vector(scale_cm[0] / 100.0, scale_cm[1] / 100.0, scale_cm[2] / 100.0)
    )
    return actor


def spawn_torch_light(label, folder, loc, intensity=4800.0):
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    light = actor_sub.spawn_actor_from_class(
        unreal.PointLight,
        unreal.Vector(loc[0], loc[1], loc[2]),
        unreal.Rotator(0.0, 0.0, 0.0),
    )
    light.set_actor_label(label)
    light.set_folder_path(folder)
    plc = light.point_light_component
    plc.set_intensity(intensity)
    plc.set_light_color(unreal.LinearColor(1.0, 0.56, 0.22, 1.0))
    plc.set_attenuation_radius(1600.0)
    plc.set_volumetric_scattering_intensity(2.2)
    return light


def build_compostela_level():
    layout = load_layout()
    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    level_sub.new_level(MAP_ASSET_PATH)

    cube = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube.Cube")
    cylinder = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cylinder.Cylinder")
    city_z = layout["meta"]["cityPlateauHeightCm"]

    # 1. Atmósfera gótica (Lumen + Volumetric Fog + Witcher 3 grading)
    atmo_cls = unreal.load_class(None, "/Script/Compostela997.GothicAtmosphereActor")
    if atmo_cls:
        atmo = actor_sub.spawn_actor_from_class(atmo_cls, unreal.Vector(0, 0, city_z + 500), unreal.Rotator())
        atmo.set_actor_label("GothicAtmosphere_Compostela")
        atmo.set_folder_path("00_Atmosfera")

    # 2. Terreno base y meseta de Compostela
    spawn_box(cube, "Suelo_Valle_Galicia", "01_Terreno", (0, 0, city_z * 0.45), (64000, 64000, 100))
    spawn_box(cube, "Meseta_Compostela", "01_Terreno", (0, 0, city_z - 50), (19500, 19500, 100))

    # 3. Muralla de Sisnando II + cubos defensivos (salta las 2 puertas)
    verts = layout["wallVerticesCm"]
    gate_segs = {g["seg"] for g in layout["gates"]}
    for i in range(len(verts)):
        a = verts[i]
        b = verts[(i + 1) % len(verts)]
        # Torre en cada vértice
        spawn_box(
            cylinder,
            f"Torre_Muralla_{i+1:02d}",
            "02_Muralla",
            (a["X"], a["Y"], city_z + 450),
            (520, 520, 950),
        )
        if i in gate_segs:
            continue
        dx, dy = b["X"] - a["X"], b["Y"] - a["Y"]
        length = math.hypot(dx, dy)
        yaw = math.degrees(math.atan2(dy, dx))
        spawn_box(
            cube,
            f"Tramo_Muralla_{i+1:02d}",
            "02_Muralla",
            ((a["X"] + b["X"]) * 0.5, (a["Y"] + b["Y"]) * 0.5, city_z + 340),
            (length, 220, 700),
            yaw,
        )

    # 4. Puertas con antorchas volumétricas
    for g in layout["gates"]:
        loc = g["locationCm"]
        spawn_torch_light(f"Brasero_{g['id']}_Izq", "05_Iluminacion", (loc["X"] - 260, loc["Y"], city_z + 360), 6200.0)
        spawn_torch_light(f"Brasero_{g['id']}_Der", "05_Iluminacion", (loc["X"] + 260, loc["Y"], city_z + 360), 6200.0)

    # 5. Edificios monumentales (Basílica, Palacio, Monasterios, Taberna, Herrería, Cuartel)
    monument_sizes = {
        "basilica": (3600, 1700, 1650),
        "palacio": (1800, 1100, 1050),
        "antealtares": (1400, 1600, 980),
        "pinario": (1900, 1100, 980),
        "taberna": (1250, 950, 720),
        "herreria": (800, 900, 620),
        "cuartel": (1600, 1200, 760),
    }
    for p in layout["places"]:
        pid = p["Name"]
        if pid not in monument_sizes:
            continue
        sx, sy, sz = monument_sizes[pid]
        loc = p["LocationCm"]
        spawn_box(
            cube,
            f"Monumento_{pid}",
            "03_Monumentos",
            (loc["X"], loc["Y"], loc["Z"] + sz * 0.5),
            (sx, sy, sz),
            p["RotationYawDeg"],
        )
        if pid == "basilica":
            # Agujas góticas / torres de la fachada oeste
            spawn_box(cube, "Torre_Campana_Airas", "03_Monumentos", (loc["X"] - 1750, loc["Y"] - 560, loc["Z"] + 1300), (480, 480, 2600))
            spawn_box(cube, "Torre_Basilica_Sur", "03_Monumentos", (loc["X"] - 1750, loc["Y"] + 560, loc["Z"] + 1250), (480, 480, 2500))
            spawn_torch_light("Brasero_Basilica", "05_Iluminacion", (loc["X"] - 2050, loc["Y"], loc["Z"] + 380), 7500.0)

    # 6. Casas medievales (28 edificios del entramado urbano + Aldea de Sar)
    for h in layout["houses"]:
        loc = h["locationCm"]
        height_cm = 660 if h["style"] == "piedra" else (580 if h["style"] == "entramado" else 440)
        spawn_box(
            cylinder if h["style"] == "palloza" else cube,
            f"Casa_{h['id']}_{h['style']}",
            "04_Ciudad",
            (loc["X"], loc["Y"], loc["Z"] + height_cm * 0.5),
            (h["widthCm"], h["depthCm"], height_cm),
            h["rotationYawDeg"],
        )

    # 7. PlayerStart en la entrada de la Puerta de la Mámoa mirando hacia la Basílica
    ps = actor_sub.spawn_actor_from_class(
        unreal.PlayerStart,
        unreal.Vector(0.0, 9600.0, city_z + 120.0),
        unreal.Rotator(0.0, -90.0, 0.0),
    )
    ps.set_actor_label("PlayerStart_PuertaMamoa")
    ps.set_folder_path("00_Gameplay")

    level_sub.save_current_level()
    unreal.log("[Compostela997] Mapa /Game/Maps/Compostela997_Main generado y guardado correctamente.")


if __name__ == "__main__":
    build_compostela_level()
