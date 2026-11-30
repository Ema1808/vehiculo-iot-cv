/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: tests/synthetic-landmarks.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Generador determinista de fixtures de 21 landmarks sintéticos
 *              con geometría anatómica real para pruebas unitarias.
 * ============================================================================
 */

export class SyntheticLandmarks {
  /**
   * Crea una mano base abierta en posición vertical (Muñeca en 0.5, 0.70)
   */
  static createBaseHand(originX = 0.5, originY = 0.70, scale = 0.15) {
    const lms = [];
    // 0: Wrist (Muñeca)
    lms[0] = { x: originX, y: originY, z: 0.0 };

    // 1-4: Thumb (Pulgar extendido hacia afuera y arriba)
    lms[1] = { x: originX - scale * 0.25, y: originY - scale * 0.20, z: -0.01 };
    lms[2] = { x: originX - scale * 0.48, y: originY - scale * 0.35, z: -0.02 };
    lms[3] = { x: originX - scale * 0.65, y: originY - scale * 0.55, z: -0.03 };
    lms[4] = { x: originX - scale * 0.78, y: originY - scale * 0.72, z: -0.04 }; // Thumb Tip

    // 5-8: Index (Índice extendido arriba)
    lms[5] = { x: originX - scale * 0.30, y: originY - scale * 0.75, z: 0.0 }; // MCP (0.5875)
    lms[6] = { x: originX - scale * 0.30, y: originY - scale * 1.05, z: -0.01 }; // PIP (0.5425)
    lms[7] = { x: originX - scale * 0.30, y: originY - scale * 1.30, z: -0.02 }; // DIP
    lms[8] = { x: originX - scale * 0.30, y: originY - scale * 1.55, z: -0.03 }; // Tip (0.4675)

    // 9-12: Middle (Medio extendido arriba)
    lms[9] = { x: originX, y: originY - scale * 0.80, z: 0.0 }; // MCP (0.5800)
    lms[10] = { x: originX, y: originY - scale * 1.15, z: -0.01 }; // PIP
    lms[11] = { x: originX, y: originY - scale * 1.40, z: -0.02 }; // DIP
    lms[12] = { x: originX, y: originY - scale * 1.65, z: -0.03 }; // Tip

    // 13-16: Ring (Anular extendido arriba)
    lms[13] = { x: originX + scale * 0.28, y: originY - scale * 0.74, z: 0.0 }; // MCP
    lms[14] = { x: originX + scale * 0.28, y: originY - scale * 1.05, z: -0.01 };
    lms[15] = { x: originX + scale * 0.28, y: originY - scale * 1.28, z: -0.02 };
    lms[16] = { x: originX + scale * 0.28, y: originY - scale * 1.50, z: -0.03 };

    // 17-20: Pinky (Meñique extendido arriba)
    lms[17] = { x: originX + scale * 0.50, y: originY - scale * 0.65, z: 0.0 }; // MCP
    lms[18] = { x: originX + scale * 0.50, y: originY - scale * 0.88, z: -0.01 };
    lms[19] = { x: originX + scale * 0.50, y: originY - scale * 1.08, z: -0.02 };
    lms[20] = { x: originX + scale * 0.50, y: originY - scale * 1.28, z: -0.03 };

    return lms;
  }

  /**
   * Mano completamente abierta y relajada
   */
  static createOpenHand(scale = 0.15) {
    return this.createBaseHand(0.5, 0.70, scale);
  }

  /**
   * Gesto en "L": Pulgar horizontal e Índice vertical extendidos a 90°, demás dedos cerrados (Retroceder)
   */
  static createLGesture(scale = 0.15) {
    const lms = this.createPointingIndex(true, scale);
    const originY = 0.70;
    // Extender pulgar horizontalmente a 90° respecto al índice
    lms[1] = { x: 0.5 - scale * 0.25, y: originY - scale * 0.15, z: 0.0 };
    lms[2] = { x: 0.5 - scale * 0.48, y: originY - scale * 0.25, z: 0.0 };
    lms[3] = { x: 0.5 - scale * 0.65, y: originY - scale * 0.30, z: 0.0 };
    lms[4] = { x: 0.5 - scale * 0.85, y: originY - scale * 0.32, z: 0.0 };
    return lms;
  }

  /**
   * Mano con dedos extendidos orientados hacia abajo (Retroceder)
   */
  static createHandPointingDown(scale = 0.15) {
    const originX = 0.5;
    const originY = 0.30;
    const lms = [];
    lms[0] = { x: originX, y: originY, z: 0.0 };

    // 1-4: Pulgar
    lms[1] = { x: originX - scale * 0.25, y: originY + scale * 0.20, z: -0.01 };
    lms[2] = { x: originX - scale * 0.48, y: originY + scale * 0.35, z: -0.02 };
    lms[3] = { x: originX - scale * 0.65, y: originY + scale * 0.55, z: -0.03 };
    lms[4] = { x: originX - scale * 0.78, y: originY + scale * 0.72, z: -0.04 };

    // 5-8: Índice hacia abajo
    lms[5] = { x: originX - scale * 0.30, y: originY + scale * 0.75, z: 0.0 };
    lms[6] = { x: originX - scale * 0.30, y: originY + scale * 1.05, z: -0.01 };
    lms[7] = { x: originX - scale * 0.30, y: originY + scale * 1.30, z: -0.02 };
    lms[8] = { x: originX - scale * 0.30, y: originY + scale * 1.55, z: -0.03 };

    // 9-12: Medio hacia abajo
    lms[9] = { x: originX, y: originY + scale * 0.80, z: 0.0 };
    lms[10] = { x: originX, y: originY + scale * 1.15, z: -0.01 };
    lms[11] = { x: originX, y: originY + scale * 1.40, z: -0.02 };
    lms[12] = { x: originX, y: originY + scale * 1.65, z: -0.03 };

    // 13-16: Anular hacia abajo
    lms[13] = { x: originX + scale * 0.28, y: originY + scale * 0.74, z: 0.0 };
    lms[14] = { x: originX + scale * 0.28, y: originY + scale * 1.05, z: -0.01 };
    lms[15] = { x: originX + scale * 0.28, y: originY + scale * 1.28, z: -0.02 };
    lms[16] = { x: originX + scale * 0.28, y: originY + scale * 1.50, z: -0.03 };

    // 17-20: Meñique hacia abajo
    lms[17] = { x: originX + scale * 0.50, y: originY + scale * 0.65, z: 0.0 };
    lms[18] = { x: originX + scale * 0.50, y: originY + scale * 0.88, z: -0.01 };
    lms[19] = { x: originX + scale * 0.50, y: originY + scale * 1.08, z: -0.02 };
    lms[20] = { x: originX + scale * 0.50, y: originY + scale * 1.28, z: -0.03 };

    return lms;
  }

  /**
   * Puño cerrado: dedos doblados hacia adentro con puntas replegadas hacia la palma
   */
  static createFist(scale = 0.15) {
    const lms = this.createBaseHand(0.5, 0.70, scale);
    const originY = 0.70;

    // Nudillos MCP fijos en su lugar
    // Puntas plegadas hacia adentro de la palma (cerca de la muñeca)
    // Índice
    lms[6] = { x: lms[5].x, y: originY - scale * 0.95, z: 0.03 }; // PIP
    lms[7] = { x: lms[5].x, y: originY - scale * 0.85, z: 0.05 }; // DIP
    lms[8] = { x: lms[5].x, y: originY - scale * 0.45, z: 0.06 }; // TIP plegado en palma

    // Medio
    lms[10] = { x: lms[9].x, y: originY - scale * 1.00, z: 0.03 };
    lms[11] = { x: lms[9].x, y: originY - scale * 0.90, z: 0.05 };
    lms[12] = { x: lms[9].x, y: originY - scale * 0.45, z: 0.06 };

    // Anular
    lms[14] = { x: lms[13].x, y: originY - scale * 0.95, z: 0.03 };
    lms[15] = { x: lms[13].x, y: originY - scale * 0.85, z: 0.05 };
    lms[16] = { x: lms[13].x, y: originY - scale * 0.45, z: 0.06 };

    // Meñique
    lms[18] = { x: lms[17].x, y: originY - scale * 0.85, z: 0.03 };
    lms[19] = { x: lms[17].x, y: originY - scale * 0.75, z: 0.05 };
    lms[20] = { x: lms[17].x, y: originY - scale * 0.40, z: 0.06 };

    // Pulgar replegado externamente sobre el nudillo PIP del índice (landmark 6)
    lms[2] = { x: 0.5 - scale * 0.20, y: originY - scale * 0.40, z: 0.04 };
    lms[3] = { x: 0.5 - scale * 0.25, y: originY - scale * 0.65, z: 0.06 };
    lms[4] = { x: lms[6].x - 0.01, y: lms[6].y, z: 0.08 }; // Sobre PIP externo del índice

    return lms;
  }

  /**
   * Mano con rotación lateral en radianes (Roll)
   */
  static createTiltedHand(angleRad, pitchRatio = 1.0, scale = 0.15) {
    const base = this.createBaseHand(0.5, 0.70, scale);
    const pivot = base[0]; // Muñeca
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);

    return base.map(p => {
      const dx = p.x - pivot.x;
      const dy = p.y - pivot.y;
      return {
        x: pivot.x + (dx * cos - dy * sin),
        y: pivot.y + (dx * sin + dy * cos) * (1 / pitchRatio),
        z: p.z
      };
    });
  }

  /**
   * Dedo índice apuntando hacia arriba o hacia abajo con los demás plegados
   */
  static createPointingIndex(pointingUp = true, scale = 0.15) {
    const lms = this.createFist(scale);
    const originY = 0.70;

    if (pointingUp) {
      // Índice extendido verticalmente hacia arriba
      lms[6] = { x: lms[5].x, y: originY - scale * 1.05, z: -0.01 };
      lms[7] = { x: lms[5].x, y: originY - scale * 1.30, z: -0.02 };
      lms[8] = { x: lms[5].x, y: originY - scale * 1.55, z: -0.03 };
    } else {
      // Índice extendido rectilíneo hacia abajo (pasando la muñeca en Y)
      lms[6] = { x: lms[5].x, y: originY - scale * 0.30, z: -0.01 };
      lms[7] = { x: lms[5].x, y: originY + scale * 0.05, z: -0.02 };
      lms[8] = { x: lms[5].x, y: originY + scale * 0.40, z: -0.03 };
    }
    return lms;
  }

  /**
   * Pinza o pellizco entre pulgar e índice
   */
  static createPinch(scale = 0.15) {
    const lms = this.createFist(scale);
    const originY = 0.70;

    // Extender el índice para formar el arco de pinza con el pulgar
    lms[6] = { x: 0.5 - scale * 0.25, y: originY - scale * 0.95, z: 0.0 };
    lms[7] = { x: 0.5 - scale * 0.35, y: originY - scale * 1.10, z: 0.0 };

    // Punta de pulgar (4) y punta de índice (8) tocándose
    const pinchCoord = { x: 0.5 - scale * 0.40, y: originY - scale * 1.00, z: 0.0 };
    lms[4] = { ...pinchCoord };
    lms[8] = { ...pinchCoord };
    return lms;
  }

  /**
   * Señal de Victoria (Índice y Medio extendidos en V)
   */
  static createVictorySign(scale = 0.15) {
    const lms = this.createFist(scale);
    const originY = 0.70;

    // Índice hacia arriba-izquierda
    lms[6] = { x: lms[5].x - scale * 0.10, y: originY - scale * 1.05, z: -0.01 };
    lms[7] = { x: lms[5].x - scale * 0.20, y: originY - scale * 1.30, z: -0.02 };
    lms[8] = { x: lms[5].x - scale * 0.30, y: originY - scale * 1.55, z: -0.03 };

    // Medio hacia arriba-derecha
    lms[10] = { x: lms[9].x + scale * 0.10, y: originY - scale * 1.15, z: -0.01 };
    lms[11] = { x: lms[9].x + scale * 0.20, y: originY - scale * 1.40, z: -0.02 };
    lms[12] = { x: lms[9].x + scale * 0.30, y: originY - scale * 1.65, z: -0.03 };

    return lms;
  }

  /**
   * Pulgar arriba (Thumbs Up) con los 4 dedos cerrados
   */
  static createThumbsUp(scale = 0.15) {
    const lms = this.createFist(scale);
    const originY = 0.70;

    // Pulgar extendido verticalmente hacia arriba
    lms[2] = { x: 0.5 - scale * 0.30, y: originY - scale * 0.50, z: 0.0 };
    lms[3] = { x: 0.5 - scale * 0.30, y: originY - scale * 0.85, z: 0.0 };
    lms[4] = { x: 0.5 - scale * 0.30, y: originY - scale * 1.20, z: 0.0 }; // Punta arriba
    return lms;
  }
}
