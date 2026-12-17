import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { typeColor, typeShort, ThinkingLevels, suitColor, suitSymbol, cardList, RANKS, SUITS } from './poker';

export const T = ({ children }) => t(children);

export function cx() { return Array.prototype.slice.call(arguments).filter(Boolean).join(' '); }

export function Btn({ kind, onClick, disabled, children, cls, small }) {
  return <button type="button" class={cx('btn', kind ? 'btn-' + kind : 'btn-filled', small && 'btn-small', cls)} disabled={disabled}
    onClick={e => { e.stopPropagation(); if (!disabled && onClick) onClick(e); }}>{typeof children === 'string' ? t(children) : children}</button>;
}

export function Chip({ selected, onClick, children, color }) {
  return <button type="button" class={cx('chip', selected && 'chip-on')} style={selected && color ? { background: color, borderColor: color, color: '#000' } : null}
    onClick={e => { e.stopPropagation(); onClick && onClick(); }}>{typeof children === 'string' ? t(children) : children}</button>;
}

export const Hint = ({ children, cls }) => <div class={cx('hint', cls)}>{typeof children === 'string' ? t(children) : children}</div>;
export const Section = ({ children }) => <div class="section">{t(children).toUpperCase()}</div>;

export function TypeBadge({ type, small }) {
  return <span class={cx('badge', small && 'badge-small')} style={{ background: typeColor(type) }}>{t(typeShort(type))}</span>;
}
export function LevelBadge({ level }) {
  const s = ThinkingLevels.short(level);
  return s ? <span class="lvl">{s}</span> : null;
}

export function Card({ card, small }) {
  const c = suitColor(card[1]);
  return <span class={cx('card', small && 'card-small')} style={{ color: c }}>
    <b>{card[0].replace('T', '10')}</b><i>{suitSymbol(card[1])}</i>
  </span>;
}
export const CardRow = ({ cards, small }) => <span class="cardrow">{cardList(cards).map(c => <Card card={c} small={small} />)}</span>;

/** Bottom sheet. */
export function Sheet({ onClose, children, title }) {
  return <div class="overlay" onClick={onClose}>
    <div class="sheet" onClick={e => e.stopPropagation()}>
      <div class="sheet-grip" onClick={onClose} />
      {title ? <div class="sheet-title">{t(title)}</div> : null}
      {children}
    </div>
  </div>;
}

/** Centered dialog with buttons [label, action, kind]. */
export function Dialog({ title, body, buttons, onClose, children }) {
  return <div class="overlay overlay-center" onClick={onClose}>
    <div class="dialog" onClick={e => e.stopPropagation()}>
      {title ? <div class="dialog-title">{t(title)}</div> : null}
      {body ? <div class="dialog-body">{t(body)}</div> : null}
      {children}
      <div class="dialog-buttons">
        {buttons.map(b => <Btn kind={b[2] || 'text'} onClick={b[1]}>{b[0]}</Btn>)}
      </div>
    </div>
  </div>;
}

/** Card grid for picking [count] cards. Cards used elsewhere are grayed out. */
export function CardPicker({ title, count, initial, used, onDone, onClose }) {
  const [picked, setPicked] = useState(cardList(initial));
  const toggle = card => {
    if (picked.indexOf(card) >= 0) setPicked(picked.filter(c => c !== card));
    else if (picked.length < count) setPicked(picked.concat([card]));
    else if (count === 1) setPicked([card]);
  };
  return <Sheet onClose={onClose} title={title}>
    <Hint>{t(count > 1 ? 'Pick ' + count + ' cards. Optional: you can skip this.' : 'Pick 1 card. Optional: you can skip this.')}</Hint>
    <div class="picked">{picked.map(c => <Card card={c} />)}</div>
    {SUITS.map(s => <div class="pickrow">
      {RANKS.split('').map(r => {
        const card = r + s;
        const isPicked = picked.indexOf(card) >= 0;
        const isUsed = used.indexOf(card) >= 0 && !isPicked;
        return <button type="button" class={cx('pick', isPicked && 'pick-on', isUsed && 'pick-used')} disabled={isUsed}
          style={!isUsed && !isPicked ? { color: suitColor(s) } : null} onClick={() => toggle(card)}>
          <b>{r.replace('T', '10')}</b><i>{suitSymbol(s)}</i>
        </button>;
      })}
    </div>)}
    <div class="row gap mt">
      <Btn kind="text" onClick={() => setPicked([])}>Clear</Btn>
      <Btn kind="text" onClick={onClose}>Skip</Btn>
      <div class="grow" />
      <Btn onClick={() => onDone(picked.join(' '))}>Done</Btn>
    </div>
  </Sheet>;
}

// ---- Toast (snackbar) ----
let toastState = null;
let toastRender = () => {};
let toastTimer = null;
export function toast(message, action) {
  toastState = { message, action };
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastState = null; toastRender(); }, action ? 7000 : 3200);
  toastRender();
}
export function ToastHost({ rerender }) {
  toastRender = rerender;
  if (!toastState) return null;
  const s = toastState;
  return <div class="toast">
    <span class="grow">{t(s.message)}</span>
    {s.action ? <button type="button" class="toast-btn" onClick={() => { toastState = null; s.action[1](); toastRender(); }}>{t(s.action[0])}</button> : null}
  </div>;
}

export function TopBar({ title, sub, back, children }) {
  return <div class="topbar">
    {back ? <button type="button" class="icon-btn" aria-label={t('Back')} onClick={back}>‹</button> : null}
    <div class="topbar-title grow">
      <div class="title">{t(title)}</div>
      {sub ? <div class="sub">{t(sub)}</div> : null}
    </div>
    {children}
  </div>;
}

export function Field({ label, value, onInput, placeholder, multiline, type, inputmode, autoFocus }) {
  return <label class="field">
    {label ? <span class="field-label">{t(label)}</span> : null}
    {multiline
      ? <textarea value={value} placeholder={placeholder ? t(placeholder) : ''} onInput={e => onInput(e.target.value)} rows={3} />
      : <input type={type || 'text'} value={value} inputMode={inputmode} placeholder={placeholder ? t(placeholder) : ''}
        autoFocus={autoFocus} onInput={e => onInput(e.target.value)} />}
  </label>;
}

export function Switch({ on, onChange, label, hint }) {
  return <div class="switch-row" onClick={() => onChange(!on)}>
    <div class="grow"><div>{t(label)}</div>{hint ? <Hint>{hint}</Hint> : null}</div>
    <span class={cx('switch', on && 'switch-on')}><span /></span>
  </div>;
}

export function Select({ value, options, onChange, label }) {
  return <label class="field">
    {label ? <span class="field-label">{t(label)}</span> : null}
    <select value={value} onChange={e => onChange(e.target.value)}>
      {options.map(o => (typeof o === 'string' ? <option value={o}>{t(o)}</option> : <option value={o[0]}>{t(o[1])}</option>))}
    </select>
  </label>;
}

export function fmtDate(ms, withTime) {
  if (!ms) return '';
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let s = t(months[d.getMonth()]) + ' ' + d.getDate() + ', ' + d.getFullYear();
  if (withTime) {
    let hh = d.getHours(); const ampm = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12;
    s += ' ' + hh + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes() + ' ' + ampm;
  }
  return s;
}
export function fmtShortDate(ms) {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[d.getMonth()] + ' ' + d.getDate();
}

// ---- Money ----
export const Currencies = [
  ['USD', '$', 'US dollar'], ['EUR', '€', 'Euro'], ['GBP', '£', 'British pound'], ['CAD', 'CA$', 'Canadian dollar'],
  ['AUD', 'A$', 'Australian dollar'], ['MXN', 'MX$', 'Mexican peso'], ['BRL', 'R$', 'Brazilian real'], ['INR', '₹', 'Indian rupee'],
  ['JPY', '¥', 'Japanese yen', false], ['KRW', '₩', 'South Korean won', false], ['CNY', 'CN¥', 'Chinese yuan'],
  ['HKD', 'HK$', 'Hong Kong dollar'], ['MOP', 'MOP$', 'Macau pataca'], ['SGD', 'S$', 'Singapore dollar'], ['PHP', '₱', 'Philippine peso'],
  ['THB', '฿', 'Thai baht'], ['NZD', 'NZ$', 'New Zealand dollar'], ['CHF', 'CHF', 'Swiss franc'], ['SEK', 'kr', 'Swedish krona'],
  ['ZAR', 'R', 'South African rand'],
];
export function currencyList(custom) {
  const extra = (custom || '').split(';').map(e => e.split('|')).filter(p => p.length >= 2 && p[0])
    .map(p => [p[0], p[1] || p[0], p[2] || p[0]]).filter(c => !Currencies.some(x => x[0] === c[0]));
  return Currencies.concat(extra);
}
export function money(v, settings, sign) {
  const c = currencyList(settings.customCurrencies).filter(x => x[0] === settings.currency)[0] || Currencies[0];
  const dec = c[3] !== false;
  const abs = Math.abs(v);
  let n = dec && Math.round(abs) !== abs ? abs.toFixed(2) : String(Math.round(abs));
  n = n.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const s = v < 0 ? '−' : (sign && v > 0 ? '+' : '');
  return s + c[1] + n;
}
