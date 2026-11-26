/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/ui.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Controlador de interfaz gráfica, renderizado Canvas de landmarks
 *              en tiempo real, HUD telemétrico, consola acotada y accesibilidad.
 *              No utiliza innerHTML con datos remotos por seguridad.
 * ============================================================================
 */

import { CONFIG } from "./config.js";

// Conexiones esqueléticas de la mano (MediaPipe 21 landmarks)
const HAND_CONNECTIONS = [
  // Pulgar
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Índice
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Medio
  [0, 9], [9, 10], [10, 11], [11, 12],
  // Anular
  [0, 13], [13, 14], [14, 15], [15, 16],
  // Meñique
  [0, 17], [17, 18], [18, 19], [19, 20],
  // Palma
  [5, 9], [9, 13], [13, 17]
];

export class UIManager {
  constructor() {
    this.canvas = document.getElementById("canvas-overlay");
    this.ctx = this.canvas ? this.canvas.getContext("2d") : null;

    // Elementos del HUD
    this.lblGestureName = document.getElementById("hud-gesture-name");
    this.lblGestureScore = document.getElementById("hud-gesture-score");
    this.lblCommandReq = document.getElementById("hud-command-req");
    this.lblHttpAccept = document.getElementById("hud-http-accept");
    this.lblWssLastEvent = document.getElementById("hud-wss-last-event");
    this.badgeArmed = document.getElementById("badge-armed-status");
    this.badgeMode = document.getElementById("badge-mode-status");

    // Indicadores de conectividad
    this.dotApi = document.getElementById("dot-api");
    this.lblApi = document.getElementById("lbl-api");
    this.dotWss = document.getElementById("dot-wss");
    this.lblWss = document.getElementById("lbl-wss");
    this.dotRds = document.getElementById("dot-rds");
    this.lblRds = document.getElementById("lbl-rds");

    // Consola de telemetría acotada
    this.consoleContainer = document.getElementById("console-logs");
    this.maxLogs = 60;
  }

  resizeCanvasToVideo(videoElement) {
    if (!this.canvas || !videoElement) return;
    const w = videoElement.videoWidth || 640;
    const h = videoElement.videoHeight || 480;

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  clearCanvas() {
    if (!this.ctx || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Renderiza el esqueleto de 21 landmarks por mano
   */
  drawHands(handsData, isMirrored = true) {
    if (!this.ctx || !this.canvas) return;
    this.clearCanvas();

    if (!Array.isArray(handsData) || handsData.length === 0) return;

    const w = this.canvas.width;
    const h = this.canvas.height;

    handsData.forEach(hand => {
      const { landmarks, handednessCategory } = hand;
      if (!landmarks) return;

      // Determinación de lateralidad física según modo espejo
      let physicalRole = handednessCategory;
      if (isMirrored) {
        physicalRole = handednessCategory === "Left" ? "Right" : "Left";
      }

      const isLeft = physicalRole === "Left";
      const handColor = isLeft ? "#00e5ff" : "#ff9100"; // Cyan para Orugas / Naranja para Brazo
      const tipColor = "#00ff66";

      // Coordenada transformada para modo espejo
      const getX = (normX) => isMirrored ? (1 - normX) * w : normX * w;
      const getY = (normY) => normY * h;

      // 1. Dibujar conexiones esqueléticas (Huesos)
      this.ctx.lineWidth = 3;
      this.ctx.strokeStyle = handColor;

      HAND_CONNECTIONS.forEach(([startIdx, endIdx]) => {
        const p1 = landmarks[startIdx];
        const p2 = landmarks[endIdx];
        this.ctx.beginPath();
        this.ctx.moveTo(getX(p1.x), getY(p1.y));
        this.ctx.lineTo(getX(p2.x), getY(p2.y));
        this.ctx.stroke();
      });

      // 2. Dibujar puntos (Landmarks 0 a 20)
      landmarks.forEach((p, idx) => {
        const x = getX(p.x);
        const y = getY(p.y);
        const isTip = [4, 8, 12, 16, 20].includes(idx);
        const radius = isTip ? 5 : (idx === 0 ? 6 : 3.5);

        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, 2 * Math.PI);
        this.ctx.fillStyle = isTip ? tipColor : handColor;
        this.ctx.fill();
        this.ctx.strokeStyle = "#ffffff";
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
      });

      // 3. Etiqueta flotante sobre la muñeca
      const wrist = landmarks[0];
      const wx = getX(wrist.x);
      const wy = getY(wrist.y);

      this.ctx.font = "bold 12px monospace";
      this.ctx.fillStyle = "#000000";
      const labelText = isLeft ? "IZQ (Orugas)" : "DER (Brazo/Carro)";
      const textWidth = this.ctx.measureText(labelText).width;

      this.ctx.fillRect(wx - textWidth / 2 - 4, wy + 10, textWidth + 8, 18);
      this.ctx.fillStyle = handColor;
      this.ctx.fillText(labelText, wx - textWidth / 2, wy + 23);
    });
  }

  /**
   * Actualiza los paneles informativos del HUD
   */
  updateHUD(state) {
    if (!state) return;

    // Gesto Activo
    if (this.lblGestureName) {
      this.lblGestureName.textContent = state.command || "NEUTRAL";
      this.lblGestureName.className = `badge fs-5 px-3 py-1 ${this._getCommandBadgeClass(state.command)}`;
    }

    // Puntaje Heurístico (Claramente etiquetado)
    if (this.lblGestureScore) {
      const scoreVal = state.result?.heuristicScore != null ? Math.round(state.result.heuristicScore * 100) : 100;
      this.lblGestureScore.textContent = `Heurística: ${scoreVal}%`;
    }

    // Comando Solicitado
    if (this.lblCommandReq) {
      const cmdId = state.commandId != null ? `[ID: ${state.commandId}]` : "--";
      this.lblCommandReq.textContent = `${state.command || "NEUTRAL"} ${cmdId}`;
    }

    // Estado Armado / Desarmado
    if (this.badgeArmed) {
      if (state.isArmed) {
        this.badgeArmed.textContent = "ARMADO (TRANSMITIENDO)";
        this.badgeArmed.className = "badge bg-danger px-2 py-1";
      } else {
        this.badgeArmed.textContent = "DESARMADO (SEGURO)";
        this.badgeArmed.className = "badge bg-secondary px-2 py-1";
      }
    }

    // Modo Simulación Local vs Red Real
    if (this.badgeMode) {
      if (state.isLocal) {
        this.badgeMode.textContent = "MODO: SIMULACIÓN LOCAL";
        this.badgeMode.className = "badge bg-info text-dark px-2 py-1";
      } else {
        this.badgeMode.textContent = "MODO: ENLACE AWS REAL";
        this.badgeMode.className = "badge bg-success px-2 py-1";
      }
    }

    // Resaltar en tiempo real la fila del gesto detectado en el catálogo
    const activeCmdId = state.commandId != null ? String(state.commandId) : null;
    document.querySelectorAll(".gesture-catalog-row").forEach(row => {
      if (activeCmdId && row.dataset.commandId === activeCmdId) {
        row.classList.add("table-active-gesture");
      } else {
        row.classList.remove("table-active-gesture");
      }
    });
  }

  setHttpState(status, message = "") {
    if (!this.lblHttpAccept) return;
    switch (status) {
      case "SENDING":
        this.lblHttpAccept.textContent = "Enviando POST...";
        this.lblHttpAccept.className = "badge bg-warning text-dark";
        break;
      case "ACCEPTED":
        this.lblHttpAccept.textContent = `200 OK (${message || "Aceptado"})`;
        this.lblHttpAccept.className = "badge bg-success";
        break;
      case "ERROR":
        this.lblHttpAccept.textContent = `Error: ${message || "Fallo HTTP"}`;
        this.lblHttpAccept.className = "badge bg-danger";
        break;
      case "LOCAL":
      default:
        this.lblHttpAccept.textContent = "Simulación local (Sin envío)";
        this.lblHttpAccept.className = "badge bg-secondary";
        break;
    }
  }

  setWssLastEvent(eventData) {
    if (!this.lblWssLastEvent) return;
    if (!eventData) {
      this.lblWssLastEvent.textContent = "--";
      return;
    }

    const tipo = eventData.tipo || "EVENTO";
    const cmd = eventData.comando || eventData.id_comando || "";
    const origin = eventData.origen || "";
    this.lblWssLastEvent.textContent = `${tipo}: ${cmd} [${origin}]`;
  }

  // --- INDICADORES DE CONECTIVIDAD DE RED ---

  setApiStatus(status) {
    this._setBadge(this.dotApi, this.lblApi, status === "ONLINE" ? "bg-success" : (status === "CHECKING" ? "bg-warning" : "bg-danger"), status);
  }

  setWssStatus(status) {
    this._setBadge(this.dotWss, this.lblWss, status === "ONLINE" ? "bg-success" : (status === "CONNECTING" ? "bg-warning" : "bg-danger"), status);
  }

  setRdsStatus(status) {
    this._setBadge(this.dotRds, this.lblRds, status === "ONLINE" ? "bg-success" : "bg-secondary", status === "ONLINE" ? "Disponible" : "Sin verificar");
  }

  _setBadge(dot, lbl, bgClass, text) {
    if (dot) dot.className = `status-indicator ${bgClass}`;
    if (lbl) lbl.textContent = text;
  }

  /**
   * Agrega una línea a la consola acotada con marca de tiempo
   */
  log(message, type = "info") {
    if (!this.consoleContainer) return;

    const timeStr = new Date().toLocaleTimeString("es-MX", { hour12: false });
    const logItem = document.createElement("div");
    logItem.className = `console-entry entry-${type}`;

    const timeSpan = document.createElement("span");
    timeSpan.className = "text-secondary font-monospace me-2";
    timeSpan.textContent = `[${timeStr}]`;

    const textSpan = document.createElement("span");
    textSpan.textContent = message;

    logItem.appendChild(timeSpan);
    logItem.appendChild(textSpan);

    this.consoleContainer.appendChild(logItem);

    // Limitar el número de elementos para no degradar rendimiento
    while (this.consoleContainer.children.length > this.maxLogs) {
      this.consoleContainer.removeChild(this.consoleContainer.firstChild);
    }

    this.consoleContainer.scrollTop = this.consoleContainer.scrollHeight;
  }

  _getCommandBadgeClass(cmd) {
    switch (cmd) {
      case "DETENER": return "bg-danger text-light fw-bold animate-pulse";
      case "AVANZAR":
      case "RETROCEDER":
      case "GIRAR_IZQUIERDA":
      case "GIRAR_DERECHA": return "bg-primary text-light";
      case "SUBIR_BRAZO":
      case "BAJAR_BRAZO":
      case "GIRAR_CARRO_IZQ":
      case "GIRAR_CARRO_DER": return "bg-warning text-dark";
      case "LUCES":
      case "SONIDO": return "bg-info text-dark";
      default: return "bg-secondary text-light";
    }
  }
}
