/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/camera.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Administrador seguro de cámara local vía getUserMedia.
 *              No graba ni transmite video hacia ningún servidor de red.
 * ============================================================================
 */

export class CameraManager {
  constructor(videoElement, options = {}) {
    this.video = videoElement;
    this.stream = null;
    this.isActive = false;
    this.isMirrored = options.mirrored ?? true;
    this.preferredWidth = options.width || 640;
    this.preferredHeight = options.height || 480;
    this.onStateChange = options.onStateChange || null;
    this.onError = options.onError || null;

    this._applyMirrorStyle();
  }

  _applyMirrorStyle() {
    if (this.video) {
      this.video.style.transform = this.isMirrored ? "scaleX(-1)" : "scaleX(1)";
    }
  }

  setMirrored(mirrored) {
    this.isMirrored = Boolean(mirrored);
    this._applyMirrorStyle();
  }

  async start() {
    if (this.isActive && this.stream) {
      return this.video;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error("El navegador no soporta captura de video getUserMedia en este contexto.");
      this._notifyError(err);
      throw err;
    }

    const constraints = {
      audio: false,
      video: {
        width: { ideal: this.preferredWidth },
        height: { ideal: this.preferredHeight },
        facingMode: "user"
      }
    };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.video.srcObject = this.stream;

      await new Promise((resolve) => {
        this.video.onloadedmetadata = () => {
          this.video.play().then(resolve);
        };
      });

      this.isActive = true;
      this._notifyState(true);
      return this.video;
    } catch (error) {
      this.isActive = false;
      this._releaseTracks();
      let userFriendlyMsg = "No se pudo acceder a la cámara.";
      if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
        userFriendlyMsg = "Permiso de cámara denegado por el usuario o por la política del navegador.";
      } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
        userFriendlyMsg = "No se encontró ningún dispositivo de cámara conectado.";
      } else if (error.name === "NotReadableError" || error.name === "TrackStartError") {
        userFriendlyMsg = "La cámara está siendo utilizada por otra aplicación.";
      }
      const wrappedError = new Error(userFriendlyMsg);
      this._notifyError(wrappedError);
      throw wrappedError;
    }
  }

  stop() {
    this._releaseTracks();
    if (this.video) {
      this.video.srcObject = null;
    }
    this.isActive = false;
    this._notifyState(false);
  }

  _releaseTracks() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (_) {}
      });
      this.stream = null;
    }
  }

  getVideoDimensions() {
    if (!this.video || !this.isActive) return { width: 0, height: 0 };
    return {
      width: this.video.videoWidth || this.preferredWidth,
      height: this.video.videoHeight || this.preferredHeight
    };
  }

  _notifyState(active) {
    if (typeof this.onStateChange === "function") {
      this.onStateChange({ active, mirrored: this.isMirrored });
    }
  }

  _notifyError(err) {
    if (typeof this.onError === "function") {
      this.onError(err);
    }
  }
}
