import { isDesktop } from './desktop';
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { t, languages, currentLang } from './i18n';
import { db, prefs, update, updatePrefs, exportBackup, importBackup, eraseAll, saveError } from './store';
import { Btn, Chip, Hint, Section, TopBar, Field, Dialog, Switch, toast, currencyList, cx } from './ui';
import { CopyBox, PasteBox } from './files';
import { ColorsPage } from './ranges';

export const VERSION = isDesktop ? '0.1 (desktop)' : '0.1 (web)';
// Chrome and Edge offer their own install prompt; keep it for the Install button.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });
export const NavChoices = ['ranges', 'hands', 'players', 'sessions', 'practice'];
export const navLabel = k => ({ ranges: 'Ranges', hands: 'Hands', players: 'Players', sessions: 'Sessions', practice: 'Practice', table: 'Table', more: 'More' })[k] || k;
export function navAvailable(k) {
  const s = db.settings;
  if (k === 'ranges' || k === 'practice') return s.featRanges;
  if (k === 'sessions') return s.featSessions;
  return true;
}

export function MoreScreen({ go }) {
  const players = db.players.filter(p => p.saved && p.id !== db.settings.heroPlayerId).length;
  const row = (label, route, badge) => <div class="list-row" onClick={() => go(route)}><span class="grow">{t(label)}</span>{badge != null ? <span class="count">{badge}</span> : null}<span class="chev">›</span></div>;
  return <div class="screen">
    <TopBar title="More" />
    <div class="content">
      <Section>Your game</Section>
      {row('Players', '#/players', players)}
      {db.settings.featSessions ? row('Sessions', '#/sessions') : null}
      {db.settings.featRanges ? row('My ranges', '#/ranges') : null}
      {db.settings.featRanges ? row('Practice my ranges', '#/practice') : null}
      <Section>Settings</Section>
      {row('Features', '#/more/features')}
      {row('Backup', '#/more/backup')}
      {row('At the table', '#/more/table')}
      {row('Money', '#/more/money')}
      {row('Language', '#/more/language')}
      <Section>Help</Section>
      {isDesktop ? null : row('Install the app (phone or computer)', '#/more/install')}
      {row('How to use it', '#/more/help')}
      {row('Send feedback', '#/more/feedback')}
      {row('About', '#/more/about')}
    </div>
  </div>;
}

export function MorePage({ page, go, back }) {
  switch (page) {
    case 'features': return <Features back={back} />;
    case 'backup': return <BackupPage back={back} />;
    case 'table': return <AtTable back={back} />;
    case 'money': return <MoneyPage back={back} />;
    case 'language': return <LanguagePage back={back} />;
    case 'install': return <InstallPage back={back} />;
    case 'help': return <HelpPage back={back} />;
    case 'feedback': return <FeedbackPage back={back} />;
    case 'about': return <AboutPage back={back} />;
    case 'colors': return <ColorsPage back={back} />;
  }
  return <MoreScreen go={go} />;
}

function Features({ back }) {
  const s = db.settings;
  const set = f => update(d => Object.assign(d.settings, f));
  const bar = prefs.navbar;
  return <div class="screen"><TopBar title="Features" back={back} /><div class="content">
    <Hint>Everything is on to start. Hide anything you don't use.</Hint>
    <Switch label="Sessions" hint="Track buy-ins, cash-outs and your results." on={s.featSessions} onChange={v => set({ featSessions: v })} />
    <Switch label="Ranges" hint="Paint your own range charts and practice them." on={s.featRanges} onChange={v => set({ featRanges: v })} />
    <Switch label="Seat stats" hint="VPIP / PFR on each seat, from hands you record." on={s.featSeatStats} onChange={v => set({ featSeatStats: v })} />
    <Section>Bottom bar</Section>
    <Hint>Table and More are always there. Pick up to 3 more.</Hint>
    <div class="row wrap gap mt-s">{NavChoices.filter(navAvailable).map(k => <Chip selected={bar.indexOf(k) >= 0} onClick={() => updatePrefs(p => {
      if (p.navbar.indexOf(k) >= 0) p.navbar = p.navbar.filter(x => x !== k);
      else if (p.navbar.length < 3) p.navbar = p.navbar.concat([k]);
      else toast('You can have 3 at most. Remove one first.');
    })}>{navLabel(k)}</Chip>)}</div>
  </div></div>;
}

function BackupPage({ back }) {
  const [show, setShow] = useState(false);
  const [restore, setRestore] = useState(null);
  const [erase, setErase] = useState(false);
  const stamp = new Date().toISOString().slice(0, 10);
  return <div class="screen"><TopBar title="Backup" back={back} /><div class="content">
    <Hint>{isDesktop ? 'Everything is saved on this computer.' : 'Everything is saved in this browser on this device.'} It's the same backup file as the Table Reads Android app, so you can move your notes between them.</Hint>
    {saveError === 'private' ? <Hint cls="warn mt-s">This browser is in Private mode, so nothing can be saved. Turn off Private Browsing in Safari.</Hint> : null}
    {saveError === 'full' ? <Hint cls="warn mt-s">This browser is out of space for Table Reads. Make a backup now, then delete old hands.</Hint> : null}
    <Section>Make a backup</Section>
    {show ? <CopyBox text={exportBackup()} fileName={'table-reads-backup-' + stamp + '.json'} /> : <Btn onClick={() => setShow(true)}>Make a backup</Btn>}
    <Section>Restore a backup</Section>
    <Hint>Paste the whole backup text here (or choose the file on a newer phone or computer). This replaces everything currently in the app with what's in the backup.</Hint>
    <div class="mt-s"><PasteBox placeholder="Paste backup text here" onText={x => setRestore(x)} /></div>
    <Section>Start over</Section>
    <Btn kind="outline" onClick={() => setErase(true)}>Erase everything</Btn>
    {restore != null ? <Dialog title="Restore a backup?" body="This replaces everything currently in the app with what's in the backup file." onClose={() => setRestore(null)}
      buttons={[['Cancel', () => setRestore(null)], ['Restore', () => {
        try { const n = importBackup(restore); toast(t('Restored ' + n + ' players.')); } catch (e) { toast(t("Couldn't restore: ") + t(e.message)); }
        setRestore(null);
      }, 'filled']]} /> : null}
    {erase ? <Dialog title="Erase everything?" body="Deletes all players, notes, hands, sessions and ranges from this browser. Make a backup first if you might want them back." onClose={() => setErase(false)}
      buttons={[['Cancel', () => setErase(false)], ['Erase', () => { eraseAll(); setErase(false); toast('Everything was erased.'); }, 'danger']]} /> : null}
  </div></div>;
}

function AtTable({ back }) {
  const s = db.settings;
  return <div class="screen"><TopBar title="At the table" back={back} /><div class="content">
    <Switch label="Stealth mode" hint="Dark, low-contrast table so the screen is hard to read from the next seat." on={s.stealth} onChange={v => update(d => { d.settings.stealth = v; })} />
    <Switch label="Welcome tip on the Table" on={prefs.tableTip} onChange={v => updatePrefs(p => { p.tableTip = v; })} />
    <Hint cls="mt">To stop the screen from turning off while you play, change Auto-Lock in your phone's Settings → Display & Brightness (on older iPhones and iPods: Settings → General → Auto-Lock).</Hint>
  </div></div>;
}

function MoneyPage({ back }) {
  const s = db.settings;
  const [code, setCode] = useState(''); const [sym, setSym] = useState('');
  return <div class="screen"><TopBar title="Currency" back={back} /><div class="content">
    <div class="list">{currencyList(s.customCurrencies).map(c => <div class={cx('list-row', s.currency === c[0] && 'row-on')} onClick={() => update(d => { d.settings.currency = c[0]; })}>
      <span class="grow">{c[1] + '  ' + c[0]}</span><Hint>{t(c[2])}</Hint></div>)}</div>
    <Section>Add a currency</Section>
    <div class="row gap"><Field label="Code, e.g. DKK" value={code} onInput={setCode} /><Field label="Symbol, e.g. kr" value={sym} onInput={setSym} /></div>
    <Btn disabled={!code.trim()} onClick={() => {
      const c = code.trim().toUpperCase();
      update(d => {
        const mine = (d.settings.customCurrencies || '').split(';').filter(e => e && e.split('|')[0] !== c);
        mine.push([c, sym.trim() || c, c].join('|'));
        d.settings.customCurrencies = mine.join(';'); d.settings.currency = c;
      });
      setCode(''); setSym('');
    }}>Add</Btn>
  </div></div>;
}

function LanguagePage({ back }) {
  return <div class="screen"><TopBar title="App language" back={back} /><div class="content">
    <div class="list">
      <div class={cx('list-row', prefs.lang === 'auto' && 'row-on')} onClick={() => updatePrefs(p => { p.lang = 'auto'; })}>{t('Phone language')}</div>
      {languages.map(l => <div class={cx('list-row', prefs.lang === l[0] && 'row-on')} onClick={() => updatePrefs(p => { p.lang = l[0]; })}>{l[1]}</div>)}
    </div>
    {currentLang() !== 'en' ? <Hint cls="mt">This translation is new. If you see something that's wrong or sounds odd, please tell us under More → Send feedback so we can fix it.</Hint> : null}
  </div></div>;
}

function InstallPage({ back }) {
  return <div class="screen"><TopBar title="Install the app" back={back} /><div class="content">
    <p>{t('Put Table Reads on your Home Screen so it opens like an app, full screen, and works with no signal.')}</p>
    <Section>iPhone, iPad or iPod (Safari)</Section>
    <ol class="steps">
      <li>{t('Open deepstacklabs.com/app in Safari.')}</li>
      <li>{t('Tap the Share button (the square with an arrow pointing up).')}</li>
      <li>{t('Tap "Add to Home Screen", then "Add".')}</li>
    </ol>
    <Section>Android (Chrome)</Section>
    <ol class="steps"><li>{t('Tap ⋮ at the top right.')}</li><li>{t('Tap "Add to Home screen" or "Install app".')}</li></ol>
    <Section>Mac or Windows computer (Chrome or Edge)</Section>
    {installPrompt ? <Btn cls="mt-s" onClick={() => { installPrompt.prompt(); installPrompt = null; }}>Install on this computer</Btn> : null}
    <ol class="steps">
      <li>{t('Open deepstacklabs.com/app in Chrome or Microsoft Edge.')}</li>
      <li>{t('Click the install icon at the right end of the address bar (a small screen with a down arrow). Or open the ⋮ menu and pick "Install Table Reads" (in Chrome it can be under "Cast, save and share").')}</li>
      <li>{t('Click Install. Table Reads opens in its own window, gets an icon in your Dock, Start menu or Applications, and works with no internet.')}</li>
    </ol>
    <Hint>On a Mac with Safari 17 or newer: File → Add to Dock.</Hint>
    <p class="mt-s">{t('Or download the Mac or Windows app:')} <a href="/#desktop">deepstacklabs.com/#desktop</a></p>
    <Hint cls="mt">Important: the Home Screen app keeps its own notes, separate from the Safari tab. Pick one and stick with it, or move your notes with a backup (More → Backup).</Hint>
  </div></div>;
}

function HelpPage({ back }) {
  const tips = [
    ['The table', 'Tap a seat to add a player and a note. "Don\'t know them" tracks them as Seat N; you can add a name later. Tap "This is my seat" for your own seat.'],
    ['Notes and reads', 'Pick a note type (3-bet, Bluff, Tell…), a player type and a thinking level. Everything shows up on their profile under Players.'],
    ['Recording a hand', 'Turn on Record hand under the table. The app shows who acts next; tap their move. Tap a seat to record someone out of turn. Tap Finish hand to see the summary and save it.'],
    ['Ranges', 'Paint your own 13x13 charts in My ranges and tag them with a position. The grid button on the Table shows the ranges for your seat.'],
    ['Your data', 'Everything stays in this browser on this device. Nothing is sent anywhere. Make a backup now and then under More → Backup.'],
  ];
  return <div class="screen"><TopBar title="How to use it" back={back} /><div class="content">
    {tips.map(x => <div><Section>{x[0]}</Section><p>{t(x[1])}</p></div>)}
  </div></div>;
}

const WEB3FORMS_KEY = 'f414d5d6-ab12-4477-a9c5-7ca9860362f4';
function FeedbackPage({ back }) {
  const [msg, setMsg] = useState(''); const [email, setEmail] = useState('');
  const [state, setState] = useState('');
  const send = () => {
    setState('sending');
    const x = new XMLHttpRequest();
    x.open('POST', 'https://api.web3forms.com/submit', true);
    x.setRequestHeader('Content-Type', 'application/json');
    x.setRequestHeader('Accept', 'application/json');
    x.timeout = 20000;
    x.onload = () => {
      let ok = x.status >= 200 && x.status < 300;
      try { const r = JSON.parse(x.responseText); if (r.success === false) ok = false; } catch (e) { /* ignore */ }
      setState(ok ? 'sent' : 'failed');
    };
    x.onerror = x.ontimeout = () => setState('offline');
    const body = { access_key: WEB3FORMS_KEY, subject: 'Table Reads feedback (web ' + VERSION + ')', from_name: 'Table Reads web app', message: msg, app_version: VERSION, phone: navigator.userAgent, app_language: currentLang() };
    if (email.trim()) body.email = email.trim();
    x.send(JSON.stringify(body));
  };
  return <div class="screen"><TopBar title="Send feedback" back={back} /><div class="content">
    {state === 'sent' ? <p>{t('Thanks! Your message was sent.')}</p> : <div>
      <p>{t('Help us get it right')}</p>
      <Field value={msg} onInput={setMsg} placeholder="What's working, what's not, what you'd like to see…" multiline />
      <Field label="Your email (optional, if you'd like a reply)" type="email" value={email} onInput={setEmail} />
      <Btn cls="mt-s" disabled={!msg.trim() || state === 'sending'} onClick={send}>{state === 'sending' ? 'Sending…' : 'Send'}</Btn>
      {state === 'offline' ? <Hint cls="warn">No connection. Try again when you have signal, or email support@deepstacklabs.com.</Hint> : null}
      {state === 'failed' ? <Hint cls="warn">That didn't go through. Please email support@deepstacklabs.com instead.</Hint> : null}
      <Hint cls="mt">Only your message, the optional email, the app version and your browser type are sent, and only when you tap Send.</Hint>
    </div>}
  </div></div>;
}

function AboutPage({ back }) {
  return <div class="screen"><TopBar title="About" back={back} /><div class="content">
    <p><b>{'Table Reads ' + VERSION}</b> · Deep Stack Labs</p>
    <p>{t('A notebook for live poker: reads on players, hand histories, sessions and your own range charts.')}</p>
    <p>{isDesktop ? t('The desktop version saves everything on this computer. There are no accounts and nothing is sent to us, except feedback you choose to send.') : t('The web version saves everything in this browser. There are no accounts and nothing is sent to us, except feedback you choose to send.')}</p>
    <p><a href="/privacy">{t('Privacy policy')}</a> · <a href="/">deepstacklabs.com</a></p>
    <Hint>{isDesktop ? "Open-source: Preact (MIT), core-js (MIT), Neutralinojs (MIT)." : "Open-source: Preact (MIT), core-js (MIT)."}</Hint>
  </div></div>;
}
