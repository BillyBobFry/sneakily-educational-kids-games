import { settings } from './settings'

/** Sound effects are made in code, so there are no audio files to load or license. */
let ctx: AudioContext | null = null
let out: GainNode | null = null

/** Browsers only allow sound after a tap, so call this from one. */
export function unlockAudio() {
  if (!ctx) {
    try {
      ctx = new AudioContext()
      out = ctx.createGain()
      out.gain.value = 0.35
      out.connect(ctx.destination)
    } catch {
      return
    }
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}

interface Tone {
  from: number
  to?: number
  length: number
  type?: OscillatorType
  volume?: number
  delay?: number
}

function tone({ from, to = from, length, type = 'sine', volume = 1, delay = 0 }: Tone) {
  if (!ctx || !out || !settings.data.sound) return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + length)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(out)
  osc.start(t)
  osc.stop(t + length + 0.02)
}

function noise(length: number, cutoff: number, volume: number) {
  if (!ctx || !out || !settings.data.sound) return
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  const gain = ctx.createGain()
  gain.gain.value = volume
  source.connect(filter).connect(gain).connect(out)
  source.start()
}

/** Notes climb as you count up, so a bigger number sounds bigger. */
const scale = [0, 2, 4, 7, 9]
const note = (i: number) => 330 * 2 ** ((scale[i % 5] + 12 * Math.floor(i / 5)) / 12)

export const sfx = {
  join: (i: number) => tone({ from: note(i % 10), to: note(i % 10) * 1.3, length: 0.14, type: 'triangle' }),
  leave: () => tone({ from: 480, to: 170, length: 0.2, type: 'triangle', volume: 0.7 }),
  /** Metal on metal: a few high notes that don't quite agree, and a thump. */
  clang: () => {
    const pitch = 0.9 + Math.random() * 0.25
    for (const [from, volume] of [
      [1480, 0.35],
      [2210, 0.25],
      [3170, 0.16],
    ]) {
      tone({ from: from * pitch, to: from * pitch * 0.97, length: 0.28, type: 'triangle', volume })
    }
    tone({ from: 200, to: 55, length: 0.13, type: 'square', volume: 0.4 })
    noise(0.09, 4200, 0.7)
  },
  arrow: () => tone({ from: 1300, to: 380, length: 0.16, volume: 0.35 }),
  bugle: () => {
    ;[392, 523, 659, 523, 784].forEach((from, i) =>
      tone({ from, length: i === 4 ? 0.45 : 0.13, type: 'sawtooth', volume: 0.28, delay: i * 0.12 }),
    )
  },
  charge: () => tone({ from: 160, to: 420, length: 0.35, type: 'sawtooth', volume: 0.3 }),
  giant: () => {
    ;[0, 4, 7, 12].forEach((s, i) =>
      tone({ from: 262 * 2 ** (s / 12), length: 0.28, type: 'triangle', delay: i * 0.06 }),
    )
  },
  split: () => tone({ from: 700, to: 200, length: 0.25, type: 'sawtooth', volume: 0.3 }),
  pick: () => tone({ from: 520, to: 700, length: 0.07, volume: 0.5 }),
  crash: (big: boolean) => {
    noise(big ? 0.7 : 0.25, big ? 700 : 1400, big ? 1.4 : 0.8)
    if (big) tone({ from: 110, to: 40, length: 0.5, volume: 1 })
  },
  win: () => {
    ;[0, 4, 7, 12, 7, 12, 16].forEach((s, i) =>
      tone({ from: 392 * 2 ** (s / 12), length: 0.3, type: 'triangle', delay: i * 0.11 }),
    )
  },
  raspberry: () => {
    for (let i = 0; i < 9; i++)
      tone({ from: 130 - i * 5, to: 80, length: 0.05, type: 'sawtooth', volume: 0.5, delay: i * 0.055 })
  },
  star: (i: number) => tone({ from: 660 * 1.26 ** i, length: 0.4, type: 'triangle' }),
}

let lang = 'en-GB'
export function setVoiceLanguage(id: string) {
  lang = id
}

export function hush() {
  window.speechSynthesis?.cancel()
}

/** Text-to-speech is fine for numbers and phrases. Phonics will need real recordings. */
export function speak(text: string) {
  const synth = window.speechSynthesis
  if (!synth || !settings.data.voice || !settings.data.sound) return
  synth.cancel()
  const line = new SpeechSynthesisUtterance(text)
  line.lang = lang
  const voices = synth.getVoices()
  const match = (v: SpeechSynthesisVoice, l: string) => v.lang.replace('_', '-').startsWith(l)
  line.voice = voices.find((v) => match(v, lang)) ?? voices.find((v) => match(v, lang.slice(0, 2))) ?? null
  line.rate = 1.05
  line.pitch = 1.15
  synth.speak(line)
}
