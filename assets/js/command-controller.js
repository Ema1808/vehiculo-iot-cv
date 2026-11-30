/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/command-controller.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Controlador de seguridad, máquina de estados determinista,
 *              filtro antirrebote (debounce 250 ms), watchdog de pérdida (200 ms)
 *              y coordinación de transmisión atómica REST / WSS.
 * ============================================================================
 */

import { CONFIG } from "./config.js";

export class CommandController {
  constructor(apiClient, wsClient, options = {}) {
    this.apiClient = apiClient;
    this.wsClient = wsClient;

    // Estados de operación
    this.isArmed = options.isArmed ?? CONFIG.DEFAULTS.ARMED;
    this.isLocalSimulation = options.isLocalSimulation ?? CONFIG.DEFAULTS.LOCAL_SIMULATION;
    this.vehicleId = options.vehicleId || CONFIG.VEHICLE.DEFAULT_ID;

    // Estado actual y temporizadores de estabilidad
    this.currentActiveCommand = "NEUTRAL";
    this.pendingCommand = "NEUTRAL";
    this.pendingCommandStartTime = 0;
    this.lastHandSeenTime = performance.now();
    this.lastHttpSendTime = 0;

    // Parámetros de seguridad
    this.debounceMs = options.debounceMs || CONFIG.GESTURES.DEBOUNCE_STABLE_MS;
    this.watchdogMs = options.watchdogMs || CONFIG.GESTURES.WATCHDOG_LOSS_MS;
    this.minSendIntervalMs = options.minSendIntervalMs || CONFIG.GESTURES.SEND_INTERVAL_MIN_MS;

    // Callbacks de eventos
    this.onCommandStateChange = options.onCommandStateChange || null;
    this.onHttpDispatched = options.onHttpDispatched || null;
    this.onHttpAccepted = options.onHttpAccepted || null;
    this.onHttpError = options.onHttpError || null;
    this.onWatchdogTriggered = options.onWatchdogTriggered || null;

    this._bindVisibilityWatchdog();
  }

  setArmed(armed) {
    this.isArmed = Boolean(armed);
    if (!this.isArmed) {
      this.triggerEmergencyStop("DESARMADO_POR_USUARIO");
    }
  }

  setLocalSimulation(local) {
    this.isLocalSimulation = Boolean(local);
  }

  setVehicleId(id) {
    this.vehicleId = Number(id);
  }

  /**
   * Recibe el resultado de inferencia del GestureEngine en cada fotograma
   */
  updateGestureInput(gestureResult, now = performance.now()) {
    const rawCommand = gestureResult ? gestureResult.commandName : "NEUTRAL";
    const commandId = gestureResult ? gestureResult.commandId : null;

    // Si hay una detección activa válida o hay manos presentes en el encuadre
    if (gestureResult && (gestureResult.sourceHand !== "NINGUNA" || gestureResult.hasHands)) {
      this.lastHandSeenTime = now;
    }

    // 1. WATCHDOG DE PÉRDIDA DE SEGUIMIENTO (Pérdida prolongada sin manos)
    if (now - this.lastHandSeenTime > this.watchdogMs) {
      if (this.currentActiveCommand !== "NEUTRAL" && this.currentActiveCommand !== "DETENER") {
        this.triggerEmergencyStop("WATCHDOG_PERDIDA_MANOS");
      }
      return;
    }

    // 2. PARADA PRIORITARIA INMEDIATA (Bypasea el debounce de 250 ms)
    if (rawCommand === "DETENER") {
      if (this.currentActiveCommand !== "DETENER") {
        this._executeCommand("DETENER", commandId || CONFIG.CATALOGO.DETENER.id, gestureResult, now);
      }
      this.pendingCommand = "DETENER";
      return;
    }

    // 3. FILTRO DE ESTABILIDAD / ANTIRREBOTE (250 ms)
    if (rawCommand !== this.pendingCommand) {
      this.pendingCommand = rawCommand;
      this.pendingCommandStartTime = now;
      return;
    }

    const durationInPending = now - this.pendingCommandStartTime;

    // Si el gesto se ha mantenido constante y estable durante al menos 250 ms
    if (durationInPending >= this.debounceMs) {
      if (this.pendingCommand !== this.currentActiveCommand) {
        this._executeCommand(this.pendingCommand, commandId, gestureResult, now);
      }
    }
  }

  /**
   * Ejecuta o conmuta el comando confirmado
   */
  async _executeCommand(commandName, commandId, gestureResult, now) {
    const previousCommand = this.currentActiveCommand;
    this.currentActiveCommand = commandName;

    this._notifyStateChange({
      command: commandName,
      commandId,
      previous: previousCommand,
      result: gestureResult,
      isArmed: this.isArmed,
      isLocal: this.isLocalSimulation,
      timestamp: now
    });

    // En modo simulación local no transmitimos a la red
    if (this.isLocalSimulation) {
      return;
    }

    // Si no está armado, no transmite movimientos de marcha o actuadores
    if (!this.isArmed && commandName !== "DETENER") {
      return;
    }

    // Si es comando neutro, no necesita petición HTTP continua
    if (commandName === "NEUTRAL") {
      return;
    }

    // Límite de tasa para no saturar HTTP REST
    if (now - this.lastHttpSendTime < this.minSendIntervalMs && commandName !== "DETENER") {
      return;
    }

    this.lastHttpSendTime = now;
    await this._dispatchHttpRequest(commandName, commandId);
  }

  /**
   * Transmite el comando al endpoint atómico de FastAPI
   */
  async _dispatchHttpRequest(commandName, commandId) {
    if (!commandId) return;

    if (typeof this.onHttpDispatched === "function") {
      this.onHttpDispatched({ commandName, commandId, vehicleId: this.vehicleId });
    }

    try {
      const response = await this.apiClient.enviarMovimiento(
        commandId,
        CONFIG.NETWORK.ORIGEN_TRANSMISION,
        this.vehicleId
      );

      if (typeof this.onHttpAccepted === "function") {
        this.onHttpAccepted({ commandName, commandId, response });
      }
    } catch (err) {
      if (typeof this.onHttpError === "function") {
        this.onHttpError({ commandName, commandId, error: err });
      }

      // Si falla la comunicación en vivo, desarmamos por precaución
      this.isArmed = false;
    }
  }

  /**
   * Parada de emergencia manual o automática
   */
  triggerEmergencyStop(reason = "PARADA_MANUAL") {
    const now = performance.now();
    this.pendingCommand = "DETENER";
    this.pendingCommandStartTime = now;
    this.currentActiveCommand = "DETENER";

    this._notifyStateChange({
      command: "DETENER",
      commandId: CONFIG.CATALOGO.DETENER.id,
      reason,
      isArmed: this.isArmed,
      isLocal: this.isLocalSimulation,
      timestamp: now
    });

    if (typeof this.onWatchdogTriggered === "function") {
      this.onWatchdogTriggered({ reason, timestamp: new Date().toISOString() });
    }

    // Si no es simulación local, emite el STOP por HTTP
    if (!this.isLocalSimulation) {
      this._dispatchHttpRequest("DETENER", CONFIG.CATALOGO.DETENER.id);
    }
  }

  /**
   * Desarma el sistema si el usuario oculta la pestaña o minimiza el navegador
   */
  _bindVisibilityWatchdog() {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (this.currentActiveCommand !== "NEUTRAL" && this.currentActiveCommand !== "DETENER") {
          this.triggerEmergencyStop("PAGINA_MINIMIZADA_O_OCULTA");
        }
      }
    });

    // NOTA: Se omite window.blur para permitir pruebas fluidas en pantalla dividida
    // (ej. Chrome al lado de Thunder Client / VS Code) sin enviar paradas accidentales.
  }

  _notifyStateChange(state) {
    if (typeof this.onCommandStateChange === "function") {
      this.onCommandStateChange(state);
    }
  }
}
