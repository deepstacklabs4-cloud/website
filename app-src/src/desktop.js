// The Mac and Windows downloads wrap this same web app in a small native window
// (Neutralinojs). There, saving and opening files goes through the computer's own
// Save and Open windows, and outside links open in the normal web browser.
import { flush } from './store';

const N = window.Neutralino;
export const isDesktop = !!(N && window.NL_PORT);

const SITE = 'https://deepstacklabs.com';

export function desktopSave(text, fileName) {
  return N.os.showSaveDialog('Save', { defaultPath: fileName })
    .then(p => (p ? N.filesystem.writeFile(p, text).then(() => p) : null));
}

export function desktopOpen() {
  return N.os.showOpenDialog('Choose a file', {
    filters: [{ name: 'Backups and ranges', extensions: ['json', 'txt', 'csv'] }, { name: 'All files', extensions: ['*'] }],
  }).then(paths => {
    const p = paths && paths[0];
    if (!p) return null;
    return N.filesystem.readFile(p).then(text => ({ text, name: p.split(/[\\/]/).pop() }));
  });
}

if (isDesktop) {
  try {
    N.init();
    // Save anything still pending before the window closes.
    N.events.on('windowClose', () => { try { flush(); } catch (e) {} N.app.exit(); });
  } catch (e) {}
  // Links to the website or email open outside the app window.
  document.addEventListener('click', e => {
    let a = e.target;
    while (a && a.nodeName !== 'A') a = a.parentNode;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return;
    e.preventDefault();
    N.os.open(href.charAt(0) === '/' ? SITE + href : href);
  }, true);
}
