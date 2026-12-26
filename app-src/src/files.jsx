import { h } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { t } from './i18n';
import { Btn, Hint, toast } from './ui';
import { isDesktop, desktopSave, desktopOpen } from './desktop';

export const canDownload = isDesktop || (() => { try { return 'download' in document.createElement('a') && typeof Blob !== 'undefined' && !!(window.URL && URL.createObjectURL); } catch (e) { return false; } })();
export const canShare = !!(navigator.share);

export function download(text, fileName, mime) {
  if (isDesktop) {
    desktopSave(text, fileName).then(p => { if (p) toast('Saved.'); }, () => toast("Couldn't save the file."));
    return;
  }
  const blob = new Blob([text], { type: mime || 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
}

/** Copies text; old iPhones can't, so the caller also shows the text to select by hand. */
export function copyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { ta.setSelectionRange(0, text.length); } catch (e) { /* ignore */ }
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

export function shareText(text, title) {
  if (navigator.share) { navigator.share({ title: title || 'Table Reads', text }).catch(() => {}); return; }
  if (copyText(text)) toast('Copied. Paste it wherever you like.');
  else toast('Select the text and copy it.');
}

/** Opens the file picker for a text file (not on iOS 9, which can only pick photos). */
export function pickTextFile(onText) {
  if (isDesktop) {
    desktopOpen().then(f => { if (f) onText(f.text, f.name); }, () => toast("Couldn't read that file."));
    return;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.txt,.csv,application/json,text/plain,text/csv';
  input.style.display = 'none';
  input.onchange = () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => onText(String(r.result), f.name);
    r.onerror = () => toast("Couldn't read that file.");
    r.readAsText(f);
    if (input.parentNode) input.parentNode.removeChild(input);
  };
  document.body.appendChild(input);
  input.click();
}

/** Text in a box with Copy / Download / Share, so it works on every phone. */
export function CopyBox({ text, fileName }) {
  const ref = useRef(null);
  const selectAll = () => { const el = ref.current; if (!el) return; el.focus(); el.select(); try { el.setSelectionRange(0, text.length); } catch (e) { /* ignore */ } };
  return <div>
    <textarea class="copybox" ref={ref} readOnly value={text} onFocus={selectAll} />
    <div class="row wrap gap mt-s">
      {canDownload ? <Btn onClick={() => download(text, fileName)}>Download file</Btn> : null}
      {canShare ? <Btn kind="tonal" onClick={() => navigator.share({ title: fileName, text }).catch(() => {})}>Share</Btn> : null}
      <Btn kind="tonal" onClick={() => { selectAll(); if (copyText(text)) toast('Copied. Paste it wherever you like.'); else { selectAll(); toast('Tap and hold the text, then tap Copy.'); } }}>Copy</Btn>
    </div>
    {!canDownload ? <Hint cls="mt-s">On this device: tap Copy (or tap and hold the text, then Select All and Copy), then paste it into an email to yourself or into Notes.</Hint> : null}
  </div>;
}

/** Paste box plus a file button where files can be picked. */
export function PasteBox({ placeholder, onText, button }) {
  const [text, setText] = useState('');
  return <div>
    <textarea class="copybox" value={text} placeholder={t(placeholder || 'Paste here')} onInput={e => setText(e.target.value)} />
    <div class="row wrap gap mt-s">
      <Btn disabled={!text.trim()} onClick={() => onText(text)}>{button || 'Restore'}</Btn>
      <Btn kind="tonal" onClick={() => pickTextFile(x => onText(x))}>Choose file</Btn>
    </div>
  </div>;
}
