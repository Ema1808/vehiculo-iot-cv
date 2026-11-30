/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/ws-client.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Cliente WebSocket resiliente con reconexión exponencial,
 *              filtrado de eventos por vehículo y distinción de capas telemétricas.
 * ============================================================================
 */

import { CONFIG } from "./config.js";

export class WebSocketClient {
  constructor(url = CONFIG.NETWORK.WS_URL) {
    this.url = url;
    this.ws = null;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = CONFIG.NETWORK.WS_RECONNECT_MAX;
    this.baseDelayMs = CONFIG.NETWORK.WS_RECONNECT_BASE_DELAY_MS;
    this.shouldReconnect = true;
    this.statusCallback = null;
  }

  onStatusChange(callback) {
    this.statusCallback = callback;
  }

  on(eventType, callback) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType).push(callback);
  }

  emit(eventType, data) {
    if (this.listeners.has(eventType)) {
      this.listeners.get(eventType).forEach(cb => {
        try { cb(data); } catch (e) { console.error("Error en listener WSS:", e); }
      });
    }
  }

  setUrl(newUrl) {
    if (this.url !== newUrl) {
      this.disconnect();
      this.url = newUrl;
      this.shouldReconnect = true;
      this.reconnectAttempts = 0;
      this.connect();
    }
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this._updateStatus("CONNECTING");

    try {
      const token = sessionStorage.getItem("iot_auth_token");
      let fullUrl = this.url;
      if (token) {
        const separator = fullUrl.includes("?") ? "&" : "?";
        fullUrl += `${separator}token=${encodeURIComponent(token)}`;
      }

      this.ws = new WebSocket(fullUrl);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this._updateStatus("ONLINE");
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.emit("message", payload);
          if (payload.tipo) {
            this.emit(payload.tipo, payload);
          }
        } catch (e) {
          console.warn("Mensaje WSS no JSON recibido:", event.data);
        }
      };

      this.ws.onerror = () => {
        this._updateStatus("ERROR");
      };

      this.ws.onclose = () => {
        this._updateStatus("DISCONNECTED");
        if (this.shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          // Reconexión con retroceso exponencial acotado
          const delay = Math.min(this.baseDelayMs * Math.pow(1.5, this.reconnectAttempts - 1), 15000);
          setTimeout(() => this.connect(), delay);
        }
      };
    } catch (e) {
      this._updateStatus("DISCONNECTED");
    }
  }

  _updateStatus(status) {
    if (typeof this.statusCallback === "function") {
      this.statusCallback(status);
    }
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._updateStatus("DISCONNECTED");
  }
}
