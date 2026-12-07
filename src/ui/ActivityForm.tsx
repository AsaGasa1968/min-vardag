import { t } from '../i18n'
import { useEffect, useState } from 'react'
import { suggest } from '../translate'
import type { Activity, Priority, Recurrence, State, Step } from '../types'
import { DAY_NAMES } from '../dates'
import { newId } from '../seed'
import { ICONS, guessIcon, iconOf } from '../icons'
import { PRIO, go, hasNotes } from './common'

interface Props {
  state: State
  today: string
  activityId?: string
  copyFrom?: string
  update: (fn: (s: State) => State) => void
}

type RecKind = Recurrence['kind']

const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
const endTime = (start: string, minutes: number) => {
  const e = toMin(start) + minutes
  return `${String(Math.floor(e / 60) % 24).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`
}

export function ActivityForm({ state, today, activityId, copyFrom, update }: Props) {
  const existing = state.activities.find((a) => a.id === (activityId ?? copyFrom))
  const [a, setA] = useState<Activity>(() =>
    existing
      ? { ...structuredClone(existing), ...(copyFrom ? { id: newId(), name: `${existing.name}${t(' (kopia)')}` } : {}) }
      : { id: newId(), name: '', category: state.settings.categories[0] ?? 'Hem', person: 'Axel', priority: 3, minutes: 30, startDate: today, recurrence: { kind: 'none' }, steps: [] },
  )
  const [newCat, setNewCat] = useState('')
  const [error, setError] = useState('')
  const [minutesText, setMinutesText] = useState(() => String(a.minutes))
  // Namnet på andra språk: tomt = Googles översättning (visas som förslag), ifyllt = egen rättelse.
  type L = 'en' | 'de' | 'es'
  const LANG_ROWS: { code: L; flag: string }[] = [{ code: 'en', flag: '🇬🇧' }, { code: 'de', flag: '🇩🇪' }, { code: 'es', flag: '🇪🇸' }]
  const [names, setNames] = useState<Record<L, string>>(() => {
    const tr = state.settings.translations ?? {}
    const n = existing && !copyFrom ? existing.name : ''
    return { en: tr.en?.[n] ?? '', de: tr.de?.[n] ?? '', es: tr.es?.[n] ?? '' }
  })
  const [suggestions, setSuggestions] = useState<Partial<Record<L, string>>>({})
  const loadSuggestions = async (name: string) => {
    if (!name.trim()) return
    const out: Partial<Record<L, string>> = {}
    for (const l of LANG_ROWS) out[l.code] = await suggest(name.trim(), l.code)
    setSuggestions(out)
  }
  useEffect(() => { loadSuggestions(a.name) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((x) => ({ ...x, [k]: v }))

  const setRecKind = (kind: RecKind) => {
    const r: Recurrence = kind === 'weekdays' ? { kind, days: [] } : kind === 'interval' ? { kind, days: 3 } : { kind }
    set('recurrence', r)
  }
  const setStep = (id: string, patch: Partial<Step>) => set('steps', a.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const moveStep = (idx: number, dir: -1 | 1) => {
    const steps = [...a.steps]
    const j = idx + dir
    if (j < 0 || j >= steps.length) return
    ;[steps[idx], steps[j]] = [steps[j], steps[idx]]
    set('steps', steps)
  }

  const saveNames = (prev: State['settings']['translations'], oldName: string | undefined, newName: string) => {
    const next = { ...(prev ?? {}) }
    for (const { code } of LANG_ROWS) {
      const m = { ...(next[code] ?? {}) }
      if (oldName && oldName !== newName) delete m[oldName]
      if (names[code].trim()) m[newName] = names[code].trim()
      else delete m[newName]
      next[code] = m
    }
    return next
  }
  const save = () => {
    if (!a.name.trim()) return setError(t('Skriv ett namn.'))
    if (!(Number(minutesText) > 0)) return setError(t('Skriv hur många minuter det tar.'))
    if (a.recurrence.kind === 'interval' && !(a.recurrence.days > 0)) return setError(t('Skriv hur många dagar det ska gå mellan gångerna.'))
    if (a.priority === 1 && !a.time) return setError(t('Prioritet 1 behöver ett klockslag.'))
    if (a.recurrence.kind === 'weekdays' && a.recurrence.days.length === 0) return setError(t('Välj minst en veckodag.'))
    const clean: Activity = { ...a, name: a.name.trim(), steps: a.steps.filter((s) => s.text.trim()) }
    update((s) => {
      const isNew = !s.activities.some((x) => x.id === clean.id)
      // Kommande förekomster som inte påbörjats skapas om med de nya uppgifterna.
      const instances = s.instances.filter(
        (i) => !(i.activityId === clean.id && i.status === 'open' && i.date >= today && i.doneSteps.length === 0),
      )
      const categories = s.settings.categories.includes(clean.category) ? s.settings.categories : [...s.settings.categories, clean.category]
      return {
        ...s,
        settings: { ...s.settings, categories, translations: saveNames(s.settings.translations, existing && !copyFrom ? existing.name : undefined, clean.name) },
        instances,
        activities: isNew ? [...s.activities, clean] : s.activities.map((x) => (x.id === clean.id ? clean : x)),
      }
    })
    go('/asa/alla')
  }

  return (
    <div className="screen form">
      <button className="link" onClick={() => go('/asa/alla')}>{t('‹ Alla aktiviteter')}</button>
      <h1>{activityId ? t('Ändra aktivitet') : t('Ny aktivitet')}</h1>

      <fieldset>
        <legend>{t('1. Vad ska göras?')}</legend>
        <label>{t('Namn')}<input value={a.name} onChange={(e) => set('name', e.target.value)} onBlur={(e) => loadSuggestions(e.target.value)} placeholder={t('Städa köket')} /></label>
        <details className="name-langs">
          <summary>{t('Namnet på andra språk')}</summary>
          <p className="muted small">{t('Lämna tomt för att använda den automatiska översättningen. Skriv något för att rätta den.')}</p>
          {LANG_ROWS.map((l) => (
            <label key={l.code} className="name-lang"><span className="flag">{l.flag}</span>
              <input value={names[l.code]} placeholder={suggestions[l.code] ?? ''} onChange={(e) => setNames((n) => ({ ...n, [l.code]: e.target.value }))} />
            </label>
          ))}
        </details>
        <div className="icon-pick">
          <span className="icon-pick-label">{t('Symbol')}</span>
          <div className="icon-grid">
            {[...new Set([guessIcon(a.name, a.category), ...ICONS.map((x) => x.icon)])].map((ic) => (
              <button key={ic} type="button" className={iconOf(a) === ic ? 'selected' : ''} onClick={() => set('icon', ic)} aria-label={ic}>{ic}</button>
            ))}
          </div>
          {!a.icon && <span className="muted small">{t('Appen väljer en symbol utifrån namnet. Tryck på en annan om du vill byta.')}</span>}
        </div>
        <label>{t('Kategori')}
          <select value={a.category} onChange={(e) => set('category', e.target.value)}>
            {[...new Set([...state.settings.categories, a.category])].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="row">
          <input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder={t('Ny kategori')} />
          <button className="btn ghost" type="button" onClick={() => { if (newCat.trim()) { set('category', newCat.trim()); setNewCat('') } }}>{t('Lägg till')}</button>
        </div>
        <label className="check"><input type="checkbox" checked={hasNotes(a)} onChange={(e) => set('notes', e.target.checked)} /> {t('Anteckningsfält (till exempel vad man ska ta upp på terapin)')}</label>
        <label>{t('Vem gäller den?')}
          <select value={a.person} onChange={(e) => set('person', e.target.value)}>
            {state.settings.people.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>{t('2. Hur viktigt är det?')}</legend>
        <div className="prio-buttons">
          {([1, 2, 3, 4, 5] as Priority[]).map((p) => (
            <button key={p} type="button" className={`prio ${PRIO[p].cls} ${a.priority === p ? 'selected' : ''}`} onClick={() => set('priority', p)}>
              {p} – {PRIO[p].label}
            </button>
          ))}
        </div>
        {a.priority === 1 && <p className="muted small">{t('Prioritet 1 flyttas aldrig automatiskt.')}</p>}
      </fieldset>

      <fieldset>
        <legend>{t('3. Hur lång tid tar det?')}</legend>
        <label>{t('Beräknad tid (minuter)')}<input type="number" inputMode="numeric" min={1} value={minutesText} onChange={(e) => {
          setMinutesText(e.target.value)
          const m = Number(e.target.value)
          if (m > 0) set('minutes', m)
        }} /></label>
        <p className="muted small">{t('Räkna bara tiden Axel själv arbetar. Väntetid läggs på stegen nedan.')}</p>
      </fieldset>

      <fieldset>
        <legend>{t('4. När ska det göras?')}</legend>
        <label>{t('Datum (tidigast)')}<input type="date" value={a.startDate} onChange={(e) => set('startDate', e.target.value)} /></label>
        <div className="row">
          <label className="grow">{a.priority === 1 ? t('Börjar kl.') : t('Helst kl. (valfritt)')}<input type="time" value={a.time ?? ''} onChange={(e) => set('time', e.target.value || undefined)} /></label>
          {a.time && (
            <label className="grow">{t('Slutar kl.')}
              <input type="time" value={endTime(a.time, a.minutes)} onChange={(e) => {
                const m = toMin(e.target.value) - toMin(a.time!)
                if (m > 0) { set('minutes', m); setMinutesText(String(m)) }
              }} />
            </label>
          )}
        </div>
        {a.priority !== 1 && <p className="muted small">{t('Med ett klockslag läggs uppgiften på den tiden i dagen, till exempel städa köket efter middagen. Utan klockslag väljer appen tid.')}</p>}
        <label>{t('Återkommer')}
          <select value={a.recurrence.kind} onChange={(e) => setRecKind(e.target.value as RecKind)}>
            <option value="none">{t('Inte återkommande')}</option>
            <option value="daily">{t('Varje dag')}</option>
            <option value="weekly">{t('Varje vecka')}</option>
            <option value="biweekly">{t('Varannan vecka')}</option>
            <option value="monthly">{t('Varje månad')}</option>
            <option value="weekdays">{t('Vissa veckodagar')}</option>
            <option value="interval">{t('Eget intervall')}</option>
          </select>
        </label>
        {a.recurrence.kind === 'weekdays' && (
          <div className="weekdays">
            {DAY_NAMES.map((d, i) => {
              const r = a.recurrence as { kind: 'weekdays'; days: number[] }
              const on = r.days.includes(i)
              return (
                <label key={d} className="check">
                  <input type="checkbox" checked={on} onChange={() => set('recurrence', { kind: 'weekdays', days: on ? r.days.filter((x) => x !== i) : [...r.days, i].sort() })} />
                  {d.slice(0, 3)}
                </label>
              )
            })}
          </div>
        )}
        {a.recurrence.kind === 'interval' && (
          <label>{t('Var')}
            <input type="number" inputMode="numeric" min={1} value={a.recurrence.days || ''} onChange={(e) => set('recurrence', { kind: 'interval', days: Number(e.target.value) || 0 })} /> {t('dag')}
          </label>
        )}
        <div className="radio">
          <label className="check"><input type="radio" checked={!a.deadline} onChange={() => set('deadline', undefined)} /> {t('Ingen deadline')}</label>
          <label className="check"><input type="radio" checked={!!a.deadline} onChange={() => set('deadline', { date: a.startDate })} /> {t('Deadline')}</label>
        </div>
        {a.deadline && (
          <>
            <label>{t('Senast datum')}<input type="date" min={a.startDate} value={a.deadline.date} onChange={(e) => set('deadline', { ...a.deadline!, date: e.target.value })} /></label>
            <div className="radio">
              <label className="check"><input type="radio" checked={!a.deadline.time} onChange={() => set('deadline', { date: a.deadline!.date })} /> {t('Bara datumet är viktigt')}</label>
              <label className="check"><input type="radio" checked={!!a.deadline.time} onChange={() => set('deadline', { ...a.deadline!, time: '18:00' })} /> {t('Tiden är viktig')}</label>
            </div>
            {a.deadline.time && <label>{t('Senast kl.')}<input type="time" value={a.deadline.time} onChange={(e) => set('deadline', { ...a.deadline!, time: e.target.value })} /></label>}
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>{t('5. Checklista')}</legend>
        <ol className="edit-steps">
          {a.steps.map((st, idx) => (
            <li key={st.id}>
              <div className="row">
                <input className="grow" value={st.text} onChange={(e) => setStep(st.id, { text: e.target.value })} placeholder={t('Vad ska göras i det här steget?')} />
                <button type="button" className="icon" onClick={() => moveStep(idx, -1)} aria-label={t('Flytta upp')}>↑</button>
                <button type="button" className="icon" onClick={() => moveStep(idx, 1)} aria-label={t('Flytta ner')}>↓</button>
                <button type="button" className="icon" onClick={() => set('steps', a.steps.filter((x) => x.id !== st.id))} aria-label={t('Ta bort steg')}>✕</button>
              </div>
              <textarea value={st.detail ?? ''} onChange={(e) => setStep(st.id, { detail: e.target.value || undefined })} placeholder={t('Detaljerad instruktion (valfritt)')} rows={2} />
              <label className="inline">{t('Väntetid efter steget, med påminnelse (minuter)')}
                <input type="number" inputMode="numeric" min={0} value={st.waitMinutes ?? ''} onChange={(e) => setStep(st.id, { waitMinutes: Number(e.target.value) || undefined })} placeholder="0" />
              </label>
              {st.waitMinutes ? (
                <>
                  <label className="inline">{t('Text i påminnelsen')}
                    <input value={st.reminderText ?? ''} onChange={(e) => setStep(st.id, { reminderText: e.target.value || undefined })} placeholder={t('Nu är det dags att hänga tvätten')} />
                  </label>
                  <label className="check"><input type="checkbox" checked={!!st.alarm} onChange={(e) => setStep(st.id, { alarm: e.target.checked || undefined })} /> ⏰ {t('Larm med ljud (för det som inte får glömmas)')}</label>
                </>
              ) : null}
            </li>
          ))}
        </ol>
        <button type="button" className="btn ghost" onClick={() => set('steps', [...a.steps, { id: newId(), text: '' }])}>{t('+ Lägg till steg')}</button>
      </fieldset>

      {error && <p className="error">{error}</p>}
      <button className="btn big full" onClick={save}>{t('Spara aktivitet')}</button>
    </div>
  )
}
