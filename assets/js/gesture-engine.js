/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: js/gesture-engine.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Motor matemático puro de clasificación de gestos espaciales.
 *              Calcula vectores, ángulos eulerianos normalizados, dead-zone,
 *              distancias euclidianas normalizadas por tamaño de palma y
 *              separa la confianza heurística de la certeza de lateralidad.
 * ============================================================================
 */

import { CONFIG } from "./config.js";

export class GestureEngine {
  constructor(customThresholds = {}) {
    this.thresholds = {
      deadZoneTiltRad: customThresholds.deadZoneTiltRad ?? CONFIG.GESTURES.DEAD_ZONE_TILT_RAD,
      activeTiltRad: customThresholds.activeTiltRad ?? CONFIG.GESTURES.ACTIVE_TILT_RAD,
      fingerCurlRatio: customThresholds.fingerCurlRatio ?? CONFIG.GESTURES.FINGER_CURL_THRESHOLD,
      pinchNormDistance: customThresholds.pinchNormDistance ?? CONFIG.GESTURES.PINCH_NORM_DISTANCE,
      hysteresisFactor: customThresholds.hysteresisFactor ?? CONFIG.GESTURES.HYSTERESIS_FACTOR
    };

    // Calibración de compensación angular y de centro neutro
    this.calibration = {
      leftTiltOffset: 0.0,
      rightTiltOffset: 0.0,
      pitchOffset: 0.0
    };
  }

  setCalibration(leftOffset = 0, rightOffset = 0, pitchOffset = 0) {
    this.calibration.leftTiltOffset = leftOffset;
    this.calibration.rightTiltOffset = rightOffset;
    this.calibration.pitchOffset = pitchOffset;
  }

  /**
   * Distancia euclidiana 3D entre dos puntos normalizados
   */
  distance3D(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dz = (p2.z || 0) - (p1.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * Distancia euclidiana 2D en plano de pantalla
   */
  distance2D(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Calcula métricas biomecánicas de una mano a partir de sus 21 landmarks
   */
  extractHandMetrics(landmarks) {
    if (!landmarks || landmarks.length < 21) return null;

    const wrist = landmarks[0];
    const thumbTip = landmarks[4];
    const indexMcp = landmarks[5];
    const indexPip = landmarks[6];
    const indexTip = landmarks[8];
    const middleMcp = landmarks[9];
    const middlePip = landmarks[10];
    const middleTip = landmarks[12];
    const ringMcp = landmarks[13];
    const ringPip = landmarks[14];
    const ringTip = landmarks[16];
    const pinkyMcp = landmarks[17];
    const pinkyPip = landmarks[18];
    const pinkyTip = landmarks[20];

    // Escala de referencia de la palma: Muñeca (0) a MCP Medio (9)
    const palmScale = this.distance3D(wrist, middleMcp) || 0.1;

    // Vector Muñeca -> MCP Medio en pantalla (Y invertida en pantalla: arriba es Y menor)
    const vx = middleMcp.x - wrist.x;
    const vy = -(middleMcp.y - wrist.y); // Positivo hacia arriba
    const vz = (middleMcp.z || 0) - (wrist.z || 0);

    // Ángulo de inclinación lateral (Roll): 0 = vertical hacia arriba, >0 = inclinación derecha, <0 = izquierda
    const tiltAngle = Math.atan2(vx, vy);

    // Inclinación hacia adelante / atrás (Pitch estimado por elevación Y vs escala)
    const pitchRatio = vy / palmScale;

    // Verificación de extensión de cada dedo comparando distancia al wrist y alineación
    const isExtended = (tip, pip, mcp) => {
      const distTipWrist = this.distance3D(tip, wrist);
      const distPipWrist = this.distance3D(pip, wrist);
      const distTipMcp = this.distance3D(tip, mcp);

      // Extendido hacia arriba o lateral
      const isExtendedUp = (distTipWrist > distPipWrist * 1.08) && (distTipMcp > palmScale * 0.45);

      // Extendido rectilíneo hacia abajo (MCP arriba de PIP, y PIP arriba de TIP en Y)
      const isExtendedDown = (tip.y > pip.y) && (pip.y > mcp.y) && ((tip.y - mcp.y) > palmScale * 0.45);

      return isExtendedUp || isExtendedDown;
    };

    const indexExtended = isExtended(indexTip, indexPip, indexMcp);
    const middleExtended = isExtended(middleTip, middlePip, middleMcp);
    const ringExtended = isExtended(ringTip, ringPip, ringMcp);
    const pinkyExtended = isExtended(pinkyTip, pinkyPip, pinkyMcp);

    // Pulgar: distancia normalizada de la punta al MCP del índice
    const thumbDistanceToIndex = this.distance3D(thumbTip, indexMcp) / palmScale;
    const thumbExtended = thumbDistanceToIndex > 0.60;

    // Puño cerrado: TODOS los dedos (incluido el pulgar) plegados hacia la palma
    const isFist = !thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended;

    // Mano completamente abierta
    const isOpenHand = indexExtended && middleExtended && ringExtended && pinkyExtended && thumbExtended;

    // Distancia normalizada entre pulgar e índice (Pellizco / Pinza)
    const pinchDistance = this.distance3D(thumbTip, indexTip) / palmScale;
    const isPinching = pinchDistance < this.thresholds.pinchNormDistance;

    // Dirección específica del dedo índice: ¿apunta hacia abajo rectilíneo?
    const indexPointingDown = (indexTip.y > indexPip.y) && (indexPip.y > indexMcp.y) && ((indexTip.y - indexMcp.y) > palmScale * 0.45);

    // Orientación general de la mano o dedos apuntando hacia abajo
    const handPointingDown = (middleTip.y > wrist.y) || (vy < -palmScale * 0.25);

    // ¿Pulgar apuntando claramente hacia arriba por encima de los nudillos?
    const thumbPointingUp = (indexMcp.y - thumbTip.y) > (palmScale * 0.35);

    return {
      palmScale,
      tiltAngle,
      pitchRatio,
      isFist,
      isOpenHand,
      isPinching,
      pinchDistance,
      indexPointingDown,
      handPointingDown,
      thumbPointingUp,
      fingers: {
        thumb: thumbExtended,
        index: indexExtended,
        middle: middleExtended,
        ring: ringExtended,
        pinky: pinkyExtended
      },
      raw: { vx, vy, vz }
    };
  }

  /**
   * Clasifica el gesto de la Mano Derecha (Navegación / Orugas)
   * REGLAS TOTALMENTE DIFERENCIADAS (Sin repetición con Mano Izquierda):
   * - Puño cerrado = DETENER (ID: 9) [Parada de emergencia prioritaria universal]
   * - Gesto en "L" (Pulgar e Índice en 90°) = RETROCEDER (ID: 2)
   * - Inclinación lateral izquierda = GIRAR_IZQUIERDA (ID: 3)
   * - Inclinación lateral derecha   = GIRAR_DERECHA (ID: 4)
   * - Palma abierta vertical (dedos hacia arriba) = AVANZAR (ID: 1)
   */
  classifyRightHand(metrics) {
    if (!metrics) return { commandName: "NEUTRAL", commandId: null, heuristicScore: 0.0, label: "Sin mano" };

    const f = metrics.fingers;

    // 1. Puño cerrado (4 dedos flexionados hacia la palma) = DETENER (Parada de emergencia prioritaria)
    if (!f.index && !f.middle && !f.ring && !f.pinky) {
      return {
        commandName: "DETENER",
        commandId: CONFIG.CATALOGO.DETENER.id,
        heuristicScore: 0.99,
        label: "Puño cerrado: DETENER"
      };
    }

    // 2. Gesto en "L" (Pulgar horizontal + Índice vertical a 90°, medio/anular/meñique cerrados) = RETROCEDER (ID: 2)
    // Totalmente único: no se confunde con BAJAR_BRAZO (índice abajo en mano izq) ni SUBIR_BRAZO (solo índice arriba en mano izq)
    const isLGesture = f.thumb && f.index && !f.middle && !f.ring && !f.pinky && !metrics.isPinching;
    const isRockGesture = f.index && f.pinky && !f.middle && !f.ring;
    if (isLGesture || isRockGesture) {
      return {
        commandName: "RETROCEDER",
        commandId: CONFIG.CATALOGO.RETROCEDER.id,
        heuristicScore: 0.96,
        label: isLGesture ? "Gesto en L (90°): RETROCEDER" : "Gesto Cuernos: RETROCEDER"
      };
    }

    const correctedTilt = metrics.tiltAngle - this.calibration.rightTiltOffset;
    const absTilt = Math.abs(correctedTilt);

    // 3. Inclinación Lateral (Giro Izquierda / Derecha con palma orientada hacia arriba)
    // En vista espejo (webcam frontal), inclinar hacia la izquierda del usuario genera tilt positivo
    if (correctedTilt > this.thresholds.activeTiltRad) {
      const score = Math.min(1.0, absTilt / (this.thresholds.activeTiltRad * 1.5));
      return {
        commandName: "GIRAR_IZQUIERDA",
        commandId: CONFIG.CATALOGO.GIRAR_IZQUIERDA.id,
        heuristicScore: Number(score.toFixed(2)),
        label: "Inclinación Izquierda: GIRAR_IZQ"
      };
    }

    // Inclinar hacia la derecha del usuario genera tilt negativo
    if (correctedTilt < -this.thresholds.activeTiltRad) {
      const score = Math.min(1.0, absTilt / (this.thresholds.activeTiltRad * 1.5));
      return {
        commandName: "GIRAR_DERECHA",
        commandId: CONFIG.CATALOGO.GIRAR_DERECHA.id,
        heuristicScore: Number(score.toFixed(2)),
        label: "Inclinación Derecha: GIRAR_DER"
      };
    }

    // 4. Palma abierta vertical (Dedos extendidos hacia arriba) = AVANZAR
    if (f.index || f.middle || f.ring || metrics.isOpenHand) {
      return {
        commandName: "AVANZAR",
        commandId: CONFIG.CATALOGO.AVANZAR.id,
        heuristicScore: 0.95,
        label: "Palma abierta: AVANZAR"
      };
    }

    return {
      commandName: "NEUTRAL",
      commandId: null,
      heuristicScore: 0.75,
      label: "Zona Neutra"
    };
  }

  /**
   * Clasifica el gesto de la Mano Izquierda (Mecanismos / Brazo y Carro)
   */
  classifyLeftHand(metrics) {
    if (!metrics) return { commandName: "NEUTRAL", commandId: null, heuristicScore: 0.0, label: "Sin mano" };

    const f = metrics.fingers;

    // 1. Pinza o pellizco entre Pulgar e Índice = GIRAR CARRO IZQUIERDA
    // (Tiene precedencia sobre puño porque el índice en pinza suele estar flexionado tocando el pulgar)
    if (metrics.isPinching && !f.middle && !f.ring && !f.pinky) {
      return {
        commandName: "GIRAR_CARRO_IZQ",
        commandId: CONFIG.CATALOGO.GIRAR_CARRO_IZQ.id,
        heuristicScore: 0.92,
        label: "Pinza Pulgar-Índice: GIRO_CARRO_IZQ"
      };
    }

    // 2. Si los 4 dedos (índice, medio, anular, meñique) están cerrados:
    if (!f.index && !f.middle && !f.ring && !f.pinky) {
      // Si el pulgar apunta hacia arriba claramente = SONIDO (Thumbs Up)
      if (metrics.thumbPointingUp) {
        return {
          commandName: "SONIDO",
          commandId: CONFIG.CATALOGO.SONIDO.id,
          heuristicScore: 0.95,
          label: "Pulgar arriba: SONIDO"
        };
      }
      // De lo contrario = Puño cerrado / DETENER
      return {
        commandName: "DETENER",
        commandId: CONFIG.CATALOGO.DETENER.id,
        heuristicScore: 0.99,
        label: "Puño cerrado: DETENER"
      };
    }

    // 3. Señal de Paz / Victoria (Índice y Medio extendidos) = Alternar LUCES
    if (f.index && f.middle && !f.ring && !f.pinky) {
      return {
        commandName: "LUCES",
        commandId: CONFIG.CATALOGO.LUCES.id,
        heuristicScore: 0.94,
        label: "Signo Victoria: LUCES"
      };
    }

    // 4. Solo Dedo Índice extendido (Arriba vs Abajo)
    if (f.index && !f.middle && !f.ring && !f.pinky) {
      if (metrics.indexPointingDown) {
        return {
          commandName: "BAJAR_BRAZO",
          commandId: CONFIG.CATALOGO.BAJAR_BRAZO.id,
          heuristicScore: 0.91,
          label: "Índice Abajo: BAJAR_BRAZO"
        };
      } else {
        return {
          commandName: "SUBIR_BRAZO",
          commandId: CONFIG.CATALOGO.SUBIR_BRAZO.id,
          heuristicScore: 0.95,
          label: "Índice Arriba: SUBIR_BRAZO"
        };
      }
    }

    // 6. Meñique extendido (o meñique + pulgar shaka) = GIRAR CARRO DERECHA
    if (f.pinky && !f.index && !f.middle && !f.ring) {
      return {
        commandName: "GIRAR_CARRO_DER",
        commandId: CONFIG.CATALOGO.GIRAR_CARRO_DER.id,
        heuristicScore: 0.90,
        label: "Meñique Extendido: GIRO_CARRO_DER"
      };
    }

    // 7. Mano abierta relajada = NEUTRAL
    if (metrics.isOpenHand) {
      return {
        commandName: "NEUTRAL",
        commandId: null,
        heuristicScore: 1.0,
        label: "Mano Abierta (Reposo)"
      };
    }

    return {
      commandName: "NEUTRAL",
      commandId: null,
      heuristicScore: 0.70,
      label: "Zona Neutra"
    };
  }

  /**
   * Procesa las dos manos y resuelve conflictos mediante prioridad de seguridad
   * @param {Array} rawHands - Lista de { landmarks, handednessCategory, isMirrored }
   */
  processFrame(rawHands, isMirrored = true) {
    let leftHandResult = null;
    let rightHandResult = null;
    let leftMetrics = null;
    let rightMetrics = null;

    if (Array.isArray(rawHands)) {
      rawHands.forEach(handData => {
        const { landmarks, handednessCategory } = handData;
        if (!landmarks || landmarks.length < 21) return;

        // Lateralidad anatómica reportada por MediaPipe
        const physicalRole = handednessCategory;

        const metrics = this.extractHandMetrics(landmarks);

        if (physicalRole === "Left") {
          leftMetrics = metrics;
          leftHandResult = this.classifyLeftHand(metrics);
        } else if (physicalRole === "Right") {
          rightMetrics = metrics;
          rightHandResult = this.classifyRightHand(metrics);
        }
      });
    }

    // --- REGLAS DE SEGURIDAD Y RESOLUCIÓN DE CONFLICTOS ---
    // Regla 1: Ambos puños cerrados = PARADA DE EMERGENCIA INMEDIATA
    if (leftMetrics?.isFist && rightMetrics?.isFist) {
      return {
        commandName: "DETENER",
        commandId: CONFIG.CATALOGO.DETENER.id,
        heuristicScore: 1.0,
        sourceHand: "AMBAS",
        reason: "DOBLE_PUÑO_CERRADO",
        left: leftHandResult,
        right: rightHandResult
      };
    }

    // Regla 2: Cualquier puño cerrado = DETENER
    if (leftHandResult?.commandName === "DETENER" || rightHandResult?.commandName === "DETENER") {
      return {
        commandName: "DETENER",
        commandId: CONFIG.CATALOGO.DETENER.id,
        heuristicScore: 0.99,
        sourceHand: leftHandResult?.commandName === "DETENER" ? "IZQUIERDA" : "DERECHA",
        reason: "PUÑO_CERRADO_SEGURIDAD",
        left: leftHandResult,
        right: rightHandResult
      };
    }

    // Regla 3: Un solo movimiento activo a la vez (Exclusión mutua)
    // Si la mano derecha solicita traslación, tiene prioridad sobre actuadores auxiliares
    if (rightHandResult && rightHandResult.commandName !== "NEUTRAL") {
      return {
        commandName: rightHandResult.commandName,
        commandId: rightHandResult.commandId,
        heuristicScore: rightHandResult.heuristicScore,
        sourceHand: "DERECHA",
        reason: rightHandResult.label,
        left: leftHandResult,
        right: rightHandResult
      };
    }

    // Regla 4: Si no hay traslación, se evalúan mecanismos de la mano izquierda
    if (leftHandResult && leftHandResult.commandName !== "NEUTRAL") {
      return {
        commandName: leftHandResult.commandName,
        commandId: leftHandResult.commandId,
        heuristicScore: leftHandResult.heuristicScore,
        sourceHand: "IZQUIERDA",
        reason: leftHandResult.label,
        left: leftHandResult,
        right: rightHandResult
      };
    }

    // Regla 5: Estado neutro
    return {
      commandName: "NEUTRAL",
      commandId: null,
      heuristicScore: 1.0,
      sourceHand: "NINGUNA",
      reason: "ZONA_NEUTRA_REPOSO",
      left: leftHandResult,
      right: rightHandResult
    };
  }
}
