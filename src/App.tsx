import { useEffect, useState } from 'react'
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Guitar,
  ListMusic,
  ListOrdered,
  LoaderCircle,
  Minus,
  Piano,
  Plus,
  Settings as Gear,
  Timer,
  X,
} from 'lucide-react'
import { AudioInput, emptySettings, FileBadge, Modal, NumberField, Parameters, Settings } from './Controls'
import { Chords, Editor } from './Editor'
import { Playback, usePlayback, type Player } from './Playback'
import { defaults, makeScore, profiles, ranges, samples, stages, timings, type T, type Score } from './studio'

function Header({
  t,
  en,
  language,
  live,
  mode,
  profile,
  choose,
  p,
  settings,
  disabled,
}: {
  t: T
  en: boolean
  language: () => void
  live: boolean
  mode: (v: boolean) => void
  profile: number
  choose: (i: number) => void
  p: Player
  settings: () => void
  disabled: boolean
}) {
  return (
    <header className="command">
      <div className="brand">
        <svg viewBox="0 0 42 42" width="39" height="39" aria-hidden>
          <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform="skewX(-12) translate(5)">
            <path d="M4 20v6m8-14v20m8-27v32m8-27v20m8-14v6" />
          </g>
        </svg>
        SuperAI {t('扒谱练习台', 'TabPitch Studio')}
      </div>
      <div className="top-tools">
        <label className="select instrument">
          {profile === 2 ? <Piano /> : <Guitar />}
          <select
            disabled={disabled}
            aria-label={t('乐器配置', 'Instrument profile')}
            value={profile}
            onChange={(e) => choose(+e.target.value)}
          >
            {profiles(t).map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <div className="metronome">
          <button
            className={'icon ' + (p.flash ? 'flash' : '')}
            aria-pressed={p.metro}
            title={t('节拍器', 'Metronome')}
            onClick={p.toggleMetro}
          >
            <Timer />
          </button>
          <button title={t('减速', 'Decrease tempo')} onClick={() => p.setBpm(Math.max(60, p.bpm - 1))}>
            <Minus />
          </button>
          <NumberField label="BPM" min={60} max={180} value={p.bpm} set={p.setBpm} unit="BPM" />
          <button title={t('加速', 'Increase tempo')} onClick={() => p.setBpm(Math.min(180, p.bpm + 1))}>
            <Plus />
          </button>
          <button className="tap" title={t('点按测速', 'Tap tempo')} onClick={p.tap}>
            {t('点按', 'TAP')}
          </button>
        </div>
      </div>
      <div className="top-right">
        <div className="modes">
          <button disabled={disabled} aria-pressed={!live} onClick={() => mode(false)}>
            <i />
            DEMO
          </button>
          <button disabled={disabled} aria-pressed={live} onClick={() => mode(true)}>
            <i />
            LIVE
          </button>
        </div>
        <button className="language" aria-label="中文 / EN" onClick={language}>
          <span className={!en ? 'current' : ''}>中文</span> / <span className={en ? 'current' : ''}>EN</span>
        </button>
        <button className="icon gear" aria-label={t('设置', 'Settings')} onClick={settings}>
          <Gear />
        </button>
      </div>
    </header>
  )
}
const total = timings.reduce((a, b) => a + b, 0)
function Queue({
  t,
  name,
  elapsed,
  cancel,
  history,
  items,
}: {
  t: T
  name: string
  elapsed: number
  cancel: () => void
  history: () => void
  items: number
}) {
  const busy = elapsed < total
  let time = 0
  return (
    <section className="panel queue">
      <h2>
        <ListOrdered />
        {t('任务队列', 'Task queue')}
        <span className="badge">{items}</span>
        <button className="icon ml-auto" onClick={history} title={t('音轨列表', 'Track list')}>
          <ListMusic />
        </button>
      </h2>
      <div className="job" aria-busy={busy}>
        <div className="flex items-center gap-2">
          <FileBadge />
          <strong className="truncate" title={name}>
            {name}
          </strong>
          {busy ? (
            <button className="icon ml-auto" title={t('取消任务', 'Cancel job')} onClick={cancel}>
              <X />
            </button>
          ) : (
            <span className="complete">
              <CheckCircle2 />
              {t('已完成', 'Completed')}
            </span>
          )}
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label={t('扒谱进度', 'Transcription progress')}
          aria-valuenow={(elapsed / total) * 100}
        >
          <div style={{ width: `${(elapsed / total) * 100}%` }} />
        </div>
        <div className="flex justify-between">
          <small>
            {busy ? t('正在处理', 'Processing') : t('处理耗时', 'Elapsed')} {(elapsed / 1000).toFixed(1)}s
          </small>
          <small>{Math.floor((elapsed / total) * 100)}%</small>
        </div>
      </div>
      <ol>
        {stages(t).map((stage, i) => {
          const started = elapsed >= time
          time += timings[i]
          const done = elapsed >= time
          return (
            <li key={i} className={done ? 'done' : started ? 'processing' : ''}>
              {done ? (
                <i>
                  <Check />
                </i>
              ) : started ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Circle />
              )}
              {stage}
              <span>{done ? (timings[i] / 1000).toFixed(1) + 's' : started ? '…' : '—'}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
const initial = makeScore(samples[0], 0, defaults)
export default function App() {
  const [en, language] = useState(false),
    [live, mode] = useState(false),
    [settings, showSettings] = useState(false)
  const [config, save] = useState(emptySettings),
    [history, showHistory] = useState(false)
  const [score, update] = useState(initial),
    [roll, setRoll] = useState(false)
  const [profile, setProfile] = useState(0),
    [params, setParams] = useState(defaults)
  const [tracks, setTracks] = useState(samples),
    [job, setJob] = useState<Score | null>(null),
    [elapsed, progress] = useState(total)
  const [invalid, warn] = useState(false)
  const t: T = (zh, english) => (en ? english : zh)
  const p = usePlayback(score)
  const busy = !!job
  const apply = (result: Score) => {
    update(result)
    p.reset(result)
  }
  const load = (name: string) => {
    const index = samples.indexOf(name),
      instrument = index === -1 ? profile : index
    const [minimumFrequencyHz, maximumFrequencyHz] = ranges[instrument]
    const options = { ...params, minimumFrequencyHz, maximumFrequencyHz }
    setProfile(instrument)
    setParams(options)
    setRoll(instrument === 2)
    warn(false)
    apply(makeScore(name, instrument, options))
    showHistory(false)
  }
  const choose = (i: number) => {
    setProfile(i)
    setRoll(i === 2)
    setParams({ ...params, minimumFrequencyHz: ranges[i][0], maximumFrequencyHz: ranges[i][1] })
  }
  const upload = (files: FileList) => {
    const valid = Array.from(files)
      .filter((f) => /\.(wav|flac|mp3|ogg)$/i.test(f.name))
      .map((f) => f.name)
    if (!valid.length) {
      warn(true)
      return
    }
    setTracks([...new Set([...valid, ...tracks])])
    load(valid[0])
  }
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title = en ? 'SuperAI TabPitch Studio' : 'SuperAI 扒谱练习台'
  }, [en])
  useEffect(() => {
    if (!job) return
    let ms = 0
    const timer = window.setInterval(() => {
      ms += 100
      progress(ms)
      if (ms >= total) {
        clearInterval(timer)
        apply(job)
        setJob(null)
      }
    }, 100)
    return () => clearInterval(timer)
  }, [job])
  const run = () => {
    if (live) {
      showSettings(true)
      return
    }
    p.play(false)
    progress(0)
    setJob(makeScore(score.name, profile, params))
  }
  const cancel = () => {
    setJob(null)
    progress(total)
  }
  return (
    <div className="app">
      <Header
        {...{ t, en, live, mode, profile, choose, p }}
        language={() => language(!en)}
        settings={() => showSettings(true)}
        disabled={busy}
      />
      {(live || invalid) && (
        <div className="notice" role="status">
          {invalid
            ? t('请选择 MP3、WAV、FLAC 或 OGG 文件。', 'Choose an MP3, WAV, FLAC or OGG file.')
            : t(
                '实时桥接服务未连接。当前仅显示演示预览。',
                'Live bridge disconnected. Showing demo preview only.',
              )}
          <button
            className="icon"
            onClick={() => (invalid ? warn(false) : mode(false))}
            title={t('关闭', 'Close')}
          >
            <X />
          </button>
        </div>
      )}
      <main>
        <aside className="column left">
          <AudioInput {...{ t, load, upload }} disabled={busy} name={score.name} />
          <Parameters
            {...{ t, params, run, busy, live }}
            set={setParams}
            reset={() =>
              setParams({
                ...defaults,
                minimumFrequencyHz: ranges[profile][0],
                maximumFrequencyHz: ranges[profile][1],
              })
            }
          />
        </aside>
        <div className="column middle">
          <Playback {...{ score, t, p }} />
          <Editor key={score.name} {...{ score, t, p, roll, setRoll, update }} />
        </div>
        <aside className="column right">
          <Queue
            {...{ t, elapsed, cancel }}
            name={score.name}
            history={() => showHistory(true)}
            items={tracks.length}
          />
          <Chords {...{ score, t, p }} />
        </aside>
      </main>
      <footer>
        <div>
          <Activity />
          {live ? t('实时服务离线', 'Live service offline') : t('演示引擎就绪', 'Demo engine ready')}
        </div>
        <span>
          {t('技术支持：', 'Powered by ')}
          <a href="https://github.com/spotify/basic-pitch" target="_blank" rel="noreferrer">
            spotify/basic-pitch
          </a>{' '}
          (Apache-2.0) · Copyright 2022 Spotify AB
        </span>
        <span>{t('桌面工作室与桥接层', 'Desktop Studio UI & Bridge Layer')} © SuperAI Studio</span>
      </footer>
      {settings && (
        <Settings
          t={t}
          data={config}
          save={(value) => {
            save(value)
            showSettings(false)
          }}
          close={() => showSettings(false)}
        />
      )}
      {history && (
        <Modal title={t('音轨列表', 'Track list')} t={t} close={() => showHistory(false)}>
          <div className="track-list">
            {tracks.map((name) => (
              <button key={name} disabled={busy} onClick={() => load(name)}>
                <FileBadge />
                <span className="truncate">{name}</span>
                {name === score.name && <Check className="ml-auto text-lime" />}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}
