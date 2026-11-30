# -*- coding: utf-8 -*-
"""
============================================================================
SUITE DE PRUEBAS DE INTEGRACIÓN: WEBSOCKET WSS + REST API (AWS EC2 / RDS)
Valida la recepción y correlación en tiempo real de los 11 comandos del catálogo
============================================================================
"""

import asyncio
import json
import ssl
import time
import urllib.request
import urllib.error
import websockets

WS_URL = "wss://vehiculo-iot-excavadora.duckdns.org/ws/vehiculos/1"
API_URL = "https://vehiculo-iot-excavadora.duckdns.org/vehiculos/1/movimiento"

CATALOGO = [
    {"id": 1, "nombre": "AVANZAR", "mano": "DERECHA", "gesto": "Palma Abierta ✋"},
    {"id": 2, "nombre": "RETROCEDER", "mano": "DERECHA", "gesto": "Palma Cerrada ✊"},
    {"id": 3, "nombre": "GIRAR_IZQUIERDA", "mano": "DERECHA", "gesto": "Inclinación Izq ↶"},
    {"id": 4, "nombre": "GIRAR_DERECHA", "mano": "DERECHA", "gesto": "Inclinación Der ↷"},
    {"id": 5, "nombre": "SUBIR_BRAZO", "mano": "IZQUIERDA", "gesto": "Índice Arriba 👆"},
    {"id": 6, "nombre": "BAJAR_BRAZO", "mano": "IZQUIERDA", "gesto": "Índice Abajo 👇"},
    {"id": 7, "nombre": "GIRAR_CARRO_IZQ", "mano": "IZQUIERDA", "gesto": "Pinza Pulgar-Índice 🤏"},
    {"id": 8, "nombre": "GIRAR_CARRO_DER", "mano": "IZQUIERDA", "gesto": "Meñique Extendido 🤙"},
    {"id": 25, "nombre": "LUCES", "mano": "IZQUIERDA", "gesto": "Signo Victoria (V) ✌️"},
    {"id": 26, "nombre": "SONIDO", "mano": "IZQUIERDA", "gesto": "Pulgar Arriba 👍"},
    {"id": 9, "nombre": "DETENER", "mano": "AMBAS / PUÑO", "gesto": "Parada de Emergencia 🛑"}
]

async def run_full_wss_suite():
    ssl_context = ssl.create_default_context()
    print("=" * 82)
    print("🧪 BATERÍA DE PRUEBAS WEBSOCKET WSS EN VIVO — EXCAVADORA IoT #1")
    print(f"📡 WebSocket Server: {WS_URL}")
    print(f"🌐 REST API Server:   {API_URL}")
    print("=" * 82)

    try:
        async with websockets.connect(WS_URL, ssl=ssl_context) as ws:
            # 1. Handshake inicial
            handshake_raw = await asyncio.wait_for(ws.recv(), timeout=6.0)
            handshake = json.loads(handshake_raw)
            print(f"\n[1] Handshake WSS Conectado: tipo={handshake.get('tipo')}, timestamp={handshake.get('timestamp')}")

            results = []

            print("\n[2] Probando correlación de cada uno de los 11 comandos del catálogo:")
            print("-" * 82)
            print(f"{'ID':<4} {'COMANDO':<18} {'MANO':<14} {'RTT REST':<10} {'BROADCAST WSS':<20} {'ESTADO'}")
            print("-" * 82)

            for item in CATALOGO:
                cmd_id = item["id"]
                cmd_name = item["nombre"]
                hand = item["mano"]

                # A. Enviar vía REST
                t_start = time.time()
                payload = {
                    "id_comando": cmd_id,
                    "origen": "CV-GESTURE-LAB"
                }

                req = urllib.request.Request(
                    API_URL,
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"}
                )

                rest_ok = False
                rest_rtt_ms = 0
                try:
                    with urllib.request.urlopen(req, timeout=5) as response:
                        rest_rtt_ms = int((time.time() - t_start) * 1000)
                        data = json.loads(response.read().decode("utf-8"))
                        if response.status == 200 and data.get("status") == "success":
                            rest_ok = True
                except Exception as e:
                    print(f"Error en REST para comando {cmd_id}: {e}")

                # B. Esperar el evento correlacionado por WSS
                wss_ok = False
                wss_tipo = "NO RECIBIDO"
                try:
                    while True:
                        msg_raw = await asyncio.wait_for(ws.recv(), timeout=4.0)
                        msg = json.loads(msg_raw)
                        # Comprobar si corresponde al movimiento enviado
                        if msg.get("tipo") == "MOVIMIENTO_INDIVIDUAL" and msg.get("id_comando") == cmd_id:
                            wss_ok = True
                            wss_tipo = f"{msg.get('tipo')} ({msg.get('comando')})"
                            break
                        # O si viene empaquetado en data
                        elif msg.get("data", {}).get("id_comando") == cmd_id:
                            wss_ok = True
                            wss_tipo = f"data.MOVIMIENTO ({cmd_name})"
                            break
                except asyncio.TimeoutError:
                    wss_tipo = "TIMEOUT (Sin eco WSS)"

                status = "[PASS]" if (rest_ok and wss_ok) else "[FAIL]"
                results.append({"item": item, "passed": (rest_ok and wss_ok), "rtt": rest_rtt_ms})

                print(f"{cmd_id:<4} {cmd_name:<18} {hand:<14} {rest_rtt_ms} ms     {wss_tipo:<20} {status}")

                # Pequeña pausa de 200 ms entre gestos para respetar el debounce y no saturar
                await asyncio.sleep(0.2)

            print("-" * 82)
            passed_count = sum(1 for r in results if r["passed"])
            print(f"\n Resumen Final: {passed_count} / {len(CATALOGO)} comandos verificados y correlacionados con éxito en WSS.")
            print("=" * 82)

    except Exception as e:
        print(f"❌ Error general en la suite WSS: {e}")

if __name__ == "__main__":
    asyncio.run(run_full_wss_suite())
