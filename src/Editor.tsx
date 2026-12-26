import { useState } from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Guitar,
  ListMusic,
  Maximize,
  Minimize,
  MousePointer2,
  Piano,
  Rows3,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Modal, Slider } from './Controls'
import { description, type Player } from './Playback'
import { clamp, keys, pad, pitchName, shapes, transpose, type Note, type Score, type T } from './studio'

type Props = { score: Score; t: T; p: Player }
function Diagram({ chord }: { chord: string }) {
  return (
    <svg className="diagram" viewBox="0 0 96 84" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d={`M10 ${17 + i * 15}h75`}
          stroke={i ? '#555963' : '#a3a6b0'}
          strokeWidth={i ? 1 : 2.5}
        />
      ))}
      {shapes[chord].map((f, i) => (
        <g key={i} transform={`translate(${10 + i * 15} 0)`}>
          <path d="M0 17v60" stroke="#757882" />
          {f < 0 ? (
            <path d="M-3 4l6 6m0 -6l-6 6" stroke="currentColor" strokeWidth="1.5" />
          ) : f === 0 ? (
            <circle cy="7" r="3" fill="none" stroke="currentColor" />
          ) : (
            <circle cy={9.5 + f * 15} r="5.3" fill="currentColor" />
          )}
        </g>
      ))}
    </svg>
  )
}
export function Chords({ score, t, p }: Props) {
  const current = Math.min(score.chords.length - 1, Math.floor(p.position / 4)),
    start = Math.floor(current / 8) * 8
  const active = score.chords[current]
  return (
    <section className="panel chords">
      <h2>
        <Guitar />
        {t('和弦进行', 'Chord progression')}
        <span className="key ml-auto">
          {t('调性', 'Key')} <b>{transpose(keys[score.sample], p.capo)}</b>
        </span>
      </h2>
      <div className="diagrams">
        {[...new Set(score.chords)].map((c) => (
          <button
            key={c}
            aria-pressed={active === c}
            onClick={() => {
              const next = score.chords.indexOf(c, current + 1)
              p.seek(4 * (next < 0 ? score.chords.indexOf(c) : next))
            }}
          >
            <strong>{transpose(c, p.capo)}</strong>
            <Diagram chord={c} />
          </button>
        ))}
      </div>
      <div className="chord-sequence">
        {score.chords.slice(start, start + 8).map((c, i) => (
          <button
            key={i}
            aria-label={`${t('小节', 'Bar')} ${start + i + 1} ${transpose(c, p.capo)}`}
            aria-pressed={start + i === current}
            onClick={() => p.seek((start + i) * 4)}
          >
            {transpose(c, p.capo)}
          </button>
        ))}
      </div>
    </section>
  )
}
export function Editor({
  score,
  t,
  p,
  roll,
  setRoll,
  update,
}: Props & { roll: boolean; setRoll: (v: boolean) => void; update: (s: Score) => void }) {
  const [zoom, setZoom] = useState(() => (window.innerWidth < 560 ? 2 : 0)),
    [large, maximize] = useState(false),
    [index, select] = useState(-1),
    [table, list] = useState(false)
  const perRow = [4, 3, 2][zoom],
    perPage = perRow * 2
  const pages = Math.ceil(score.chords.length / perPage),
    page = Math.min(pages - 1, Math.floor(p.position / (4 * perPage)))
  const labels = score.profile === 3 ? 'GDAE' : score.profile === 1 ? 'eBGDAD' : 'eBGDAE'
  const editing = score.notes[index]
  const edit = (n: Note) => {
    p.play(false)
    select(score.notes.indexOf(n))
    p.seek(n.beat)
  }
  const patch = (values: Partial<Note>) =>
    update({ ...score, notes: score.notes.map((n, i) => (i === index ? { ...n, ...values } : n)) })
  const start = page * perPage,
    count = Math.min(perPage, score.chords.length - start)
  const noteLabel = (n: Note) =>
    `${description(n.pitch + p.capo, n.velocity, t)} · ${t('品位', 'Fret')} ${n.fret}`
  const notes = score.notes.filter((n) => n.beat >= start * 4 && n.beat < (start + count) * 4)
  const high = Math.max(...notes.map((n) => n.pitch), 0) + 1,
    low = Math.min(...notes.map((n) => n.pitch), high - 12) - 1
  const rows = high - low + 1
  const bar = Math.min(Math.floor(p.position / 4), score.chords.length - 1)
  const chords = (offset: number, num: number) => (
    <div className="bar-head">
      {score.chords.slice(offset, offset + num).map((c, i) => (
        <button key={i} aria-current={offset + i === bar} onClick={() => p.seek((offset + i) * 4)}>
          <small>{pad(offset + i + 1)}</small>
          {transpose(c, p.capo)}
        </button>
      ))}
    </div>
  )
  function strings(row: number) {
    const offset = start + row * perRow,
      num = Math.min(score.chords.length - offset, perRow)
    if (num <= 0) return <div key={row} />
    const rowNotes = notes.filter((n) => n.beat >= offset * 4 && n.beat < (offset + num) * 4)
    const x = (beat: number) => `${((beat - offset * 4) / (num * 4)) * 100}%`
    return (
      <div className="staff" key={row}>
        {chords(offset, num)}
        <div
          className="fretboard"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            p.seek(offset * 4 + ((e.clientX - box.left) / box.width) * num * 4)
          }}
        >
          {bar >= offset && bar < offset + num && (
            <div className="bar-active" style={{ left: x(bar * 4), width: `${100 / num}%` }} />
          )}
          <svg width="100%" height="100%" overflow="visible" aria-hidden>
            {[...labels].map((s, i) => {
              const y = `${(i * 100) / (labels.length - 1)}%`
              return (
                <g key={i}>
                  <text x="-20" y={y} dy="4" textAnchor="middle">
                    {s}
                  </text>
                  <line x1="0" x2="100%" y1={y} y2={y} stroke="#505461" strokeWidth={0.8 + i * 0.1} />
                </g>
              )
            })}
            {Array.from({ length: num * 4 + 1 }, (_, i) => (
              <line
                key={i}
                x1={`${(i * 25) / num}%`}
                x2={`${(i * 25) / num}%`}
                y1="0"
                y2="100%"
                stroke={i % 4 === 0 ? '#777b86' : '#292d36'}
                strokeWidth={i % 4 ? 1 : 1.4}
              />
            ))}
          </svg>
          {rowNotes.map((n) => (
            <button
              className="fret"
              key={`${n.beat}:${n.string}`}
              title={noteLabel(n)}
              aria-label={noteLabel(n)}
              style={{ left: x(n.beat + 0.25), top: `${(n.string * 100) / (labels.length - 1)}%` }}
              onClick={(e) => {
                e.stopPropagation()
                edit(n)
              }}
            >
              {n.fret}
            </button>
          ))}
          {bar >= offset && bar < offset + num && <i className="needle" style={{ left: x(p.position) }} />}
          <svg className="rhythm" width="100%" height="13" aria-hidden>
            {Array.from({ length: num * 4 }, (_, i) => (
              <g key={i} stroke="#757a89">
                <line x1={x(offset * 4 + i + 0.25)} x2={x(offset * 4 + i + 0.25)} y1="0" y2="10" />
                <line x1={x(offset * 4 + i + 0.75)} x2={x(offset * 4 + i + 0.75)} y1="0" y2="10" />
                <line
                  x1={x(offset * 4 + i + 0.25)}
                  x2={x(offset * 4 + i + 0.75)}
                  y1="10"
                  y2="10"
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
        </div>
      </div>
    )
  }
  return (
    <section
      className={'panel editor ' + (large ? 'enlarged' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') maximize(false)
      }}
    >
      <div className="editor-tools">
        <div
          className="flex h-full"
          role="tablist"
          aria-label={t('谱面视图', 'Score view')}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
            event.preventDefault()
            const next = event.key === 'Home' ? false : event.key === 'End' ? true : !roll
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[Number(next)].focus()
            setRoll(next)
          }}
        >
          <button
            role="tab"
            id="guitar-tab"
            aria-controls="score-panel"
            tabIndex={!roll ? 0 : -1}
            aria-selected={!roll}
            onClick={() => setRoll(false)}
          >
            <Rows3 />
            {score.profile === 3 ? t('贝斯四线谱', 'Bass TAB') : t('吉他六线谱', 'Guitar TAB')}
          </button>
          <button
            role="tab"
            id="piano-tab"
            aria-controls="score-panel"
            tabIndex={roll ? 0 : -1}
            aria-selected={roll}
            onClick={() => setRoll(true)}
          >
            <Piano />
            {t('钢琴卷帘', 'Piano roll')}
          </button>
        </div>
        <div className="flex items-center ml-auto tools">
          <button className="icon" title={t('音符列表', 'Note list')} onClick={() => list(true)}>
            <ListMusic />
          </button>
          <button
            className="icon"
            disabled={!zoom}
            title={t('缩小', 'Zoom out')}
            onClick={() => setZoom(zoom - 1)}
          >
            <ZoomOut />
          </button>
          <button
            className="icon"
            disabled={zoom === 2}
            title={t('放大', 'Zoom in')}
            onClick={() => setZoom(zoom + 1)}
          >
            <ZoomIn />
          </button>
          <i />
          <button
            className="icon"
            title={t('切换全屏', 'Toggle fullscreen')}
            onClick={() => maximize(!large)}
          >
            {large ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div
        className="score-panel"
        role="tabpanel"
        id="score-panel"
        aria-labelledby={roll ? 'piano-tab' : 'guitar-tab'}
      >
        {!notes.length ? (
          <div className="empty">
            {t(
              '没有检测到音符，请调整阈值或频率范围。',
              'No notes detected. Adjust thresholds or frequency range.',
            )}
          </div>
        ) : roll ? (
          <div className="roll">
            {chords(start, count)}
            <div className="pitches" style={{ backgroundSize: `${100 / count}% 100%` }}>
              {Array.from({ length: rows }, (_, i) => {
                const name = pitchName(high - i + p.capo)
                return (
                  <div
                    key={i}
                    className={name.includes('♯') ? 'sharp' : ''}
                    style={{ height: `${100 / rows}%` }}
                  >
                    {i % 2 === 0 && <small>{name}</small>}
                  </div>
                )
              })}
              {notes.map((n) => (
                <button
                  className="roll-note"
                  key={`${n.beat}:${n.string}`}
                  title={noteLabel(n)}
                  aria-label={noteLabel(n)}
                  style={{
                    left: `${((n.beat / 4 - start) / count) * 100}%`,
                    top: `${((high - n.pitch) * 100) / rows}%`,
                    width: `${(Math.min(n.length, count * 4 - (n.beat - start * 4)) * 25) / count}%`,
                    height: `${94 / rows}%`,
                    opacity: clamp(n.velocity / 115, 0.5, 1),
                  }}
                  onClick={() => edit(n)}
                >
                  {n.bend && (
                    <svg width="100%" height="100%" viewBox="0 0 32 12" preserveAspectRatio="none">
                      <path d="M0 10 Q12 12 17 5T32 3" fill="none" stroke="#035165" strokeWidth="2" />
                    </svg>
                  )}
                </button>
              ))}
              <i className="needle" style={{ left: `${((p.position / 4 - start) * 100) / count}%` }} />
            </div>
          </div>
        ) : (
          <div className="tablature">{[0, 1].map(strings)}</div>
        )}
      </div>
      <div className="editor-footer">
        <label className="select capo">
          {t('变调夹', 'Capo')}
          <select
            aria-label={t('变调夹', 'Capo')}
            value={p.capo}
            onChange={(e) => p.setCapo(+e.target.value)}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i - 2}>
                {i > 2 ? '+' : ''}
                {i - 2}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <span className="hint">
          <MousePointer2 />
          {t('点击音符编辑', 'Click a note to edit')}
        </span>
        <div className="pagination">
          <button
            className="icon"
            disabled={!page}
            title={t('上一页', 'Previous page')}
            onClick={() => p.seek((page - 1) * perPage * 4)}
          >
            <ChevronLeft />
          </button>
          {page + 1} / {pages}
          <button
            className="icon"
            disabled={page + 1 >= pages}
            title={t('下一页', 'Next page')}
            onClick={() => p.seek((page + 1) * perPage * 4)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {table && (
        <Modal title={t('音符列表', 'Note list')} t={t} close={() => list(false)}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {[
                    t('拍', 'Beat'),
                    t('音高', 'Pitch'),
                    t('力度', 'Velocity'),
                    t('弦', 'String'),
                    t('品位', 'Fret'),
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {score.notes.map((n, i) => (
                  <tr key={i}>
                    <td>{n.beat + 1}</td>
                    <td>{pitchName(n.pitch + p.capo)}</td>
                    <td>{n.velocity}</td>
                    <td>{n.string + 1}</td>
                    <td>{n.fret}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
      {editing && (
        <Modal
          t={t}
          title={t('编辑音符', 'Edit note') + ' · ' + pitchName(editing.pitch + p.capo)}
          close={() => select(-1)}
        >
          <Slider
            label={t('力度', 'Velocity')}
            value={editing.velocity}
            min={1}
            max={127}
            set={(velocity) => patch({ velocity })}
          />
          <Slider
            label={t('品位', 'Fret')}
            value={editing.fret}
            min={0}
            max={24}
            set={(fret) => patch({ fret, pitch: editing.pitch - editing.fret + fret })}
          />
          <div className="actions">
            <button className="primary" onClick={() => select(-1)}>
              <X />
              {t('完成', 'Done')}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
