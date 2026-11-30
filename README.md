# Laboratorio de Visión por Computadora para IoT (CV-GESTURE-LAB)
### Control Gestual sin Contacto para Excavadora Robótica mediante MediaPipe Tasks Vision, REST y WebSockets

**Autor:** Emanuel González Mayorga · 2026  
**Tecnologías:** HTML5, CSS3, Bootstrap 5.3, JavaScript ES6+ Modular, MediaPipe Tasks Vision (WASM/GPU), FastAPI, WebSockets (WSS), Amazon RDS (MySQL).

---

## 1. Arquitectura y Flujo de Datos

El sistema implementa una arquitectura desacoplada donde la captura de video y la inferencia geométrica son estrictamente locales y puras, sin transmitir video por la red ni almacenar fotogramas.

```mermaid
flowchart TD
    subgraph Cliente_Navegador ["Navegador Web (Local / Privado)"]
        Cam["Cámara Web (getUserMedia)"] -->|Fotogramas RGB| HT["HandTracker (MediaPipe Tasks Vision WASM)"]
        HT -->|21 Landmarks 3D Normalizados| GE["GestureEngine (Motor Puro de Geometría)"]
        
        GE -->|Inclinación Roll/Pitch + Heurísticas| CC["CommandController (Máquina de Estados de Seguridad)"]
        
        subgraph Filtros_Seguridad ["Capa de Mitigación y Seguridad"]
            CC -->|Filtro Debounce 250 ms| DB["Confirmación Temporal"]
            CC -->|Watchdog 200 ms| WD["Detección de Pérdida de Mano"]
            CC -->|Prioridad Absoluta| EM["Doble Puño / Botón STOP"]
        end
        
        DB -->|Comando Validado| Disp["Despachador de Modos"]
        WD -->|Comando DETENER (ID 9)| Disp
        EM -->|Comando DETENER (ID 9)| Disp
        
        Disp -->|Modo Local / Simulación| UI["UI & Consola HUD (Canvas 2D Espejo)"]
        Disp -->|Modo Control Armado| API["ApiClient (Fetch REST)"]
    end

    subgraph Backend_Cloud ["Infraestructura Cloud AWS"]
        API -->|POST /vehiculos/1/movimiento| FastAPI["FastAPI Backend (AWS EC2 / HTTPS)"]
        FastAPI -->|Transacción SQL / Auditoría| RDS["Amazon RDS (MySQL)"]
        FastAPI -->|Broadcasting Eventos WSS| WSS_Server["Servidor WebSocket (/ws/vehiculos/1)"]
    end

    WSS_Server -.->|Telemetría MOVIMIENTO_INDIVIDUAL| WSClient["WSClient (Cliente WebSocket)"]
    WSClient -.->|Indicadores Reales y Consola| UI
```

---

## 2. Árbol de Archivos del Proyecto

```text
vehiculo-iot-cv/
├── .gitignore                      # Exclusiones de control de versiones
├── index.html                      # Interfaz responsiva HUD accesible con Bootstrap 5.3
├── package.json                    # Configuración de scripts (test y start)
├── vercel.json                     # Despliegue estático SPA con cabeceras de seguridad
├── README.md                       # Documentación técnica completa
├── assets/                         # Recursos estáticos y módulos fuente
│   ├── favicon.svg                 # Icono reticular vectorial SVG de IoT
│   ├── css/
│   │   └── styles.css              # Tema oscuro cyberpunk glassmorphism y HUD
│   └── js/
│       ├── config.js               # Catálogo oficial de comandos, endpoints y umbrales
│       ├── camera.js               # Encapsulamiento de WebRTC getUserMedia y ciclos de vida
│       ├── hand-tracker.js         # MediaPipe HandLandmarker (WASM/GPU, 30 FPS monotónico)
│       ├── gesture-engine.js       # Motor matemático puro de normalización y clasificación
│       ├── command-controller.js   # Máquina de estados finitos, debounce (250ms) y watchdog (200ms)
│       ├── api-client.js           # Cliente HTTP REST centralizado con AbortController
│       ├── ws-client.js            # Cliente WSS con reconexión exponencial y telemetría
│       ├── ui.js                   # Renderizador de Canvas 21-landmarks, HUD y consola acotada
│       └── app.js                  # Orquestador principal e inyección de dependencias
├── docs/                           # Documentación oficial de entrega (Dossier PDF y HTML)
└── tests/
    ├── synthetic-landmarks.js      # Fixtures anatómicos deterministas de 21 landmarks
    ├── gesture-engine.test.js      # Suite de 12 pruebas unitarias de cinemática y seguridad
    ├── run-node.js                 # Ejecutor CLI en Node.js
    ├── runner.html                 # Ejecutor visual in-browser con métricas de rendimiento
    ├── ws-monitor.html             # Monitor WebSocket independiente en navegador
    ├── test-all-gestures-wss.py    # Suite de pruebas automatizadas WSS en vivo (11/11 PASS)
    └── thunder-collection_vehiculo-iot-cv.json # Colección de pruebas para Thunder Client
```

---

## 3. Catálogo Real de Comandos y Contratos de Integración

Los comandos corresponden estrictamente al catálogo de la base de datos de producción MySQL (Amazon RDS) del ecosistema `vehiculo-iot`:

| ID Comando | Código | Nombre en BD / API | Mano | Gesto Físico Requerido | Mecanismo del Vehículo |
|:---:|:---:|:---|:---:|:---|:---|
| **1** | `1` | `AVANZAR` | Derecha | Palma abierta (dedos extendidos) | Motores Orugas Adelante |
| **2** | `2` | `RETROCEDER` | Derecha | Palma cerrada (puño derecho cerrado) | Motores Orugas Reversa |
| **3** | `3` | `GIRAR_IZQUIERDA` | Derecha | Palma abierta inclinada a la izquierda ($<-17.2^\circ$) | Oruga Izquierda Reversa / Der Adelante |
| **4** | `4` | `GIRAR_DERECHA` | Derecha | Palma abierta inclinada a la derecha ($>+17.2^\circ$) | Oruga Derecha Reversa / Izq Adelante |
| **5** | `5` | `SUBIR_BRAZO` | Izquierda | Dedo índice extendido apuntando hacia arriba | Servomotor Pluma Principal Elevación |
| **6** | `6` | `BAJAR_BRAZO` | Izquierda | Dedo índice extendido apuntando hacia abajo | Servomotor Pluma Principal Descenso |
| **7** | `7` | `GIRAR_CARRO_IZQ` | Izquierda | Pinza (Pinch) entre pulgar e índice ($<0.32 d_{\text{palma}}$) | Rotación de Cabina hacia la Izquierda |
| **8** | `8` | `GIRAR_CARRO_DER` | Izquierda | Dedo meñique extendido aislado | Rotación de Cabina hacia la Derecha |
| **9** | `9` | `DETENER` | Izquierda / Ambas | Puño izquierdo cerrado, ambos puños, watchdog o botón STOP | Detención Inmediata de Actuadores |
| **25** | `25` | `LUCES` | Izquierda | Signo de Victoria / Paz (dedos índice y medio en V) | Alternar Faros de Iluminación LED |
| **26** | `26` | `SONIDO` | Izquierda | Pulgar arriba (Thumbs Up) aislado | Claxon / Bocina de Advertencia |

### Contrato REST (Despacho de Movimiento):
- **Método y Ruta:** `POST /vehiculos/1/movimiento`
- **Cuerpo Solicitud:**
  ```json
  {
    "id_comando": 1,
    "origen": "CV-GESTURE-LAB"
  }
  ```
- **Respuesta Exitosa (200 OK):**
  ```json
  {
    "status": "success",
    "mensaje": "Movimiento registrado y notificado",
    "data": {
      "id_movimiento": 1420,
      "id_vehiculo": 1,
      "id_comando": 1,
      "codigo_comando": "1",
      "nombre_comando": "AVANZAR",
      "origen": "CV-GESTURE-LAB",
      "fecha": "2026-11-26T12:00:00"
    }
  }
  ```

---

## 4. Normalización Geométrica e Invarianza de Escala

Para evitar que la distancia del usuario a la cámara o el tamaño físico de sus manos altere el umbral de detección, todas las distancias se normalizan dividiendo por la escala de la palma ($d_{\text{palma}}$):

$$d_{\text{palma}} = \|\mathbf{p}_9 - \mathbf{p}_0\|_2 = \sqrt{(x_9 - x_0)^2 + (y_9 - y_0)^2 + (z_9 - z_0)^2}$$

Donde $\mathbf{p}_0$ representa la muñeca (*wrist*) y $\mathbf{p}_9$ representa la base del dedo medio (*middle finger MCP*).

- **Inclinación Lateral (Roll):**
  $$\theta_{\text{tilt}} = \operatorname{atan2}(x_9 - x_0, -(y_9 - y_0))$$
- **Zona Muerta:**
  $|\theta_{\text{tilt}}| \le 0.20 \text{ rad} \approx \pm 11.46^\circ \implies \text{NEUTRAL}$
- **Umbral Activo:**
  $|\theta_{\text{tilt}}| \ge 0.30 \text{ rad} \approx \pm 17.19^\circ \implies \text{GIRO}$
- **Pinza Normalizada:**
  $$\frac{\|\mathbf{p}_4 - \mathbf{p}_8\|_2}{d_{\text{palma}}} < 0.32 \implies \text{GIRAR\_CARRO\_IZQ}$$

---

## 5. Matriz de Seguridad y Watchdogs Activos

| Evento / Condición | Ventana Temporal | Acción Ejecutada | Justificación Técnica |
|:---|:---:|:---|:---|
| **Confirmación de Gesto (Debounce)** | 250 ms | Requiere persistencia continua antes de emitir comando | Evita falsos disparos por transiciones o temblor manual |
| **Pérdida de Seguimiento (Tracking Loss)** | 200 ms | Envío forzado de `DETENER` (ID 9) y desarme | Garantiza *Fail-Safe*: el vehículo nunca queda operando a ciegas |
| **Doble Puño Cerrado** | Inmediata (0 ms) | Prioridad máxima: interrumpe cualquier movimiento activo y emite STOP | Gesto intuitivo universal de detención de emergencia |
| **Página Oculta / Cambio de Pestaña** | Inmediata (0 ms) | Desarma el control, detiene el ciclo de envío y emite STOP | Protege ante pérdida de foco o suspensión de CPU del navegador |
| **Error HTTP o Desconexión WSS** | Inmediata (0 ms) | Desarma transmisión y alerta en consola | Evita acumular comandos en búferes o retransmitir tras reconexión |

> [!CAUTION]
> El sistema web asegura el envío de la orden de detención (*STOP request*). Sin embargo, la seguridad física del vehículo real depende obligatoriamente del *watchdog* de hardware en el microcontrolador (ESP32/Raspberry Pi), el cual debe detener los motores si no recibe paquetes válidos durante más de 500 ms.

---

## 6. Pruebas Unitarias Automatizadas

El proyecto incluye 12 pruebas unitarias matemáticas puras ejecutables tanto en Node.js como en el navegador:

```bash
# Ejecución en consola CLI:
node tests/run-node.js
```

### Resultados de la Suite:
- `[PASS] 1. Mano Izquierda: Palma cerrada (puño) activa RETROCEDER`
- `[PASS] 2. Mano Izquierda: Palma abierta vertical activa AVANZAR`
- `[PASS] 3. Mano Izquierda: Inclinación lateral izquierda activa GIRAR_IZQUIERDA`
- `[PASS] 4. Mano Izquierda: Inclinación lateral derecha activa GIRAR_DERECHA`
- `[PASS] 5. Mano Izquierda: Palma abierta dentro de zona muerta lateral (±11.5°) se mantiene en AVANZAR`
- `[PASS] 6. Mano Derecha: Dedo índice apuntando arriba activa SUBIR_BRAZO`
- `[PASS] 7. Mano Derecha: Dedo índice apuntando abajo activa BAJAR_BRAZO`
- `[PASS] 8. Mano Derecha: Pinza pulgar-índice activa GIRAR_CARRO_IZQ`
- `[PASS] 9. Mano Derecha: Signo de Victoria (dedos V) activa LUCES`
- `[PASS] 10. Mano Derecha: Pulgar arriba (Thumbs Up) activa SONIDO`
- `[PASS] 11. Prioridad Global: Ambos puños cerrados generan DETENER de emergencia`
- `[PASS] 12. Invarianza de Escala: Misma clasificación de inclinación a diferente distancia de cámara`

**Total:** 12 / 12 pruebas aprobadas (100% de éxito).

Para verificar visualmente la suite con interfaz gráfica interactiva, abra `tests/runner.html` en cualquier navegador moderno.

---

## 7. Guía de Ejecución Local

Dado que la API del navegador `navigator.mediaDevices.getUserMedia` exige un **Contexto Seguro** (*Secure Context*: `https://` o `http://localhost`), se debe servir la aplicación mediante un servidor HTTP local:

### Opción A: Con Node.js (Recomendado)
```bash
cd vehiculo-iot-cv
npx serve .
# O ejecutar:
npm start
```
Abra en el navegador: `http://localhost:3000` (o el puerto asignado).

### Opción B: Con Python 3
```bash
cd vehiculo-iot-cv
python -m http.server 8000
```
Abra en el navegador: `http://localhost:8000`.

---

## 8. Despliegue en Vercel

La aplicación está completamente configurada para despliegue estático continuo en Vercel a través de `vercel.json`:

```bash
# Instalar CLI de Vercel si no se tiene
npm i -g vercel

# Desplegar desde la raíz del proyecto
vercel --prod
```

Las cabeceras configuradas habilitan `Permissions-Policy: camera=(self)`, permitiendo la activación fluida de la cámara bajo HTTPS con validación CORS de backend.

---

## 9. Guía de Integración Futura en la Aplicación de CONTROL

Para incorporar este laboratorio gestual en la cabina principal `vehiculo-iot-control` sin duplicar lógica ni crear dependencias frágiles:

1. **Reutilización Pura del Motor:** Copie `js/gesture-engine.js` directamente al directorio de scripts de CONTROL. Al ser una clase matemática pura de ES6 sin referencias al DOM ni a la red, opera de manera idéntica en cualquier aplicación.
2. **Inyección en la Cabina:** En el controlador de eventos de CONTROL, instancie `CommandController` enlazándolo al método de despacho ya existente `enviarMovimiento(idComando)` de CONTROL.
3. **Pestaña Dedicada "Control Gestual":** Agregue un contenedor `<div id="panel-gestual">` con el Canvas de `index.html` como un modo de conducción alternativo (Manual con Joysticks vs. Visión por Computadora).
4. **Respeto de Roles de Usuario:** La cabina de CONTROL ya cuenta con control de acceso basado en roles (`INVITADO`, `CLIENTE`, `ADMINISTRADOR`). Asegúrese de inyectar el token de sesión (`sessionStorage.getItem('access_token')`) al habilitar la transmisión en vivo.
