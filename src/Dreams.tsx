import { useState } from 'react'
import {
  achievedDreams,
  activeDreams,
  areaIcon,
  areaLabel,
  dreamSummary,
  mergeDreams,
  uid,
  type Data,
  type Dream,
  type LifeArea,
} from './types'
import type { Update } from './store'
import { fmt, today } from './dates'
import { AreaChips, Card } from './ui'
import { pickFile } from './files'

const day = (s: string) => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' })

/** Grow a textarea to fit its text, so long dreams wrap instead of being cut off. */
const fit = (el: HTMLTextAreaElement | null) => {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 2}px`
}

function AddDream(props: { onAdd: (d: Dream) => void }) {
  const [title, setTitle] = useState('')
  const [area, setArea] = useState<LifeArea | null>(null)
  const ready = title.trim() !== '' && area !== null
  return (
    <Card title="New dream">
      <form
        className="newdream"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ready) return
          props.onAdd({ id: uid(), title: title.trim(), area, achieved: false, added: today() })
          setTitle('')
          setArea(null)
        }}
      >
        <input value={title} placeholder="Something you want to be, do or have" onChange={(e) => setTitle(e.target.value)} />
        <AreaChips value={area} onChange={setArea} />
        <button type="submit" className="primary" disabled={!ready}>
          {title.trim() && !area ? 'Pick an area' : 'Add dream'}
        </button>
      </form>
    </Card>
  )
}

function Icon(props: { area: LifeArea | null }) {
  return (
    <span className={`dicon area-${props.area ?? 'none'}`} title={areaLabel(props.area)} aria-label={areaLabel(props.area)}>
      {areaIcon(props.area)}
    </span>
  )
}

function DreamRow(props: { dream: Dream; change: (p: Partial<Dream>) => void; remove: () => void }) {
  const { dream: x, change } = props
  const [editing, setEditing] = useState(false)
  return (
    <li className={`dream ${editing ? 'editing' : ''}`}>
      <Icon area={x.area} />
      {editing ? (
        <div className="edit">
          <textarea
            className="title"
            rows={1}
            ref={fit}
            onInput={(e) => fit(e.currentTarget)}
            value={x.title}
            onChange={(e) => change({ title: e.target.value.replace(/\n/g, ' ') })}
          />
          <AreaChips value={x.area} onChange={(area) => change({ area })} />
          <div className="row">
            <button type="button" onClick={() => setEditing(false)}>Done</button>
            <button type="button" className="link danger" onClick={() => confirm(`Remove "${x.title}"?`) && props.remove()}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="body" onClick={() => setEditing(true)} aria-label={`Edit ${x.title}`}>
          <span className="t">{x.title}</span>
          {x.added && <span className="d">{day(x.added)}</span>}
        </button>
      )}
      {!editing && (
        <button
          type="button"
          className="achieve"
          aria-label="Mark achieved"
          title="Mark achieved"
          onClick={() => change({ achieved: true, achievedOn: today() })}
        >
          ✓
        </button>
      )}
    </li>
  )
}

export default function Dreams(props: { data: Data; update: Update }) {
  const { data, update } = props
  const setDreams = (fn: (ds: Dream[]) => Dream[]) => update((d) => ({ ...d, dreams: fn(d.dreams) }))
  const change = (id: string, patch: Partial<Dream>) => setDreams((ds) => ds.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const remove = (id: string) => setDreams((ds) => ds.filter((x) => x.id !== id))
  const [msg, setMsg] = useState('')

  const importDreams = async () => {
    const f = await pickFile('.json,application/json')
    if (!f) return
    try {
      const parsed = JSON.parse(await f.text())
      const incoming: Dream[] = Array.isArray(parsed) ? parsed : parsed.dreams
      if (!Array.isArray(incoming)) throw new Error('no dreams in that file')
      const n = mergeDreams(data.dreams, incoming).length - data.dreams.length
      update((d) => ({ ...d, dreams: mergeDreams(d.dreams, incoming) }))
      setMsg(n ? `Added ${n} dream${n === 1 ? '' : 's'}.` : 'Those dreams are already on your list.')
    } catch (e) {
      setMsg(`Could not read that file: ${(e as Error).message}`)
    }
  }

  const active = activeDreams(data.dreams)
  const achieved = achievedDreams(data.dreams)
  const summary = dreamSummary(data.dreams)

  return (
    <>
      <h1 className="page">Dream list</h1>
      {msg && <p className="notice">{msg}</p>}

      <AddDream onAdd={(d) => setDreams((ds) => [...ds, d])} />

      <Card title="Summary" aside={<span className="count">{active.length} pending · {achieved.length} achieved</span>}>
        <div className="summary">
          {summary.map((a) => (
            <div key={a.id} className={`tile area-${a.id} ${a.pending + a.achieved === 0 ? 'empty' : ''}`} title={a.label}>
              <span className="i" aria-hidden>{a.icon}</span>
              <span className="n">{a.short}</span>
              <span className="c"><b>{a.pending}</b> pending</span>
              <span className="c"><b>{a.achieved}</b> achieved</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title={`Active dreams (${active.length})`}>
        {active.length === 0 ? (
          <p className="muted small">Nothing pending. Add a dream above.</p>
        ) : (
          <ul className="dreams">
            {active.map((x) => (
              <DreamRow key={x.id} dream={x} change={(p) => change(x.id, p)} remove={() => remove(x.id)} />
            ))}
          </ul>
        )}
      </Card>

      {achieved.length > 0 && (
        <Card title={`Achieved (${achieved.length})`}>
          <ul className="dreams">
            {achieved.map((x) => (
              <li key={x.id} className="dream achieved">
                <Icon area={x.area} />
                <span className="body">
                  <span className="t">{x.title}</span>
                  {x.achievedOn && <span className="d">Achieved {day(x.achievedOn)}</span>}
                </span>
                <button
                  type="button"
                  className="link"
                  onClick={() => change(x.id, { achieved: false, achievedOn: undefined })}
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <button className="link center" onClick={importDreams}>Add dreams from a file</button>
    </>
  )
}
