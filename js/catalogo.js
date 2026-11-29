// Marea · nombres de los hábitos y de las intenciones (de la maqueta). El «corto» es el que cabe en la etiqueta de Hoy; el «detalle» es la línea de debajo en las hojas de elegir.
export const HABITOS = {
  alcohol: { nombre: 'Alcohol', corto: 'Alcohol', detalle: 'Perfil completo' },
  tabaco: { nombre: 'Tabaco o vapeo', corto: 'Tabaco', detalle: 'Perfil básico' },
  juego: { nombre: 'Juego o apuestas', corto: 'Juego', detalle: 'Perfil básico' },
  otro: { nombre: 'Otro hábito', corto: 'Otro', detalle: 'Observación neutra' },
};

export const INTENCIONES = {
  observar: { nombre: 'Observar', corto: 'Observar', detalle: 'Ver mis datos, sin metas.' },
  moderar: { nombre: 'Moderar', corto: 'Moderar', detalle: 'Bajar, o poner mis propios límites.' },
  dejarlo: { nombre: 'Dejarlo', corto: 'Dejarlo', detalle: 'Contar días confirmados, con acompañamiento.' },
  mantenerme: { nombre: 'Mantenerme', corto: 'Mantenerme', detalle: 'Sostener lo que he conseguido.' },
  entender: { nombre: 'Entender mis porqués', corto: 'Entender', detalle: 'Descubrir patrones y motivos.' },
};

export const ANIMOS_ETIQUETA = { bien: 'Bien', normal: 'Normal', tenso: 'Tenso', mal: 'Mal' };

// Cómo se cuenta cada hábito (de la maqueta): «1 bebida», «3 bebidas». Con «masculino», «registrados» en vez de «registradas».
const UNIDADES = {
  alcohol: { una: 'bebida', varias: 'bebidas', masculino: false },
  tabaco: { una: 'cigarrillo', varias: 'cigarrillos', masculino: true },
  juego: { una: 'sesión', varias: 'sesiones', masculino: false },
  otro: { una: 'unidad', varias: 'unidades', masculino: false },
};
const unidades = (habito) => UNIDADES[habito] || UNIDADES.otro;

// «bebida» si es 1 y «bebidas» en cualquier otro caso (también 0).
export const unidadDe = (habito, n) => (n === 1 ? unidades(habito).una : unidades(habito).varias);

// «1 bebida», «0 bebidas», «3 bebidas».
export const contar = (habito, n) => `${n} ${unidadDe(habito, n)}`;

// «registrada», «registradas», «registrado» o «registrados», según el hábito y la cantidad.
export const registradasDe = (habito, n) => 'registrad' + (unidades(habito).masculino ? 'o' : 'a') + (n === 1 ? '' : 's');
