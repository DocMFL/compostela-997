# Compostela 997 — Proyecto Unreal Engine 5 (Base AAA)

Este directorio contiene la base nativa en **Unreal Engine 5.4 / 5.5 (C++)** de **Compostela 997 — La campana de Airas**, ya sincronizada con los datos reales de la versión web (misiones, objetos, 135 NPCs y plano exacto de la ciudad amurallada de 997).

---

## 1. Requisitos previos en tu PC (Windows + Intel Arc 140V 16 GB)

Tu portátil dispone de una **Intel Arc 140V (16 GB de memoria unificada)**, capaz de ejecutar Unreal Engine 5 con **Software Lumen + Nanite + TSR** de forma fluida siguiendo la configuración que ya hemos dejado preinstalada en `Config/DefaultEngine.ini`.

Instala únicamente estas dos herramientas gratuitas:

1. **Epic Games Launcher → Unreal Engine 5.4 o 5.5**
   - Descarga Epic Games Launcher desde [unrealengine.com](https://www.unrealengine.com/).
   - En la pestaña *Unreal Engine → Biblioteca*, instala **UE 5.4** (recomendada) o **UE 5.5**.
   - Marca los componentes *Core Components* y *Starter Content*.
2. **Visual Studio 2022 Community** (gratis)
   - En el instalador marca la carga de trabajo **«Desarrollo de juegos con C++»** (*Game development with C++*) y el componente **Windows 10/11 SDK**.

---

## 2. Abrir y compilar el proyecto en 3 pasos

1. **Sincronizar datos desde la versión web (opcional, ya generado):**
   ```powershell
   node tools/export_to_ue5.mjs
   ```
   Esto actualiza `Content/Data/DT_Items.json`, `DT_Quests.json`, `DT_NPCs.json`, `DT_Locations.json` y `WorldLayout.json`.

2. **Generar solución y abrir en Unreal Editor:**
   - Haz clic derecho sobre `unreal/Compostela997/Compostela997.uproject` → **Generate Visual Studio project files**.
   - Haz doble clic en `Compostela997.uproject` (Unreal compilará el módulo C++ `Compostela997` automáticamente; la primera vez tarda 2–4 minutos).

3. **Generar el mapa gótico de Compostela 997 en 1 clic:**
   - Dentro de Unreal Editor: menú **Tools → Execute Python Script…**
   - Selecciona `unreal/Compostela997/Content/Python/setup_compostela_level.py`.
   - En segundos aparecerá `/Game/Maps/Compostela997_Main` con la muralla de Sisnando II, la Basílica con las torres de la campana de Airas, el palacio, las 28 casas medievales, braseros con luz volumétrica y `GothicAtmosphere_Compostela`.
   - Pulsa **Play (Alt+P)** para controlar a Nuño (`WASD`, `Shift` esprintar y empujar peatones, `V` alternar 3.ª/1.ª persona, `T` antorcha dinámica, clic izq. ataque direccional, clic der. bloqueo/parada perfecta).

---

## 3. Arquitectura C++ incluida

| Archivo | Función |
|---|---|
| [`Public/CompostelaTypes.h`](Compostela997/Source/Compostela997/Public/CompostelaTypes.h) | Estructuras `FTableRowBase` (`FCompostelaItemRow`, `FCompostelaQuestRow`, `FCompostelaNpcRow`, `FCompostelaLocationRow`) y enums de combate, facciones y nivel de búsqueda. |
| [`Public/CompostelaCharacter.h`](Compostela997/Source/Compostela997/Public/CompostelaCharacter.h) | Protagonista **Nuño**: cámara sobre el hombro estilo *The Witcher 3* alternable a 1.ª persona (`V`), movimiento con peso e inercia estilo *GTA IV*, empujón físico a peatones al esprintar, combate cuerpo a cuerpo con parada perfecta/contraataque y antorcha dinámica. |
| [`Public/CrimeWantedComponent.h`](Compostela997/Source/Compostela997/Public/CrimeWantedComponent.h) | Sistema de búsqueda **GTA IV medieval (0–4 sellos)**: escalado por delito, difusión de pánico a la multitud (`OnCrowdPanicTriggered`), detección por guardias y enfriamiento por evasión. |
| [`Public/QuestNarrativeSubsystem.h`](Compostela997/Source/Compostela997/Public/QuestNarrativeSubsystem.h) | `UGameInstanceSubsystem` que gestiona las 10 misiones, banderas narrativas, reputación por facción y lectura de las DataTables exportadas. |
| [`Public/GothicAtmosphereActor.h`](Compostela997/Source/Compostela997/Public/GothicAtmosphereActor.h) | Atmósfera gótica atlántica: ciclo día/noche, **Volumetric Fog**, relámpagos de tormenta, gradación oscura estilo *The Witcher 3* y resplandor rojo del asedio de Almanzor. |

---

## 4. Próximos pasos para estética AAA fotorealista (gratis en Fab)

1. **Materiales y arquitectura medieval (Fab / Quixel Megascans):**
   - Dentro de Unreal Editor abre **Window → Fab** y descarga gratis escaneos 8K de *Wet Cobblestone*, *Medieval Mossy Granite Wall*, *Dark Slate Roof* y *Weathered Oak*.
   - Aplica esos materiales sobre los bloques generados por `setup_compostela_level.py` o sustitúyelos por piezas Nanite.
2. **Personajes AAA (MetaHuman):**
   - Usa **MetaHuman Creator** (gratis en navegador/UE5) para crear a Nuño, el obispo Mezonzo, Ordoño y Almanzor, y asígnalos al `ACompostelaCharacter` / NPCs importados de `DT_NPCs.json`.
3. **Importar las tablas de datos:**
   - Arrastra `Content/Data/DT_Quests.json`, `DT_Items.json`, `DT_NPCs.json` y `DT_Locations.json` al Content Browser y elige el struct correspondiente (`CompostelaQuestRow`, `CompostelaItemRow`, etc.).

---

## 5. Optimización específica para Intel Arc 140V (16 GB)

Ya está preconfigurado en `Config/DefaultEngine.ini`:
- **Software Lumen** (`r.Lumen.HardwareRayTracing=False`) para iluminación global y reflejos dinámicos sin penalizar la iGPU.
- **DirectX 12 SM6 + Nanite + Virtual Shadow Maps** (óptimo en drivers Intel Arc).
- **TSR al 75 %** (`r.AntiAliasingMethod=4`, `r.ScreenPercentage=75`, `r.Tonemapper.Sharpen=0.65`): imagen nítida sin MSAA pesado.
- Si deseas aún más FPS en el editor, cambia **Settings → Engine Scalability Settings** a **High** (o instala el plugin gratuito **Intel XeSS** desde Fab).
