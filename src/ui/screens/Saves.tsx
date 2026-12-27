import { useCallback, useEffect, useRef, useState } from 'react'
import { R2 } from '../../game/release2'
import { useStore } from '../../store'
import { deleteSave, listSaves, openSave, readImport, saveGame, type SaveMeta } from '../../game/save'
import { seasonLabel, weekDate } from '../../game/model'
import { dayDate, type DayIndex } from '../../game/days'
import { SectionTitle } from '../components'
import { t, localeTag } from '../../game/i18n'
import { canShareNatively, shareSaveNatively } from '../../game/nativeshare'
import { saveSlotLimit } from '../../game/monetise'
import { acc } from '../accent'
import { Veil } from '../Veil'
import { ProSlotSheet, slotLocked } from '../ProSlots'

export const SLOTS = ['slot1', 'slot2', 'slot3', 'slot4']
/* keys, not words - t()d wherever a slot is named */
const SLOT_NAMES: Record<string, string> = { slot1: 'world.svSlotA', slot2: 'world.svSlotB', slot3: 'world.svSlotC', slot4: 'world.svSlotD' }
/** an imported career's slot reads as one, never as its storage key (QA MIN-6:
 *  "Your career autosaves to imported") */
export const slotName = (slot: string) => {
  if (SLOT_NAMES[slot]) return t(SLOT_NAMES[slot])
  if (slot === 'imported') return t('world.svSlotImported')
  const n = /^imported-(\d+)$/.exec(slot)
  return n ? t('world.svSlotImportedN', { n: n[1] }) : slot
}
/** THE GAME'S OWN DATE ON A SLOT (QA MIN-5): the day the career stands on, as the
 *  header prints it ("Mon 12 Oct"), not the Saturday of its week. A save from
 *  before the day was kept reads as the week's date, as it always did. */
const slotDate = (meta: SaveMeta) => (meta.day != null ? dayDate(meta.season, meta.week, meta.day as DayIndex) : weekDate(meta.season, meta.week))

/**
 * THE WARNING BEFORE A CAREER IS LOST (Craig, 12 Dec night, M3: "overwriting
 * a save needs a warning + confirm that the old game is deleted"). Names the
 * career that goes, and does nothing until it is answered. Used by Save slots
 * (saving over another career) and by New career when it takes a used slot.
 * 2.0.0: 2.0's rule in 1.9.22's own modal.
 */
export function OverwriteConfirm({ slot, meta, onYes, onNo }: {
  slot: string; meta: SaveMeta; onYes: () => void; onNo: () => void
}) {
  const title = t('world.svOverTitle', { slot: slotName(slot) })
  // 1.9.22's own confirm sheet (the match-day ready sheet): the grab, an 18px
  // gutter (.modal sets no side padding of its own) and .btn-row's own 14px
  // inset. Step 1 shipped this with margin 0 and no gutter, so on Craig's
  // phone (15 Dec) the words touched the glass and "Keep it" ran off the right
  // edge. Each button may wrap its words and the pair stacks once there is no
  // room for both side by side (360px, or the largest system font); the sheet
  // itself scrolls inside .modal's dvh ceiling if it must.
  return (
    <Veil onClose={onNo} role="dialog" label={title} settleMs={300}>
      <div className="grab" />
      <div className="sv-over" style={{ padding: '0 18px 4px' }}>
        <h3 style={{ fontSize: '1.125rem', margin: '2px 0 8px', overflowWrap: 'anywhere' }}>{title}</h3>
        <div className="meta" data-sv-warn={slot} style={{ overflowWrap: 'anywhere' }}>
          {t('world.svOverBody', { manager: meta.managerName, club: meta.club, season: seasonLabel(meta.season) })}
        </div>
      </div>
      {/* GREEN SAVES, RED STOPS (2.0.0, Craig, 21 Dec 22:52: "Green should be save
          and replace, red should be stop dont save"; QA MIN-14 had it the other way):
          "Don't save" in the danger colour on the left, "Save and replace" filled */}
      <div className="btn-row sv-over-btns">
        <button type="button" className="btn ghost sv-over-del" data-sv-no onClick={onNo}>{t('world.svKeep')}</button>
        <button type="button" className="btn gold" data-sv-yes onClick={onYes}>{t('world.svOverYes')}</button>
      </div>
    </Veil>
  )
}

/**
 * THE SECOND STEP OF A DELETE (2.0.1, B-12). The button used to arm itself in
 * place ("Sure?"), so a double tap on Delete deleted the career. A sheet that
 * names it, with its buttons deaf for a moment as it opens.
 */
export function DeleteConfirm({ slot, meta, onYes, onNo }: {
  slot: string; meta: SaveMeta; onYes: () => void; onNo: () => void
}) {
  const opened = useRef(Date.now())
  const settled = (go: () => void) => () => { if (Date.now() - opened.current >= DELETE_SETTLE_MS) go() }
  const title = t('world.svDelTitle', { slot: slotName(slot) })
  return (
    <Veil onClose={onNo} role="dialog" label={title} settleMs={DELETE_SETTLE_MS}>
      <div className="grab" />
      <div className="sv-over" style={{ padding: '0 18px 4px' }}>
        <h3 style={{ fontSize: '1.125rem', margin: '2px 0 8px', overflowWrap: 'anywhere' }}>{title}</h3>
        <div className="meta" data-sv-warn={slot} style={{ overflowWrap: 'anywhere' }}>
          {t('world.svDelBody', { manager: meta.managerName, club: meta.club, season: seasonLabel(meta.season) })}
        </div>
      </div>
      <div className="btn-row sv-over-btns">
        <button type="button" className="btn ghost" data-sv-no onClick={settled(onNo)}>{t('player.cancel')}</button>
        <button type="button" className="btn danger" data-sv-yes onClick={settled(onYes)}>{t('world.svDelYes')}</button>
      </div>
    </Veil>
  )
}
const DELETE_SETTLE_MS = 400

/**
 * THE SAVE LIST, AND WHETHER IT COULD BE READ (2.0.2, HSMS-02). A failed read
 * used to be taken for "no saves", and a new career then went over the old one
 * with no warning. `saves` stays null until the disk has answered.
 */
export function useSaveList() {
  const [saves, setSaves] = useState<SaveMeta[] | null>(null)
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(() => {
    setFailed(false)
    return listSaves().then(setSaves, e => { console.error('save list could not be read', e); setSaves(null); setFailed(true) })
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  return { saves, failed, refresh }
}

export function SavesUnread({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="card" role="alert" data-sv-unread>
      <div className="meta" style={{ fontWeight: 600 }}>{t('world.svListFail')}</div>
      <button type="button" className="btn gold block" style={{ marginTop: 8 }} onClick={onRetry}>{t('common.tryAgain')}</button>
    </div>
  )
}

/** Open a slot from a Load button. Answers with the line to show when there is
 *  nothing to open (2.0.2, HSMS-04: it used to be a dead tap). */
export async function openSlot(slot: string, keepPlace = false): Promise<string | null> {
  try {
    const o = await openSave(slot)
    if (!o.game) return t(o.from === 'damaged' ? 'world.svDamaged' : 'world.svListFail')
    useStore.getState().setGame(o.game, slot, keepPlace)
    if (o.from === 'spare') useStore.setState({ spareFrom: o.spareAt })
    return null
  } catch (e) {
    console.error('save could not be read', e)
    return t('world.svListFail')
  }
}

/** Game Status: multi-slot save & load, FM style. */
export default function Saves() {
  const game = useStore(s => s.game)!
  const saveSlot = useStore(s => s.saveSlot)
  const { setGame } = useStore.getState()
  const [proGate, setProGate] = useState(false)
  useStore(s => s.tick)
  const { saves: listed, failed, refresh } = useSaveList()
  const saves = listed ?? []
  const [msg, setMsg] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  /** a save over another career, waiting on the warning's answer (M3) */
  const [askOver, setAskOver] = useState<string | null>(null)

  // the free game keeps one career (monetise.saveSlotLimit): an empty slot
  // takes a copy only while there is room, and so does an import
  const slotLimit = saveSlotLimit()
  const atLimit = saves.length >= slotLimit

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
    // A COPY STAYS A COPY (2.0.2, P-10): autosave keeps writing the slot it
    // was on. It used to follow the copy, and the next match wrote over it.
    setMsg(t('world.svSavedTo', { slot: slotName(slot) }))
    refresh()
  }

  const doLoad = async (slot: string) => {
    setMsg(await openSlot(slot))
  }

  const doDelete = async (slot: string) => {
    await deleteSave(slot)
    setConfirmDel(null)
    refresh()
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
    file.text().then(txt => {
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
      <div className="card" style={{ ...acc('var(--gold)') }}>
        <h3 style={{ fontSize: '0.875rem' }}>{t('world.svAutosaveOn')}</h3>
        <div className="meta">
          {t('world.svAutosaveBody')}<b>{slotName(saveSlot)}</b>{t('world.svAutosaveRest')}
        </div>
        {msg && <div className="meta" style={{ color: 'var(--text-positive)', fontWeight: 700, marginTop: 6 }}>{msg}</div>}
      </div>

      {/* the In-Game Editor's door lived here (v1.1.0-v1.1.2). Removed on the
          owner's call, 27 Aug: "this isnt needed for this game". Nothing was
          ever sold - the product never existed in any store - so there is no
          owner to grandfather and no stamp on any save. */}

      <SectionTitle>{t('world.svSaveSlots')}</SectionTitle>
      {slotLimit < SLOTS.length && (
        <div className="meta" style={{ margin: '0 14px 8px' }}>{t('world.svFreeLimit')}</div>
      )}
      {failed && <SavesUnread onRetry={() => void refresh()} />}
      {/* nothing is offered over a slot until the list has been read */}
      {listed && SLOTS.map(slot => {
        const meta = saves.find(s => s.slot === slot)
        const isCurrent = slot === saveSlot
        // the whole card is the button: an empty slot Pro Manager opens
        if (!isCurrent && slotLocked(slot, saves)) return (
          <button key={slot} type="button" className="card slot-pro slot-pro-card" data-locked onClick={() => setProGate(true)}>
            <h3>{slotName(slot)}</h3>
            <div className="meta">{t('store.removeAds')}</div>
          </button>
        )
        return (
          <div key={slot} className="card" style={isCurrent ? { ...acc('var(--club1)') } : undefined}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ fontSize: '0.875rem' }}>
                  {slotName(slot)}{isCurrent ? t('world.svActive') : ''}
                </h3>
                {meta ? (
                  <div className="meta">
                    {meta.managerName} - {meta.club}<br />
                    {t('world.svSavedAt', { season: seasonLabel(meta.season), date: slotDate(meta), when: new Date(meta.savedAt).toLocaleString(localeTag()) })}
                  </div>
                ) : (
                  <div className="meta">{t('world.svEmpty')}</div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button className="btn slot-act" style={{ fontSize: '0.75rem', padding: '7px 14px' }} disabled={!meta && atLimit}
                  onClick={() => { if (R2.fixSaveWarn && meta && !isCurrent) setAskOver(slot); else void doSave(slot) }}>
                  {t('world.svSave')}
                </button>
                {meta && !isCurrent && (
                  <button className="btn ghost slot-act" style={{ fontSize: '0.75rem', padding: '7px 14px' }} onClick={() => void doLoad(slot)}>
                    {t('world.svLoad')}
                  </button>
                )}
                {/* NOT THE CAREER ON SCREEN (owner, 1.9.5): deleting it lasted
                    only until the next autosave wrote it back, so the button
                    promised something it could not do. Load another first. */}
                {meta && !isCurrent && (
                  <button className="btn ghost slot-act" style={{ fontSize: '0.75rem', padding: '7px 14px', color: 'var(--text-negative)' }} onClick={() => setConfirmDel(slot)}>{t('world.svDelete')}</button>
                )}
              </div>
            </div>
          </div>
        )
      })}

      <SectionTitle sub={t('world.svBackupSub')}>{t('world.svBackup')}</SectionTitle>
      <div className="card">
        <div className="meta" style={{ marginBottom: 8 }}>
          {t('world.svBackupBody')}
        </div>
        {canShareSave && (
          <>
            <button className="btn gold block" style={{ marginBottom: 8 }} disabled={sharing} onClick={() => { void doShare() }}>
              {t('world.svShare')}
            </button>
            <div className="meta" style={{ marginBottom: 8 }}>{t('world.svBackupPhone')}</div>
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
            <div key={s.slot} className="card" style={s.slot === saveSlot ? { ...acc('var(--club1)') } : undefined}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  {/* its name, and marked as the one autosave writes to, as a slot is (QA MIN-6) */}
                  <h3 style={{ fontSize: '0.875rem' }}>{slotName(s.slot)}{s.slot === saveSlot ? t('world.svActive') : ''}</h3>
                  <div className="meta">{t('world.svOtherLine', { manager: s.managerName, club: s.club, season: seasonLabel(s.season), week: s.week })}</div>
                </div>
                {s.slot !== saveSlot && <button className="btn ghost slot-act" style={{ fontSize: '0.75rem' }} onClick={() => void doLoad(s.slot)}>{t('world.svLoad')}</button>}
              </div>
            </div>
          ))}
        </>
      )}
      <div className="spacer" />
      {proGate && <ProSlotSheet onClose={() => setProGate(false)} />}
      {confirmDel && (() => {
        const meta = saves.find(sv => sv.slot === confirmDel)
        if (!meta) return null
        return <DeleteConfirm slot={confirmDel} meta={meta} onNo={() => setConfirmDel(null)}
          onYes={() => void doDelete(confirmDel)} />
      })()}
      {askOver && (() => {
        const meta = saves.find(sv => sv.slot === askOver)
        if (!meta) return null
        return <OverwriteConfirm slot={askOver} meta={meta} onNo={() => setAskOver(null)}
          onYes={() => { const sl = askOver; setAskOver(null); void doSave(sl) }} />
      })()}
    </>
  )
}
