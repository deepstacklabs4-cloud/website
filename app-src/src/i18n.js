// App languages, same files and lookup rules as the Android app (ui/I18n.kt): every piece of
// on-screen text is looked up by its English wording, with {0} templates for text with numbers in it.

export const languages = [
  ['en', 'English'], ['es', 'Español'], ['pt', 'Português (Brasil)'], ['fr', 'Français'],
  ['de', 'Deutsch'], ['it', 'Italiano'], ['vi', 'Tiếng Việt'],
];

let lang = 'en';
let table = null; // { exact, upper, templates }
const cache = {};
let onLoaded = () => {};

export function currentLang() { return lang; }

export function resolve(choice) {
  let code = choice;
  if (choice === 'auto') code = ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').slice(0, 2).toLowerCase();
  return languages.some(l => l[0] === code) ? code : 'en';
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function build(json) {
  const exact = {}, upper = {}, templates = [];
  Object.keys(json).forEach(k => {
    if (k.charAt(0) === '_') return;
    const v = json[k];
    if (k.indexOf('{0}') >= 0) {
      const order = [];
      let re = '^', last = 0;
      const m = /\{(\d)\}/g;
      let r;
      while ((r = m.exec(k)) !== null) {
        re += escapeRe(k.slice(last, r.index)) + '([\\s\\S]+?)';
        order.push(r[1]);
        last = r.index + r[0].length;
      }
      re += escapeRe(k.slice(last)) + '$';
      templates.push({ re: new RegExp(re), tpl: v, order, weight: k.replace(/\{\d\}/g, '').length });
    } else {
      exact[k] = v;
      upper[k.toUpperCase()] = v.toUpperCase();
    }
  });
  templates.sort((a, b) => b.weight - a.weight);
  return { exact, upper, templates };
}

/** Switch language; loads the file and calls back when ready. */
export function setLanguage(choice, done) {
  const code = resolve(choice);
  lang = code;
  if (done) onLoaded = done;
  if (code === 'en') { table = null; onLoaded(); return; }
  table = null;
  Object.keys(cache).forEach(k => { delete cache[k]; });
  const x = new XMLHttpRequest();
  x.open('GET', 'i18n/' + code + '.json', true);
  x.onload = () => {
    if (lang !== code) return;
    try { table = build(JSON.parse(x.responseText)); } catch (e) { table = null; }
    onLoaded();
  };
  x.onerror = () => onLoaded();
  x.send();
}

/** Translate finished English text (exact match, then templates). */
export function t(s) {
  if (s == null) return '';
  s = String(s);
  if (lang === 'en' || !table || !s.trim()) return s;
  if (Object.prototype.hasOwnProperty.call(table.exact, s)) return table.exact[s];
  if (s.length > 2 && s === s.toUpperCase() && table.upper[s]) return table.upper[s];
  if (Object.prototype.hasOwnProperty.call(cache, s)) return cache[s];
  const trimmed = s.trim();
  if (trimmed.length !== s.length) {
    const lead = s.slice(0, s.indexOf(trimmed));
    return lead + t(trimmed) + s.slice(lead.length + trimmed.length);
  }
  let out = s;
  if (s.indexOf('\n') >= 0) {
    out = s.split('\n').map(t).join('\n');
    cache[s] = out;
    return out;
  }
  let matched = false;
  for (let i = 0; i < table.templates.length; i++) {
    const tp = table.templates[i];
    const m = tp.re.exec(s);
    if (!m) continue;
    let r = tp.tpl;
    tp.order.forEach((n, gi) => { r = r.split('{' + n + '}').join(t(m[gi + 1])); });
    out = r; matched = true; break;
  }
  if (!matched && s.indexOf(' · ') >= 0) out = s.split(' · ').map(t).join(' · ');
  else if (!matched && s.indexOf(', ') >= 0) out = s.split(', ').map(t).join(', ');
  cache[s] = out;
  return out;
}
