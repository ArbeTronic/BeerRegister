// Un DOM mínimo para ejecutar en Node (sin navegador) el código que construye pantallas y hojas: sirve para comprobar que no lanza errores y para
// «pulsar» botones y escribir en campos desde las pruebas. No mide nada visual (aspecto, tamaños, teclado, lectores de pantalla): eso exige un navegador.
// Solo desarrollo; el service worker no lo guarda en caché.
export class Nodo {
  constructor(etiqueta) {
    this.etiqueta = etiqueta;
    this.atributos = {};
    this.hijos = [];
    this.padre = null;
    this.oyentes = {};
    this._texto = '';
    this.hidden = false;
    this.value = '';
    this.open = false;
    this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue() { return ''; } };
    this.scrollTop = 0;
    const clases = () => new Set((this.atributos.class || '').split(/\s+/).filter(Boolean));
    const poner = (c) => this.setAttribute('class', [...c].join(' '));
    this.classList = {
      add: (x) => poner(clases().add(x)),
      remove: (x) => { const c = clases(); c.delete(x); poner(c); },
      toggle: (x, forzar) => { const c = clases(); (forzar ?? !c.has(x)) ? c.add(x) : c.delete(x); poner(c); },
      contains: (x) => clases().has(x),
    };
  }
  setAttribute(n, v) {
    this.atributos[n] = String(v);
    if (n === 'value') this.value = String(v);
    if (n === 'hidden') this.hidden = true;
  }
  getAttribute(n) { return this.atributos[n] ?? null; }
  removeAttribute(n) { delete this.atributos[n]; }
  addEventListener(t, f) { (this.oyentes[t] ||= []).push(f); }
  _adoptar(h) { const n = typeof h === 'string' || typeof h === 'number' ? Object.assign(new Nodo('#texto'), { _texto: String(h) }) : h; n.padre = this; return n; }
  append(...hs) { for (const h of hs.flat(Infinity)) if (h !== null && h !== undefined && h !== false) this.hijos.push(this._adoptar(h)); }
  replaceChildren(...hs) { this.hijos = []; this.append(...hs); }
  remove() { if (this.padre) this.padre.hijos = this.padre.hijos.filter((x) => x !== this); this.padre = null; }
  get parentElement() { return this.padre || null; }
  get textContent() { return this.etiqueta === '#texto' ? this._texto : this.hijos.length ? this.hijos.map((h) => h.textContent).join('') : this._texto; }
  set textContent(v) { this.hijos = []; this._texto = String(v); }
  focus() { globalThis.document.activeElement = this; }
  contains(n) { for (let x = n; x; x = x.padre) if (x === this) return true; return false; }
  querySelector(sel) { const c = sel.startsWith('.') ? sel.slice(1) : null; return this.todos((n) => n !== this && c && (n.atributos.class || '').split(/\s+/).includes(c))[0] ?? null; }
  querySelectorAll(sel) { const c = sel.startsWith('.') ? sel.slice(1) : null; return this.todos((n) => n !== this && c && (n.atributos.class || '').split(/\s+/).includes(c)); }
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; }
  scrollIntoView() {}
  showModal() { this.open = true; }
  close() { if (this.open) { this.open = false; (this.oyentes.close || []).forEach((f) => f()); } }
  click() { (this.oyentes.click || []).forEach((f) => f({ target: this })); if (this.atributos.onclick) this.atributos.onclick(); }
  teclear(tecla) { (this.oyentes.keydown || []).forEach((f) => f({ key: tecla, preventDefault() {} })); }
  escribir(valor) { this.value = valor; (this.oyentes.input || []).forEach((f) => f({ target: this })); }
  todos(f, fuera = []) { if (f(this)) fuera.push(this); for (const h of this.hijos) h.todos(f, fuera); return fuera; }
}
export function instalarDomFalso() {
  const cuerpo = new Nodo('body');
  // El aviso de abajo (#aviso): existe siempre y su texto se puede mirar con avisoActual(). requestAnimationFrame se ejecuta de inmediato.
  const aviso = new Nodo('div');
  aviso.setAttribute('id', 'aviso');
  globalThis.requestAnimationFrame = (f) => f();
  globalThis.__aviso = aviso;
  globalThis.document = {
    getElementById: (id) => (id === 'aviso' ? aviso : cuerpo.todos((n) => n.atributos.id === id)[0] ?? null),
    body: cuerpo,
    visibilityState: 'visible',
    activeElement: null,
    createElement: (t) => new Nodo(t),
    createElementNS: (_n, t) => new Nodo(t),
    addEventListener() {},
  };
  return cuerpo;
}
export const texto = (n) => n.textContent;
// Botones (o enlaces) cuyo texto visible o nombre accesible (aria-label) contiene lo dado, dentro de un nodo.
export const botones = (raiz, parte) => raiz.todos((n) => n.etiqueta === 'button' && (n.textContent.includes(parte) || (n.atributos['aria-label'] || '').includes(parte)));
export const campo = (raiz, id) => raiz.todos((n) => n.atributos.id === id)[0];
export const hojaAbierta = (cuerpo) => cuerpo.hijos.filter((h) => h.etiqueta === 'dialog' && h.open).at(-1);
export const avisoActual = () => (globalThis.__aviso.hidden ? '' : globalThis.__aviso.textContent);
