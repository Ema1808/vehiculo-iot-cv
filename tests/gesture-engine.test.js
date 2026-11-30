/**
 * ============================================================================
 * PROYECTO: LABORATORIO DE VISIÓN POR COMPUTADORA PARA IoT (CV-GESTURE-LAB)
 * ARCHIVO: tests/gesture-engine.test.js
 * AUTOR: Emanuel González Mayorga · 2026
 * DESCRIPCIÓN: Batería completa de pruebas unitarias para el motor geométrico.
 *              Valida invariancia de escala, umbrales y prioridades de parada.
 * ============================================================================
 */

import { GestureEngine } from "../assets/js/gesture-engine.js";
import { SyntheticLandmarks } from "./synthetic-landmarks.js";
import { CONFIG } from "../assets/js/config.js";

export function runGestureEngineTests() {
  const engine = new GestureEngine();
  const results = [];

  function assert(testName, condition, details = "") {
    results.push({
      name: testName,
      passed: Boolean(condition),
      details: details || (condition ? "Aserción exitosa" : "Fallo de aserción")
    });
  }

  // --- PRUEBA 1: Mano derecha con dedos orientados hacia abajo activa RETROCEDER ---
  {
    const pointingDown = SyntheticLandmarks.createHandPointingDown();
    const metrics = engine.extractHandMetrics(pointingDown);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "1. Mano Derecha: Dedos apuntando abajo activa RETROCEDER",
      classification.commandName === "RETROCEDER" && classification.commandId === CONFIG.CATALOGO.RETROCEDER.id,
      `Esperado RETROCEDER(2), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 1b: Mano derecha con puño cerrado activa DETENER ---
  {
    const fist = SyntheticLandmarks.createFist();
    const metrics = engine.extractHandMetrics(fist);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "1b. Mano Derecha: Puño cerrado activa DETENER",
      classification.commandName === "DETENER" && classification.commandId === CONFIG.CATALOGO.DETENER.id,
      `Esperado DETENER(9), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 2: Palma abierta en mano derecha activa AVANZAR ---
  {
    const openHand = SyntheticLandmarks.createOpenHand();
    const metrics = engine.extractHandMetrics(openHand);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "2. Mano Derecha: Palma abierta vertical activa AVANZAR",
      classification.commandName === "AVANZAR" && classification.commandId === CONFIG.CATALOGO.AVANZAR.id,
      `Esperado AVANZAR(1), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 3: Inclinación izquierda más allá del umbral activa GIRAR_IZQUIERDA ---
  {
    const leftTilted = SyntheticLandmarks.createTiltedHand(0.45); // +25.7° (Inclinación hacia la izquierda del usuario)
    const metrics = engine.extractHandMetrics(leftTilted);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "3. Mano Derecha: Inclinación lateral izquierda activa GIRAR_IZQUIERDA",
      classification.commandName === "GIRAR_IZQUIERDA" && classification.commandId === CONFIG.CATALOGO.GIRAR_IZQUIERDA.id,
      `Esperado GIRAR_IZQUIERDA(3), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 4: Inclinación derecha más allá del umbral activa GIRAR_DERECHA ---
  {
    const rightTilted = SyntheticLandmarks.createTiltedHand(-0.45); // -25.7° (Inclinación hacia la derecha del usuario)
    const metrics = engine.extractHandMetrics(rightTilted);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "4. Mano Derecha: Inclinación lateral derecha activa GIRAR_DERECHA",
      classification.commandName === "GIRAR_DERECHA" && classification.commandId === CONFIG.CATALOGO.GIRAR_DERECHA.id,
      `Esperado GIRAR_DERECHA(4), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 5: Palma abierta dentro de zona muerta lateral (sin giro) se mantiene en AVANZAR ---
  {
    const deadZoneHand = SyntheticLandmarks.createTiltedHand(0.12); // ~6.8° (< 11.5° deadzone)
    const metrics = engine.extractHandMetrics(deadZoneHand);
    const classification = engine.classifyRightHand(metrics);
    assert(
      "5. Mano Derecha: Palma abierta dentro de zona muerta lateral (±11.5°) se mantiene en AVANZAR",
      classification.commandName === "AVANZAR" && classification.commandId === CONFIG.CATALOGO.AVANZAR.id,
      `Esperado AVANZAR(1), obtenido: ${classification.commandName}`
    );
  }

  // --- PRUEBA 6: Dedo índice arriba en mano izquierda activa SUBIR_BRAZO ---
  {
    const pointingUp = SyntheticLandmarks.createPointingIndex(true);
    const metrics = engine.extractHandMetrics(pointingUp);
    const classification = engine.classifyLeftHand(metrics);
    assert(
      "6. Mano Izquierda: Dedo índice apuntando arriba activa SUBIR_BRAZO",
      classification.commandName === "SUBIR_BRAZO" && classification.commandId === CONFIG.CATALOGO.SUBIR_BRAZO.id,
      `Esperado SUBIR_BRAZO(5), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 7: Dedo índice abajo en mano izquierda activa BAJAR_BRAZO ---
  {
    const pointingDown = SyntheticLandmarks.createPointingIndex(false);
    const metrics = engine.extractHandMetrics(pointingDown);
    const classification = engine.classifyLeftHand(metrics);
    assert(
      "7. Mano Izquierda: Dedo índice apuntando abajo activa BAJAR_BRAZO",
      classification.commandName === "BAJAR_BRAZO" && classification.commandId === CONFIG.CATALOGO.BAJAR_BRAZO.id,
      `Esperado BAJAR_BRAZO(6), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 8: Pinza pulgar-índice en mano izquierda activa GIRO_CARRO_IZQ ---
  {
    const pinch = SyntheticLandmarks.createPinch();
    const metrics = engine.extractHandMetrics(pinch);
    const classification = engine.classifyLeftHand(metrics);
    assert(
      "8. Mano Izquierda: Pinza pulgar-índice activa GIRAR_CARRO_IZQ",
      classification.commandName === "GIRAR_CARRO_IZQ" && classification.commandId === CONFIG.CATALOGO.GIRAR_CARRO_IZQ.id,
      `Esperado GIRAR_CARRO_IZQ(7), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 9: Signo de Victoria en mano izquierda activa LUCES ---
  {
    const victory = SyntheticLandmarks.createVictorySign();
    const metrics = engine.extractHandMetrics(victory);
    const classification = engine.classifyLeftHand(metrics);
    assert(
      "9. Mano Izquierda: Signo de Victoria (dedos V) activa LUCES",
      classification.commandName === "LUCES" && classification.commandId === CONFIG.CATALOGO.LUCES.id,
      `Esperado LUCES(25), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 10: Pulgar arriba en mano izquierda activa SONIDO ---
  {
    const thumbsUp = SyntheticLandmarks.createThumbsUp();
    const metrics = engine.extractHandMetrics(thumbsUp);
    const classification = engine.classifyLeftHand(metrics);
    assert(
      "10. Mano Izquierda: Pulgar arriba (Thumbs Up) activa SONIDO",
      classification.commandName === "SONIDO" && classification.commandId === CONFIG.CATALOGO.SONIDO.id,
      `Esperado SONIDO(26), obtenido: ${classification.commandName}(${classification.commandId})`
    );
  }

  // --- PRUEBA 11: Prioridad de seguridad: Ambos puños cerrados generan DETENER global ---
  {
    const leftFist = SyntheticLandmarks.createFist();
    const rightFist = SyntheticLandmarks.createFist();
    const frameResult = engine.processFrame([
      { landmarks: leftFist, handednessCategory: "Right" }, // En modo espejo 'Right' = Físico Izquierda
      { landmarks: rightFist, handednessCategory: "Left" }   // En modo espejo 'Left' = Físico Derecha
    ], true);

    assert(
      "11. Prioridad Global: Ambos puños cerrados generan DETENER de emergencia",
      frameResult.commandName === "DETENER" && frameResult.commandId === CONFIG.CATALOGO.DETENER.id,
      `Esperado DETENER(9), obtenido: ${frameResult.commandName}(${frameResult.commandId}) [Causa: ${frameResult.reason}]`
    );
  }

  // --- PRUEBA 12: Invariancia de Escala (Normalización por palma) ---
  {
    // Mano cercana (escala grande = 0.28) vs mano lejana (escala pequeña = 0.08)
    const closeLeft = SyntheticLandmarks.createTiltedHand(-0.42, 1.0, 0.28);
    const farLeft = SyntheticLandmarks.createTiltedHand(-0.42, 1.0, 0.08);

    const metricsClose = engine.extractHandMetrics(closeLeft);
    const metricsFar = engine.extractHandMetrics(farLeft);

    const classClose = engine.classifyRightHand(metricsClose);
    const classFar = engine.classifyRightHand(metricsFar);

    assert(
      "12. Invarianza de Escala: Misma clasificación de inclinación a diferente distancia de cámara",
      classClose.commandName === classFar.commandName && classClose.commandName === "GIRAR_DERECHA",
      `Cerca: ${classClose.commandName}, Lejos: ${classFar.commandName}`
    );
  }

  return results;
}
