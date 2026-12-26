import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  AudioLines,
  Check,
  ChevronDown,
  CloudUpload,
  FileAudio,
  Guitar,
  Piano,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { clamp, defaults, samples, type Params, type T } from './studio'

export function Modal({
  title,
  close,
  children,
  t,
}: {
  title: string
  close: () => void
  children: ReactNode
  t: T
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    if (el.showModal) el.showModal()
    else el.open = true
    return () => el.close?.()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      aria-modal="true"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal">
        <h2>
          {title}
          <button className="icon ml-auto" aria-label={t('关闭', 'Close')} onClick={close}>
            <X />
          </button>
        </h2>
        {children}
      </div>
    </dialog>
  )
}
export const emptySettings = {
  upstreamBaseUrl: '',
  llmBaseUrl: '',
  llmApiKey: '',
  llmModel: '',
  baiduTtsApiKey: '',
  baiduTtsSecretKey: '',
  bytedanceVideoApiKey: '',
  ocrApiKey: '',
}
export type SettingsData = typeof emptySettings
export function Settings({
  t,
  close,
  data,
  save,
}: {
  t: T
  close: () => void
  data: SettingsData
  save: (value: SettingsData) => void
}) {
  const [draft, setDraft] = useState(data)
  const fields: [keyof SettingsData, string, string][] = [
    ['upstreamBaseUrl', t('本地上游地址', 'Local upstream URL'), t('本地桥接服务 URL', 'Local bridge URL')],
    ['llmBaseUrl', t('兼容接口地址', 'Compatible Base URL'), t('兼容接口地址', 'Provider endpoint URL')],
    ['llmApiKey', t('API 密钥', 'API Key'), t('输入 API 密钥', 'Enter API key')],
    ['llmModel', t('模型', 'Model'), t('输入模型名称', 'Enter model name')],
    ['baiduTtsApiKey', t('语音合成 API 密钥', 'Speech API key'), t('输入 API 密钥', 'Enter API key')],
    ['baiduTtsSecretKey', t('语音合成私钥', 'Speech secret key'), t('输入私钥', 'Enter secret key')],
    ['bytedanceVideoApiKey', t('视频 API 密钥', 'Video API key'), t('输入 API 密钥', 'Enter API key')],
    ['ocrApiKey', t('文字识别 API 密钥', 'OCR API key'), t('输入 API 密钥', 'Enter API key')],
  ]
  const field = ([key, label, placeholder]: (typeof fields)[number]) => (
    <label className="field" key={key}>
      {label}
      <input
        name={key}
        type={key.endsWith('Key') ? 'password' : 'text'}
        placeholder={placeholder}
        autoComplete="off"
        value={draft[key]}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
      />
    </label>
  )
  return (
    <Modal t={t} title={t('设置', 'Settings')} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save(draft)
        }}
      >
        <p className="muted">
          {t(
            '仅保存在本次会话中，演示模式无需配置。',
            'Kept in memory for this session only. Demo requires no credentials.',
          )}
        </p>
        {field(fields[0])}
        <h3>{t('兼容对话接口（可选）', 'Compatible chat API (optional)')}</h3>
        {fields.slice(1, 4).map(field)}
        <details>
          <summary>
            {t('其他服务', 'Other services')} <ChevronDown />
          </summary>
          {fields.slice(4).map(field)}
        </details>
        <div className="actions">
          <button className="ghost" type="button" onClick={close}>
            {t('取消', 'Cancel')}
          </button>
          <button className="primary">
            <Check />
            {t('保存设置', 'Save settings')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
export function Switch({ label, on, change }: { label: string; on: boolean; change: () => void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={change}>
      {label}
      <i />
    </button>
  )
}
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  set,
  unit = '',
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  set: (n: number) => void
  unit?: string
}) {
  return (
    <label className="slider">
      <span>
        {label}
        <span className="readout">
          {step === 0.01 ? value.toFixed(2) : value}
          {unit}
        </span>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
        style={{ backgroundSize: `${((value - min) * 100) / (max - min)}% 100%` }}
      />
    </label>
  )
}
export function NumberField({
  value,
  set,
  min,
  max,
  label,
  unit,
}: {
  value: number
  set: (n: number) => void
  min: number
  max: number
  label: string
  unit: string
}) {
  const [edit, setEdit] = useState<string | null>(null)
  return (
    <label className="number">
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        value={edit ?? value}
        onChange={(e) => setEdit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={() => {
          if (edit) set(clamp(Math.round(+edit), min, max))
          setEdit(null)
        }}
      />
      {unit}
    </label>
  )
}
export function AudioInput({
  t,
  name,
  load,
  upload,
  disabled,
}: {
  t: T
  name: string
  load: (n: string) => void
  upload: (files: FileList) => void
  disabled: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const labels = [
    t('原声吉他指弹', 'Acoustic fingerstyle'),
    t('电吉他独奏', 'Electric guitar solo'),
    t('钢琴和弦', 'Piano chords'),
  ]
  return (
    <section className="panel audio-input">
      <h2>
        <AudioLines />
        {t('音频输入', 'Audio input')}
      </h2>
      <input
        hidden
        type="file"
        multiple
        accept=".wav,.flac,.mp3,.ogg"
        ref={input}
        onChange={(e) => {
          if (e.target.files) upload(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        className={'drop ' + (drag ? 'drag' : '')}
        disabled={disabled}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          if (!disabled) upload(e.dataTransfer.files)
        }}
      >
        <CloudUpload />
        <span>
          {t('拖放音频到此处，或', 'Drop audio here or ')}
          <b>{t('点击上传', 'browse')}</b>
        </span>
        <small>MP3 · WAV · FLAC · OGG</small>
      </button>
      <h4>{t('示例音轨', 'Sample tracks')}</h4>
      <div className="samples">
        {samples.map((n, i) => {
          const Icon = [Guitar, Zap, Piano][i]
          return (
            <button key={n} disabled={disabled} aria-pressed={n === name} onClick={() => load(n)}>
              <Icon />
              {labels[i]}
              <span className="ml-auto">
                {n === name ? <AudioLines className="inline mr-2" /> : null}
                {['00:32', '00:24', '00:40'][i]}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
export function Parameters({
  t,
  params: p,
  set,
  run,
  busy,
  live,
  reset,
}: {
  t: T
  params: Params
  set: (p: Params) => void
  run: () => void
  busy: boolean
  live: boolean
  reset: () => void
}) {
  const [advanced, more] = useState(false)
  const toggle = (key: keyof Params, label: string) => (
    <Switch label={label} on={!!p[key]} change={() => set({ ...p, [key]: !p[key] })} />
  )
  return (
    <section className="panel parameters">
      <h2>
        <SlidersHorizontal />
        {t('扒谱参数', 'Transcription')}
        <button className="icon ml-auto" title={t('重置参数', 'Reset parameters')} onClick={reset}>
          <RotateCcw />
        </button>
      </h2>
      <Slider
        label={t('起音阈值', 'Onset threshold')}
        min={0.1}
        max={0.95}
        value={p.onsetThreshold}
        step={0.01}
        set={(n) => set({ ...p, onsetThreshold: n })}
      />
      <Slider
        label={t('帧阈值', 'Frame threshold')}
        min={0.1}
        max={0.95}
        value={p.frameThreshold}
        step={0.01}
        set={(n) => set({ ...p, frameThreshold: n })}
      />
      <Slider
        label={t('最短音符时长', 'Minimum note length')}
        min={30}
        max={500}
        step={0.1}
        unit=" ms"
        value={p.minimumNoteLengthMs}
        set={(n) => set({ ...p, minimumNoteLengthMs: n })}
      />
      <div className="frequency">
        {t('频率范围', 'Frequency range')}
        <div className="flex items-center gap-3 mt-2">
          <NumberField
            label={t('最低频率', 'Minimum frequency')}
            unit="Hz"
            min={1}
            max={p.maximumFrequencyHz - 1}
            value={p.minimumFrequencyHz}
            set={(n) => set({ ...p, minimumFrequencyHz: n })}
          />
          <span className="muted">—</span>
          <NumberField
            label={t('最高频率', 'Maximum frequency')}
            unit="Hz"
            min={p.minimumFrequencyHz + 1}
            max={22050}
            value={p.maximumFrequencyHz}
            set={(n) => set({ ...p, maximumFrequencyHz: n })}
          />
        </div>
      </div>
      {toggle('multiplePitchBends', t('多音弯音检测', 'Multiple pitch bends'))}
      <button className="advanced" onClick={() => more(true)}>
        <Settings2 />
        {t('高级参数与输出', 'Advanced & output')}
        <ChevronDown className="ml-auto" />
      </button>
      <button className="primary transcribe" disabled={busy} onClick={run}>
        <Sparkles />
        {live
          ? t('配置实时服务', 'Configure live service')
          : busy
            ? t('正在扒谱…', 'Transcribing…')
            : t('开始扒谱', 'Transcribe audio')}
      </button>
      {advanced && (
        <Modal title={t('高级参数与输出', 'Advanced & output')} t={t} close={() => more(false)}>
          <Slider
            label={t('MIDI 速度', 'MIDI tempo')}
            min={40}
            max={240}
            value={p.midiTempo}
            set={(n) => set({ ...p, midiTempo: n })}
            unit=" BPM"
          />
          {toggle('melodiaTrick', t('旋律增强', 'Melodia trick'))}
          {toggle('saveMidi', t('生成 MIDI', 'Save MIDI'))}
          {toggle('saveNoteEvents', t('生成音符 CSV', 'Save note CSV'))}
          {toggle('sonifyMidi', t('合成 MIDI 音频', 'Sonify MIDI'))}
          <div className="actions">
            <button
              className="ghost"
              onClick={() =>
                set({
                  ...p,
                  melodiaTrick: defaults.melodiaTrick,
                  saveMidi: true,
                  saveNoteEvents: true,
                  sonifyMidi: false,
                  midiTempo: 120,
                })
              }
            >
              {t('恢复默认', 'Reset')}
            </button>
            <button className="primary" onClick={() => more(false)}>
              {t('完成', 'Done')}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
export function FileBadge() {
  return (
    <span className="file-icon">
      <FileAudio />
    </span>
  )
}
