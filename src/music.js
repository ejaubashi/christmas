// A 6/8 lullaby in D. Each bar has four sustained voices followed by
// three celesta notes on pulses 1, 4 and 6. Zero is a rest.
const bars = [
  [38, 57, 61, 66, 78, 81, 76],
  [37, 57, 64, 69, 73, 0, 76],
  [35, 54, 57, 62, 74, 76, 78],
  [42, 57, 61, 64, 73, 69, 0],
  [43, 59, 62, 66, 71, 74, 81],
  [42, 57, 62, 66, 78, 76, 74],
  [40, 55, 59, 62, 71, 67, 69],
  [45, 55, 61, 64, 69, 0, 76],
  [43, 59, 62, 66, 74, 78, 81],
  [45, 57, 61, 64, 83, 81, 76],
  [42, 57, 61, 64, 73, 76, 78],
  [35, 54, 57, 62, 74, 69, 0],
  [40, 55, 59, 62, 71, 74, 78],
  [45, 55, 61, 64, 76, 0, 73],
  [38, 57, 61, 66, 74, 69, 0],
  [38, 57, 59, 66, 76, 0, 0],
]

const pulse = 0.39
const scale = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95]
let player

function createPlayer() {
  const context = new AudioContext()
  const output = context.createGain()
  output.gain.value = 0
  output.connect(context.destination)

  // A stereo hall with a short pre-delay and a progressively softer,
  // darker tail. All instruments share the same impulse response.
  const room = context.createConvolver()
  const impulse = context.createBuffer(2, context.sampleRate * 3, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let reflection = 0
    for (let i = Math.floor(context.sampleRate * 0.025); i < data.length; i++) {
      const t = i / data.length
      reflection += (Math.random() * 2 - 1 - reflection) * (0.65 - 0.6 * t)
      data[i] = reflection * Math.exp(-6 * t)
    }
  }
  room.buffer = impulse
  room.connect(output)

  function tone(note, at, volume, pan, pad = false, ratio = 1) {
    const osc = context.createOscillator()
    const envelope = context.createGain()
    const stereo = context.createStereoPanner()
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12) * ratio
    stereo.pan.value = pan
    const end = at + (pad ? 4.1 : 2.3 / ratio)
    envelope.gain.setValueAtTime(0, at)
    envelope.gain.linearRampToValueAtTime(volume, at + (pad ? 0.8 : 0.008))
    if (pad) envelope.gain.linearRampToValueAtTime(volume * 0.72, at + pulse * 5)
    envelope.gain.exponentialRampToValueAtTime(0.00001, end)
    osc.connect(envelope).connect(stereo)
    stereo.connect(output)
    stereo.connect(room)
    osc.start(at)
    osc.stop(end)
  }

  function bell(note, at, volume, pan) {
    tone(note, at, volume, pan)
    tone(note, at, volume * 0.22, pan, false, 2.005)
    tone(note, at, volume * 0.07, pan, false, 4.15)
  }

  let step = 0
  let next = 0
  let lastChime = -1
  let interval, pause
  let enabled = false

  // Schedule against the audio clock so rendering stalls don't change tempo.
  function schedule() {
    next = Math.max(next, context.currentTime + 0.015)
    while (next < context.currentTime + 0.6) {
      const beat = step % 6
      const bar = bars[Math.floor(step / 6) % bars.length]
      const interlude = step >= bars.length * 6
      if (beat === 0) {
        for (let i = 0; i < 4; i++) {
          tone(bar[i], next + i * 0.06, i ? 0.023 : 0.046, i ? (i - 2) * 0.38 : 0, true)
        }
      }
      if (interlude && beat === 2) bell(bar[3] + 12, next, 0.018, 0.4)
      const note = [bar[4], 0, 0, bar[5], 0, bar[6]][beat]
      if (note && (!interlude || beat === 0)) {
        bell(interlude ? note - 12 : note, next, beat ? 0.038 : 0.055, beat ? 0.24 : -0.2)
      }
      next += pulse
      step = (step + 1) % (bars.length * 12)
    }
  }

  return {
    async toggle(on) {
      enabled = on
      clearTimeout(pause)
      if (!on) {
        clearInterval(interval)
        output.gain.setTargetAtTime(0, context.currentTime, 0.055)
        pause = setTimeout(() => context.suspend(), 480)
        return
      }
      await context.resume()
      if (!enabled) return
      output.gain.setTargetAtTime(1, context.currentTime, 0.08)
      schedule()
      clearInterval(interval)
      interval = setInterval(schedule, 200)
    },
    chime(index) {
      const now = context.currentTime
      if (!enabled || now - lastChime < 0.085) return
      lastChime = now
      const note = scale[Math.abs(Math.trunc(index)) % 7] ?? scale[0]
      bell(note, now, 0.068, Math.random() - 0.5)
    },
    wish() {
      if (!enabled) return
      const now = context.currentTime
      scale.forEach((note, i) => {
        bell(note, now + 0.095 * i, 0.055 - 0.003 * i, 0.13 * i - 0.6)
      })
      bell(86, now + 1.18, 0.035, 0)
    },
  }
}

export async function setSound(enabled) {
  if (enabled && !player) player = createPlayer()
  await player?.toggle(enabled)
}

export function playWish() {
  player?.wish()
}

export function playChime(index = 0) {
  player?.chime(index)
}
