# 🦫🧁 Capi y los 7 Cupcakes

Videojuego 3D en el navegador hecho con **Three.js (WebGL)**. Capi, un capibara, debe encontrar **7 cupcakes** escondidos al azar en un bosque mientras un monstruito lo persigue. Cada cupcake que Capi encuentra hace que el monstruo lo **busque con más precisión**.

## ▶️ Cómo ejecutarlo
Necesitas un navegador moderno (Chrome / Edge / Firefox) e internet (Three.js se carga por CDN, versión fija 0.160.0). **No abre con doble clic**: hace falta un servidor local.

1. Descarga o clona el repositorio y abre la carpeta en VS Code.
2. Inicia un servidor: extensión **Live Server** → *Go Live*, o en la terminal `python -m http.server 8000` (`python3` en Mac/Linux) o `npx serve .`
3. Abre `http://localhost:8000` (o la dirección de Live Server) en Chrome/Edge y pulsa **Jugar**.

## 🎮 Controles
| Tecla | Acción |
|---|---|
| **W A S D** o flechas | Mover a Capi (relativo a la cámara) |
| **Shift** | Correr (gasta energía) |
| **Q / E** o arrastrar con el mouse | Girar la cámara |
| **Esc / P** | Pausa |
| **R** | Reiniciar (nuevo reparto de cupcakes) |

## 🌫️ Ambiente y límites del mapa
- **Niebla** densa de atardecer (visibilidad de unos 60 m): el monstruo aparece de repente entre la bruma. Un farolito sigue a Capi.
- **Capi tierno:** estilo «chibi» con cabeza grande, ojos con brillo, mejillas rosadas y un yuzu en la cabeza.
- **Límites:** un **muro de dos anillos de árboles** (con colisión, sin huecos) cierra el bosque y un anillo de **montañas** cierra el horizonte. Nadie puede salir del mapa.
- **Escena de terror:** al ser atrapado, el monstruo se yergue, salta sobre Capi, lo levanta y lo sacude mientras la cámara tiembla; suena un rugido, un chillido y un crujido y la pantalla se va a negro (unos 3,6 s, sin sangre). Después aparece «¡TE ATRAPÓ!».

## 🧠 Cómo funciona la dificultad
El monstruo no sabe dónde está Capi: persigue una **estimación** (posición real + error aleatorio). El error máximo es `30 m × (1 − precisión)` y la precisión sube con cada cupcake: **10 → 25 → 40 → 55 → 70 → 82 → 92 → 100 %**. Su velocidad sube de 3,0 a 5,5 m/s, siempre menor que la de Capi (6,2 m/s; 9 m/s corriendo con energía limitada). Código: `js/monsterLogic.js`, parámetros en `js/config.js`.

## 📁 Estructura
```
index.html · css/style.css
js/  main.js (GameManager)  config.js  forestData.js  monsterLogic.js  rules.js  collision.js  rng.js
     forest.js  actors.js  cutscene.js  hud.js  audio.js
assets/models/ capibara.glb  monstruo.glb  cupcake.glb      assets/textures/ pasto.jpg
tools/ generar_modelos_glb.py  generar_texturas.py  verificar_glb.py
       test_logica.mjs  simulacion_dificultad.mjs  prueba_humo/
docs/  arquitectura.png  estados.png  boceto_hud.png
```

## 🧪 Pruebas incluidas (Node.js)
- `node tools/test_logica.mjs` → reparto aleatorio válido y alcanzable (200 bosques), precisión del monstruo, reglas y colisiones.
- `node --import ./tools/prueba_humo/register-min.mjs tools/test_cutscene.mjs` → matemática de la escena de terror (sin NaN, duración, cámara y posiciones).
- `node tools/simulacion_dificultad.mjs 200` → un robot juega 200 partidas para calibrar la dificultad.
- `node --import ./tools/prueba_humo/register.mjs tools/prueba_humo/run.mjs` → prueba de humo del bucle principal con Three.js y DOM simulados (no valida lo visual).
- `python3 tools/verificar_glb.py` → valida los modelos `.glb`.

## 📦 Recursos y licencias
Modelos `.glb`, textura y sonidos **creados por el autor** con los scripts de `tools/` y WebAudio (sin recursos de terceros). Three.js © mrdoob y colaboradores, licencia MIT.
