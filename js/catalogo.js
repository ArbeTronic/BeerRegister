// Marea · nombres de los hábitos y de las intenciones (de la maqueta). El «corto» es el que cabe en la etiqueta de Hoy.
export const HABITOS = {
  alcohol: { nombre: 'Alcohol', corto: 'Alcohol' },
  tabaco: { nombre: 'Tabaco o vapeo', corto: 'Tabaco' },
  juego: { nombre: 'Juego o apuestas', corto: 'Juego' },
  otro: { nombre: 'Otro hábito', corto: 'Otro' },
};

export const INTENCIONES = {
  observar: { nombre: 'Observar', corto: 'Observar' },
  moderar: { nombre: 'Moderar', corto: 'Moderar' },
  dejarlo: { nombre: 'Dejarlo', corto: 'Dejarlo' },
  mantenerme: { nombre: 'Mantenerme', corto: 'Mantenerme' },
  entender: { nombre: 'Entender mis porqués', corto: 'Entender' },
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
