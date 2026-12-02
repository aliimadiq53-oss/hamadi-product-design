// مشغّل بسيط لصفحات التصميم: يحوّل القالب إلى عناصر Preact ويعيد الرسم عند تغيّر الحالة
import { h, render, Component as PC } from './preact.module.js';

window.DCLogic = class {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(p) { this.state = Object.assign({}, this.state, typeof p === 'function' ? p(this.state) : p); this.__r && this.__r(); }
  forceUpdate() { this.__r && this.__r(); }
};

const look = (scope, path) => {
  path = path.trim();
  if (path === 'true') return true; if (path === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
};
const WHOLE = /^\{\{([^}]+)\}\}$/;
const interp = (str, scope) => str.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = look(scope, p); return v == null ? '' : String(v); });
const PROP = { class: 'className', for: 'htmlFor', inputmode: 'inputMode' };

function toV(node, scope, key) {
  if (node.nodeType === 3) return node.nodeValue.includes('{{') ? interp(node.nodeValue, scope) : node.nodeValue;
  if (node.nodeType !== 1) return null;
  let tag = node.tagName.toLowerCase();
  if (tag.startsWith('dc-')) tag = tag.slice(3);
  if (tag === 'sc-if') {
    const a = node.getAttribute('value') || '', m = a.trim().match(WHOLE);
    return (m ? look(scope, m[1]) : a) ? kids(node, scope) : null;
  }
  if (tag === 'sc-for') {
    const m = (node.getAttribute('list') || '').trim().match(WHOLE), list = (m && look(scope, m[1])) || [];
    const as = node.getAttribute('as') || 'item';
    return list.map((it, i) => kids(node, Object.assign(Object.create(scope), { [as]: it, $index: i })));
  }
  const props = { key };
  for (const at of Array.from(node.attributes)) {
    let n = at.name, v = at.value;
    if (n.startsWith('hint-')) continue;
    const m = v.trim().match(WHOLE);
    let val = m ? look(scope, m[1]) : (v.includes('{{') ? interp(v, scope) : v);
    if (/^on/i.test(n)) {
      const ev = n.slice(2).toLowerCase();
      const isText = (tag === 'input' && !['checkbox', 'radio'].includes(node.getAttribute('type'))) || tag === 'textarea';
      n = 'on' + (ev === 'change' && isText ? 'input' : ev);
      if (typeof val !== 'function') continue;
    } else n = PROP[n] || n;
    if (['checked', 'selected', 'disabled'].includes(n)) val = val === true || val === '' || val === 'true' || val === n;
    props[n] = val;
  }
  return h(tag, props, kids(node, scope));
}
const kids = (node, scope) => Array.from(node.childNodes).map((c, i) => toV(c, scope, i));

export function mount(tplId, Logic, props) {
  const tpl = document.getElementById(tplId).content;
  const root = tpl.querySelector('x-dc') || tpl;
  const inst = new Logic(props || {});
  class App extends PC {
    componentDidMount() { inst.__r = () => this.setState({}); inst.componentDidMount && inst.componentDidMount(); }
    render() { return h('div', { style: 'display:contents' }, kids(root, inst.renderVals())); }
  }
  render(h(App), document.getElementById('app'));
}
