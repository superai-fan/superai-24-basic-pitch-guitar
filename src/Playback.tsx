import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  Download,
  Pause,
  Play,
  Repeat2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { clamp, clock, pad, pitchName, samples, type Score, type T } from './studio'
import { download, playNote } from './export'

export function usePlayback(score: Score) {
  const [playing, play] = useState(false),
    [position, move] = useState(9.6)
  const [bpm, setBpm] = useState(120),
    [metro, metronome] = useState(false),
    [flash, blink] = useState(false)
  const [volume, setVolume] = useState(0.68),
    [speed, setSpeed] = useState(1)
  const [loop, repeat] = useState(false),
    [a, setA] = useState(8),
    [b, setB] = useState(32)
  const [capo, setCapo] = useState(0)
  const end = score.chords.length * 4
  const audio = useRef<AudioContext | null>(null),
    cursor = useRef(position),
    lastTap = useRef(0)
  const enableAudio = () => {
    if (!window.AudioContext) return
    audio.current ??= new AudioContext()
    if (audio.current.state === 'suspended') void audio.current.resume()
  }
  const seek = (n: number) => {
    cursor.current = clamp(n, 0, end)
    move(cursor.current)
  }
  const toggle = () => {
    enableAudio()
    if (!playing && (cursor.current >= end || (loop && (cursor.current < a || cursor.current >= b))))
      seek(loop ? a : 0)
    play(!playing)
  }
  const tap = () => {
    const now = performance.now(),
      delay = now - lastTap.current
    if (lastTap.current && delay < 1600) setBpm(clamp(Math.round(60000 / delay), 60, 180))
    lastTap.current = now
  }
  useEffect(
    () => () => {
      void audio.current?.close()
    },
    [],
  )
  useEffect(() => {
    if (!playing && !metro) return
    let last = performance.now(),
      previous = cursor.current - 0.001,
      idle = 0,
      pulse = -1
    let timer = 0
    const tick = window.setInterval(() => {
      const now = performance.now(),
        seconds = 60 / (bpm * speed),
        delta = (now - last) / 1000 / seconds
      last = now
      const ctx = audio.current
      if (playing) {
        let next = cursor.current + delta
        if (loop && next >= b) {
          next = a + ((next - b) % (b - a))
          previous = a - 0.001
          pulse = -1
        }
        if (next >= end) {
          seek(end)
          play(false)
          return
        }
        if (Math.abs(previous - cursor.current) > 0.01) {
          previous = cursor.current - 0.001
          pulse = -1
        }
        if (ctx)
          for (const note of score.notes) {
            if (note.beat > previous && note.beat <= next)
              playNote(ctx, note, capo, ctx.currentTime, seconds * note.length, volume, score.profile)
          }
        previous = next
        seek(next)
      } else idle += delta
      const beat = Math.floor(playing ? cursor.current : idle)
      if (metro && beat !== pulse) {
        pulse = beat
        blink(true)
        window.clearTimeout(timer)
        timer = window.setTimeout(() => blink(false), 90)
        if (ctx)
          playNote(
            ctx,
            {
              beat: 0,
              string: 0,
              fret: 0,
              pitch: beat % 4 ? 85 : 92,
              length: 0.05,
              bend: false,
              velocity: 100,
            },
            0,
            ctx.currentTime,
            0.055,
            volume,
            2,
          )
      }
    }, 16)
    return () => {
      clearInterval(tick)
      clearTimeout(timer)
      blink(false)
    }
  }, [playing, metro, bpm, speed, loop, a, b, end, score, capo, volume])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target === document.body && !document.querySelector('dialog')) {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const reset = (newScore: Score) => {
    play(false)
    seek(0)
    repeat(false)
    setA(0)
    setB(16)
    setCapo(0)
    setBpm(clamp(newScore.params.midiTempo, 60, 180))
  }
  return {
    playing,
    play,
    toggle,
    position,
    seek,
    end,
    bpm,
    setBpm,
    metro,
    flash,
    tap,
    toggleMetro: () => {
      enableAudio()
      metronome(!metro)
    },
    volume,
    setVolume,
    speed,
    setSpeed,
    loop,
    repeat,
    a,
    setA,
    b,
    setB,
    capo,
    setCapo,
    reset,
  }
}
export type Player = ReturnType<typeof usePlayback>

function Cover({ id }: { id: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="cover"
      style={{ filter: `hue-rotate(${[0, 285, 160][id]}deg)` }}
      aria-hidden
    >
      <defs>
        <linearGradient x2="0" y2="1" id="sky">
          <stop stopColor="#303265" />
          <stop offset=".34" stopColor="#bb6685" />
          <stop offset=".55" stopColor="#ffaf73" />
          <stop offset="1" stopColor="#21192f" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#sky)" />
      {Array.from({ length: 36 }, (_, i) => (
        <circle key={i} cx={(i * 73) % 100} cy={(i * i) % 39} r={i % 3 ? 0.45 : 0.8} fill="#fff4cb" />
      ))}
      <circle cx="60" cy="42" r="16" fill="#ffe4ac" />
      {['#ac5768', '#723d62', '#452e57', '#242040', '#110f25'].map((color, k) => (
        <path
          key={color}
          fill={color}
          d={
            'M0 100 ' +
            Array.from(
              { length: 51 },
              (_, i) =>
                `L${i * 2} ${53 + k * 8 + 8 * Math.sin(i / 5 + k * 2) + Math.sin(i * 97) * 2 - Math.abs(i - 25) * 0.45}`,
            ).join(' ') +
            ' L100 100Z'
          }
        />
      ))}
      {Array.from({ length: 27 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${i * 4},${93 - Math.abs(i - 13)}) scale(${0.3 + Math.cos(i * 7) ** 2 * 0.55 + Math.abs(i - 13) / 25})`}
          d="M0 -35L-4 -21H-2L-7 -12H-4L-10 0H10L4 -12H7L2 -21H4Z"
          fill="#100f24"
        />
      ))}
      <path d="M0 78Q43 99 100 75V100H0Z" fill="#100f24" />
    </svg>
  )
}
function signal(score: Score) {
  let seed = 75 + score.sample
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 560 }, (_, i) => {
    const pos = (i / 560) * score.chords.length * 4
    const intensity =
      0.5 + 0.22 * Math.sin(pos * 0.83) + 0.12 * Math.cos(pos * 2.2) + 0.15 * Math.cos(pos * 0.47)
    const attack = 0.35 + 0.8 * Math.exp(-2.4 * (pos % 1)) + 0.23 * Math.exp(-5 * (pos % 0.5))
    const y =
      Math.min(47, 3 + intensity * attack * (18 + rand() * 36)) * Math.min(1, (560 - i) / 28, (i + 2) / 9)
    return `M${i * 2} ${50 - y}V${50 + y * (0.6 + rand() * 0.55)}`
  }).join('')
}
function Waveform({ score, p, t }: { score: Score; p: Player; t: T }) {
  const d = useMemo(() => signal(score), [score])
  const [hover, setHover] = useState<number | null>(null)
  const pct = (beat: number) => `${(beat / p.end) * 100}%`
  const time = (beat: number) => clock((beat * 60) / score.params.midiTempo)
  const handle = (start: boolean) => {
    const value = start ? p.a : p.b
    return (
      <label className="marker" title={time(value)}>
        <span style={{ left: pct(value) }}>{start ? 'A' : 'B'}</span>
        <input
          aria-label={start ? t('循环起点', 'Loop start') : t('循环终点', 'Loop end')}
          type="range"
          min={0}
          max={p.end}
          step={0.5}
          value={value}
          onChange={(e) => {
            if (start) p.setA(Math.min(p.b - 0.5, +e.target.value))
            else p.setB(Math.max(p.a + 0.5, +e.target.value))
          }}
        />
      </label>
    )
  }
  return (
    <div className={'wave ' + (p.loop ? 'looping' : '')}>
      <div
        className="wave-plot"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setHover(clamp((e.clientX - rect.left) / rect.width, 0, 1))
        }}
        onPointerLeave={() => setHover(null)}
      >
        <svg viewBox="0 0 1120 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="signal" x2="0" y2="1">
              <stop stopColor="#109fbc" />
              <stop offset=".5" stopColor="#4ee6f7" />
              <stop offset="1" stopColor="#109fbc" />
            </linearGradient>
            <clipPath id="passed">
              <rect width={(1120 * p.position) / p.end} height="100" />
            </clipPath>
          </defs>
          <path d={d} stroke="url(#signal)" strokeWidth="1.45" />
          <path d={d} clipPath="url(#passed)" stroke="#a3e635" strokeWidth="1.55" />
        </svg>
        {p.loop && <div className="region" style={{ left: pct(p.a), width: pct(p.b - p.a) }} />}
        <input
          aria-label={t('音频进度', 'Audio position')}
          type="range"
          min={0}
          max={p.end}
          step={0.01}
          value={p.position}
          onChange={(e) => p.seek(+e.target.value)}
        />
        {p.loop && (
          <>
            {handle(true)}
            {handle(false)}
          </>
        )}
        <i className="needle" style={{ left: pct(p.position) }} />
        {hover !== null && (
          <span className="cross" style={{ left: `${hover * 100}%` }}>
            <b>{time(hover * p.end)}</b>
          </span>
        )}
      </div>
      <div className="ruler">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i}>{time((p.end * i) / 8)}</span>
        ))}
      </div>
    </div>
  )
}
export function Playback({ t, score, p }: { t: T; score: Score; p: Player }) {
  const [menu, showMenu] = useState(false),
    [error, setError] = useState(false)
  const { saveMidi, saveNoteEvents, sonifyMidi, midiTempo } = score.params
  const seconds = (p.position * 60) / midiTempo
  const exportFile = async (format: string) => {
    showMenu(false)
    setError(false)
    try {
      await download(score, p.capo, format)
    } catch {
      setError(true)
    }
  }
  return (
    <section className="panel deck">
      <div className="track">
        <Cover id={score.sample} />
        <div className="min-w-0">
          <h1 title={score.name}>{score.name.replace(/\.[^.]+$/, '')}</h1>
          <div className="metadata">
            {samples.includes(score.name) ? (
              <>
                {score.name.split('.').pop()?.toUpperCase()}
                <i />
                44.1 kHz
                <i />
                {score.sample === 1 ? '320 kbps' : '16 bit'}
              </>
            ) : (
              t('上传文件 · 模拟预览', 'Upload · Simulated preview')
            )}
            <i />
            {score.notes.length} {t('音符', 'notes')}
          </div>
        </div>
        <div
          className="relative ml-auto"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) showMenu(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') showMenu(false)
          }}
        >
          <button className="ghost export" aria-expanded={menu} onClick={() => showMenu(!menu)}>
            <Download />
            {t('导出', 'Export')}
            <ChevronDown />
          </button>
          {menu && (
            <div className="popup">
              {saveMidi && <button onClick={() => exportFile('mid')}>MIDI (.mid)</button>}
              {saveNoteEvents && (
                <button onClick={() => exportFile('csv')}>{t('音符 CSV', 'Note CSV')}</button>
              )}
              <button onClick={() => exportFile('txt')}>ASCII TAB (.txt)</button>
              {sonifyMidi && <button onClick={() => exportFile('wav')}>WAV (.wav)</button>}
            </div>
          )}
        </div>
      </div>
      {error && (
        <small role="alert">
          {t('导出失败，请检查浏览器音频支持。', 'Export failed. Check browser audio support.')}
        </small>
      )}
      <Waveform score={score} p={p} t={t} />
      <div className="transport">
        <button
          title={t('上一小节', 'Previous bar')}
          onClick={() => p.seek((Math.ceil(p.position / 4) - 1) * 4)}
        >
          <SkipBack fill="currentColor" />
        </button>
        <button
          className="play"
          aria-label={p.playing ? t('暂停', 'Pause') : t('播放', 'Play')}
          onClick={p.toggle}
        >
          {p.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button
          title={t('下一小节', 'Next bar')}
          onClick={() => p.seek((Math.floor(p.position / 4) + 1) * 4)}
        >
          <SkipForward fill="currentColor" />
        </button>
        <span className="time">
          <strong>
            {clock(seconds)}
            <span>.{pad(Math.floor(seconds * 100) % 100)}</span>
          </strong>{' '}
          / {clock((p.end * 60) / midiTempo)}
        </span>
        <button
          className="loop-btn ml-auto"
          aria-pressed={p.loop}
          title={t('A-B 循环', 'A-B loop')}
          onClick={() => {
            p.repeat(!p.loop)
            if (!p.loop && (p.position < p.a || p.position >= p.b)) p.seek(p.a)
          }}
        >
          <Repeat2 /> A-B
        </button>
        <label className="select speed">
          <select
            aria-label={t('播放速度', 'Playback speed')}
            value={p.speed}
            onChange={(e) => p.setSpeed(+e.target.value)}
          >
            {[0.5, 0.75, 1, 1.25].map((s) => (
              <option key={s} value={s}>
                {s === 1 ? '1.0' : s}x
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <div className="volume">
          <button title={t('静音 / 恢复', 'Mute / restore')} onClick={() => p.setVolume(p.volume ? 0 : 0.68)}>
            {p.volume ? <Volume2 /> : <VolumeX />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            aria-label={t('音量', 'Volume')}
            value={p.volume}
            onChange={(e) => p.setVolume(+e.target.value)}
            style={{ backgroundSize: `${p.volume * 100}% 100%` }}
          />
        </div>
      </div>
    </section>
  )
}
export function description(pitch: number, velocity: number, t: T) {
  return `${pitchName(pitch)} · ${t('力度', 'Velocity')} ${velocity}`
}
