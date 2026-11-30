// Marea · «Referencias y DOI»: las fuentes de las fichas de ciencia, con su identificador cuando se pudo comprobar (maqueta, versión 21).
// Principio 7: cada cita se comprobó el 26 nov 2026 (autores, año, revista y qué respalda; ver el documento «referencias-cientificas»).
// Sin identificador comprobado no se pone ninguno: la entrada dice «Sin identificador comprobado». Los «no verificados» de ese documento
// (número de revista y DOI de Gollwitzer 1999, DOI de Robinson y Berridge 1993 y de Neff 2003, año de Miller y Rollnick y la página final de
// Shiffman, Stone y Hufford 2008) no se muestran. Neff (2003) y Breines y Chen (2012) no están: solo se citan en el tablero 6, no en la maqueta.
// Tocar un identificador abre su página en el navegador solo si el usuario lo pulsa: es una salida decidida por él, y la app no envía nada suyo.
export const FECHA_COMPROBACION = '26 nov 2026';

// tipo: 'doi' (https://doi.org/…), 'pmid' (PubMed), 'nbk' (NCBI Bookshelf) o 'web' (la dirección tal cual, sin https://).
export const REFERENCIAS = [
  {
    seccion: 'libros',
    cita: 'Marlatt, G. A. y Gordon, J. R. (eds.) (1985). Relapse prevention: Maintenance strategies in the treatment of addictive behaviors. Guilford Press.',
    ids: [],
    usos: ['tropiezo', 'surf'],
  },
  {
    seccion: 'libros',
    cita: "Larimer, M. E., Palmer, R. S. y Marlatt, G. A. (1999). Relapse prevention: An overview of Marlatt's cognitive-behavioral model. Alcohol Research & Health, 23(2), 151–160.",
    ids: [{ tipo: 'pmid', valor: '10890810' }],
    usos: ['tropiezo', 'surf'],
  },
  {
    seccion: 'libros',
    cita: 'Bowen, S. y Marlatt, A. (2009). Surfing the urge: Brief mindfulness-based intervention for college student smokers. Psychology of Addictive Behaviors, 23(4), 666–671.',
    ids: [],
    usos: ['surf'],
  },
  {
    seccion: 'libros',
    cita: 'Gollwitzer, P. M. (1999). Implementation intentions: Strong effects of simple plans. American Psychologist, 54, 493–503.',
    ids: [],
    usos: ['plan'],
  },
  {
    seccion: 'libros',
    cita: 'Gollwitzer, P. M. y Sheeran, P. (2006). Implementation intentions and goal achievement: A meta-analysis of effects and processes. Advances in Experimental Social Psychology, 38, 69–119.',
    ids: [{ tipo: 'doi', valor: '10.1016/S0065-2601(06)38002-1' }],
    usos: ['plan'],
  },
  {
    seccion: 'libros',
    cita: 'Deci, E. L. y Ryan, R. M. (2000). The «what» and «why» of goal pursuits: Human needs and the self-determination of behavior. Psychological Inquiry, 11(4), 227–268.',
    ids: [{ tipo: 'doi', valor: '10.1207/S15327965PLI1104_01' }],
    usos: ['auto'],
  },
  {
    seccion: 'libros',
    cita: 'Carter, B. L. y Tiffany, S. T. (1999). Meta-analysis of cue-reactivity in addiction research. Addiction, 94(3), 327–340.',
    ids: [
      { tipo: 'doi', valor: '10.1046/j.1360-0443.1999.9433273.x' },
      { tipo: 'pmid', valor: '10605857' },
    ],
    usos: ['senales'],
  },
  {
    seccion: 'libros',
    cita: 'Robinson, T. E. y Berridge, K. C. (1993). The neural basis of drug craving: An incentive-sensitization theory of addiction. Brain Research Reviews, 18, 247–291.',
    ids: [{ tipo: 'pmid', valor: '8401595' }],
    usos: ['senales'],
  },
  {
    seccion: 'libros',
    cita: 'Berridge, K. C. y Robinson, T. E. (2016). Liking, wanting, and the incentive-sensitization theory of addiction. American Psychologist, 71(8), 670–679.',
    ids: [{ tipo: 'doi', valor: '10.1037/amp0000059' }],
    usos: ['senales'],
  },
  {
    seccion: 'libros',
    cita: 'Stockwell, T., Donath, S., Cooper-Stanbury, M., Chikritzhs, T., Catalano, P. y Mateo, C. (2004). Under-reporting of alcohol consumption in household surveys: a comparison of quantity-frequency, graduated-frequency and recent recall. Addiction, 99(8), 1024–1033.',
    ids: [{ tipo: 'doi', valor: '10.1111/j.1360-0443.2004.00815.x' }],
    usos: ['memoria'],
  },
  {
    seccion: 'libros',
    cita: 'Stone, A. A. y Shiffman, S. (1994). Ecological momentary assessment (EMA) in behavioral medicine. Annals of Behavioral Medicine, 16(3), 199–202.',
    ids: [],
    usos: ['memoria'],
  },
  {
    seccion: 'libros',
    cita: 'Shiffman, S., Stone, A. A. y Hufford, M. R. (2008). Ecological momentary assessment. Annual Review of Clinical Psychology, 4.',
    ids: [{ tipo: 'doi', valor: '10.1146/annurev.clinpsy.3.022806.091415' }],
    usos: ['memoria'],
  },
  {
    seccion: 'libros',
    cita: 'Shiffman, S. (2009). Ecological momentary assessment (EMA) in studies of substance use. Psychological Assessment, 21(4), 486–497.',
    ids: [
      { tipo: 'doi', valor: '10.1037/a0017074' },
      { tipo: 'pmid', valor: '19947783' },
    ],
    usos: ['memoria'],
  },
  {
    seccion: 'libros',
    cita: 'Deci, E. L., Koestner, R. y Ryan, R. M. (1999). A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation. Psychological Bulletin, 125(6), 627–668.',
    ids: [{ tipo: 'doi', valor: '10.1037/0033-2909.125.6.627' }],
    usos: ['recomp'],
  },
  {
    seccion: 'libros',
    cita: 'Prendergast, M., Podus, D., Finney, J., Greenwell, L. y Roll, J. (2006). Contingency management for treatment of substance use disorders: A meta-analysis. Addiction, 101(11), 1546–1560.',
    ids: [{ tipo: 'doi', valor: '10.1111/j.1360-0443.2006.01581.x' }],
    usos: ['recomp'],
  },
  {
    seccion: 'libros',
    cita: 'Locke, E. A. y Latham, G. P. (2002). Building a practically useful theory of goal setting and task motivation: A 35-year odyssey. American Psychologist, 57(9), 705–717.',
    ids: [{ tipo: 'doi', valor: '10.1037//0003-066X.57.9.705' }],
    usos: ['metas'],
  },
  {
    seccion: 'libros',
    cita: 'Michie, S., Whittington, C., Hamoudi, Z., Zarnani, F., Tober, G. y West, R. (2012). Identification of behaviour change techniques to reduce excessive alcohol consumption. Addiction, 107(8), 1431–1440.',
    ids: [
      { tipo: 'doi', valor: '10.1111/j.1360-0443.2012.03845.x' },
      { tipo: 'pmid', valor: '22340523' },
    ],
    usos: ['metas'],
  },
  {
    seccion: 'libros',
    cita: 'Miller, W. R. y Rollnick, S. Motivational Interviewing: Helping People Change, 3.ª ed. Guilford Press.',
    ids: [],
    usos: ['dudas'],
  },
  {
    seccion: 'libros',
    cita: 'SAMHSA (actualizado en 2019). Enhancing Motivation for Change in Substance Use Disorder Treatment, TIP 35, cap. 3: «Motivational Interviewing as a Counseling Style». NCBI Bookshelf.',
    ids: [{ tipo: 'nbk', valor: 'NBK571068' }],
    usos: ['dudas'],
  },
  {
    seccion: 'libros',
    cita: 'Miller, W. R., Meyers, R. J. y Tonigan, J. S. (1999). Engaging the unmotivated in treatment for alcohol problems: A comparison of three strategies for intervention through family members. Journal of Consulting and Clinical Psychology, 67(5), 688–697.',
    ids: [
      { tipo: 'doi', valor: '10.1037//0022-006x.67.5.688' },
      { tipo: 'pmid', valor: '10535235' },
    ],
    usos: ['guia'],
  },
  {
    seccion: 'libros',
    cita: 'Elliot, A. J. (2015). Color and psychological functioning: a review of theoretical and empirical work. Frontiers in Psychology, 6, 368.',
    ids: [{ tipo: 'doi', valor: '10.3389/fpsyg.2015.00368' }],
    usos: ['ambiente'],
  },
  {
    seccion: 'libros',
    cita: 'Prochaska, J. O. y DiClemente, C. C. (1983). Stages and processes of self-change of smoking: Toward an integrative model of change. Journal of Consulting and Clinical Psychology, 51(3), 390–395.',
    ids: [{ tipo: 'pmid', valor: '6863699' }],
    usos: ['etapas'],
  },
  {
    seccion: 'libros',
    cita: 'Wood, W. y Neal, D. T. (2007). A new look at habits and the habit-goal interface. Psychological Review, 114(4), 843–863.',
    ids: [{ tipo: 'doi', valor: '10.1037/0033-295X.114.4.843' }, { tipo: 'pmid', valor: '17907866' }],
    usos: ['habito'],
  },
  {
    seccion: 'libros',
    cita: 'Bickel, W. K. y Marsch, L. A. (2001). Toward a behavioral economic understanding of drug dependence: Delay discounting processes. Addiction, 96(1), 73–86.',
    ids: [{ tipo: 'doi', valor: '10.1046/j.1360-0443.2001.961736.x' }],
    usos: ['descuento'],
  },
  {
    seccion: 'libros',
    cita: 'Monterosso, J. y Ainslie, G. (2006). The behavioral economics of will in recovery from addiction. Drug and Alcohol Dependence, 90(Suppl. 1), S100–S111.',
    ids: [{ tipo: 'doi', valor: '10.1016/j.drugalcdep.2006.09.004' }, { tipo: 'pmid', valor: '17034958' }],
    usos: ['descuento'],
  },
  {
    seccion: 'webs',
    cita: 'Lee, K. (2017). Monitor on Psychology (APA), 48(11).',
    ids: [{ tipo: 'web', valor: 'apa.org/monitor/2017/12/underappreciated-intervention' }],
    usos: ['guia'],
  },
  {
    seccion: 'webs',
    cita: 'NIAAA (NIH, EE. UU.). Alcohol Treatment Navigator: «Starting the Conversation» y «Caretaker Support Resources».',
    ids: [{ tipo: 'web', valor: 'alcoholtreatment.niaaa.nih.gov' }],
    usos: ['guia', 'guiaFamilia'],
  },
  {
    seccion: 'webs',
    cita: 'MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.). «Delirium tremens». Revisado el 1/1/2025.',
    ids: [{ tipo: 'web', valor: 'medlineplus.gov/ency/article/000766.htm' }],
    usos: ['abst'],
  },
  {
    seccion: 'webs',
    cita: 'NHS (Reino Unido). «Alcohol misuse: treatment».',
    ids: [{ tipo: 'web', valor: 'nhs.uk/conditions/alcohol-misuse/treatment/' }],
    usos: ['abst'],
  },
  {
    seccion: 'webs',
    cita: 'DHSC (Reino Unido). Clinical guidelines for alcohol treatment, anexo 3: alcohol withdrawal symptoms. Publicada en 2025 y actualizada en 2026.',
    ids: [{ tipo: 'web', valor: 'gov.uk/guidance/clinical-guidelines-for-alcohol-treatment/annex-3-alcohol-withdrawal-symptoms' }],
    usos: ['abst'],
  },
];

// Dónde se usa cada fuente: el título de la ficha (o de la pantalla) que la cita.
export const NOMBRES_DE_USO = {
  etapas: 'Etapas del cambio',
  habito: 'Hábito: contexto y respuesta',
  descuento: 'Pesar el ahora y el después',
  tropiezo: 'Efecto de violación de la abstinencia',
  surf: 'Surf del impulso',
  plan: 'Intenciones «si pasa X, hago Y»',
  auto: 'Motivación propia (autodeterminación)',
  senales: 'Reactividad a señales',
  memoria: 'Recuerdo frente a registro',
  recomp: 'Recompensas y motivación propia',
  metas: 'Metas propias y revisión',
  dudas: 'Ambivalencia (entrevista motivacional)',
  guia: 'Entrenamiento para familiares (CRAFT)',
  guiaFamilia: 'guía para familia y amigos',
  abst: 'Dejar el alcohol de golpe',
  ambiente: 'Ambiente del fondo (Yo, Mi pantalla)',
};

export const TITULOS_DE_SECCION = { libros: 'Libros y artículos científicos', webs: 'Páginas de revistas y organismos de salud' };

// Dirección de un identificador (solo se abre si el usuario lo pulsa). La forma es la propuesta mía: doi.org, PubMed y NCBI Bookshelf.
export function urlDeIdentificador(id) {
  if (id.tipo === 'doi') return 'https://doi.org/' + id.valor;
  if (id.tipo === 'pmid') return 'https://pubmed.ncbi.nlm.nih.gov/' + id.valor + '/';
  if (id.tipo === 'nbk') return 'https://www.ncbi.nlm.nih.gov/books/' + id.valor + '/';
  return 'https://' + id.valor;
}

export const etiquetaDeIdentificador = (id) => (id.tipo === 'doi' ? 'DOI ' + id.valor : id.tipo === 'pmid' ? 'PMID ' + id.valor : id.tipo === 'nbk' ? 'NCBI Bookshelf ' + id.valor : id.valor);

// «Se usa en: Efecto de violación de la abstinencia; Surf del impulso»
export const textoDeUsos = (ref) => 'Se usa en: ' + ref.usos.map((u) => NOMBRES_DE_USO[u]).join('; ');
