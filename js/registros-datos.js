// Marea · «Mis registros» (Yo → Mis datos): lo que se ha anotado, por días, para revisarlo o quitarlo. Datos puros: reciben los registros, los periodos y la hora
// y devuelven lo que la hoja pinta (js/registros-hoja.js). Nada de aquí toca el DOM ni el almacenamiento.
// Principio 3: un día sin registros lo confirma el sistema pasadas 42 h y siempre se dice «según tus datos»; el usuario nunca lo declara. Los días anteriores
// al primer registro son días que la app no conoce: no se enseñan.
import { inicioDeDia } from './periodos.js';
import { confirmaEn, estadoDeDia } from './dias.js';
import { mayuscula, primerDia } from './espejo.js';
import { etiquetaDePeriodo } from './espejo-senales.js';
import { ANIMOS_ETIQUETA, unidadDe } from './catalogo.js';
import { fechaCorta, hora } from './tiempo.js';

export const DIAS_POR_TRAMO = 7;

// Los días que se enseñan, del más reciente al más antiguo: desde hoy hacia atrás, `cuantos` como mucho y sin pasar del primer registro. Si algún registro
// llevara una hora posterior a la actual (el reloj del móvil se retrasó), su día también sale: lo que hay guardado no se esconde.
// Cada día lleva sus registros por hora y su estado: 'registros', 'marcado' (sin registros, pero dentro de un periodo tuyo), 'pendiente' o 'confirmado'.
export function diasDeRegistros(registros, periodos, ahora, cuantos = DIAS_POR_TRAMO) {
  const primero = primerDia(registros);
  if (primero === null) return { dias: [], hayMas: false };
  const arranque = inicioDeDia(Math.max(ahora, ...registros.map((r) => r.ts)));
  const dias = [];
  let inicio = arranque;
  while (dias.length < cuantos && inicio >= primero) {
    const fin = inicioDeDia(inicio, 1);
    dias.push({
      inicio,
      registros: registros.filter((r) => r.ts >= inicio && r.ts < fin).sort((a, b) => a.ts - b.ts),
      estado: estadoDeDia(inicio, registros, ahora, periodos),
      confirmaEn: confirmaEn(inicio),
    });
    inicio = inicioDeDia(inicio, -1);
  }
  return { dias, hayMas: inicio >= primero };
}

// «Hoy · sáb 28 nov», «Ayer · vie 27 nov» o «Jue 26 nov».
export function cabeceraDeDia(inicio, ahora) {
  const hoy = inicioDeDia(ahora);
  if (inicio === hoy) return `Hoy · ${fechaCorta(inicio)}`;
  if (inicio === inicioDeDia(hoy, -1)) return `Ayer · ${fechaCorta(inicio)}`;
  return mayuscula(fechaCorta(inicio));
}

export const textoDeCuenta = (n) => (n === 0 ? '' : n === 1 ? '1 registro' : `${n} registros`);

// La nota de un día sin registros; null si el día tiene registros.
export function notaDeDia(dia, ahora) {
  if (dia.estado === 'registros') return null;
  if (dia.estado === 'marcado') return 'Sin registros. Marcaste un periodo que incluye este día.';
  if (dia.estado === 'confirmado') return 'Día confirmado, según tus datos · automático.';
  if (dia.inicio === inicioDeDia(ahora)) return 'Todavía sin registros hoy. Un día se confirma solo cuando pasan 42 h desde que acaba.';
  return `Sin registros. Se confirmará solo el ${fechaCorta(dia.confirmaEn)} a las ${hora(dia.confirmaEn)}, si no anotas nada. Siempre «según tus datos».`;
}

// Un registro como fila: su hora, cómo se llama, su ánimo (y si la hora es aproximada) y el nombre del botón de quitarlo.
export function filaDeRegistro(registro, habito, cabecera) {
  const partes = [Object.hasOwn(ANIMOS_ETIQUETA, registro.animo) ? `Ánimo: ${ANIMOS_ETIQUETA[registro.animo]}` : 'Sin ánimo anotado'];
  if (registro.origen === 'aproximada') partes.push('Hora aproximada');
  const cuando = hora(registro.ts);
  return {
    id: registro.id,
    hora: cuando,
    etiqueta: mayuscula(unidadDe(habito, 1)),
    sub: partes.join(' · '),
    quitar: `Quitar el registro de las ${cuando}, ${cabecera}`,
    descripcion: `el registro de las ${cuando} (${cabecera})`,
  };
}

// Los periodos y huecos que marcó el usuario, el más reciente primero, como filas. Un periodo lleva su cifra («Estimación tuya: ~3 bebidas»);
// un hueco («No recuerdo cuánto») no lleva cifra: la estimación de la app no se guarda, se calcula de nuevo con el historial.
export function filasDePeriodos(periodos, habito, ahora) {
  return [...periodos]
    .sort((a, b) => b.hasta - a.hasta || b.ts - a.ts)
    .map((p) => {
      const etiqueta = etiquetaDePeriodo(p.desde, p.hasta, ahora);
      const esPeriodo = p.tipo === 'periodo';
      return {
        id: p.id,
        etiqueta,
        sub: esPeriodo ? `Estimación tuya: ~${p.cantidad} ${unidadDe(habito, p.cantidad)}` : 'Sin cifra tuya: «No recuerdo cuánto»',
        quitar: esPeriodo ? `Quitar la estimación: ${etiqueta}` : `Quitar el periodo: ${etiqueta}`,
        titulo: esPeriodo ? 'Quitar esta estimación' : 'Quitar este periodo',
        hecho: esPeriodo ? 'Estimación quitada.' : 'Periodo quitado.',
        descripcion: esPeriodo ? `tu estimación de «${etiqueta}»` : `el periodo «${etiqueta}»`,
      };
    });
}

// Lo que dice la fila de Yo → Mis datos.
export const textoDeFilaRegistros = (hayDatos) => (hayDatos ? 'Tus registros por días, para revisar o quitar' : 'Todavía no hay registros');
