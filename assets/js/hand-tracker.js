/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/hand-tracker.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Envoltorio modular para MediaPipe Tasks Vision Hand Landmarker.
 *              Opera en modo VIDEO a 30 FPS con tiempo monotónico.
 * ============================================================================
 */

import { CONFIG } from "./config.js";

export class HandTracker {
  constructor(options = {}) {
    this.handLandmarker = null;
    this.isReady = false;
    this.isLoading = false;
    this.lastVideoTime = -1;
    this.lastProcessTime = 0;
    this.targetFrameInterval = 1000 / (options.targetFps || CONFIG.MEDIAPIPE.TARGET_FPS);
    this.onProgress = options.onProgress || null;
  }

  async initialize() {
    if (this.isReady && this.handLandmarker) return;
    if (this.isLoading) return;

    this.isLoading = true;
    this._reportProgress("Descargando runtime WASM de MediaPipe (v" + CONFIG.MEDIAPIPE.VERSION + ")...");

    try {
      // Importación dinámica del bundle ES Module oficial fijado
      const visionModule = await import(
        `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CONFIG.MEDIAPIPE.VERSION}/vision_bundle.mjs`
      );

      const { FilesetResolver, HandLandmarker } = visionModule;

      this._reportProgress("Inicializando motor gráfico y cargando modelo HandLandmarker float16...");
      const vision = await FilesetResolver.forVisionTasks(CONFIG.MEDIAPIPE.WASM_URL);

      this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: CONFIG.MEDIAPIPE.MODEL_URL,
          delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: CONFIG.MEDIAPIPE.NUM_HANDS,
        minHandDetectionConfidence: CONFIG.MEDIAPIPE.MIN_DETECTION_CONFIDENCE,
        minTrackingConfidence: CONFIG.MEDIAPIPE.MIN_TRACKING_CONFIDENCE,
        minHandPresenceConfidence: CONFIG.MEDIAPIPE.MIN_PRESENCE_CONFIDENCE
      });

      this.isReady = true;
      this.isLoading = false;
      this._reportProgress("MediaPipe HandLandmarker listo para inferencia en tiempo real.");
      return true;
    } catch (err) {
      this.isLoading = false;
      this.isReady = false;
      console.warn("Fallo GPU en MediaPipe, intentando respaldo CPU:", err);

      // Reintento de respaldo en CPU si WebGL/WebGPU falla en el navegador
      try {
        const visionModule = await import(
          `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CONFIG.MEDIAPIPE.VERSION}/vision_bundle.mjs`
        );
        const { FilesetResolver, HandLandmarker } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(CONFIG.MEDIAPIPE.WASM_URL);
        this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: CONFIG.MEDIAPIPE.MODEL_URL,
            delegate: "CPU"
          },
          runningMode: "VIDEO",
          numHands: CONFIG.MEDIAPIPE.NUM_HANDS
        });
        this.isReady = true;
        this._reportProgress("MediaPipe inicializado exitosamente en modo CPU.");
        return true;
      } catch (cpuErr) {
        this._reportProgress("Error crítico al inicializar MediaPipe Tasks Vision.");
        throw cpuErr;
      }
    }
  }

  detect(videoElement, now = performance.now()) {
    if (!this.isReady || !this.handLandmarker || !videoElement) {
      return null;
    }

    // Filtro de tasa de cuadros: evitar sobrecargar el hilo principal
    if (now - this.lastProcessTime < this.targetFrameInterval) {
      return null;
    }

    // Solo procesar si el fotograma de video avanzó
    if (videoElement.currentTime === this.lastVideoTime) {
      return null;
    }

    this.lastVideoTime = videoElement.currentTime;
    this.lastProcessTime = now;

    try {
      const results = this.handLandmarker.detectForVideo(videoElement, now);
      return results;
    } catch (e) {
      console.error("Error durante inferencia HandLandmarker:", e);
      return null;
    }
  }

  close() {
    if (this.handLandmarker) {
      try {
        this.handLandmarker.close();
      } catch (_) {}
      this.handLandmarker = null;
    }
    this.isReady = false;
    this.isLoading = false;
  }

  _reportProgress(msg) {
    if (typeof this.onProgress === "function") {
      this.onProgress(msg);
    }
  }
}
