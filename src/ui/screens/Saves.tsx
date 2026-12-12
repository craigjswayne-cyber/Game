import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { deleteSave, listSaves, loadGame, readImport, saveGame, type SaveMeta } from '../../game/save'
import { seasonLabel, weekDate } from '../../game/model'
import { SectionTitle } from '../components'
import { t, localeTag } from '../../game/i18n'
import { canShareNatively, shareSaveNatively } from '../../game/nativeshare'
import { SUPPORTER_SKU, buyOwnable, saveSlotLimit, tillOpen } from '../../game/monetise'
import { Veil } from '../Veil'
import '../styles/saves.css'

export const SLOTS = ['slot1', 'slot2', 'slot3', 'slot4']
/* keys, not words - t()d wherever a slot is named */
const SLOT_NAMES: Record<string, string> = { slot1: 'world.svSlotA', slot2: 'world.svSlotB', slot3: 'world.svSlotC', slot4: 'world.svSlotD' }
/** An imported career's key ("imported", "imported-2") reads as words, not
 *  the raw key (QA, 6 Dec 2026: a tile labelled "imported"). */
export const slotName = (slot: string) => {
  if (SLOT_NAMES[slot]) return t(SLOT_NAMES[slot])
  const imp = /^imported(?:-(\d+))?$/.exec(slot)
  return imp ? t('world.svSlotImported', { n: imp[1] ?? '1' }) : slot
}

/** What a used slot holds, in one line: who, where and when in the game. */
export function careerLine(m: SaveMeta) {
  return t('world.svLine', { manager: m.managerName, club: m.club, season: seasonLabel(m.season), date: weekDate(m.season, m.week) })
}

/**
 * THE WARNING BEFORE A CAREER IS LOST (Craig, 12 Dec night, M3: "overwriting
 * a save needs a warning + confirm that the old game is deleted"). Names the
 * career that goes, in its own words, and does nothing until it is answered.
 * Used by Save slots and by New career when a new career takes a used slot.
 */
export function OverwriteConfirm({ slot, meta, onYes, onNo, kind = 'over' }: {
  slot: string; meta: SaveMeta; onYes: () => void; onNo: () => void; kind?: 'over' | 'delete'
}) {
  return (
    <Veil onClose={onNo} boxClassName="modal sv-warn" role="dialog" label={t(kind === 'over' ? 'world.svOverTitle' : 'world.svDelTitle', { slot: slotName(slot) })}>
      <div className="grab" />
      <h3>{t(kind === 'over' ? 'world.svOverTitle' : 'world.svDelTitle', { slot: slotName(slot) })}</h3>
      <p className="sv-warn-body" data-sv-warn={slot}>
        {t(kind === 'over' ? 'world.svOverBody' : 'world.svDelBody', { manager: meta.managerName, club: meta.club, season: seasonLabel(meta.season) })}
      </p>
      <div className="sv-warn-btns">
        <button type="button" className="btn danger" data-sv-yes onClick={onYes}>{t(kind === 'over' ? 'world.svOverYes' : 'world.svDelYes')}</button>
        <button type="button" className="btn ghost" data-sv-no onClick={onNo}>{t('world.svKeep')}</button>
      </div>
    </Veil>
  )
}

/** Game Status: multi-slot save & load, FM style. */
export default function Saves() {
  const game = useStore(s => s.game)!
  const saveSlot = useStore(s => s.saveSlot)
  const { setGame } = useStore.getState()
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  // the slot tapped (its sheet), and the warning waiting on an answer
  const [open, setOpen] = useState<string | null>(null)
  const [warn, setWarn] = useState<{ slot: string; kind: 'over' | 'delete' } | null>(null)

  const refresh = () => { void listSaves().then(setSaves) }
  // the free game keeps one career (monetise.saveSlotLimit): an empty slot
  // takes a copy only while there is room, and so does an import
  const slotLimit = saveSlotLimit()
  const atLimit = saves.length >= slotLimit
  useEffect(refresh, [])

  // the one save in the game that does not go through the store's persist(), so
  // it needs the same treatment: an await with no catch showed neither a
  // success message nor a failure, and looked exactly like nothing happened
  // MID-MATCH, THE COPY CARRIES THE MATCH (1.8.2). What goes to a slot or a
  // file is the pre-match save with the match in progress stamped inside it,
  // so opening the copy resumes that match rather than offering it again on a
  // squad already carrying half of it (store.saveCopy, game/resume.ts).
  const copy = () => useStore.getState().saveCopy() ?? game

  const doSave = async (slot: string) => {
    // a week that threw and could not be put back: the career in memory is
    // half-turned, and a manual save is the one write that would keep it
    if (useStore.getState().weekFailed === 2) { setMsg(t('common.weekStuck')); return }
    try {
      await saveGame(slot, copy())
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e)
      useStore.getState().noteSaveFail(why)
      setMsg(t('world.svCouldNotSave', { slot: slotName(slot), why }))
      return
    }
    // A BACKUP STAYS A BACKUP (QA, 6 Dec 2026): saving to another slot made
    // that copy the live career and left the slot played from as the stale
    // one, the opposite of what this page says. Play carries on where it was;
    // the copy sits in the slot it was saved to.
    if (slot === saveSlot) setMsg(t('world.svSavedTo', { slot: slotName(slot) }))
    else setMsg(t('world.svBackupTo', { slot: slotName(slot), live: slotName(saveSlot) }))
    refresh()
  }

  const doLoad = async (slot: string) => {
    const g = await loadGame(slot)
    if (g) {
      setGame(g, slot)
      setMsg(null)
    }
  }

  const doDelete = async (slot: string) => {
    await deleteSave(slot)
    setWarn(null)
    refresh()
  }

  // THE PAID DOOR STAYS (AGENT-COMMON: never hide a store entry point): in
  // the free game the slots past the first are Pro Manager's, and a tap on one
  // offers it
  const limited = slotLimit < SLOTS.length
  const getPro = async () => {
    if (!tillOpen()) return
    const out = await buyOwnable(SUPPORTER_SKU)
    if (out === 'owned') { useStore.getState().claimSupporter(); refresh() }
  }

  /** A tap on a slot: an empty one takes a copy at once; the career being
   *  played saves over itself; any other career opens its sheet. */
  const tapSlot = (slot: string) => {
    const meta = saves.find(s => s.slot === slot)
    if (slot === saveSlot || (!meta && !atLimit)) { void doSave(slot); return }
    if (!meta) { void getPro(); return }
    setOpen(slot)
  }

  const fileRef = useRef<HTMLInputElement>(null)

  const saveName = () => {
    const club = game.clubs[game.userClubId]
    return `phase-rugby-${club?.short?.toLowerCase().replace(/\W+/g, '') ?? 'save'}-s${game.season + 1}w${game.week}.json`
  }

  /** In the store shells (1.8.18) both buttons hand the file to the phone's
   *  share sheet, which is the only road out of a WebView: the old download
   *  link did nothing there and still said "exported". */
  const native = canShareNatively()

  const [sharing, setSharing] = useState(false)
  const doNativeShare = async () => {
    if (sharing) return
    setSharing(true)
    const r = await shareSaveNatively(saveName(), JSON.stringify(copy())).finally(() => setSharing(false))
    if (r === 'shared') setMsg(t('world.svShared'))
    else if (r === 'failed' || r === 'unavailable') setMsg(t('world.svExportFailed'))
    // 'cancelled': the player backed out, and saying nothing is the truth
  }

  const doExport = () => {
    if (native) { void doNativeShare(); return }
    const blob = new Blob([JSON.stringify(copy())], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = saveName()
    a.click()
    // NOT AT ONCE (1.9.0): revoking the URL straight after click() can cancel
    // the download before it starts in some WebKit and Firefox builds, and the
    // line below would then say "exported" about a file that never arrived
    const href = a.href
    setTimeout(() => URL.revokeObjectURL(href), 30_000)
    setMsg(t('world.svExported'))
  }

  /**
   * THE BACKUP THAT LEAVES THE PHONE.
   *
   * Export writes a file into Downloads, which is on the same device as the
   * career it is meant to protect - and the risk this whole section exists for
   * is losing the device or having the browser clear its storage. The share
   * sheet is the phone's own answer: two taps into a cloud drive, a chat with
   * yourself, or an e-mail, with no account here and nothing uploaded by the
   * game (the OS hands the file to whatever the player picks).
   *
   * Offered only where the browser really can share a FILE - canShare({files})
   * is the question, because plain navigator.share exists in places that will
   * only take text and would silently drop the save.
   */
  const canShareSave = native || (() => {
    try {
      return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
        && navigator.canShare({ files: [new File(['{}'], 'probe.json', { type: 'application/json' })] })
    } catch { return false }
  })()

  const doShare = async () => {
    if (native) return doNativeShare()
    try {
      await navigator.share({
        files: [new File([JSON.stringify(copy())], saveName(), { type: 'application/json' })],
        title: saveName(),
      })
      setMsg(t('world.svShared'))
    } catch (e) {
      // a share the player backs out of rejects too, and calling that a failure
      // is how a button earns a reputation for not working
      if ((e as Error)?.name !== 'AbortError') setMsg(t('world.svShareFailed'))
    }
  }

  /** BIGGER THAN ANY CAREER (1.8.18). A fresh save is about 6 MB and twenty
   *  seasons about 11; a file several times that is not a save, and reading it
   *  whole into memory on a phone is how a "save" crashes the app. */
  const IMPORT_MAX_BYTES = 64 * 1024 * 1024

  const doImport = (file: File) => {
    if (atLimit) { setMsg(t('world.svFreeLimit')); return }
    if (file.size > IMPORT_MAX_BYTES) { setMsg(t('world.svNotASave')); return }
    // A SIGN OF LIFE (QA, 6 Dec 2026): an 11 MB 1.9.20 career takes seconds
    // to check and bring up to date, all on the main thread, so the line is
    // put up first and the work starts once it has painted
    setMsg(t('world.svImporting'))
    file.text().then(txt => new Promise<string>(res => setTimeout(() => res(txt), 60))).then(txt => {
      // THE SAME BAR AS LOADING (1.8.1). A shape sniff for "is this a save at
      // all", then loadGame's own bar (isPlayable) after migrate: an import
      // skipped that once, so a damaged file was written to a slot and opened,
      // then fell over some weeks later. Refused, it is the same "not a save"
      // message as any other file that is not one. The gate is readImport
      // (game/save.ts) since the 1.9.4 audit, so tests hold the real one.
      const g = readImport(txt)
      if (!g) {
        setMsg(t('world.svNotASave'))
        return
      }
      // A NEW FILE NEVER LANDS ON AN OLD ONE (1.9.0). Every import went to the
      // one key 'imported', and after an import that slot is where autosave
      // writes, so importing a second file silently replaced a career the
      // player might have played for seasons. The first import is still
      // 'imported'; the next goes to 'imported-2', and so on, and all of them
      // are listed under Other Saves. The career on screen is flushed to its
      // own slot first, so its last change is not lost either.
      void (async () => {
        await useStore.getState().persistNow()
        const taken = new Set((await listSaves()).map(s => s.slot))
        let slot = 'imported'
        for (let n = 2; taken.has(slot); n++) slot = `imported-${n}`
        return slot
      })().then(slot =>
        // a write that fails (a full phone, storage switched off) must say so:
        // this used to be fire-and-forget, so the player saw nothing and the
        // career they thought they had imported was not there next time
        saveGame(slot, g).then(() => {
          setGame(g, slot)
          setMsg(null)
        }, (e: unknown) => {
          setMsg(t('world.svCouldNotSave', { slot: slotName(slot), why: e instanceof Error ? e.message : String(e) }))
        }),
      ).catch((e: unknown) => {
        setMsg(t('world.svCouldNotSave', { slot: slotName('imported'), why: e instanceof Error ? e.message : String(e) }))
      })
    }).catch(() => setMsg(t('world.svUnreadable')))
  }

  return (
    <>
      {/* one line, not a card of explanation (12 Dec night, M11) */}
      <div className="meta sv-auto">{t('world.svAutoLine', { slot: slotName(saveSlot) })}</div>
      {msg && <div className="meta sv-msg" role="status">{msg}</div>}

      {/* the In-Game Editor's door lived here (v1.1.0-v1.1.2). Removed on the
          owner's call, 27 Aug: "this isnt needed for this game". Nothing was
          ever sold - the product never existed in any store - so there is no
          owner to grandfather and no stamp on any save. */}

      {/* A BOX PER SLOT (Craig, 12 Dec night, M3): each slot is one box you
          tap, showing the club, the season and when it was saved, or that it
          is empty. Its actions are on a sheet, so there is no box inside the
          box, and saving over another career asks first, by name. */}
      <SectionTitle>{t('world.svSaveSlots')}</SectionTitle>
      <div className="sv-slots">
        {SLOTS.map(slot => {
          const meta = saves.find(s => s.slot === slot)
          const isCurrent = slot === saveSlot
          const locked = !meta && atLimit
          return (
            <button key={slot} type="button" className={`sv-slot${isCurrent ? ' cur' : ''}${meta ? ' used' : ' empty'}${locked ? ' locked' : ''}`}
              data-slot={slot} disabled={locked && !tillOpen()} onClick={() => tapSlot(slot)}>
              <span className="sv-top">
                <span className="sv-name">{slotName(slot)}</span>
                {isCurrent && <span className="sv-tag">{t('world.svPlaying')}</span>}
                {locked && <span className="sv-tag pro">{t('world.svLocked')}</span>}
              </span>
              {meta ? (
                <>
                  <span className="sv-club">{meta.club}</span>
                  <span className="sv-line">{careerLine(meta)}</span>
                  <span className="sv-when">{t('world.svSavedWhen', { when: new Date(meta.savedAt).toLocaleString(localeTag(), { dateStyle: 'medium', timeStyle: 'short' }) })}</span>
                </>
              ) : (
                <span className="sv-club sv-none">{t('world.svEmptyShort')}</span>
              )}
            </button>
          )
        })}
      </div>
      {limited && <div className="meta sv-auto">{t('world.svFreeLimit')}</div>}

      <SectionTitle>{t('world.svBackup')}</SectionTitle>
      <div className="card">
        <div className="meta" style={{ marginBottom: 8 }}>
          {t('world.svBackupBody')}
        </div>
        {canShareSave && (
          <>
            <button className="btn gold block" style={{ marginBottom: 8 }} disabled={sharing} onClick={() => { void doShare() }}>
              {t('world.svShare')}
            </button>
          </>
        )}
        <div className="btn-row" style={{ margin: 0 }}>
          <button className="btn" disabled={sharing} onClick={doExport}>{t('world.svExport')}</button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>{t('world.svImport')}</button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} aria-label={t('world.svImport')}
          onChange={e => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
      </div>

      {saves.some(s => !SLOTS.includes(s.slot)) && (
        <>
          <SectionTitle>{t('world.svOtherSaves')}</SectionTitle>
          {saves.filter(s => !SLOTS.includes(s.slot)).map(s => (
            <div key={s.slot} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '0.9375rem' }}>{s.slot}</h3>
                  <div className="meta">{t('world.svOtherLine', { manager: s.managerName, club: s.club, season: seasonLabel(s.season), week: s.week })}</div>
                </div>
                <button className="btn ghost slot-act" style={{ fontSize: '0.8125rem' }} onClick={() => void doLoad(s.slot)}>{t('world.svLoad')}</button>
              </div>
            </div>
          ))}
        </>
      )}
      <div className="spacer" />
      {open && !warn && (() => {
        const meta = saves.find(s => s.slot === open)
        if (!meta) return null
        return (
          <Veil onClose={() => setOpen(null)} boxClassName="modal sv-sheet" role="dialog" label={slotName(open)}>
            <div className="grab" />
            <h3>{slotName(open)}</h3>
            <p className="sv-warn-body">{meta.club} · {careerLine(meta)}</p>
            <div className="sv-warn-btns col">
              <button type="button" className="btn gold" data-sv-load onClick={() => { setOpen(null); void doLoad(open) }}>{t('world.svLoad')}</button>
              <button type="button" className="btn ghost" data-sv-over onClick={() => setWarn({ slot: open, kind: 'over' })}>{t('world.svSaveOver')}</button>
              <button type="button" className="btn ghost sv-del" data-sv-del onClick={() => setWarn({ slot: open, kind: 'delete' })}>{t('world.svDelete')}</button>
            </div>
          </Veil>
        )
      })()}
      {warn && (() => {
        const meta = saves.find(s => s.slot === warn.slot)
        if (!meta) return null
        return <OverwriteConfirm slot={warn.slot} meta={meta} kind={warn.kind}
          onNo={() => { setWarn(null); setOpen(null) }}
          onYes={() => {
            const sl = warn.slot
            setWarn(null); setOpen(null)
            if (warn.kind === 'delete') void doDelete(sl)
            else void doSave(sl)
          }} />
      })()}
    </>
  )
}
