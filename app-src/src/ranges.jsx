import { h, Fragment } from 'preact';
import { useState, useRef } from 'preact/hooks';
import { t } from './i18n';
import { db, update, nextId, now } from './store';
import { RangeGrid, RangeLabels, argbToCss, matchRanges, ThinkingLevels } from './poker';
import { Btn, Chip, Hint, Section, Sheet, Dialog, TopBar, Field, Select, toast, cx } from './ui';
import { parseRangeText, looksLikeRange } from './rangetext';
import { shareText, pickTextFile, CopyBox } from './files';

export const legend = () => RangeGrid.parseLegend(db.settings.rangeLegend);
export const setLegend = l => update(d => { d.settings.rangeLegend = RangeGrid.legendString(l); });
export const rangeById = id => db.ranges.filter(r => r.id === id)[0] || null;
export const chartName = r => r.name || [r.position !== 'Any' ? r.position : '', r.spot !== 'Any spot' ? r.spot : '', r.vsType !== 'Anyone' ? 'vs ' + r.vsType : ''].filter(Boolean).join(' · ') || 'Range';

/** The 13x13 grid. [onPaint] makes it paintable by tap or drag. */
export function Grid({ cells, colors, onPaint, highlight }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const c = el && el.getAttribute ? el.getAttribute('data-c') : null;
    return c == null ? null : +c;
  };
  const start = (x, y) => { const c = cellAt(x, y); if (c == null) return; drag.current = { last: c }; onPaint(c, true); };
  const move = (x, y) => { if (!drag.current) return; const c = cellAt(x, y); if (c != null && c !== drag.current.last) { drag.current.last = c; onPaint(c, false); } };
  const handlers = onPaint ? {
    onTouchStart: e => { const tt = e.touches[0]; start(tt.clientX, tt.clientY); e.preventDefault(); },
    onTouchMove: e => { const tt = e.touches[0]; move(tt.clientX, tt.clientY); e.preventDefault(); },
    onTouchEnd: () => { drag.current = null; },
    onMouseDown: e => start(e.clientX, e.clientY),
    onMouseMove: e => { if (e.buttons === 1 || drag.current) move(e.clientX, e.clientY); },
    onMouseUp: () => { drag.current = null; },
    onMouseLeave: () => { drag.current = null; },
  } : {};
  const rows = [];
  for (let r = 0; r < 13; r++) {
    const cs = [];
    for (let c = 0; c < 13; c++) {
      const i = r * 13 + c;
      const v = +cells.charAt(i) || 0;
      const col = v > 0 && colors[v - 1] ? argbToCss(colors[v - 1].argb) : null;
      cs.push(<div class={cx('gcell', r === c && 'gpair', highlight === i && 'ghi', col && 'gon')} data-c={i} style={col ? { background: col } : null}>{RangeGrid.label(r, c)}</div>);
    }
    rows.push(<div class="grow-row">{cs}</div>);
  }
  return <div class={cx('grid', onPaint && 'grid-paint')} ref={ref} {...handlers}>{rows}</div>;
}

export function LegendRow({ colors, cells }) {
  return <div class="legend">{colors.map((c, i) => {
    const n = cells ? cells.split('').filter(x => x === String(i + 1)).length : null;
    return <span class="legend-item"><span class="swatch" style={{ background: argbToCss(c.argb) }} />{t(c.label)}{n === 0 ? null : ''}</span>;
  })}</div>;
}

export function RangesScreen({ go }) {
  const [menu, setMenu] = useState(false);
  const [paste, setPaste] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const list = db.ranges.slice().sort((a, b) => chartName(a).toLowerCase().localeCompare(chartName(b).toLowerCase()));
  const colors = legend();
  return <div class="screen">
    <TopBar title="My ranges">
      <button type="button" class="icon-btn" aria-label={t('More')} onClick={() => setMenu(true)}>⋮</button>
    </TopBar>
    <div class="content">
      <Btn kind="tonal" cls="wide" onClick={() => go('#/practice')}>Practice my ranges</Btn>
      {!list.length ? <Hint cls="mt">Build your own range charts: tap Add range, name it, and paint the hands you play. Tag it with a position, a spot and who you're up against, and the Table can show it when that spot comes up.</Hint> : null}
      <div class="list mt">
        {list.map(r => <div class="list-row" onClick={() => go('#/range/' + r.id)}>
          <MiniGrid cells={r.cells} colors={colors} />
          <div class="grow ml">
            <div class="label">{chartName(r)}</div>
            <Hint>{[r.position, r.spot !== 'Any spot' ? r.spot : '', r.vsType !== 'Anyone' ? 'vs ' + r.vsType : ''].filter(Boolean).map(t).join(' · ') + ' · ' + t(RangeGrid.percent(r.cells).toFixed(1) + '% of hands')}</Hint>
          </div>
        </div>)}
      </div>
      <Btn cls="wide mt" onClick={() => {
        let id = 0;
        update(d => { id = nextId(d.ranges); d.ranges.push({ id, name: '', position: 'Any', spot: 'Any spot', vsType: 'Anyone', cells: '0'.repeat(169), note: '', updatedAt: now() }); });
        go('#/range/' + id + '/edit');
      }}>+ Add range</Btn>
    </div>
    {menu ? <Sheet onClose={() => setMenu(false)}><div class="menu">
      <button type="button" onClick={() => { setMenu(false); setPaste(true); }}>{t('Paste a range…')}</button>
      <button type="button" onClick={() => { setMenu(false); pickTextFile(text => importRangeFile(text)); }}>{t('Import from a file…')}</button>
      <button type="button" onClick={() => { setMenu(false); setExportOpen(true); }}>{t('Share all ranges as a file')}</button>
      <button type="button" onClick={() => { setMenu(false); go('#/more/colors'); }}>{t('Range colors')}</button>
    </div></Sheet> : null}
    {paste ? <PasteRange onClose={() => setPaste(false)} go={go} /> : null}
    {exportOpen ? <Sheet onClose={() => setExportOpen(false)} title="Share ranges">
      <Hint>Save this as a file or paste it into a message. In the Table Reads app: My ranges → ⋮ → Import from a file.</Hint>
      <CopyBox text={rangesJson(db.ranges)} fileName="table-reads-ranges.json" />
    </Sheet> : null}
  </div>;
}

export function rangesJson(rs) {
  return JSON.stringify({
    format: 'table-reads-ranges', version: 1,
    legend: legend().map(c => ({ label: c.label, argb: c.argb.toLowerCase() })),
    ranges: rs.map(r => ({ name: r.name, position: r.position, spot: r.spot, vsType: r.vsType, cells: r.cells, note: r.note })),
  }, null, 2);
}

/** Adds ranges from a shared file (JSON or text). */
export function importRangeFile(text, fallbackName) {
  try {
    const trimmed = text.replace(/^[\uFEFF\s]+/, '');
    let added = [];
    if (trimmed.charAt(0) === '{') {
      const root = JSON.parse(trimmed);
      if (root.format !== 'table-reads-ranges' && root.format !== 'table-reads-backup') throw new Error("This file doesn't have any Table Reads ranges in it.");
      const theirs = root.legend ? root.legend.map(o => ({ label: o.label || 'Color', argb: String(o.argb || '').toUpperCase() })) : RangeGrid.parseLegend(root.settings ? root.settings.rangeLegend : '');
      const rs = (root.ranges || []).map(o => ({
        name: o.name || '', position: RangeLabels.positions.indexOf(o.position) >= 0 ? o.position : 'Any',
        spot: RangeLabels.spotChoices.indexOf(o.spot) >= 0 ? o.spot : 'Any spot', vsType: RangeLabels.vsTypes.indexOf(o.vsType) >= 0 ? o.vsType : 'Anyone',
        cells: (String(o.cells || '').replace(/[^0-6]/g, '') + '0'.repeat(169)).slice(0, 169), note: o.note || '',
      }));
      if (!rs.length) throw new Error("This file doesn't have any ranges in it.");
      const mine = legend();
      let needed = 0; rs.forEach(r => r.cells.split('').forEach(c => { if (+c > needed) needed = +c; }));
      if (needed > mine.length) setLegend(mine.concat(theirs.slice(mine.length, needed)));
      added = rs;
    } else {
      const res = parseRangeText(text, legend(), 1, fallbackName || t('Imported range'));
      setLegend(res.legend);
      added = res.ranges;
    }
    update(d => { added.forEach(r => { r.id = nextId(d.ranges); r.updatedAt = now(); d.ranges.push(r); }); });
    toast(added.length === 1 ? t('Added "' + added[0].name + '".') : t('Added ' + added.length + ' ranges.'));
    return added;
  } catch (e) { toast(t("Couldn't import: ") + t(e.message)); return []; }
}

function PasteRange({ onClose, go }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState(1);
  const colors = legend();
  let preview = null;
  try { if (looksLikeRange(text)) preview = parseRangeText(text, colors, color, name || 'Pasted range'); } catch (e) { preview = null; }
  return <Sheet onClose={onClose} title="Paste a range">
    <Field value={text} onInput={setText} placeholder="AA,KK,QQ,AKs,AQs+,KQo" multiline />
    <Field label="Name" value={name} onInput={setName} placeholder="e.g. BTN vs loose raise" />
    <Section>Paint it as</Section>
    <div class="row wrap gap">{colors.map((c, i) => <Chip selected={color === i + 1} color={argbToCss(c.argb)} onClick={() => setColor(i + 1)}>{c.label}</Chip>)}</div>
    {preview ? <div class="mt"><Grid cells={preview.ranges[0].cells} colors={preview.legend} /></div> : null}
    <div class="row gap mt"><Btn kind="text" onClick={onClose}>Cancel</Btn><div class="grow" />
      <Btn disabled={!preview} onClick={() => { const a = importRangeFile(text, name || t('Pasted range')); onClose(); if (a.length === 1) go('#/range/' + a[0].id + '/edit'); }}>Add range</Btn></div>
  </Sheet>;
}

function MiniGrid({ cells, colors }) {
  // Tiny preview: 13x13 colored dots, cheap to draw on old phones.
  const rows = [];
  for (let r = 0; r < 13; r++) {
    const cs = [];
    for (let c = 0; c < 13; c++) { const v = +cells.charAt(r * 13 + c) || 0; cs.push(<i style={v && colors[v - 1] ? { background: argbToCss(colors[v - 1].argb) } : null} />); }
    rows.push(<b>{cs}</b>);
  }
  return <span class="mini">{rows}</span>;
}

export function RangeView({ id, go, back }) {
  const r = rangeById(id);
  const [confirm, setConfirm] = useState(false);
  const [share, setShare] = useState(false);
  if (!r) return <div class="screen"><TopBar title="Range" back={back} /><div class="content"><Hint>This range was deleted.</Hint></div></div>;
  const colors = legend();
  return <div class="screen">
    <TopBar title={chartName(r)} back={back}><Btn kind="text" onClick={() => go('#/range/' + id + '/edit')}>Edit</Btn></TopBar>
    <div class="content">
      <Hint>{[r.position, r.spot, 'vs ' + r.vsType].map(t).join(' · ') + ' · ' + t(RangeGrid.percent(r.cells).toFixed(1) + '% of hands')}</Hint>
      <div class="mt"><Grid cells={r.cells} colors={colors} /></div>
      <LegendRow colors={colors} />
      {colors.map((c, i) => { const s = RangeGrid.summary(r.cells, i + 1); return s ? <div class="mt-s"><b>{t(c.label)}</b><div class="small pre">{t(s)}</div></div> : null; })}
      {r.note ? <div class="mt pre">{r.note}</div> : null}
      <div class="row gap wrap mt">
        <Btn kind="outline" small onClick={() => { let nid = 0; update(d => { nid = nextId(d.ranges); d.ranges.push(Object.assign({}, r, { id: nid, name: (r.name || 'Range') + ' (copy)', updatedAt: now() })); }); go('#/range/' + nid); }}>Copy</Btn>
        <Btn kind="outline" small onClick={() => setShare(true)}>Share</Btn>
        <Btn kind="outline" small onClick={() => setConfirm(true)}>Delete</Btn>
      </div>
    </div>
    {share ? <Sheet onClose={() => setShare(false)} title="Share ranges">
      <CopyBox text={rangesJson([r])} fileName={(r.name || 'range').replace(/[^A-Za-z0-9 _-]/g, '').replace(/ /g, '-') + '.json'} />
      <div class="mt"><Btn kind="tonal" onClick={() => shareText(chartName(r) + '\n' + colors.map((c, i) => { const s = RangeGrid.summary(r.cells, i + 1); return s ? c.label + ':\n' + s : ''; }).filter(Boolean).join('\n\n'))}>Share as text</Btn></div>
    </Sheet> : null}
    {confirm ? <Dialog title={t('Delete "' + chartName(r) + '"?')} body="You can undo this right after." onClose={() => setConfirm(false)}
      buttons={[['Cancel', () => setConfirm(false)], ['Delete', () => {
        const copy = Object.assign({}, r);
        update(d => { d.ranges = d.ranges.filter(x => x.id !== id); });
        back(); toast('Range deleted', ['Undo', () => update(d => { d.ranges.push(copy); })]);
      }, 'danger']]} /> : null}
  </div>;
}

export function RangeEditor({ id, back }) {
  const r = rangeById(id);
  const [brush, setBrush] = useState(1);
  const [cells, setCells] = useState(r ? r.cells : '0'.repeat(169));
  const [name, setName] = useState(r ? r.name : '');
  const [pos, setPos] = useState(r ? r.position : 'Any');
  const [spot, setSpot] = useState(r ? r.spot : 'Any spot');
  const [vs, setVs] = useState(r ? r.vsType : 'Anyone');
  const [note, setNote] = useState(r ? r.note : '');
  const [clear, setClear] = useState(false);
  const mode = useRef(null);
  const cellsRef = useRef(cells); cellsRef.current = cells;
  if (!r) return <div class="screen"><TopBar title="Range" back={back} /></div>;
  const colors = legend();
  const paint = (i, first) => {
    const cur = cellsRef.current;
    if (first) mode.current = cur.charAt(i) === String(brush) ? '0' : String(brush);
    const next = cur.slice(0, i) + mode.current + cur.slice(i + 1);
    cellsRef.current = next;
    setCells(next);
  };
  const save = () => {
    update(() => { Object.assign(r, { cells, name: name.trim(), position: pos, spot, vsType: vs, note, updatedAt: now() }); });
    toast('Range saved'); back();
  };
  return <div class="screen">
    <TopBar title={name || 'New range'} back={back}><Btn kind="text" onClick={save}>Save</Btn></TopBar>
    <div class="content">
      <Field label="Name" value={name} onInput={setName} placeholder="e.g. BTN vs loose raise" />
      <div class="row wrap gap mt-s">{colors.map((c, i) => <Chip selected={brush === i + 1} color={argbToCss(c.argb)} onClick={() => setBrush(i + 1)}>{c.label}</Chip>)}</div>
      <Hint>Tap or drag across hands to paint them. Tap a painted hand again to clear it.</Hint>
      <div class="mt-s"><Grid cells={cells} colors={colors} onPaint={paint} /></div>
      <div class="row center-v"><Hint cls="grow">{t(RangeGrid.percent(cells).toFixed(1) + '% of hands')}</Hint><Btn kind="text" small onClick={() => setClear(true)}>Clear</Btn></div>
      <Select label="Your position" value={pos} options={RangeLabels.positions} onChange={setPos} />
      <Select label="Spot (optional)" value={spot} options={RangeLabels.spotChoices} onChange={setSpot} />
      <Select label="Against" value={vs} options={RangeLabels.vsTypes} onChange={setVs} />
      <Field label="Notes (optional)" value={note} onInput={setNote} placeholder="A note to yourself" multiline />
      <Btn cls="wide mt" onClick={save}>Save</Btn>
    </div>
    {clear ? <Dialog title="Clear the whole grid?" onClose={() => setClear(false)} buttons={[['Cancel', () => setClear(false)], ['Clear', () => { setCells('0'.repeat(169)); setClear(false); }, 'danger']]} /> : null}
  </div>;
}

/** View-only ranges for the spot at the table (Table's grid button, or tapping your own seat). */
export function RangeLookupSheet({ position, vsType, vsLabel, spot, hero, onClose, onRecord }) {
  const [pos, setPos] = useState(RangeLabels.bucket(position) ? position : null);
  const [idx, setIdx] = useState(0);
  const all = db.ranges;
  let list = matchRanges(all, pos, vsType);
  if (spot) {
    const exact = list.filter(r => r.spot === spot), any = list.filter(r => r.spot === 'Any spot'), rest = list.filter(r => r.spot !== spot && r.spot !== 'Any spot');
    list = exact.concat(any, rest);
  }
  const r = list[Math.min(idx, list.length - 1)];
  const colors = legend();
  return <Sheet onClose={onClose} title="My ranges">
    <Hint>{[pos ? t('Your position') + ': ' + pos : '', spot ? t(spot) : '', vsLabel ? t(vsLabel) : ''].filter(Boolean).join(' · ') || t('Pick a position to see your ranges for it.')}</Hint>
    <div class="row wrap gap mt-s">{['UTG', 'EP', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'].map(p => <Chip selected={pos === p} onClick={() => { setPos(p); setIdx(0); }}>{p}</Chip>)}</div>
    {!all.length ? <Hint cls="mt">No ranges yet. Make them in My ranges (on the bottom bar, or More → My ranges).</Hint>
      : !r ? <Hint cls="mt">No range fits this spot yet.</Hint>
        : <div class="mt">
          <div class="row center-v">
            <Btn kind="text" small disabled={idx === 0} onClick={() => setIdx(idx - 1)}>‹</Btn>
            <div class="grow center"><b>{chartName(r)}</b><Hint>{(idx + 1) + ' / ' + list.length}</Hint></div>
            <Btn kind="text" small disabled={idx >= list.length - 1} onClick={() => setIdx(idx + 1)}>›</Btn>
          </div>
          <Grid cells={r.cells} colors={colors} />
          <LegendRow colors={colors} />
        </div>}
    {hero && onRecord ? <Btn kind="tonal" cls="wide mt" onClick={onRecord}>Record a hand</Btn> : null}
  </Sheet>;
}

export function ColorsPage({ back }) {
  const colors = legend();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  return <div class="screen">
    <TopBar title="Range colors" back={back} />
    <div class="content">
      <Hint>What each color means on your range charts.</Hint>
      {colors.map((c, i) => <div class="row center-v gap mt-s">
        <span class="swatch big" style={{ background: argbToCss(c.argb) }} />
        <input class="grow inline-input" value={c.label} onChange={e => { const l = colors.slice(); l[i] = { label: e.target.value || c.label, argb: c.argb }; setLegend(l); }} />
        {colors.length > 1 && !db.ranges.some(r => r.cells.indexOf(String(i + 1)) >= 0) && i === colors.length - 1
          ? <Btn kind="text" small onClick={() => setLegend(colors.slice(0, -1))}>Remove</Btn> : null}
      </div>)}
      {colors.length < 6 ? (adding ? <div class="mt">
        <Field label="Name" value={label} onInput={setLabel} placeholder="e.g. Limp" autoFocus />
        <Btn disabled={!label.trim()} onClick={() => {
          const argb = RangeGrid.palette.filter(p => !colors.some(c => c.argb.toUpperCase() === p))[0] || RangeGrid.palette[0];
          setLegend(colors.concat([{ label: label.trim(), argb }])); setAdding(false); setLabel('');
        }}>Add</Btn>
      </div> : <Btn kind="tonal" cls="mt" onClick={() => setAdding(true)}>Add a color</Btn>) : null}
      <Btn kind="text" cls="mt" onClick={() => update(d => { d.settings.rangeLegend = ''; })}>Reset to green / yellow / orange</Btn>
    </div>
  </div>;
}

export { ThinkingLevels };
