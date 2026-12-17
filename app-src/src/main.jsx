import './polyfills';
import { h, render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { t, setLanguage } from './i18n';
import { db, prefs, load, subscribe, flush, saveError } from './store';
import { TableScreen } from './table';
import { PlayersScreen, PlayerDetail } from './players';
import { HandsScreen, HandDetail } from './hands';
import { SessionsScreen, SessionDetail } from './sessions';
import { RangesScreen, RangeView, RangeEditor } from './ranges';
import { PracticeScreen } from './practice';
import { MoreScreen, MorePage, navLabel, navAvailable } from './more';
import { ToastHost, cx } from './ui';

load();

const route = () => (location.hash || '#/table').replace(/^#\/?/, '').split('/');
const go = r => { location.hash = r; };
const back = () => { if (history.length > 1) history.back(); else go('#/table'); };

const icons = { table: '◯', ranges: '▦', hands: '♠', players: '☺', sessions: '$', practice: '✦', more: '☰' };

function App() {
  const [, setTick] = useState(0);
  const rerender = () => setTick(x => x + 1);
  const [r, setR] = useState(route());
  useEffect(() => {
    const unsub = subscribe(rerender);
    const onHash = () => { setR(route()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    return () => { unsub(); window.removeEventListener('hashchange', onHash); };
  }, []);
  useEffect(() => { setLanguage(prefs.lang, rerender); }, [prefs.lang]);

  const top = r[0] || 'table';
  let screen;
  switch (top) {
    case 'player': screen = <PlayerDetail id={+r[1]} go={go} back={back} />; break;
    case 'players': screen = <PlayersScreen go={go} />; break;
    case 'hand': screen = <HandDetail id={+r[1]} back={back} />; break;
    case 'hands': screen = <HandsScreen go={go} />; break;
    case 'session': screen = <SessionDetail key={r[1]} id={r[1]} go={go} back={back} />; break;
    case 'sessions': screen = <SessionsScreen go={go} />; break;
    case 'range': screen = r[2] === 'edit' ? <RangeEditor key={r[1]} id={+r[1]} back={back} /> : <RangeView id={+r[1]} go={go} back={back} />; break;
    case 'ranges': screen = <RangesScreen go={go} />; break;
    case 'practice': screen = <PracticeScreen go={go} />; break;
    case 'more': screen = r[1] ? <MorePage page={r[1]} go={go} back={back} /> : <MoreScreen go={go} />; break;
    default: screen = <TableScreen go={go} />;
  }
  const tabs = ['table'].concat(prefs.navbar.filter(navAvailable), ['more']);
  const owner = { player: 'players', hand: 'hands', session: 'sessions', range: 'ranges' }[top] || top;
  const active = tabs.indexOf(owner) >= 0 ? owner : 'more';
  // Short screens (like the 4-inch iPod): hide the bottom bar while recording a hand to make room for the table.
  const hideBar = top === 'table' && prefs.record && window.innerHeight < 700;
  return <div class={cx('app', db.settings.stealth && 'app-stealth')}>
    {saveError ? <div class="save-warn">{t(saveError === 'private'
      ? "Safari is in Private mode, so Table Reads can't save anything. Turn off Private Browsing to keep your notes."
      : 'Out of space: your latest changes may not be saved. Make a backup under More → Backup.')}</div> : null}
    <div class="main">{screen}</div>
    {hideBar ? null : <nav class="navbar">
      {tabs.map(k => <button type="button" class={cx('nav-btn', active === k && 'nav-on')} onClick={() => go('#/' + k)}>
        <span class="nav-icon">{icons[k]}</span><span class="nav-label">{t(navLabel(k))}</span>
      </button>)}
    </nav>}
    <ToastHost rerender={rerender} />
  </div>;
}

render(<App />, document.getElementById('root'));

// Offline: service worker on newer browsers (old iPhones use the AppCache file named in index.html).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// AppCache: when a new version has downloaded, use it on the next launch.
try {
  const ac = window.applicationCache;
  if (ac) ac.addEventListener('updateready', () => { try { ac.swapCache(); } catch (e) { /* ignore */ } });
} catch (e) { /* ignore */ }
