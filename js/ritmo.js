// Marea · ritmo: sesiones, ventana de sueño aprendida, intervalo mediano y colores de la aguja.
// Son funciones puras (sin DOM ni almacenamiento): reciben registros y devuelven valores.
// Portado de «Registro» (computeSleepWindow, isSleepGap, buildSessions, medianInterval) y de la maqueta (ringColor, txtColor).
// Todo sale de los registros del propio usuario, sin umbrales ajenos (principio 4).

const HORA_MS = 3600000;

// Con cuántas veces el intervalo habitual la aguja llega al final del arco y el verde es pleno.
export const RAZON_TOPE = 1.6;

// Con cantidad par de valores toma el central de arriba, como «Registro».
export const mediana = (valores) => {
  const orden = valores.slice().sort((a, b) => a - b);
  return orden[Math.floor(orden.length / 2)];
};

const porHora = (registros) => registros.slice().sort((a, b) => a.ts - b.ts);

// Hora del día en decimal, en hora local: las 21:30 son 21,5.
export const horaDelDia = (ts) => {
  const d = new Date(ts);
  return d.getHours() + d.getMinutes() / 60;
};

// Cuándo suele dormir quien registra: mira los huecos de 4 a 14 h que empiezan por la noche (desde las 20:00 hasta las 04:00).
// Con menos de 5 así, no hay patrón propio todavía («aprendida: false») y se parte de un modelo de partida.
export function ventanaDeSueno(registros) {
  const r = porHora(registros);
  const candidatos = [];
  for (let i = 1; i < r.length; i++) {
    const horas = (r[i].ts - r[i - 1].ts) / HORA_MS;
    const inicio = horaDelDia(r[i - 1].ts);
    if (horas >= 4 && horas <= 14 && (inicio >= 20 || inicio <= 4)) candidatos.push({ inicio, horas });
  }
  if (candidatos.length < 5) return { horaInicio: 23, duracionH: 8, aprendida: false };
  return {
    horaInicio: mediana(candidatos.map((c) => c.inicio)),
    duracionH: Math.max(5, Math.min(10, mediana(candidatos.map((c) => c.horas)))),
    aprendida: true,
  };
}

// ¿Este hueco entre dos registros es dormir (y por tanto parte una sesión de la siguiente)?
export function esHuecoDeSueno(tsAnterior, tsSiguiente, ventana) {
  const horas = (tsSiguiente - tsAnterior) / HORA_MS;
  if (horas < 4) return false;
  // Sin patrón propio todavía no se exige una hora concreta: basta un hueco largo.
  if (!ventana.aprendida) return horas >= 10;
  let diferencia = Math.abs(horaDelDia(tsAnterior) - ventana.horaInicio);
  diferencia = Math.min(diferencia, 24 - diferencia);
  return diferencia <= 5;
}

// Agrupa los registros en sesiones (cada noche o racha, hasta el siguiente sueño). Devuelve una lista de listas.
export function sesiones(registros) {
  const r = porHora(registros);
  if (!r.length) return [];
  const ventana = ventanaDeSueno(r);
  const resultado = [];
  let actual = [r[0]];
  for (let i = 1; i < r.length; i++) {
    if (esHuecoDeSueno(r[i - 1].ts, r[i].ts, ventana)) {
      resultado.push(actual);
      actual = [r[i]];
    } else {
      actual.push(r[i]);
    }
  }
  resultado.push(actual);
  return resultado;
}

// Intervalo habitual, en milisegundos: la mediana del tiempo entre el FINAL de una sesión y el INICIO de la siguiente
// (no entre dosis sueltas, para no comparar una noche de sueño con el ritmo dentro de una sesión). Pide al menos 3 sesiones.
export function intervaloMedianoMs(lasSesiones) {
  if (lasSesiones.length < 3) return null;
  const huecos = [];
  for (let i = 1; i < lasSesiones.length; i++) {
    const anterior = lasSesiones[i - 1];
    huecos.push(lasSesiones[i][0].ts - anterior[anterior.length - 1].ts);
  }
  return mediana(huecos);
}

// Dónde está ahora quien registra respecto a su propio ritmo.
// razon: tiempo desde el último registro entre su intervalo habitual (null si aún no hay ritmo). f: posición de la aguja, de 0 a 1.
export function ritmoActual(registros, ahora = Date.now()) {
  const r = porHora(registros);
  if (!r.length) return { ultimo: null, transcurridoMs: null, medianaMs: null, razon: null, f: 0 };
  const ultimo = r[r.length - 1];
  const transcurridoMs = Math.max(0, ahora - ultimo.ts);
  const medianaMs = intervaloMedianoMs(sesiones(r));
  if (!medianaMs) return { ultimo, transcurridoMs, medianaMs: null, razon: null, f: 0 };
  const razon = transcurridoMs / medianaMs;
  return { ultimo, transcurridoMs, medianaMs, razon, f: Math.min(razon / RAZON_TOPE, 1) };
}

// ---------- Colores de la maqueta: de terracota (menos de lo habitual) a ámbar (lo habitual) y a salvia (mucho más).
const hex2 = (n) => ('0' + Math.round(n).toString(16)).slice(-2);

// Mezcla dos colores «#RRGGBB»; t va de 0 (el primero) a 1 (el segundo).
export function mezclar(a, b, t) {
  let salida = '#';
  for (let i = 0; i < 3; i++) {
    const x = parseInt(a.slice(1 + 2 * i, 3 + 2 * i), 16);
    const y = parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16);
    salida += hex2(x + (y - x) * t);
  }
  return salida;
}

const TRAMO_VERDE = RAZON_TOPE - 1;

export const colorAguja = (razon) =>
  razon < 1 ? mezclar('#C0583B', '#B7791F', Math.max(0, razon)) : mezclar('#B7791F', '#3F7F63', Math.min(1, (razon - 1) / TRAMO_VERDE));

// Versión oscura para el texto, que necesita más contraste que la aguja.
export const colorTexto = (razon) =>
  razon < 1 ? mezclar('#A8452B', '#8A5A00', Math.max(0, razon)) : mezclar('#8A5A00', '#2F6B4F', Math.min(1, (razon - 1) / TRAMO_VERDE));
