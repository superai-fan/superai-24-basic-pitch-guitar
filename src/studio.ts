export type T = (zh: string, en: string) => string
export type InstrumentTuning = 'guitar_standard' | 'guitar_drop_d' | 'piano_88' | 'bass_4'
export interface TabPitchJobRequest {
  trackName: string
  instrument: InstrumentTuning
  onsetThreshold: number
  frameThreshold: number
  minimumNoteLengthMs: number
  minimumFrequencyHz: number
  maximumFrequencyHz: number
  midiTempo: number
  multiplePitchBends: boolean
  saveMidi: boolean
  saveNoteEvents: boolean
}
export type Params = Omit<TabPitchJobRequest, 'trackName' | 'instrument'> & {
  melodiaTrick: boolean
  sonifyMidi: boolean
}
export const defaults: Params = {
  onsetThreshold: 0.5,
  frameThreshold: 0.3,
  minimumNoteLengthMs: 127.7,
  minimumFrequencyHz: 82,
  maximumFrequencyHz: 1318,
  midiTempo: 120,
  multiplePitchBends: true,
  melodiaTrick: true,
  saveMidi: true,
  sonifyMidi: false,
  saveNoteEvents: true,
}
export const instruments: InstrumentTuning[] = ['guitar_standard', 'guitar_drop_d', 'piano_88', 'bass_4']
export const profiles = (t: T) => [
  t('原声木吉他 · 六弦', 'Acoustic guitar · 6-String'),
  t('电吉他独奏', 'Electric solo') + ' · Drop D',
  t('流行钢琴', 'Pop piano'),
  t('贝斯 · 四弦', 'Bass · 4-String'),
]
export const ranges = [
  [82, 1318],
  [73, 1568],
  [27, 4187],
  [41, 392],
]
export const samples = ['Midnight Bloom.wav', 'Neon Echo.mp3', 'Soft Horizon.flac']
export const stages = (t: T) => [
  t('音频解码', 'Decode audio'),
  t('CQT 频谱提取', 'CQT spectrogram'),
  t('Basic Pitch 模型推理', 'Basic Pitch ONNX inference'),
  t('音符事件解析', 'Note events'),
  t('MIDI / TAB 生成', 'Build MIDI / TAB'),
]
export const timings = [400, 800, 1800, 600, 400]
export const shapes: Record<string, number[]> = {
  C: [-1, 3, 2, 0, 1, 0],
  G: [3, 2, 0, 0, 0, 3],
  Am: [-1, 0, 2, 2, 1, 0],
  F: [1, 3, 3, 2, 1, 1],
  Em: [0, 2, 2, 0, 0, 0],
  D: [-1, -1, 0, 2, 3, 2],
  Dm: [-1, -1, 0, 2, 3, 1],
}
export const progressions = [
  ['C', 'G', 'Am', 'F', 'C', 'Am', 'F', 'G'],
  ['Em', 'G', 'D', 'C', 'Em', 'D', 'C', 'G'],
  ['Am', 'F', 'Dm', 'C', 'F', 'C', 'Dm', 'Am'],
]
export const keys = ['C', 'G', 'Am']
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
export const pad = (x: number) => String(x).padStart(2, '0')
export const clock = (s: number) => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`
const scale = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const pitchName = (p: number) => scale[p % 12] + (Math.floor(p / 12) - 1)
export function transpose(chord: string, capo: number) {
  return scale[(scale.indexOf(chord[0]) + capo + 12) % 12] + chord.slice(1)
}
export interface Note {
  beat: number
  string: number
  fret: number
  pitch: number
  velocity: number
  length: number
  bend: boolean
}
export interface Score {
  name: string
  profile: number
  sample: number
  chords: string[]
  notes: Note[]
  params: Params
}
export function makeScore(name: string, profile: number, params: Params): Score {
  const sample = Math.max(0, samples.indexOf(name))
  const progression = progressions[sample]
  const chords = Array.from({ length: [16, 12, 20][sample] }, (_, i) => progression[i % 8])
  const notes: Note[] = []
  const bass = profile === 3
  const tuning = bass ? [43, 38, 33, 28] : [64, 59, 55, 50, 45, profile === 1 ? 38 : 40]
  const picking = [
    [5, 3, 2, 1, 0, 2, 1, 2],
    [5, 2, 1, 0, 3, 2, 0, 1],
    [5, 3, 1, 2, 0, 1, 2, 1],
    [5, 2, 0, 1, 3, 2, 1, 0],
  ]
  chords.forEach((chord, bar) => {
    const frets = [...shapes[chord]].reverse()
    if (profile === 1 && frets[5] >= 0) frets[5] += 2
    const root = 5 - shapes[chord].findIndex((f) => f >= 0)
    for (let i = 0; i < 8; i++) {
      const voices =
        profile === 2
          ? i % 4 === 0
            ? [root, 2, 1, 0]
            : i % 2
              ? []
              : [2, 0]
          : bass
            ? [i % 4 === 0 ? root : Math.min(root, 2 + (i % 3))]
            : profile === 1
              ? [[2, 1, 0, 1, 2, 3, 2, 1][i]]
              : [Math.min(root, picking[bar % 4][i]), ...(i === 0 && bar % 2 === 0 ? [1] : [])]
      voices.forEach((v) => {
        const string = bass ? v - 2 : v
        const fret = frets[v] + (profile === 1 && (i === 2 || i === 5) ? 2 : 0)
        const pitch = tuning[string] + fret
        const hz = 440 * 2 ** ((pitch - 69) / 12)
        const velocity = i % 4 === 0 ? 104 : 68 + ((i * 19 + bar * 13) % 34)
        const length = profile === 2 ? 0.92 : 0.46 + (i % 2) * 0.24
        if (
          hz + 0.5 < params.minimumFrequencyHz ||
          hz > params.maximumFrequencyHz + 0.5 ||
          velocity / 120 < params.onsetThreshold ||
          velocity / 136 < params.frameThreshold ||
          (length * 60000) / params.midiTempo < params.minimumNoteLengthMs ||
          (!params.melodiaTrick && velocity < 75)
        )
          return
        notes.push({
          beat: bar * 4 + i / 2,
          string,
          fret,
          pitch,
          velocity,
          length,
          bend: params.multiplePitchBends && (i + bar) % 5 === 2,
        })
      })
    }
  })
  return { name, profile, sample, chords, notes, params }
}
