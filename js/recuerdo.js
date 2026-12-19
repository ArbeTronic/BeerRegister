// Marea · Espejo: lo que calculas del pasado frente a lo que anotas (decisión del usuario, 19 dic 2026). Funciones puras, sin DOM ni almacenamiento.
//
// Tres capas que no se mezclan (principio 5):
//   · registrado (azul marino): lo que anotas. Es lo único que calcula «tu media» (js/espejo.js: referencia);
//   · lo que calculas del pasado (ámbar): tus periodos de ANTES de empezar a registrar, convertidos a «por día»;
//   · línea ponderada (violeta, la calcula la app): empieza siendo tu recuerdo y se acerca a lo registrado, día a día, hasta
//     coincidir con ello a los DIAS_DE_RELEVO días registrados. El peso se enseña siempre.
// DIAS_DE_RELEVO (28) y el mínimo de 7 días del contraste (MIN_DIAS_REFERENCIA, el de «tu media») son cifras de diseño, no de ningún estudio.
//
// El contraste NO dice cuál de las dos cifras es la cierta: puede que antes recordaras mal, que falten registros o que hayas cambiado.
import { MIN_DIAS_REFERENCIA, conteoDiario, dec, primerDia, referencia, suma } from './espejo.js';
import { inicioDeDia } from './periodos.js';

export const DIAS_DE_RELEVO = 28;

// Los periodos con tu cifra que acaban antes de tu primer día con registros (si aún no hay registros, todos), a su nivel por día.
// Varios con cifras distintas: media por días (uno de seis meses pesa más que uno de dos semanas).
export function recuerdoPrevio(periodos, registros) {
  const primero = primerDia(registros);
  const previos = periodos
    .filter((p) => p.tipo === 'periodo' && (primero === null || p.hasta <= primero))
    .map((p) => {
      let dias = 0;
      for (let d = inicioDeDia(p.desde); d <= inicioDeDia(p.hasta - 1); d = inicioDeDia(d, 1)) dias += 1;
      return { id: p.id, desde: p.desde, hasta: p.hasta, cantidad: p.cantidad, dias, porDia: p.cantidad / dias };
    });
  if (!previos.length) return { ok: false };
  const dias = suma(previos.map((p) => p.dias));
  return { ok: true, dias, total: suma(previos.map((p) => p.cantidad)), porDia: suma(previos.map((p) => p.cantidad)) / dias, periodos: previos };
}

// Días completos con registro activo: desde tu primer día con registros hasta ayer. Sin registros, o con el primero hoy, 0.
export function diasRegistrados(registros, ahora) {
  const primero = primerDia(registros);
  if (primero === null) return 0;
  let n = 0;
  for (let d = primero; d < inicioDeDia(ahora); d = inicioDeDia(d, 1)) n += 1;
  return n;
}

// Cuánto pesa lo que recuerdas: 1 el primer día y 0 a los 28 días registrados, en línea recta.
export const pesoDelRecuerdo = (dias) => Math.min(1, Math.max(0, 1 - dias / DIAS_DE_RELEVO));

// La línea ponderada, por día. Sin un recuerdo previo no hay línea. Sin ningún día completo registrado, es solo tu recuerdo.
export function lineaPonderada(registros, periodos, ahora) {
  const rec = recuerdoPrevio(periodos, registros);
  if (!rec.ok) return { ok: false };
  const dias = diasRegistrados(registros, ahora);
  const wRec = pesoDelRecuerdo(dias);
  let mediaRegistrada = null;
  if (dias > 0) {
    const inicios = [];
    for (let d = primerDia(registros); d < inicioDeDia(ahora); d = inicioDeDia(d, 1)) inicios.push(d);
    mediaRegistrada = suma(conteoDiario(registros, inicios)) / inicios.length;
  }
  const valor = mediaRegistrada === null ? rec.porDia : wRec * rec.porDia + (1 - wRec) * mediaRegistrada;
  return { ok: true, valor, recuerdo: rec.porDia, mediaRegistrada, dias, pesoRecuerdo: wRec, pesoRegistro: 1 - wRec, texto: `${Math.round(wRec * 100)} % lo que calculaste, ${Math.round((1 - wRec) * 100)} % lo que anotas` };
}

// El ejercicio contra el autoengaño: lo que calculabas frente a tu media anotada. Hace falta tu media (7 días registrados).
// Veredictos con las mismas palabras que el índice: 'acertaste' (coinciden al redondear a una decimal), 'subregistraste' (calculabas
// más de lo que anotas) y 'subestimaste' (calculabas menos).
export function contrasteConElPasado(registros, periodos, ahora) {
  const rec = recuerdoPrevio(periodos, registros);
  if (!rec.ok) return { ok: false, motivo: 'sin-recuerdo' };
  const ref = referencia(registros, ahora);
  if (!ref.ok) return { ok: false, motivo: 'pocos-dias', dias: ref.dias, faltan: MIN_DIAS_REFERENCIA - ref.dias, recuerdo: rec };
  const calculabas = rec.porDia;
  const anotas = ref.media;
  const iguales = dec(calculabas) === dec(anotas);
  const veredicto = iguales ? 'acertaste' : calculabas > anotas ? 'subregistraste' : 'subestimaste';
  const mayor = Math.max(calculabas, anotas, 0.1);
  return {
    ok: true,
    calculabas,
    anotas,
    dias: ref.dias,
    veredicto,
    chip: veredicto === 'acertaste' ? 'Coincide' : veredicto === 'subregistraste' ? 'Calculabas más' : 'Calculabas menos',
    anchoCalculabas: Math.round((calculabas / mayor) * 100),
    anchoAnotas: Math.round((anotas / mayor) * 100),
    nota:
      veredicto === 'acertaste'
        ? 'Lo que calculabas y lo que anotas coinciden.'
        : veredicto === 'subregistraste'
        ? 'Calculabas más de lo que anotas. Puede que antes recordaras de más, que te falten registros o que hayas cambiado. Esta cifra no dice cuál.'
        : 'Calculabas menos de lo que anotas. Puede que antes recordaras de menos o que ahora anotes más. Esta cifra no dice cuál.',
    recuerdo: rec,
  };
}
