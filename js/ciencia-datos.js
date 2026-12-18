// Marea · «Ciencia en la app»: las fichas, con el texto de la maqueta (versión 21 del tablero), sin cambiar una palabra.
// Principio 7: cada ficha dice de dónde viene y lo que NO dice. Las citas y las cifras salen del documento «referencias-cientificas»,
// comprobadas el 26 nov 2026; no se añade ninguna sin comprobar autores, año, revista y que lo afirmado coincide con el estudio.
// "solo" limita una ficha a un hábito (la guía para familia y el aviso de dejar el alcohol de golpe son solo del alcohol).

export const ORDEN_FICHAS = ["senales","memoria","auto","plan","recomp","metas","surf","guia","abst","tropiezo","dudas","etapas","habito","descuento"];

// Las fichas que llevan un dibujo orientativo (js/dibujos-ciencia.js) y se pueden abrir desde «Cómo funciona», en Apoyo.
export const CON_DIBUJO = ["surf","tropiezo","etapas","habito","descuento"];

export const FICHAS = {
  senales: {
    title: "Reactividad a señales",
    idea: "Lo asociado al consumo (verlo, el sitio, el momento) puede disparar las ganas por aprendizaje: es lo que describe la teoría de la saliencia del incentivo. Reconocer tus señales permite anticiparte y elegir otra respuesta.",
    use: "En Espejo: las horas y los días en los que más sueles registrar, para ver tus propias señales.",
    source: "Carter y Tiffany (1999), Addiction (metaanálisis de 41 estudios). Robinson y Berridge (1993), Brain Research Reviews. Berridge y Robinson (2016), American Psychologist.",
    limit: "En laboratorio, exponerse a señales del consumo aumentó el antojo declarado en fumadores y en personas con adicción al alcohol, la cocaína o la heroína; con el alcohol, menos que con las demás. Que tus horas habituales sean señales tuyas es una hipótesis para mirar, no un diagnóstico.",
  },
  memoria: {
    title: "Recuerdo frente a registro",
    idea: "En encuestas, lo que la gente cuenta de memoria que bebe queda por debajo de lo que se vende: en una australiana de 21 674 personas, lo «habitual» recogía la mitad y recordar solo «ayer», alrededor del 77 %. Anotar en el momento (valoración ecológica momentánea) busca reducir ese sesgo porque no depende del recuerdo.",
    use: "En Espejo: tú estimas un periodo pasado y la app lo compara con lo que anotaste entonces. Mide tu memoria, no te juzga a ti.",
    source: "Stockwell et al. (2004), Addiction. Stone y Shiffman (1994), Annals of Behavioral Medicine. Shiffman, Stone y Hufford (2008), Annual Review of Clinical Psychology. Shiffman (2009), Psychological Assessment (valoración momentánea en el consumo de sustancias).",
    limit: "Compara encuestas con ventas totales, no a cada persona con sus propios registros. Tu diferencia puede ir en cualquier sentido y no mide si «hay un problema».",
  },
  auto: {
    title: "Motivación propia (autodeterminación)",
    idea: "La teoría de la autodeterminación propone que la motivación se sostiene mejor cuando nace de razones propias y se vive como una elección, y que se debilita cuando se siente como presión externa.",
    use: "Por eso Rumbo empieza por «tu porqué», con tus palabras, y la app no reparte premios propios.",
    source: "Deci y Ryan (2000), «The \"what\" and \"why\" of goal pursuits», Psychological Inquiry.",
    limit: "Describe tendencias en grupos de personas; no garantiza qué te funcionará a ti.",
  },
  plan: {
    title: "Intenciones «si pasa X, hago Y»",
    idea: "Un plan concreto del tipo «si ocurre X, entonces hago Y» automatiza la respuesta. Un metaanálisis de 94 estudios halló que mejora el cumplimiento de metas frente a solo proponérselas (efecto de tamaño medio a grande).",
    use: "En Rumbo: planes «si pasa X, hago Y» que la app te muestra cuando los necesitas: en Hoy y en «Tengo un antojo ahora».",
    source: "Gollwitzer (1999), American Psychologist. Gollwitzer y Sheeran (2006), Advances in Experimental Social Psychology.",
    limit: "Es un resultado promedio sobre metas muy distintas; no asegura que funcione igual con tu hábito.",
  },
  recomp: {
    title: "Recompensas y motivación propia",
    idea: "Un premio puede reforzar una conducta si se da por algo concreto y comprobable: en programas clínicos de manejo de contingencias el efecto fue moderado y se debilitaba al terminar el programa. Pero en 128 experimentos, los premios materiales esperados tendían a reducir la motivación propia por tareas que ya interesaban. De ahí que el premio sea de la vida real, lo elijas tú y no sea el propio hábito.",
    use: "En Compromisos: la app solo comprueba la condición con tus datos y lo dice sin celebrar. El premio lo das tú, cuando tú quieras. La app no entrega ni reparte nada.",
    source: "Deci, Koestner y Ryan (1999), Psychological Bulletin (metaanálisis de 128 experimentos sobre recompensas y motivación intrínseca). Prendergast et al. (2006), Addiction (metaanálisis de manejo de contingencias).",
    limit: "La evidencia de premios por conductas verificadas viene de programas clínicos donde otra persona comprueba el resultado (por ejemplo, con pruebas de consumo negativas). Aquí la comprobación es tu propio registro, así que no hay pruebas de que funcione igual. Y los experimentos sobre motivación propia usaron tareas que interesaban, no hábitos de consumo.",
  },
  metas: {
    title: "Metas propias y revisión",
    idea: "Fijarse metas concretas y recibir información sobre cómo vas suele ayudar a conseguirlas, sobre todo si te comprometes con ellas y te sientes capaz de lograrlas. En intervenciones breves contra el consumo excesivo de alcohol, las que animaban a llevar un registro propio lograron mayores efectos.",
    use: "En Rumbo: el límite o el objetivo los pones tú, parten de tus propios datos y los revisas cada semana, sin juicio.",
    source: "Locke y Latham (2002), American Psychologist (teoría del establecimiento de metas). Michie et al. (2012), Addiction (técnicas de cambio de conducta en intervenciones breves sobre alcohol).",
    limit: "La investigación sobre metas se centra en el rendimiento en tareas, no en dejar o reducir un hábito. Lo del registro es una asociación entre estudios, no prueba que sea la causa en tu caso. Y no dice qué meta es la adecuada para ti: por eso la fijas tú y la puedes mover.",
  },
  surf: {
    title: "Surf del impulso",
    idea: "Marlatt propuso imaginar el antojo como una ola: sube, llega a un máximo y baja, y se puede mirar sin pelear ni obedecer. En un estudio con 123 universitarios fumadores, quienes aprendieron la técnica fumaron menos en la semana siguiente, aunque no hubo diferencias en sus ganas.",
    use: "En «Tengo un antojo ahora»: un dibujo de la ola y un temporizador que eliges tú.",
    source: "Marlatt y Gordon (eds., 1985), Relapse Prevention, Guilford Press. Larimer, Palmer y Marlatt (1999), Alcohol Research & Health. Bowen y Marlatt (2009), «Surfing the urge», Psychology of Addictive Behaviors.",
    limit: "No promete que el antojo desaparezca ni que sea fácil. El estudio fue breve, preliminar según sus autores y con fumadores universitarios: no prueba que funcione igual con el alcohol.",
  },
  guia: {
    title: "Entrenamiento para familiares (CRAFT)",
    idea: "CRAFT (Community Reinforcement and Family Training) enseña a familiares y amigos a cuidarse a sí mismos y a animar a la persona a empezar un tratamiento. En un ensayo con 130 familiares y allegados, la persona empezó un tratamiento en el 64 % de los casos con CRAFT, frente al 30 % con la «intervención» clásica de confrontación (modelo Johnson) y el 13 % con un enfoque de facilitación de Al-Anon.",
    use: "En «Para familia y amigos»: una guía corta con consejos generales, adaptados de recomendaciones del NIAAA. No es CRAFT, que se aprende con un profesional.",
    source: "Miller, Meyers y Tonigan (1999), Journal of Consulting and Clinical Psychology, 67(5), 688–697. Lee (2017), APA Monitor on Psychology, 48(11). NIAAA, Alcohol Treatment Navigator: «Starting the Conversation» y «Caretaker Support Resources».",
    limit: "El ensayo midió si la persona empezaba un tratamiento, no si bebía menos. CRAFT se hace con un profesional que guía las sesiones, y los tres enfoques mejoraron de forma parecida el funcionamiento de los familiares y la relación. Los consejos del NIAAA son recomendaciones, no resultados de un estudio.",
    solo: 'alcohol',
  },
  abst: {
    title: "Dejar el alcohol de golpe",
    idea: "Tras un consumo intenso y prolongado, dejar el alcohol de golpe puede provocar síntomas de abstinencia, a veces graves. Las convulsiones son más frecuentes en las primeras 12 a 48 horas tras la última bebida. El delirium tremens suele aparecer entre las 48 y las 96 horas, puede incluir ver o sentir cosas que no están, es grave y puede poner la vida en riesgo: es una urgencia. Por eso se recomienda dejarlo con apoyo médico.",
    use: "En «Ayuda profesional» (para el alcohol) y como aviso en Hoy si eliges Dejarlo y tus datos muestran consumo frecuente.",
    source: "MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.), «Delirium tremens», revisado el 1/1/2025. NHS (Reino Unido), «Alcohol misuse: treatment». DHSC (Reino Unido), Clinical guidelines for alcohol treatment, anexo 3 (2025, actualizado en 2026).",
    limit: "La app no sabe si hay dependencia: «casi a diario durante mucho tiempo» es solo un indicador aproximado, no un diagnóstico. La gravedad y el momento de los síntomas varían de una persona a otra. Estos textos de salud están pendientes de revisión profesional.",
    solo: 'alcohol',
  },
  tropiezo: {
    title: "Efecto de violación de la abstinencia",
    idea: "Según Marlatt y Gordon, importa cómo se interpreta un primer desliz: si se vive como un fracaso personal, la culpa puede empujar a seguir consumiendo; si se ve como una situación difícil de la que aprender, es más fácil retomar el rumbo. Lo llamaron efecto de violación de la abstinencia.",
    use: "Tras un tropiezo la app no borra el progreso: muestra los días acumulados y la tendencia, no un contador puesto a cero.",
    source: "Marlatt y Gordon (eds., 1985), Relapse Prevention, Guilford Press. Resumen del modelo: Larimer, Palmer y Marlatt (1999), Alcohol Research & Health.",
    limit: "Es un modelo clínico, no una predicción: un desliz no lleva por fuerza a una recaída. Y no resta importancia al consumo: pide mirarlo sin castigo.",
  },
  dudas: {
    title: "Ambivalencia (entrevista motivacional)",
    idea: "En la entrevista motivacional, la ambivalencia se considera normal en el proceso de cambio, no una señal de negación. En lugar de convencer, se busca que sea la propia persona quien exprese sus motivos a favor del cambio.",
    use: "En Rumbo, «Mis dudas» es una hoja de dos columnas, a favor de cambiar y a favor de seguir igual, con tus palabras. Solo la ves tú y la app no suma ni compara las columnas.",
    source: "Miller y Rollnick, Motivational Interviewing: Helping People Change, 3.ª ed. (Guilford Press). SAMHSA (2019), TIP 35: Enhancing Motivation for Change in Substance Use Disorder Treatment, cap. 3.",
    limit: "Es un estilo de conversación entre personas; la app no lo sustituye, solo ofrece un papel donde escribir.",
  },
  etapas: {
    title: "Etapas del cambio",
    comprobada: "30 nov 2026",
    idea: "Prochaska y DiClemente describieron el cambio como una sucesión de etapas: precontemplación, contemplación, acción, mantenimiento y recaída. En su estudio con 872 personas, centrado en el hábito de fumar, cada etapa se asociaba a procesos distintos: por ejemplo, la reevaluación de uno mismo en contemplación y acción, y el control de estímulos y el contracondicionamiento en acción y mantenimiento. Quienes habían recaído respondían como una mezcla de personas en contemplación y en acción.",
    use: "La app no te coloca en ninguna etapa ni sube de nivel: tu intención (Observar, Moderar, Dejarlo, Mantenerme, Entender mis porqués) la eliges tú y la puedes cambiar cuando quieras, sin perder datos. El dibujo es solo una forma de ver la idea.",
    source: "Prochaska y DiClemente (1983), «Stages and processes of self-change of smoking: Toward an integrative model of change», Journal of Consulting and Clinical Psychology.",
    limit: "No dice que se pase por las etapas en orden ni que sean una escala de progreso, y no prueba que ayudar según la etapa dé mejores resultados. Es un estudio de 1983 sobre fumadores: no trata del alcohol ni del juego.",
  },
  habito: {
    title: "Hábito: contexto y respuesta",
    comprobada: "30 nov 2026",
    idea: "Según Wood y Neal, un hábito se forma al repetir una respuesta en un mismo contexto: una vez formado, percibir ese contexto activa la respuesta sin un objetivo que medie. Las asociaciones de un hábito se acumulan despacio y no cambian de forma apreciable con la meta del momento ni con algún acto contrario a ese hábito. Entre sus implicaciones para cambiar un hábito, los autores destacan regular las señales que lo activan.",
    use: "En Espejo, las horas y los días en los que más sueles registrar, para ver tus propios contextos. En «Mis rutinas» (Apoyo) tú nombras una situación con su franja horaria y tus alternativas, y si abres la app en ese momento, Hoy te lo recuerda con tus datos. Esa función es una decisión de diseño de la app, no un resultado del estudio.",
    source: "Wood y Neal (2007), «A new look at habits and the habit-goal interface», Psychological Review.",
    limit: "Es un modelo sobre hábitos en general: no trata el alcohol, el tabaco ni el juego en particular, y un hábito no es lo mismo que una dependencia. No dice cuánto tarda un hábito en formarse ni en cambiar, ni que recordar un contexto u ofrecer alternativas lo cambie.",
  },
  descuento: {
    title: "Pesar el ahora y el después",
    comprobada: "30 nov 2026",
    idea: "Bickel y Marsch revisaron cómo el valor de una recompensa baja a medida que se aleja en el tiempo (descuento por demora), y plantearon que esto puede explicar tanto la impulsividad como la pérdida de control en la dependencia de drogas. Estudios de behavioral economics describen ese descuento como proporcional a la demora (descuento hiperbólico): cae deprisa al principio y más despacio después.",
    use: "La espera de 5, 10 o 15 minutos de «Tengo un antojo ahora» pone tiempo entre el impulso y la decisión. Es una decisión de diseño de la app, no un resultado de estos estudios.",
    source: "Bickel y Marsch (2001), «Toward a behavioral economic understanding of drug dependence: Delay discounting processes», Addiction. Monterosso y Ainslie (2006), «The behavioral economics of will in recovery from addiction», Drug and Alcohol Dependence.",
    limit: "Son una revisión y un análisis teórico: no dicen que esperar unos minutos reduzca el consumo ni miden cuánto descuentas tú. La curva es un dibujo sin cifras.",
  },
};

// Mensajes de Hoy («Ciencia en pequeño»): una frase corta que abre su ficha. Del tablero 6 y de la maqueta.
export const MENSAJES = {
  tropiezo: { alcohol: 'Una copa de más no borra lo que has hecho. Es un dato, no una sentencia.', otro: 'Un desliz no borra lo que has hecho. Es un dato, no una sentencia.' },
  plan: 'Decide ahora, con la cabeza fría, qué harás cuando llegue el momento difícil.',
  auto: 'El cambio que dura suele nacer de tus razones, no de las de otros.',
  senales: 'Lo que rodea al consumo (lugares, horas, emociones) puede acabar disparando las ganas. Detectar la señal es el primer paso para elegir otra respuesta.',
};

export const MENSAJE_SIN_DATOS = "Los primeros días sirven para reunir datos: tu ritmo se calcula con tus propios registros.";

export const fichasDe = (habito) => ORDEN_FICHAS.filter((k) => !FICHAS[k].solo || FICHAS[k].solo === habito);
