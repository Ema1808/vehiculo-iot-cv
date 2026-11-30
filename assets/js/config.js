/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/config.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Contratos reales del backend AWS, catálogo de comandos atómicos,
 *              parámetros de MediaPipe Tasks Vision y umbrales de seguridad.
 * ============================================================================
 */

export const CONFIG = {
  // --- 1. CONTRATOS REALES DE RED (AWS EC2 / DUCKDNS) ---
  NETWORK: {
    API_BASE_URL: "https://vehiculo-iot-excavadora.duckdns.org",
    WS_URL: "wss://vehiculo-iot-excavadora.duckdns.org/ws/vehiculos/1",
    SWAGGER_DOCS: "https://vehiculo-iot-excavadora.duckdns.org/docs",
    ORIGEN_TRANSMISION: "CV-GESTURE-LAB",
    TIMEOUT_MS: 6000,
    POLLING_HEALTH_MS: 12000,
    WS_RECONNECT_MAX: 8,
    WS_RECONNECT_BASE_DELAY_MS: 2000
  },

  // --- 2. OBJETIVO DEL VEHÍCULO FÍSICO / VIRTUAL ---
  VEHICLE: {
    DEFAULT_ID: 1,
    NAME: "Excavadora IoT #1 (Laboratorio CV)"
  },

  // --- 3. ENDPOINTS REST ATÓMICOS VERIFICADOS (FASTAPI) ---
  ENDPOINTS: {
    HEALTH: "/",
    ESTADO: (id = 1) => `/vehiculos/${id}/estado`,
    COMANDOS: (id = 1) => `/vehiculos/${id}/comandos`,
    MOVIMIENTO: (id = 1) => `/vehiculos/${id}/movimiento`,
    AUTH_LOGIN: "/auth/login",
    AUTH_ME: "/auth/me"
  },

  // --- 4. CATÁLOGO REAL DE COMANDOS EN AMAZON RDS ---
  CATALOGO: {
    AVANZAR: { id: 1, codigo: 1, nombre: "AVANZAR", desc: "Mover orugas adelante", mano: "DERECHA" },
    RETROCEDER: { id: 2, codigo: 2, nombre: "RETROCEDER", desc: "Mover orugas atrás", mano: "DERECHA" },
    GIRAR_IZQUIERDA: { id: 3, codigo: 3, nombre: "GIRAR_IZQUIERDA", desc: "Giro orugas izquierda", mano: "DERECHA" },
    GIRAR_DERECHA: { id: 4, codigo: 4, nombre: "GIRAR_DERECHA", desc: "Giro orugas derecha", mano: "DERECHA" },
    SUBIR_BRAZO: { id: 5, codigo: 5, nombre: "SUBIR_BRAZO", desc: "Elevar pluma/brazo", mano: "IZQUIERDA" },
    BAJAR_BRAZO: { id: 6, codigo: 6, nombre: "BAJAR_BRAZO", desc: "Descender pluma/brazo", mano: "IZQUIERDA" },
    GIRAR_CARRO_IZQ: { id: 7, codigo: 7, nombre: "ABRIR_PALA", alias: "GIRAR_CARRO_IZQ", desc: "Rotación cabina izquierda", mano: "IZQUIERDA" },
    GIRAR_CARRO_DER: { id: 8, codigo: 8, nombre: "CERRAR_PALA", alias: "GIRAR_CARRO_DER", desc: "Rotación cabina derecha", mano: "IZQUIERDA" },
    DETENER: { id: 9, codigo: 9, nombre: "DETENER", desc: "Parada de emergencia (Stop)", mano: "GLOBAL" },
    LUCES: { id: 25, codigo: 25, nombre: "LUCES", desc: "Alternar faros frontales", mano: "IZQUIERDA" },
    SONIDO: { id: 26, codigo: 26, nombre: "SONIDO", desc: "Alternar claxon/motor", mano: "IZQUIERDA" }
  },

  // --- 5. PARÁMETROS FIJADOS DE MEDIAPIPE TASKS VISION ---
  MEDIAPIPE: {
    VERSION: "0.10.14",
    WASM_URL: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    MODEL_URL: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    NUM_HANDS: 2,
    MIN_DETECTION_CONFIDENCE: 0.55,
    MIN_TRACKING_CONFIDENCE: 0.55,
    MIN_PRESENCE_CONFIDENCE: 0.55,
    TARGET_FPS: 30
  },

  // --- 6. PARÁMETROS GEOMÉTRICOS Y SEGURIDAD DE GESTOS ---
  GESTURES: {
    // Umbrales temporales (ms)
    DEBOUNCE_STABLE_MS: 250,       // Tiempo para confirmar gesto estable
    WATCHDOG_LOSS_MS: 750,         // Tiempo sin detección (750 ms) para activar STOP automático sin falsos disparos
    SEND_INTERVAL_MIN_MS: 300,     // Límite de tasa para no saturar HTTP REST

    // Umbrales angulares (Radianes y Escalas normalizadas)
    DEAD_ZONE_TILT_RAD: 0.20,      // ~11.5° Zona muerta de inclinación (Neutral)
    ACTIVE_TILT_RAD: 0.38,         // ~21.8° Inclinación requerida para activar movimiento
    FINGER_CURL_THRESHOLD: 0.88,   // Proporción distancia TIP-MCP / PIP-MCP para puño
    PINCH_NORM_DISTANCE: 0.32,     // Distancia normalizada pulgar-índice
    HYSTERESIS_FACTOR: 0.80        // Factor para evitar oscilación en el límite
  },

  // --- 7. ESTADOS INICIALES ---
  DEFAULTS: {
    ARMED: false,                  // Desarmado por seguridad al iniciar
    LOCAL_SIMULATION: true,        // Modo simulación local por defecto
    MIRRORED_CAMERA: true          // Vista espejo tipo selfie
  }
};
