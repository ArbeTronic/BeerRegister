// Marea · «Cómo acompañar a alguien»: la guía para familia y amigos de una persona con un problema con el alcohol (texto de la maqueta, versión 21).
// Es solo texto: se puede leer o enviar a las personas de confianza, y nunca lleva datos del usuario. Resumen adaptado de recomendaciones del NIAAA
// (ficha «guia» de js/ciencia-datos.js y referencia comprobada en js/referencias-datos.js). Los textos de salud siguen pendientes de revisión profesional.
export const GUIA_TITULO = 'Cómo acompañar a alguien';
export const GUIA_SUB = 'Para familia y amigos de una persona con un problema con el alcohol. Consejos generales, sin culpas.';

export const GUIA_PUNTOS = [
  { titulo: 'Elige el momento', texto: 'No hables cuando la persona haya bebido ni en mitad de una cena familiar. Espera a un momento en que esté a salvo y estable.' },
  { titulo: 'Prepárate', texto: 'Piensa lo que vas a decir antes de decirlo. Puedes ensayarlo con otra persona: ayuda a no perder el hilo.' },
  { titulo: 'Habla sin juzgar ni acorralar', texto: 'Usa un tono tranquilo y empático. No os pongáis varios contra una persona: que se sienta apoyada, no amenazada.' },
  { titulo: 'Ve a los hechos', texto: 'Un trastorno por consumo de alcohol es un problema médico, no una falta de voluntad. Hay profesionales que pueden ayudar y hay tratamientos que funcionan.' },
  {
    titulo: 'Ofrece opciones y dale tiempo',
    texto: 'Pregúntale cómo preferiría empezar: hablar con un terapeuta, ir a un grupo o pedir cita con su médico. Ofrécete a buscar opciones juntos. Si las rechaza todas, puede que solo necesite una pausa: dale tiempo y vuelve a preguntar más adelante.',
  },
  { titulo: 'Mira también por ti', texto: 'Hay grupos de apoyo entre iguales para familiares, como Al-Anon (y Alateen, para jóvenes), y la terapia familiar suele ofrecerse como parte del tratamiento.' },
  {
    titulo: 'Si hay peligro, no esperes',
    texto: 'Si hay una crisis o un peligro inmediato, llama al 112. Si la persona habla de hacerse daño o de quitarse la vida, también puedes llamar al 024: atiende a quien tiene ideas suicidas y a sus familiares y allegados.',
  },
  { titulo: 'Sobre esta app', texto: 'Los datos de la persona a la que acompañas están en su móvil. Solo los comparte ella, si quiere y cuando quiere.' },
];

export const GUIA_PIE =
  'Resumen adaptado de recomendaciones del NIAAA (EE. UU.). No sustituye a un profesional. El método CRAFT, que cuenta con un ensayo clínico a su favor, se aprende con un profesional.';

// El texto que se envía: solo la guía, nunca datos de nadie.
export const textoDeGuia = () =>
  [GUIA_TITULO, GUIA_SUB, ...GUIA_PUNTOS.map((p, i) => `${i + 1}. ${p.titulo}. ${p.texto}`), GUIA_PIE].join('\n');
