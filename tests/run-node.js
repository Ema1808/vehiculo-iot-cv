import { runGestureEngineTests } from "./gesture-engine.test.js";

const results = runGestureEngineTests();
console.log("=== RESULTADOS DE LA SUITE DE PRUEBAS UNITARIAS ===");
let allPassed = true;
results.forEach(r => {
  const icon = r.passed ? "[PASS]" : "[FAIL]";
  console.log(`${icon} ${r.name}`);
  if (!r.passed) {
    allPassed = false;
    console.error(`       Detalle: ${r.details}`);
  }
});

const total = results.length;
const passed = results.filter(r => r.passed).length;
console.log(`\nResumen: ${passed} / ${total} pruebas aprobadas.`);
if (!allPassed) {
  process.exit(1);
}
