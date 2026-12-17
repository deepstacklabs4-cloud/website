import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { t } from './i18n';
import { db, prefs, update, updatePrefs, notesFor, tagList, nextId, now, newPlayer, seatPlayer, playerById, liveLocation, deletePlayer } from './store';
import {
  HandMath, padButtons, Streets, bb, pct, isUnnamed, actionColor, Acts, typeColor, PlayerTypes, RangeStyles, NoteCategories,
  ThinkingLevels, cardList, seatSpots, bigBlindOf, RangeLabels, summaryText, buildSummary, describe,
} from './poker';
import * as Live from './live';
import { Btn, Chip, Hint, Section, TypeBadge, LevelBadge, Card, CardRow, Sheet, Dialog, CardPicker, TopBar, Field, toast, cx, money } from './ui';
import { RangeLookupSheet } from './ranges';

export function TableScreen({ go }) {
  const s = db.settings;
  const L = Live.live();
  const recording = !!prefs.record;
  const [sheetSeat, setSheetSeat] = useState(null);
  const [boardPick, setBoardPick] = useState(null); // [board 0|1, index 0..2]
  const [actorPick, setActorPick] = useState(null);
  const [amountFor, setAmountFor] = useState(null); // [seat, button]
  const [bombOther, setBombOther] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [showdown, setShowdown] = useState(false);
  const [heroPick, setHeroPick] = useState(false);
  const [menu, setMenu] = useState(false);
  const [editStakes, setEditStakes] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [lookup, setLookup] = useState(false);
  const [size, setSize] = useState(null);
  const box = useRef(null);

  // Re-measure after every render (the tip closing or the recorder opening changes the room left).
  useEffect(() => {
    const el = box.current;
    if (el && (!size || size[0] !== el.clientWidth || size[1] !== el.clientHeight)) setSize([el.clientWidth, el.clientHeight]);
  });
  useEffect(() => {
    const measure = () => { const el = box.current; if (el) setSize([el.clientWidth, el.clientHeight]); };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    const id = setTimeout(measure, 50);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('orientationchange', measure); clearTimeout(id); };
  }, []);

  const seats = Live.tableSeats();
  const positions = {}; seats.forEach(v => { if (v.position) positions[v.number] = v.position; });
  const events = L.events;
  const street = L.street;
  const math = new HandMath(events, positions, L.bombPot);
  const seated = seats.filter(v => v.player).map(v => v.number);
  const inHand = math.inHand(street, seated);
  const used = [].concat(...L.board.map(cardList), ...L.board2.map(cardList), ...events.map(e => cardList(e.cards)), cardList(L.heroCards));
  const hero = Live.heroSeat();
  const tab = L.setup ? 0 : street + 1;
  const onStreet = recording && !L.setup && street <= 3;
  const actor = !onStreet ? null : (actorPick != null && inHand.indexOf(actorPick) >= 0 ? actorPick : math.nextToAct(street, seated));
  const label = n => { const v = seats[n - 1]; return t(Live.seatName(v, hero)) + (positions[n] ? ' (' + positions[n] + ')' : ''); };

  const openBoardFor = st => {
    if (st >= 1 && st <= 3 && !Live.live().board[st - 1]) setBoardPick([0, st - 1]);
    else if (st >= 1 && st <= 3 && Live.live().doubleBoard && !Live.live().board2[st - 1]) setBoardPick([1, st - 1]);
  };
  const goTab = i => {
    setActorPick(null);
    if (i === 0) { Live.goToStreet(null); return; }
    Live.goToStreet(i - 1);
    openBoardFor(Live.live().street);
  };
  const finish = () => {
    const contenders = math.inHand(Math.max(1, street), seated);
    if (contenders.length === 1) { Live.awardUncontested(contenders[0]); setShowSummary(true); }
    else if (contenders.length >= 2) setShowdown(true);
    else setShowSummary(true);
  };
  const liveSummary = () => {
    const cur = Live.live();
    return buildSummary('Hand ' + s.handNumber, s.stakes, cur.events, cur.board, positions, hero, cur.heroCards,
      cur.doubleBoard ? cur.board2 : [], cur.bombPot, 'You', n => (seats[n - 1] && seats[n - 1].player && !isUnnamed(seats[n - 1].player) ? seats[n - 1].player.name : 'Seat ' + n));
  };

  const onSeatTap = v => {
    if (hero && v.number === hero) { if (onStreet) setActorPick(v.number); else setLookup(true); return; }
    if (recording && !v.player) { Live.seatUnnamed(v.number); if (onStreet) setActorPick(v.number); return; }
    if (onStreet) { setActorPick(v.number); return; }
    setSheetSeat(v.number);
  };

  // Spot for the range lookup, from what's been recorded so far this hand.
  const raiseActs = ['RAISE', 'THREE_BET', 'FOUR_BET', 'ALL_IN'];
  const pre = recording ? events.filter(e => e.street === 0) : [];
  const heroPos = positions[hero] || null;
  let lastRaiser = null; pre.forEach(e => { if (raiseActs.indexOf(e.act) >= 0 && e.seat !== hero) lastRaiser = e.seat; });
  const raiserPlayer = lastRaiser ? seats[lastRaiser - 1].player : null;
  const raiserType = raiserPlayer && raiserPlayer.playerType !== 'Unknown' ? raiserPlayer.playerType : null;
  let spot = null;
  if (recording) {
    const heroFirst = pre.findIndex(e => e.seat === hero && raiseActs.indexOf(e.act) >= 0);
    let lastIdx = -1; pre.forEach((e, i) => { if (e.seat === lastRaiser && raiseActs.indexOf(e.act) >= 0) lastIdx = i; });
    if (lastRaiser == null && pre.some(e => e.act === 'LIMP' || e.act === 'CALL')) spot = RangeLabels.spots[3];
    else if (lastRaiser == null) spot = RangeLabels.spots[0];
    else if (heroFirst >= 0 && heroFirst < lastIdx) spot = RangeLabels.spots[2];
    else if (['SB', 'BB'].indexOf(RangeLabels.bucket(heroPos)) >= 0 && ['CO', 'BTN', 'SB'].indexOf(RangeLabels.bucket(positions[lastRaiser])) >= 0 && pre.filter(e => raiseActs.indexOf(e.act) >= 0).length === 1) spot = RangeLabels.spots[4];
    else spot = RangeLabels.spots[1];
  }

  // Table geometry.
  let seatW = 84, spots = [];
  if (size) {
    const [w, hgt] = size;
    // Biggest seat (up to 84px) that still leaves a little room between seats around the track.
    seatW = Math.min(84, Math.floor(w / 3.6), Math.floor(hgt / 3.2));
    while (seatW > 46) {
      const tw = w - seatW, th = hgt - seatW, r = Math.min(tw, th) / 2;
      const perim = 2 * Math.max(0, Math.max(tw, th) - 2 * r) + 2 * Math.PI * r;
      if ((perim - seatW * 1.9) / Math.max(1, seats.length - 1) >= seatW * 1.12) break;
      seatW -= 2;
    }
    if (hgt >= w) spots = seatSpots(seats.length, w - seatW, hgt - seatW, seatW * 0.95);
    // Wide screens: same layout turned a quarter turn, so the dealer sits at the top.
    else spots = seatSpots(seats.length, hgt - seatW, w - seatW, seatW * 0.95).map(([x, y]) => [y, hgt - seatW - x]);
  }
  const leftUnsaved = Live.leftUnsaved();

  return <div class={cx('screen table-screen', s.stealth && 'stealth')}>
    <TopBar title="Table" sub={s.stakes || 'Tap ⋮ to set stakes'}>
      <button type="button" class="icon-btn" aria-label={t('Fewer seats')} disabled={s.seatCount <= 2} onClick={() => Live.setSeatCount(s.seatCount - 1)}>−</button>
      <span class="seatcount">{s.seatCount}</span>
      <button type="button" class="icon-btn" aria-label={t('More seats')} disabled={s.seatCount >= 10} onClick={() => Live.setSeatCount(s.seatCount + 1)}>+</button>
      {s.featRanges ? <button type="button" class="icon-btn grid-icon" aria-label={t('My ranges')} onClick={() => setLookup(true)}>▦</button> : null}
      <button type="button" class="icon-btn" aria-label={t('Stealth mode')} onClick={() => update(d => { d.settings.stealth = !d.settings.stealth; })}>{s.stealth ? '◌' : '◉'}</button>
      <button type="button" class="icon-btn" aria-label={t('More')} onClick={() => setMenu(true)}>⋮</button>
    </TopBar>
    {prefs.tableTip ? <div class="tip">
      <span class="grow">{t("Tap a seat to add a player and a note. Turn on Record hand below to log a hand street by street. Don't need something? Hide it in More → Features.")}</span>
      <Btn kind="text" onClick={() => updatePrefs(p => { p.tableTip = false; })}>Got it</Btn>
    </div> : null}
    <div class="table-box" ref={box}>
      {size ? <div class={cx('felt-wrap', size[0] > size[1] && 'landscape', size[1] - seatW * 0.84 < 170 && 'felt-low')} style={{ left: seatW * 0.42 + 'px', top: seatW * 0.42 + 'px', width: (size[0] - seatW * 0.84) + 'px', height: (size[1] - seatW * 0.84) + 'px' }}>
        <div class="rail"><div class="felt"><div class="betline" /><div class="tray" /><div class="dealer-label">DEALER</div>
          <div class="table-center">
            <div class="handno">{t('Hand ' + s.handNumber)}</div>
            {recording ? <Fragment>
              <div class="street-name">{(L.bombPot > 0 ? t('BOMB POT') + ' · ' : '') + t(L.setup ? 'SETUP' : Streets[street].toUpperCase())}</div>
              <div class="pot">{t('Pot ' + (math.approximate ? '≈' : '') + bb(math.potNow(street)))}</div>
              {(L.doubleBoard ? [L.board, L.board2] : [L.board]).map((board, b) => {
                const cards = board.slice(0, Math.min(street, 3)).join(' ').trim();
                if (!(street >= 1 && street <= 3) && !cards) return null;
                return <div class="board" onClick={() => setBoardPick([b, Math.max(0, Math.min(2, street - 1))])}>
                  {cards ? <CardRow cards={cards} small /> : <span class="faint">{t(b === 0 ? '+ board cards' : '+ second board')}</span>}
                </div>;
              })}
            </Fragment> : <div class="faint center small">{t('Tap a seat to tag a player\nor take notes.')}</div>}
          </div>
        </div></div>
      </div> : null}
      {size ? seats.map((v, i) => {
        const last = recording ? math.lastOn(street, v.number) : null;
        const folded = recording && v.player && inHand.indexOf(v.number) < 0 && (street > 0 || events.some(e => e.street === 0 && e.seat === v.number && e.act === 'FOLD'));
        const shownEv = recording ? events.filter(e => e.seat === v.number && e.act === 'SHOW').pop() : null;
        return <SeatCard v={v} w={seatW} x={spots[i][0]} y={spots[i][1]} dealer={s.dealerSeat === v.number} last={last} folded={folded}
          shown={shownEv ? shownEv.cards : ''} isHero={v.number === hero} heroCards={recording && v.number === hero ? L.heroCards : ''}
          acting={recording && v.number === actor} showStats={s.featSeatStats} onTap={() => onSeatTap(v)} />;
      }) : null}
    </div>
    <div class="recorder">
      <div class="row center-v">
        <div class="grow row center-v" onClick={() => { updatePrefs(p => { p.record = !p.record; }); setActorPick(null); }}>
          <span class={cx('switch', recording && 'switch-on')}><span /></span>
          <div class="ml">
            <div class="label">{t('Record hand')}</div>
            <Hint>{recording ? t(events.length + ' actions so far') : t('Off: just tags & notes')}</Hint>
          </div>
        </div>
        {recording ? <Fragment>
          <Btn kind="text" small disabled={!events.length} onClick={() => { Live.undo(); setActorPick(null); }}>Undo</Btn>
          <Btn small onClick={finish}>Finish hand</Btn>
        </Fragment> : null}
      </div>
      {recording ? <div class="rec-body">
        <div class="tabs">
          {['Table', 'Preflop', 'Flop', 'Turn', 'River', 'Result'].map((n, i) => <button type="button" class={cx('tab', tab === i && 'tab-on')}
            disabled={i === 1 && L.bombPot > 0} onClick={() => goTab(i)}>{t(n)}</button>)}
        </div>
        <div class="actlog" onClick={() => setShowLog(true)}>
          {events.length ? events.slice(-4).map(e => <span style={{ color: actionColor(e.act) }}>{label(e.seat).split(' (')[0] + ' ' + t(describe(e)) + ' · '}</span>) : <span class="faint">{t('No actions yet. Tap here to see the whole hand.')}</span>}
        </div>
        {L.setup ? <HandSetup hero={hero} L={L} onHeroCards={() => setHeroPick(true)} onBombOther={() => setBombOther(true)} />
          : street === 4 ? <div>
            <PadHeader title={t('Pot ' + (math.approximate ? 'about ' : '') + bb(math.totalPot()))}
              sub={(() => { const left = math.inHand(3, seated); return left.length === 1 ? t(label(left[0]) + ' wins') : t(left.length + ' players at showdown'); })()} />
            <Btn cls="wide" onClick={finish}>{math.inHand(3, seated).length >= 2 ? 'Showdown & who won' : 'Review & save'}</Btn>
          </div>
            : (() => {
              const contenders = math.inHand(street, seated);
              if (contenders.length <= 1 && events.length) return <PadHeader title={t('Everyone else folded')} sub={contenders[0] ? t(label(contenders[0]) + ' wins the pot') : ''} action={['Finish', finish]} />;
              if (actor == null) {
                const nextName = street === 3 ? 'result' : Streets[street + 1].toLowerCase();
                return <PadHeader title={t(contenders.length < 2 ? 'Tap a seat to record their action' : 'Betting on the ' + Streets[street].toLowerCase() + ' is done')}
                  sub={t('Pot ' + bb(math.potNow(street)))} action={contenders.length < 2 ? null : [street === 3 ? 'To result' : 'Deal the ' + nextName, () => goTab(street + 2)]} />;
              }
              return <div>
                <PadHeader title={t(label(actor) + ' to act')} sub={t('Pot ' + (math.approximate ? '≈' : '') + bb(math.potNow(street))) + ' · ' + t('tap a seat to change')} action={['Notes', () => setSheetSeat(actor)]} />
                <div class="pad">
                  {padButtons(street, actor, math).map(b => <button type="button" class="pad-btn" disabled={!b.enabled}
                    style={b.enabled ? { borderColor: actionColor(b.act) } : null}
                    onClick={() => {
                      if (b.move === 'RAISE' || b.move === 'ALL_IN') setAmountFor([actor, b]);
                      else { Live.record(actor, b.act); setActorPick(null); }
                    }}>{t(b.label)}</button>)}
                </div>
              </div>;
            })()}
      </div> : null}
    </div>

    {menu ? <Sheet onClose={() => setMenu(false)}>
      <div class="menu">
        <button type="button" onClick={() => { setMenu(false); setEditStakes(true); }}>{t('Set stakes / game')}</button>
        <button type="button" onClick={() => { setMenu(false); Live.fillEmptySeats(); }}>{t('Number every empty seat')}</button>
        <button type="button" onClick={() => { setMenu(false); Live.resetLive(); }}>{t('Discard this hand')}</button>
        <button type="button" onClick={() => { setMenu(false); setConfirmClear(true); }}>{t('New table…')}</button>
      </div>
    </Sheet> : null}

    {amountFor ? <AmountSheet title={label(amountFor[0]) + ' ' + t(amountFor[1].act === 'BET' ? 'bets' : amountFor[1].act === 'ALL_IN' ? 'goes all-in for' : amountFor[1].act === 'THREE_BET' ? '3-bets to' : amountFor[1].act === 'FOUR_BET' ? '4-bets to' : 'raises to')}
      minBb={math.currentMax(street)} quick={amountFor[1].act === 'ALL_IN' ? [] : math.sizeOptions(street, amountFor[1].act)} bigBlind={bigBlindOf(s.stakes)}
      onDone={v => { Live.record(amountFor[0], amountFor[1].act, v); setAmountFor(null); setActorPick(null); }} onClose={() => setAmountFor(null)} /> : null}

    {bombOther ? <AmountSheet title={t('Bomb pot: each player puts in')} minBb={0} quick={[]} bigBlind={bigBlindOf(s.stakes)}
      onDone={v => { if (v != null) Live.setBombPot(v); setBombOther(false); }} onClose={() => setBombOther(false)} /> : null}

    {showLog ? <Sheet onClose={() => setShowLog(false)}><SummaryBody s={liveSummary()} /><Btn kind="text" onClick={() => setShowLog(false)}>Close</Btn></Sheet> : null}

    {boardPick ? (() => {
      const [b, idx] = boardPick;
      const count = idx === 0 ? 3 : 1;
      const board = b === 0 ? L.board : L.board2;
      return <CardPicker title={(b === 1 ? 'Second board: ' : L.doubleBoard ? 'First board: ' : '') + Streets[idx + 1] + (count > 1 ? ' cards' : ' card')}
        count={count} initial={board[idx]} used={used.filter(c => cardList(board[idx]).indexOf(c) < 0)}
        onDone={v => {
          Live.setLive(x => { (b === 0 ? x.board : x.board2)[idx] = v; });
          setBoardPick(b === 0 && L.doubleBoard && !L.board2[idx] ? [1, idx] : null);
        }} onClose={() => setBoardPick(null)} />;
    })() : null}

    {heroPick ? <CardPicker title="Your cards" count={2} initial={L.heroCards} used={used.filter(c => cardList(L.heroCards).indexOf(c) < 0)}
      onDone={v => { Live.setLive(x => { x.heroCards = v; }); setHeroPick(false); }} onClose={() => setHeroPick(false)} /> : null}

    {showdown ? <ShowdownSheet seats={seats.filter(v => math.inHand(Math.max(1, street), seated).indexOf(v.number) >= 0)} hero={hero} heroCards={L.heroCards}
      existing={events.filter(e => e.street === 4)} used={used}
      onDone={(results, winners) => { Live.recordShowdown(results, winners); setShowdown(false); setShowSummary(true); }} onClose={() => setShowdown(false)} /> : null}

    {showSummary ? <Sheet onClose={() => setShowSummary(false)}>
      <SummaryBody s={liveSummary()} />
      <div class="row gap mt wrap">
        <Btn kind="text" onClick={() => setShowSummary(false)}>Keep editing</Btn>
        <div class="grow" />
        <Btn onClick={() => { Live.saveHand(); setShowSummary(false); toast('Hand saved'); }}>Save hand</Btn>
      </div>
    </Sheet> : null}

    {sheetSeat != null ? <SeatSheet n={sheetSeat} seats={seats} onClose={() => setSheetSeat(null)} go={go} /> : null}

    {editStakes ? <StakesDialog onClose={() => setEditStakes(false)} /> : null}

    {lookup ? <RangeLookupSheet position={heroPos} vsType={raiserType} vsLabel={lastRaiser ? 'Raiser: seat ' + lastRaiser + (raiserType ? ' (' + raiserType + ')' : '') : null}
      spot={spot} hero={hero} onClose={() => setLookup(false)} onRecord={() => { setLookup(false); updatePrefs(p => { p.record = true; }); }} /> : null}

    {leftUnsaved.length && !confirmClear ? <LeftTableDialog players={leftUnsaved} /> : null}

    {confirmClear ? <Dialog title="Start a new table?"
      body={"Everyone stands up and the hand count restarts. Your saved players, notes, stats and hands are kept. You'll be asked about anyone you haven't saved.\n\n\"Numbered seats\" fills every seat with an unnamed player (Seat 1, Seat 2…) so you can start right away and add names later."}
      onClose={() => setConfirmClear(false)}
      buttons={[['Cancel', () => setConfirmClear(false)], ['Empty seats', () => { Live.newTable(false); setConfirmClear(false); }], ['Numbered seats', () => { Live.newTable(true); setConfirmClear(false); }]]} /> : null}
  </div>;
}

function SeatCard({ v, w, x, y, dealer, last, folded, shown, isHero, heroCards, acting, showStats, onTap }) {
  const p = v.player;
  const border = acting ? '#fff' : last && !folded ? actionColor(last.act) : p ? typeColor(p.playerType) : null;
  const small = w < 80;
  const tag = folded ? 'FOLD' : last ? Acts[last.act].short + (last.size != null ? ' ' + bb(last.size) : '') : null;
  return <div class={cx('seat', !p && 'seat-empty', folded && 'seat-folded', small && 'seat-small', w < 62 && 'seat-tiny', (acting || (last && !folded)) && 'seat-thick')}
    style={{ left: x + 'px', top: y + 'px', width: w + 'px', height: w + 'px', borderColor: border }} onClick={onTap}>
    <div class={cx('seat-no', v.position && 'seat-pos')}>{v.position ? (small ? '#' + v.number + ' · ' + v.position : t('Seat ' + v.number) + ' · ' + v.position) : t('Seat ' + v.number)}</div>
    {!p ? <div class="seat-plus">{t('+ Empty')}</div>
      : (shown || heroCards) ? <Fragment><div class="seat-name1">{isUnnamed(p) ? t('No name') : p.name}</div><CardRow cards={shown || heroCards} small /></Fragment>
        : <Fragment>
          <div class={cx('seat-name', isUnnamed(p) && 'faint')}>{isHero ? t('You') : isUnnamed(p) ? t('No name') : p.name}</div>
          {isHero ? <span class="you">{t('YOU')}</span> : <div class="row center"><TypeBadge type={p.playerType} small />{p.thinkingLevel ? <LevelBadge level={p.thinkingLevel} /> : null}</div>}
          {showStats && !isHero && p.hands > 0 ? <div class="seat-stats">{pct(p.vpip, p.hands) + '/' + pct(p.pfr, p.hands) + ' · ' + p.hands + 'h'}</div> : null}
        </Fragment>}
    {dealer ? <span class="dealer-btn">D</span> : null}
    {tag ? <span class="seat-tag" style={{ background: folded ? '#777' : actionColor(last.act) }}>{t(tag)}</span> : null}
  </div>;
}

function PadHeader({ title, sub, action }) {
  return <div class="padhead row center-v">
    <div class="grow"><div class="label">{title}</div>{sub ? <Hint>{sub}</Hint> : null}</div>
    {action ? <Btn kind="tonal" small onClick={action[1]}>{action[0]}</Btn> : null}
  </div>;
}

function HandSetup({ hero, L, onHeroCards, onBombOther }) {
  const canBomb = !L.events.some(e => e.street === 0);
  return <div class="setup">
    {hero ? <div class="row center-v gap">
      <span class="label grow">{t('Your cards')}</span>
      {L.heroCards ? <CardRow cards={L.heroCards} small /> : null}
      <Btn kind="tonal" small onClick={onHeroCards}>{L.heroCards ? 'Change' : 'Add your cards'}</Btn>
    </div> : <Hint>Tap a seat and pick "This is my seat" to add your own cards.</Hint>}
    <div class="row center-v wrap gap mt">
      <span class="label">{t('Bomb pot')}</span>
      {[0, 1, 2, 5].map(v => <Chip selected={L.bombPot === v} onClick={() => canBomb || v > 0 ? Live.setBombPot(v) : null}>{v === 0 ? 'Off' : bb(v)}</Chip>)}
      <Chip selected={[0, 1, 2, 5].indexOf(L.bombPot) < 0} onClick={onBombOther}>Other</Chip>
    </div>
    <div class="row center-v wrap gap">
      <span class="label">{t('Double board')}</span>
      <Chip selected={!L.doubleBoard} onClick={() => Live.setDoubleBoard(false)}>Off</Chip>
      <Chip selected={L.doubleBoard} onClick={() => Live.setDoubleBoard(true)}>On</Chip>
    </div>
  </div>;
}

/** Bet size keypad, in big blinds or money. */
export function AmountSheet({ title, minBb, quick, bigBlind, onDone, onClose }) {
  const [text, setText] = useState('');
  const [inMoney, setInMoney] = useState(false);
  const v = parseFloat(text);
  const valBb = isNaN(v) ? null : (inMoney && bigBlind ? v / bigBlind : v);
  const key = k => setText(k === '⌫' ? text.slice(0, -1) : (k === '.' && text.indexOf('.') >= 0 ? text : text + k));
  return <Sheet onClose={onClose} title={title}>
    {quick.length ? <div class="row wrap gap">{quick.map(q => <Chip onClick={() => onDone(q[1])}>{q[0]}</Chip>)}</div> : null}
    <div class="amount-display">{text || '0'} <span class="faint">{inMoney ? '$' : 'bb'}</span></div>
    {bigBlind ? <div class="row gap"><Chip selected={!inMoney} onClick={() => setInMoney(false)}>Big blinds</Chip><Chip selected={inMoney} onClick={() => setInMoney(true)}>Money</Chip></div>
      : <Hint>Set stakes like 1/3 on the Table to type amounts in money.</Hint>}
    {valBb != null && minBb > 0 && valBb < minBb ? <Hint cls="warn">{t('Less than the current bet (' + bb(minBb) + ')')}</Hint> : null}
    <div class="keypad">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map(k => <button type="button" onClick={() => key(k)}>{k}</button>)}</div>
    <div class="row gap mt">
      <Btn kind="text" onClick={() => onDone(null)}>No size</Btn>
      <div class="grow" />
      <Btn disabled={valBb == null} onClick={() => onDone(Math.round(valBb * 100) / 100)}>Done</Btn>
    </div>
  </Sheet>;
}

function ShowdownSheet({ seats, hero, heroCards, existing, used, onDone, onClose }) {
  const init = {};
  existing.forEach(e => { if (e.act === 'SHOW' || e.act === 'MUCK') init[e.seat] = { act: e.act, cards: e.cards }; });
  if (seats.some(v => v.number === hero) && heroCards && !init[hero]) init[hero] = { act: 'SHOW', cards: heroCards };
  const [results, setResults] = useState(init);
  const [winners, setWinners] = useState(existing.filter(e => e.act === 'WIN').map(e => e.seat));
  const [picking, setPicking] = useState(null);
  if (picking != null) {
    const mine = results[picking] ? results[picking].cards : '';
    const others = [].concat(...Object.keys(results).map(k => cardList(results[k].cards)));
    return <CardPicker title={t('Seat ' + picking + ' showed')} count={2} initial={mine} used={used.concat(others).filter(c => cardList(mine).indexOf(c) < 0)}
      onDone={c => { const r = Object.assign({}, results); r[picking] = { act: c ? 'SHOW' : null, cards: c }; setResults(r); setPicking(null); }}
      onClose={() => setPicking(null)} />;
  }
  return <Sheet onClose={onClose} title="Showdown">
    <Hint>For each player still in: add the cards they showed, or mark them mucked. Then pick who won.</Hint>
    {seats.map(v => {
      const r = results[v.number];
      const name = v.number === hero ? t('You') : isUnnamed(v.player) ? t('Seat ' + v.number) : v.player.name;
      return <div class="mt">
        <div class="row center-v"><b class="grow">{name + (v.position ? ' · ' + v.position : '')}</b>
          {r && r.act === 'SHOW' && r.cards ? <CardRow cards={r.cards} small /> : null}{r && r.act === 'MUCK' ? <Hint>Mucked</Hint> : null}</div>
        <div class="row wrap gap">
          <Chip selected={r && r.act === 'SHOW'} onClick={() => setPicking(v.number)}>{r && r.act === 'SHOW' ? 'Change cards' : 'Showed cards'}</Chip>
          <Chip selected={r && r.act === 'MUCK'} onClick={() => { const x = Object.assign({}, results); x[v.number] = { act: 'MUCK', cards: '' }; setResults(x); }}>Mucked</Chip>
          <Chip selected={winners.indexOf(v.number) >= 0} onClick={() => setWinners(winners.indexOf(v.number) >= 0 ? winners.filter(w => w !== v.number) : winners.concat([v.number]))}>Won</Chip>
        </div>
      </div>;
    })}
    <Hint cls="mt">Pick more than one winner for a split pot.</Hint>
    <div class="row gap mt">
      <Btn kind="text" onClick={() => onDone({}, [])}>Skip</Btn>
      <div class="grow" />
      <Btn onClick={() => onDone(results, winners)}>See summary</Btn>
    </div>
  </Sheet>;
}

export function SummaryBody({ s }) {
  return <div class="summary">
    <div class="sheet-title">{t(s.title)}</div>
    {s.subtitle ? <Hint>{s.subtitle}</Hint> : null}
    {s.bombBb > 0 ? <Hint>{t('Bomb pot, ' + bb(s.bombBb) + ' each')}</Hint> : null}
    {s.heroCards ? <div class="row center-v gap mt"><span>{t(s.heroWho + ' dealt')}</span><CardRow cards={s.heroCards} small /></div> : null}
    {[0, 1, 2, 3, 4].map(st => {
      const ls = s.lines.filter(l => l.street === st);
      const cards = st >= 1 && st <= 3 ? s.board[st - 1] : '';
      const cards2 = st >= 1 && st <= 3 ? (s.board2[st - 1] || '') : '';
      if (!ls.length && !cards && !cards2) return null;
      return <div class="mt">
        <div class="row center-v gap"><span class="section-inline">{t(Streets[st].toUpperCase())}</span>
          {cards ? <CardRow cards={cards} small /> : null}{cards2 ? <CardRow cards={cards2} small /> : null}
          {st > 0 && s.potByStreet[st] > 0 ? <Hint>{t('pot ' + bb(s.potByStreet[st]))}</Hint> : null}</div>
        {ls.map(l => <div class="sumline"><span class="dot" style={{ background: actionColor(l.act) }} />{t(l.who) + ' ' + t(l.text)} {l.cards ? <CardRow cards={l.cards} small /> : null}</div>)}
      </div>;
    })}
    <div class="mt label">{t('Final pot: ' + (s.approximate ? 'about ' : '') + bb(s.totalPot))}</div>
    {s.approximate ? <Hint>Some bet sizes weren't entered, so the pot is an estimate.</Hint> : null}
  </div>;
}

function StakesDialog({ onClose }) {
  const [text, setText] = useState(db.settings.stakes);
  return <Dialog title="Stakes / game" onClose={onClose}
    buttons={[['Cancel', onClose], ['Save', () => { update(d => { d.settings.stakes = text.trim(); }); onClose(); }, 'filled']]}>
    <Field value={text} onInput={setText} placeholder="e.g. 1/3 NL, home game" autoFocus />
  </Dialog>;
}

function LeftTableDialog({ players }) {
  const p = players[0];
  return <Dialog title="Save this player's profile?"
    body={t((isUnnamed(p) ? p.name.split(' · ')[0] : p.name) + ' left the table.') + ' ' + t('Keep them if you took notes worth having next time.')}
    onClose={() => {}}
    buttons={[["Don't save", () => update(() => { deletePlayer(p.id); })],
      ['Save', () => update(() => { p.saved = true; p.updatedAt = now(); }), 'filled']]} />;
}

// ---- Seat sheet: pick a player, or notes for the one sitting there ----
function SeatSheet({ n, seats, onClose, go }) {
  const v = seats[n - 1];
  const [picking, setPicking] = useState(!v || !v.player);
  if (!v) return null;
  return <Sheet onClose={onClose}>
    {picking || !v.player ? <PlayerPicker n={n} seats={seats} onDone={onClose} />
      : <SeatDetails n={n} v={v} seats={seats} onReplace={() => setPicking(true)} onClose={onClose} go={go} />}
  </Sheet>;
}

function PlayerPicker({ n, seats, onDone }) {
  const [q, setQ] = useState('');
  const seatOfP = {}; seats.forEach(v => { if (v.player) seatOfP[v.player.id] = v.number; });
  const here = liveLocation();
  const ql = q.trim().toLowerCase();
  const has = s => (s || '').toLowerCase().indexOf(ql) >= 0;
  const noted = {}; db.notes.forEach(x => { noted[x.playerId] = true; });
  const list = db.players
    .filter(p => p.id !== db.settings.heroPlayerId)
    .filter(p => !isUnnamed(p) || p.description || noted[p.id] || p.tags || p.thinkingLevel || p.hands > 0)
    .filter(p => p.saved && (!p.archived || ql))
    .filter(p => !ql || has(p.name) || has(p.description) || has(p.usualLocation) || tagList(p).some(has))
    .sort((a, b) => {
      const ra = here && (a.usualLocation || '').toLowerCase() === here.toLowerCase() ? 1 : 0;
      const rb = here && (b.usualLocation || '').toLowerCase() === here.toLowerCase() ? 1 : 0;
      return rb - ra || (b.lastSeenAt - a.lastSeenAt) || a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });
  return <div>
    <div class="sheet-title">{t("Who's in seat " + n + '?')}</div>
    <Btn cls="wide tall" onClick={() => { Live.seatUnnamed(n); onDone(); }}>{t("Don't know them: track as Seat " + n)}</Btn>
    <Btn kind="outline" cls="wide mt-s" onClick={() => { Live.seatHero(n); onDone(); }}>This is my seat</Btn>
    <Hint cls="mt-s">You can add a name any time from their profile.</Hint>
    <div class="mt"><Field value={q} onInput={setQ} placeholder={'Search name, looks ("red hat") or casino'} /></div>
    {q.trim() && !db.players.some(p => p.name.toLowerCase() === ql) ? <div>
      <Btn cls="wide" onClick={() => {
        update(d => { const p = newPlayer({ name: q.trim(), usualLocation: here || '' }); d.players.push(p); seatPlayer(n, p.id); });
        onDone();
      }}>{t('Add new player "' + q.trim() + '"')}</Btn>
      <Hint cls="mt-s">Tip: use a nickname plus something memorable, like "Red hat Mike".</Hint>
    </div> : null}
    {!db.players.length ? <Hint cls="mt">No saved players yet. Type a name above to add your first one.</Hint> : null}
    <div class="list mt">
      {list.slice(0, 80).map(p => <div class="list-row" onClick={() => { update(() => { seatPlayer(n, p.id); if (here && !p.usualLocation) p.usualLocation = here; }); onDone(); }}>
        <TypeBadge type={p.playerType} />
        <div class="grow ml">
          <div class="label">{isUnnamed(p) ? (p.description || p.name) : p.name}</div>
          <Hint>{[isUnnamed(p) ? '' : p.description, p.usualLocation, statLine(p)].filter(Boolean).join(' · ')}</Hint>
        </div>
        {seatOfP[p.id] && seatOfP[p.id] !== n ? <Hint>{t('in seat ' + seatOfP[p.id])}</Hint> : null}
      </div>)}
    </div>
  </div>;
}

export function statLine(p) {
  return p.hands === 0 ? t('No hands yet') : pct(p.vpip, p.hands) + '/' + pct(p.pfr, p.hands) + '/' + pct(p.threeBet, p.hands) + ' · ' + p.hands + 'h';
}

export function savePlayer(p, fields) { update(() => { Object.assign(p, fields); p.updatedAt = now(); }); }
export function addNote(playerId, text, category) {
  if (!text.trim()) return;
  update(d => { d.notes.push({ id: nextId(d.notes), playerId, text: text.trim(), category, createdAt: now() }); });
}

export function ThinkingPicker({ p, showTip }) {
  return <div>
    <Section>Thinking level</Section>
    {showTip ? <Hint>{ThinkingLevels.TIP}</Hint> : null}
    <div class="row wrap gap">{ThinkingLevels.all.map(l => <Chip selected={(p.thinkingLevel || '') === l} onClick={() => savePlayer(p, { thinkingLevel: l })}>{ThinkingLevels.label(l)}</Chip>)}</div>
    <Hint>{ThinkingLevels.explain(p.thinkingLevel || '')}</Hint>
  </div>;
}

function SeatDetails({ n, v, seats, onReplace, onClose, go }) {
  const p = v.player;
  const [note, setNote] = useState('');
  const [cat, setCat] = useState('General');
  const [moving, setMoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const notes = notesFor(p.id);
  const saveName = () => { if (name.trim()) savePlayer(p, { name: name.trim() }); setEditing(false); };
  return <div>
    <div class="row center-v">
      <div class="grow">
        <Hint>{t('Seat ' + n) + (v.position ? ' · ' + v.position : '')}</Hint>
        {editing ? <div>
          <Field value={name} onInput={setName} placeholder="e.g. Red hat Mike" autoFocus />
          <div class="row"><Btn kind="text" disabled={!name.trim()} onClick={saveName}>Save name</Btn><Btn kind="text" onClick={() => setEditing(false)}>Cancel</Btn></div>
        </div> : <div class="big-name" onClick={() => { setName(isUnnamed(p) ? '' : p.name); setEditing(true); }}>{isUnnamed(p) ? t('No name yet') : p.name} <span class="pencil">✎</span></div>}
        {p.description ? <Hint>{p.description}</Hint> : null}
      </div>
      <Btn kind="tonal" small onClick={() => { onClose(); go('#/player/' + p.id); }}>Full profile</Btn>
    </div>
    {!p.saved ? <UnsavedBanner onSave={() => savePlayer(p, { saved: true })} /> : null}
    <div class="mt"><Field label="Quick note" value={note} onInput={setNote} placeholder="e.g. 3-bet A5s from the BB" multiline /></div>
    <div class="row wrap gap">{NoteCategories.all.map(c => <Chip selected={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div>
    <Btn cls="mt-s" disabled={!note.trim()} onClick={() => { addNote(p.id, note, cat); setNote(''); setCat('General'); toast('Note saved'); }}>Save note</Btn>
    {notes.slice(0, 4).map(x => <div class="note-line">{'• [' + t(x.category) + '] ' + x.text}</div>)}
    {notes.length > 4 ? <Btn kind="text" onClick={() => { onClose(); go('#/player/' + p.id); }}>{t('All ' + notes.length + ' notes')}</Btn> : null}
    {p.hands > 0 && db.settings.featSeatStats ? <div class="mt-s">{'VPIP ' + pct(p.vpip, p.hands) + '%  ·  PFR ' + pct(p.pfr, p.hands) + '%  ·  3-bet ' + pct(p.threeBet, p.hands) + '%  ·  ' + t(p.hands + ' hands')}</div> : null}
    <Section>Player type</Section>
    <div class="row wrap gap">{PlayerTypes.all.map(ty => <Chip selected={p.playerType === ty} color={typeColor(ty)} onClick={() => savePlayer(p, { playerType: ty })}>{ty}</Chip>)}</div>
    <Hint>{PlayerTypes.explain(p.playerType)}</Hint>
    <ThinkingPicker p={p} />
    <Section>Raising range</Section>
    <div class="row wrap gap">{RangeStyles.all.map(r => <Chip selected={p.rangeStyle === r} onClick={() => savePlayer(p, { rangeStyle: r })}>{r}</Chip>)}</div>
    {tagList(p).length ? <div><Section>Tendencies</Section><div>{tagList(p).map(t).join(' · ')}</div></div> : null}
    <Section>Seat</Section>
    <div class="row wrap gap">
      <Btn kind="outline" small onClick={() => update(d => { d.settings.dealerSeat = n; })}>Dealer button here</Btn>
      <Btn kind="outline" small onClick={() => setMoving(!moving)}>Move seat</Btn>
      <Btn kind="outline" small onClick={onReplace}>Replace player</Btn>
      <Btn kind="outline" small onClick={() => { Live.emptySeat(n); onClose(); }}>Left the table</Btn>
    </div>
    {moving ? <div class="mt-s">
      <Hint>Move to (swaps with whoever is there):</Hint>
      <div class="row wrap gap">{seats.filter(o => o.number !== n).map(o => <Chip onClick={() => { Live.swapSeats(n, o.number); onClose(); }}>{o.number + (o.player ? ' (' + (isUnnamed(o.player) ? '?' : o.player.name) + ')' : '')}</Chip>)}</div>
    </div> : null}
  </div>;
}

export function UnsavedBanner({ onSave }) {
  return <div class="tip mt-s">
    <div class="grow"><b>{t('Not saved')}</b><div class="small">{t("Their notes stay while they're at the table. When they leave, you'll be asked whether to keep them.")}</div></div>
    <Btn small onClick={onSave}>Save profile</Btn>
  </div>;
}

export { summaryText };
