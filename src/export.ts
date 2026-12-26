import { Note, Score, transpose } from './studio'

function midi(score: Score, capo: number) {
  const tempo = Math.round(60000000 / score.params.midiTempo)
  const track = [0, 255, 81, 3, tempo >> 16, (tempo >> 8) & 255, tempo & 255]
  const events = score.notes
    .flatMap((n) => [
      { tick: Math.round(n.beat * 480), command: 144, p: n.pitch + capo, v: n.velocity },
      { tick: Math.round((n.beat + n.length) * 480), command: 128, p: n.pitch + capo, v: 0 },
    ])
    .sort((a, b) => a.tick - b.tick || a.command - b.command)
  let last = 0
  for (const { tick, command, p, v } of events) {
    let delta = tick - last
    const bytes = [delta & 127]
    while ((delta >>= 7) > 0) bytes.unshift(128 | (delta & 127))
    track.push(...bytes, command, p, v)
    last = tick
  }
  track.push(0, 255, 47, 0)
  const len = track.length
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    1,
    224,
    77,
    84,
    114,
    107,
    len >>> 24,
    len >>> 16,
    len >>> 8,
    len,
    ...track,
  ])
}
function tab(score: Score, capo: number) {
  const labels = score.profile === 3 ? 'GDAE' : score.profile === 1 ? 'eBGDAD' : 'eBGDAE'
  const lines = [`Capo: ${capo}`]
  for (let b = 0; b < score.chords.length; b += 4) {
    const bars = score.chords.slice(b, b + 4)
    lines.push('  ' + bars.map((c) => transpose(c, capo).padEnd(25)).join(''))
    for (let s = 0; s < labels.length; s++) {
      lines.push(
        labels[s] +
          '|' +
          bars
            .map(
              (_, i) =>
                Array.from({ length: 8 }, (_, j) => {
                  const note = score.notes.find((n) => n.beat === (b + i) * 4 + j / 2 && n.string === s)
                  return String(note?.fret ?? '-').padEnd(3, '-')
                }).join('') + '|',
            )
            .join(''),
      )
    }
    lines.push('')
  }
  return lines.join('\n')
}
export function playNote(
  ctx: BaseAudioContext,
  n: Note,
  capo: number,
  start: number,
  seconds: number,
  volume: number,
  profile: number,
) {
  const osc = ctx.createOscillator(),
    gain = ctx.createGain()
  osc.type = profile === 1 ? 'sawtooth' : profile === 2 ? 'sine' : 'triangle'
  const frequency = 440 * 2 ** ((n.pitch + capo - 69) / 12)
  osc.frequency.setValueAtTime(frequency, start)
  if (n.bend) osc.frequency.linearRampToValueAtTime(frequency * 1.04, start + seconds * 0.6)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime((volume * n.velocity) / (profile === 1 ? 1100 : 470), start + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  osc.connect(gain).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + seconds)
}
async function wav(score: Score, capo: number) {
  const rate = 22050,
    seconds = 60 / score.params.midiTempo
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * (score.chords.length * 4 + 1) * seconds), rate)
  score.notes.forEach((n) => playNote(ctx, n, capo, n.beat * seconds, n.length * seconds, 1, score.profile))
  const samples = (await ctx.startRendering()).getChannelData(0)
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const fields = [
    36 + samples.length * 2,
    0x45564157,
    0x20746d66,
    16,
    65537,
    rate,
    rate * 2,
    1048578,
    0x61746164,
    samples.length * 2,
  ]
  out.setUint32(0, 0x52494646)
  fields.forEach((value, i) => out.setUint32(4 + i * 4, value, true))
  samples.forEach((x, i) => out.setInt16(44 + i * 2, Math.min(1, Math.max(-1, x)) * 32767, true))
  return out.buffer
}
export async function download(score: Score, capo: number, format: string) {
  const sec = 60 / score.params.midiTempo
  const data =
    format === 'mid'
      ? midi(score, capo)
      : format === 'txt'
        ? tab(score, capo)
        : format === 'wav'
          ? await wav(score, capo)
          : [
              'start_time_s,end_time_s,pitch_midi,velocity,pitch_bend',
              ...score.notes.map((n) =>
                [n.beat * sec, (n.beat + n.length) * sec, n.pitch + capo, n.velocity, n.bend ? 1 : 0].join(
                  ',',
                ),
              ),
            ].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([data], {
      type: format === 'mid' ? 'audio/midi' : format === 'wav' ? 'audio/wav' : 'text/plain;charset=utf-8',
    }),
  )
  link.download = score.name.replace(/\.[^.]+$/, '') + '.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
