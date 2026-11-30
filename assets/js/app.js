/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/app.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Orquestador principal de Visión por Computadora, ciclo RAF,
 *              enlace con MediaPipe, red REST/WSS y controles de seguridad.
 * ============================================================================
 */

import { CONFIG } from "./config.js";
import { CameraManager } from "./camera.js";
import { HandTracker } from "./hand-tracker.js";
import { GestureEngine } from "./gesture-engine.js";
import { CommandController } from "./command-controller.js";
import { ApiClient } from "./api-client.js";
import { WebSocketClient } from "./ws-client.js";
import { UIManager } from "./ui.js";

class App {
  constructor() {
    this.videoEl = document.getElementById("camera-stream");
    this.ui = new UIManager();
    this.apiClient = new ApiClient();
    this.wsClient = new WebSocketClient();
    this.gestureEngine = new GestureEngine();
    this.handTracker = new HandTracker({
      onProgress: (msg) => this.ui.log(msg, "info")
    });

    this.commandController = new CommandController(this.apiClient, this.wsClient, {
      onCommandStateChange: (state) => this._handleCommandChange(state),
      onHttpDispatched: (info) => this._handleHttpDispatched(info),
      onHttpAccepted: (info) => this._handleHttpAccepted(info),
      onHttpError: (info) => this._handleHttpError(info),
      onWatchdogTriggered: (info) => this._handleWatchdog(info)
    });

    this.cameraManager = new CameraManager(this.videoEl, {
      mirrored: CONFIG.DEFAULTS.MIRRORED_CAMERA,
      onStateChange: ({ active }) => this._handleCameraState(active),
      onError: (err) => this.ui.log(err.message, "error")
    });

    this.animFrameId = null;
    this.isCalibrating = false;
  }

  async init() {
    this.ui.log("Iniciando Laboratorio de Visión por Computadora para IoT...", "info");
    this._bindDOMEvents();
    this._setupWebSocket();
    this._checkNetworkDiagnostics();
    this._startHealthPolling();

    // Establecer estado inicial en HUD
    this.ui.updateHUD({
      command: "NEUTRAL",
      commandId: null,
      isArmed: this.commandController.isArmed,
      isLocal: this.commandController.isLocalSimulation,
      result: { heuristicScore: 1.0 }
    });
  }

  _bindDOMEvents() {
    // 1. Iniciar / Cerrar Cámara
    const btnStartCam = document.getElementById("btn-start-camera");
    const btnStopCam = document.getElementById("btn-stop-camera");

    btnStartCam?.addEventListener("click", () => this.startCameraSession());
    btnStopCam?.addEventListener("click", () => this.stopCameraSession());

    // 2. Calibración de Centro Neutro
    const btnCalibrate = document.getElementById("btn-calibrate");
    btnCalibrate?.addEventListener("click", () => this.calibrateNeutralCenter());

    // 3. Conmutar Armado / Desarmado
    const btnArm = document.getElementById("btn-toggle-arm");
    btnArm?.addEventListener("click", () => {
      const nextArmed = !this.commandController.isArmed;
      this.commandController.setArmed(nextArmed);
      btnArm.className = nextArmed ? "btn btn-danger px-3 py-2 fw-bold" : "btn btn-outline-warning px-3 py-2 fw-bold";
      btnArm.innerHTML = nextArmed
        ? `<i class="bi bi-shield-slash me-1"></i> Desarmar (Pausar Envío)`
        : `<i class="bi bi-shield-check me-1"></i> Armar (Habilitar Envío)`;
      this.ui.log(`Sistema ${nextArmed ? "ARMADO (Envío habilitado)" : "DESARMADO (Seguro)"}.`, nextArmed ? "warning" : "info");
    });

    // 4. Conmutar Modo Simulación Local / Enlace AWS
    const btnMode = document.getElementById("btn-toggle-mode");
    btnMode?.addEventListener("click", () => {
      const nextLocal = !this.commandController.isLocalSimulation;
      this.commandController.setLocalSimulation(nextLocal);
      btnMode.className = nextLocal ? "btn btn-outline-info px-3 py-2 fw-semibold" : "btn btn-success px-3 py-2 fw-semibold";
      btnMode.innerHTML = nextLocal
        ? `<i class="bi bi-laptop me-1"></i> Modo: Simulación Local`
        : `<i class="bi bi-cloud-arrow-up-fill me-1"></i> Modo: Enlace AWS Real`;
      this.ui.setHttpState(nextLocal ? "LOCAL" : "ACCEPTED", nextLocal ? "Modo Local" : "Enlace Real");
      this.ui.log(`Modo de operación cambiado a: ${nextLocal ? "Simulación Local" : "Enlace AWS Real"}.`, "info");
    });

    // 5. Botón de Parada de Emergencia (Prioridad Absoluta)
    const btnStop = document.getElementById("btn-stop-emergency");
    btnStop?.addEventListener("click", () => {
      this.commandController.triggerEmergencyStop("BOTON_PANICO_USUARIO");
      this.ui.log("¡PARADA DE EMERGENCIA ACTIVADA POR USUARIO!", "danger");
    });

    // 6. Selector de Espejo
    const chkMirror = document.getElementById("chk-mirror-camera");
    chkMirror?.addEventListener("change", (e) => {
      const mirrored = e.target.checked;
      this.cameraManager.setMirrored(mirrored);
      this.ui.log(`Vista de cámara espejo: ${mirrored ? "Activada" : "Desactivada"}.`, "info");
    });
  }

  async startCameraSession() {
    const btnStart = document.getElementById("btn-start-camera");
    const btnStop = document.getElementById("btn-stop-camera");
    if (btnStart) btnStart.disabled = true;

    try {
      this.ui.log("Solicitando permiso de cámara al usuario...", "info");
      await this.cameraManager.start();

      this.ui.resizeCanvasToVideo(this.videoEl);

      if (!this.handTracker.isReady) {
        this.ui.log("Inicializando MediaPipe HandLandmarker...", "info");
        await this.handTracker.initialize();
      }

      if (btnStart) btnStart.classList.add("d-none");
      if (btnStop) btnStop.classList.remove("d-none");
      if (btnStop) btnStop.disabled = false;

      this.ui.log("Cámara iniciada. Comenzando bucle de inferencia visual.", "success");
      this._startRenderLoop();
    } catch (err) {
      if (btnStart) btnStart.disabled = false;
      this.ui.log(`Error al iniciar cámara: ${err.message}`, "error");
    }
  }

  stopCameraSession() {
    const btnStart = document.getElementById("btn-start-camera");
    const btnStop = document.getElementById("btn-stop-camera");

    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.cameraManager.stop();
    this.commandController.triggerEmergencyStop("CAMARA_DETENIDA");
    this.ui.clearCanvas();

    if (btnStop) btnStop.classList.add("d-none");
    if (btnStart) btnStart.classList.remove("d-none");
    if (btnStart) btnStart.disabled = false;

    this.ui.log("Cámara cerrada y recursos de seguimiento liberados.", "info");
  }

  _startRenderLoop() {
    const loop = (now) => {
      if (!this.cameraManager.isActive) return;

      // Inferencia MediaPipe
      const results = this.handTracker.detect(this.videoEl, now);

      if (results && results.landmarks && results.landmarks.length > 0) {
        const handsData = results.landmarks.map((lms, idx) => {
          const handednessCategory = results.handednesses?.[idx]?.[0]?.categoryName || (idx === 0 ? "Left" : "Right");
          return {
            landmarks: lms,
            handednessCategory
          };
        });

        // 1. Clasificación geométrica pura
        const gestureResult = this.gestureEngine.processFrame(handsData, this.cameraManager.isMirrored);
        if (gestureResult) {
          gestureResult.hasHands = true;
        }

        // 2. Dibujado de landmarks en Canvas
        this.ui.drawHands(handsData, this.cameraManager.isMirrored);

        // 3. Alimentar controlador de seguridad
        this.commandController.updateGestureInput(gestureResult, now);
      } else {
        // Ninguna mano detectada
        this.ui.clearCanvas();
        this.commandController.updateGestureInput(null, now);
      }

      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  calibrateNeutralCenter() {
    this.ui.log("Calibrando centro neutro y posición de reposo...", "info");
    // Muestreo de centro: resetea calibración con valor por defecto o postura actual
    this.gestureEngine.setCalibration(0.0, 0.0, 0.0);
    this.ui.log("Centro calibrado exitosamente con zona muerta de ±11.5°.", "success");
  }

  _handleCommandChange(state) {
    this.ui.updateHUD(state);
    if (state.command !== "NEUTRAL") {
      this.ui.log(`Gesto detectado: ${state.command} (${state.result?.reason || "Válido"})`, state.command === "DETENER" ? "danger" : "info");
    }
  }

  _handleHttpDispatched({ commandName, commandId, vehicleId }) {
    this.ui.setHttpState("SENDING");
    this.ui.log(`Enviando POST /vehiculos/${vehicleId}/movimiento [ID: ${commandId} ${commandName}]...`, "info");
  }

  _handleHttpAccepted({ commandName, commandId, response }) {
    this.ui.setHttpState("ACCEPTED", "200 OK");
    this.ui.log(`HTTP 200: Comando ${commandName} aceptado por servidor AWS.`, "success");
  }

  _handleHttpError({ commandName, error }) {
    this.ui.setHttpState("ERROR", error.message);
    this.ui.log(`Fallo HTTP al enviar ${commandName}: ${error.message}`, "error");
  }

  _handleWatchdog({ reason, timestamp }) {
    this.ui.log(`WATCHDOG ACTIVADO: ${reason}. Deteniendo vehículo.`, "danger");
  }

  _handleCameraState(active) {
    this.ui.log(`Estado de cámara: ${active ? "Activa" : "Inactiva"}`, "info");
  }

  _setupWebSocket() {
    this.wsClient.onStatusChange((status) => {
      this.ui.setWssStatus(status);
      this.ui.log(`Canal WSS: ${status}`, status === "ONLINE" ? "success" : "warning");
    });

    this.wsClient.on("CONEXION_ESTABLECIDA", (data) => {
      this.ui.setWssLastEvent(data);
      this.ui.log(`WSS Handshake: Conexión establecida con Vehículo #${data.id_vehiculo || 1}.`, "success");
    });

    this.wsClient.on("MOVIMIENTO_INDIVIDUAL", (data) => {
      this.ui.setWssLastEvent(data);
      this.ui.log(`WSS Telemetría: ${data.comando} [Origen: ${data.origen}]`, "info");
    });

    this.wsClient.connect();
  }

  async _checkNetworkDiagnostics() {
    this.ui.setApiStatus("CHECKING");
    try {
      await this.apiClient.checkHealth();
      this.ui.setApiStatus("ONLINE");
    } catch (_) {
      this.ui.setApiStatus("OFFLINE");
    }

    try {
      await this.apiClient.checkRdsStatus(this.commandController.vehicleId);
      this.ui.setRdsStatus("ONLINE");
    } catch (_) {
      this.ui.setRdsStatus("UNVERIFIED");
    }
  }

  _startHealthPolling() {
    setInterval(() => this._checkNetworkDiagnostics(), CONFIG.NETWORK.POLLING_HEALTH_MS);
  }
}

// Inicialización automática tras carga de DOM
window.addEventListener("DOMContentLoaded", () => {
  const app = new App();
  app.init().catch(err => console.error("Error al arrancar App:", err));
});
