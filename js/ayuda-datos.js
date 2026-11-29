// Marea · «Ayuda profesional»: los datos de ayuda en España que muestra la hoja, con el texto de la maqueta (versión 21) y su fuente a la vista.
// Principio 7: estos datos salen solo de fuentes oficiales o, donde no las hay, se marcan («Una sola fuente», «Enlace sin comprobar», «Horario
// sin comprobar»). Se comprobaron el 26 nov 2026 (documento «referencias-cientificas», bloque 4) y hay que repetir la comprobación antes de
// publicar: los datos cambian. Nada se rellena de memoria: lo que falta dice «pendiente».
// «url» solo se abre si el usuario pulsa; la app nunca llama ni abre nada por su cuenta.
export const FECHA_COMPROBACION_AYUDA = '26 nov 2026';

export const COMUNIDADES = [
  { id: 'euskadi', etiqueta: 'Euskadi' },
  { id: 'otra', etiqueta: 'Otra comunidad' },
  { id: 'ninguna', etiqueta: 'Prefiero no decirlo' },
];

export const AYUDA_TITULO = 'Ayuda profesional';
export const AYUDA_SUB = 'Dónde pedir ayuda. Cada dato lleva su fuente. Si algo cambia, manda la fuente.';

export const URGENTE = [
  {
    id: '112',
    titulo: '112 · Emergencias',
    texto: 'Número único de emergencias: atiende urgencias sanitarias, accidentes y situaciones de riesgo. Llamada gratuita desde fijo y móvil, también con el móvil bloqueado.',
    tel: '112',
    boton: 'Llamar al 112',
    etiqueta: 'Llamar al 112, emergencias',
    fuente: 'Fuente: administracion.gob.es, página sobre los números de urgencia (actualizada el 1 oct 2026).',
  },
  {
    id: '024',
    titulo: '024 · Atención a la conducta suicida',
    texto: 'Gratuito, confidencial y disponible las 24 horas, los 365 días del año. Atiende a personas con conducta o ideas suicidas y a familiares o allegados de víctimas de suicidio o de personas con ideación suicida. Hay también chat de Cruz Roja y atención en lengua de signos por vídeo.',
    tel: '024',
    boton: 'Llamar al 024',
    etiqueta: 'Llamar al 024, línea de atención a la conducta suicida',
    fuente: 'Fuente: sanidad.gob.es, página de la línea 024.',
  },
];

export const TRATAMIENTO = {
  titulo: 'Tu médico de atención primaria o tu centro de salud',
  texto: 'El folleto del Plan Nacional sobre Drogas aconseja consultar cuanto antes al personal médico de atención primaria o al centro sanitario más cercano.',
  fuente: 'Fuente: Delegación del Gobierno para el Plan Nacional sobre Drogas (pnsd.sanidad.gob.es), folleto sobre adicciones y conducta suicida.',
};

export const COMUNIDAD = {
  pais: 'País: España. Otros países se añadirán cuando se comprueben en fuentes oficiales.',
  euskadi: {
    consejo: {
      titulo: 'Consejo Sanitario de Osakidetza · 900 20 30 50',
      texto: 'Para dudas y consultas médicas, información sobre prevención y autocuidados, y para pedir cita. La web del Gobierno Vasco lo presenta como «teléfono de atención 24 horas».',
      tel: '900203050',
      boton: 'Llamar al 900 20 30 50',
      etiqueta: 'Llamar al Consejo Sanitario de Osakidetza, 900 20 30 50',
      fuente: 'Fuente: Osakidetza (folleto sobre el uso de los recursos sanitarios) y euskadi.eus.',
    },
    recursos: {
      titulo: 'Recursos de adicciones y drogodependencias',
      texto: 'Enlace del Gobierno Vasco a sus recursos de adicciones y drogodependencias. La página que lo recoge dice que se puede solicitar la dirección y los datos del recurso asistencial y de tratamiento más cercano a tu domicilio.',
      aviso: 'Enlace sin comprobar',
      url: 'http://www.euskadi.eus/informacion/recursos-de-adicciones-y-drogodependencias/web01-a2adik/es/',
      boton: 'Abrir la web',
      fuente: 'Fuente: euskadi.eus, página «Dónde buscar ayuda» (última modificación: 20/05/2020; puede estar desactualizada).',
    },
    tabaco: {
      titulo: 'Ayuda para dejar de fumar · 944 007 573',
      texto: 'Teléfono de ayuda para dejar de fumar que figura en la página de adicciones del Gobierno Vasco.',
      aviso: 'Una sola fuente',
      tel: '944007573',
      boton: 'Llamar al 944 007 573',
      etiqueta: 'Llamar al teléfono de ayuda para dejar de fumar, 944 007 573',
      fuente: 'Fuente: euskadi.eus, página «Dónde buscar ayuda» (última modificación: 20/05/2020).',
      solo: 'tabaco',
    },
  },
  otra: 'Los recursos de tu comunidad se añadirán cuando se comprueben en fuentes oficiales. Mientras tanto, empieza por tu médico de atención primaria o tu centro de salud.',
  sinElegir: 'Elige tu comunidad para ver sus recursos. Se pregunta una sola vez, no usa la ubicación del móvil y la puedes cambiar cuando quieras, aquí o en Yo. Mientras tanto, empieza por tu médico de atención primaria o tu centro de salud.',
  noDecirlo: 'Has elegido no decirlo: ves solo los recursos de toda España. Puedes elegir una comunidad cuando quieras, aquí o en Yo.',
};

export const IGUALES = {
  titulo: 'Apoyo entre iguales',
  aa: {
    titulo: 'Alcohólicos Anónimos',
    texto: 'Grupos de apoyo mutuo de personas con problemas con el alcohol.',
    aviso: 'Una sola fuente',
    url: 'http://www.alcoholicos-anonimos.org',
    boton: 'Abrir la web',
    fuente: 'Fuente: aa.org, directorio de A.A. en España (web de la oficina de servicios generales: www.alcoholicos-anonimos.org). Descripción: vida-saudable.sergas.gal (portal de salud de Galicia).',
  },
  alanon: {
    titulo: 'Al-Anon y Alateen',
    texto: 'Grupos de apoyo mutuo para familiares y amigos de personas con problemas con el alcohol. Alateen es el grupo para adolescentes. Las reuniones son anónimas y no hay cuotas.',
    aviso: 'Una sola fuente',
    url: 'https://www.al-anonespana.org',
    boton: 'Abrir la web',
    fuente: 'Fuente: vida-saudable.sergas.gal (portal de salud de Galicia): la web es www.al-anonespana.org.',
  },
  otroHabito: 'Los grupos de apoyo mutuo para este hábito se añadirán cuando se comprueben en fuentes oficiales.',
};

export const HABLAR = {
  titulo: 'Para hablar con alguien',
  esperanza: {
    titulo: 'Teléfono de la Esperanza · 717 003 717',
    texto: 'ONG de voluntariado que escucha y orienta a personas en una crisis o en un mal momento. Si es una urgencia, llama al 112. Coste de la llamada: el que fije tu operadora.',
    aviso: 'Horario sin comprobar',
    tel: '717003717',
    boton: 'Llamar al 717 003 717',
    etiqueta: 'Llamar al Teléfono de la Esperanza, 717 003 717',
    fuente: 'Fuente: número y coste, folleto del Plan Nacional sobre Drogas; descripción, ficha del Consulado de España en Berna (2018). Su horario no se ha comprobado.',
  },
};

export const GRAVES = {
  titulo: 'Casos graves',
  texto: 'Si has bebido casi a diario durante mucho tiempo, dejarlo de golpe puede provocar síntomas de abstinencia, a veces graves: convulsiones o delirium tremens. Es mejor hacerlo con apoyo médico. Si tienes convulsiones o ves o sientes cosas que no están, llama al 112.',
  boton: '¿De dónde sale este aviso?',
  ficha: 'abst',
  solo: 'alcohol',
};

export const AYUDA_PIE = 'Los datos pueden cambiar; por eso cada uno lleva su fuente. Comprueba siempre el número antes de llamar.';

// Enlaces: «tel:» con el número tal cual (solo cifras). Solo se abren si el usuario pulsa.
export const enlaceTel = (tel) => 'tel:' + String(tel).replace(/\D/g, '');
