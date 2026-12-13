let masterVolume = 1
const outputs = new Set()

export function setVolume(value) {
  if (!Number.isFinite(value)) return
  masterVolume = Math.max(0, Math.min(1, value))
  for (const output of outputs) {
    const now = output.context.currentTime
    const gain = output.gain
    gain.cancelScheduledValues(now)
    if (output.context.state === 'suspended') {
      gain.setValueAtTime(masterVolume, now)
      continue
    }
    gain.setValueAtTime(gain.value, now)
    gain.linearRampToValueAtTime(masterVolume, now + .012)
  }
}

// All synthesis is local. The context is created only on a play gesture.
export function createAudio() {
  let ctx, mix, bed, noise, timer, playing = false
  const voices = new Set()
  const random = (lo, hi) => lo + Math.random() * (hi - lo)

  function source(type, hz) {
    if (type === 'noise') {
      const n = ctx.createBufferSource()
      n.buffer = noise
      n.loop = true
      n.playbackRate.value = random(.89, 1.11)
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = .75
      band.frequency.value = hz
      n.connect(band)
      return [n, band, band.frequency]
    }
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = hz
    return [osc, osc, osc.frequency]
  }

  function route(node, pan, bus) {
    const amp = ctx.createGain()
    const spatial = ctx.createStereoPanner()
    spatial.pan.value = pan
    node.connect(amp).connect(spatial).connect(bus)
    return amp.gain
  }

  function drift(param, rate, depth) {
    const lfo = ctx.createOscillator()
    const amount = ctx.createGain()
    lfo.frequency.value = rate
    amount.gain.value = depth
    lfo.connect(amount).connect(param)
    lfo.start()
  }

  function layer(type, hz, level, pan, rate, depth) {
    const [src, output, pitch] = source(type, hz)
    const gain = route(output, pan, bed)
    gain.value = level
    drift(gain, rate, depth)
    drift(pitch, rate * .39, hz * (type === 'noise' ? .28 : .006))
    src.start()
    return gain
  }
  let motor,radio,wind
  function deck(id){
    if(!ctx||!motor)return
    const t=ctx.currentTime
    motor.setTargetAtTime(id==='engine'?.093:.004,t,.25)
    radio.setTargetAtTime(id==='bridge'?.024:0,t,.24)
    wind.setTargetAtTime(id==='lounge'||id==='bridge'?.17:.033,t,.48)
  }
  function engine(){
    note('noise',720,96,.56,1.5,-.3,.1)
    for(const ratio of [1,2,3]){
      note('triangle',29*ratio,63*ratio,.19/ratio,2.6,0,0,.85)
    }
    note('noise',2900,560,.23,1.3,.56,.83)
  }
  function course(){
    for(const [i,hz] of [329,494,659,988].entries()){
      note('sine',hz,hz,.094,.85,i*.21-.32,i*.115,.018)
    }
  }

  function init() {
    if (!window.AudioContext) return false
    try {
      ctx = new AudioContext()
    } catch { return false }
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = random(-1, 1)

    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -15
    limiter.knee.value = 7
    limiter.ratio.value = 10
    limiter.attack.value = .002
    limiter.release.value = .2
    mix = ctx.createGain()
    mix.gain.value = 0
    bed = ctx.createGain()
    bed.connect(mix)
    const output = ctx.createGain()
    output.gain.value = masterVolume
    outputs.add(output)
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'closed') outputs.delete(output)
    })
    mix.connect(limiter).connect(output).connect(ctx.destination)

    // Offset propeller harmonics, wind through two vents and a wavering coil.
    motor=layer('triangle',61,.004,-.16,6.5,.003)
    radio=layer('noise',1260,0,.38,1.22,0)
    wind=layer('noise',345,.033,.21,.27,.018)
    layer('sine', 49, .048, -.24, 4.3, .013)
    layer('triangle', 98.6, .021, .32, 4.37, .009)
    layer('noise', 162, .31, -.53, .091, .12)
    layer('noise', 488, .083, .59, .064, .056)
    layer('triangle', 293, .007, 0, .42, .005)
    layer('noise', 3250, .008, .19, 7, .005)
    return true
  }

  function note(type, from, to, level, duration, pan = 0, delay = 0, attack = .006) {
    if (!playing) return
    const t = ctx.currentTime + delay
    const [src, output, pitch] = source(type, from)
    const gain = route(output, pan, mix)
    pitch.setValueAtTime(from, t)
    pitch.exponentialRampToValueAtTime(to, t + duration * .7)
    gain.setValueAtTime(0, t)
    gain.linearRampToValueAtTime(level, t + attack)
    gain.exponentialRampToValueAtTime(.0001, t + duration)
    voices.add(src)
    src.onended = () => voices.delete(src)
    src.start(t)
    src.stop(t + duration + .01)
  }

  function weather() {
    const side = random(-.95, .95)
    if (Math.random() < .43) {
      // Distant thunder rolls back from the opposite side of the chamber.
      note('noise', 310, 63, .66, 4.8, side, 0, .24)
      note('noise', 181, 55, .52, 4, -side, .74, .45)
    } else {
      const hz = random(94, 147)
      for (const ratio of [1, 2.46, 3.85]) {
        note('triangle', hz * ratio, hz * ratio * .76, .038 / ratio, 2.1, side, 0, .23)
      }
      note('noise', 820, 210, .12, .64, side, .22, .11)
      note('sine', hz * 3, hz * 2.9, .023, 1.2, side, .69)
    }
    timer = setTimeout(weather, random(4600, 10800))
  }

  function start() {
    if (playing || (!ctx && !init())) return
    // Restarting immediately cuts the previous loss cue.
    if (voices.size) pause()
    clearTimeout(timer)
    nextCrew = 0
    playing = true
    ctx.resume().catch(() => {})
    const t = ctx.currentTime
    bed.gain.cancelScheduledValues(t)
    bed.gain.setTargetAtTime(1, t, .28)
    mix.gain.cancelScheduledValues(t)
    mix.gain.setTargetAtTime(.68, t, .012)
    timer = setTimeout(weather, random(1800, 3500))
  }

  function pause() {
    if (!ctx) return
    clearTimeout(timer)
    playing = false
    const t = ctx.currentTime
    mix.gain.cancelScheduledValues(t)
    mix.gain.setTargetAtTime(0, t, .004)
    for (const src of voices) src.stop(t + .03)
    voices.clear()
    timer = setTimeout(() => ctx.suspend().catch(() => {}), 55)
  }

  function pulse() {
    const hz = random(490, 545)
    note('sine', 189, 47, .32, .44)
    note('triangle', hz, 78, .16, .37)
    note('noise', 4300, 240, .34, .32)
    note('sine', hz * 2, hz * 3, .042, .68, .42, .04)
    note('triangle', hz, 125, .052, .6, -.64, .105)
    note('noise', 1340, 310, .12, .66, .7, .19)
  }

  function hit() {
    note('noise', 1750, 440, .46, .18)
    note('sine', random(720, 880), 420, .11, .19, 0, .015)
  }

  function hurt() {
    for (const delay of [0, .19]) {
      note('sine', 113, 46, .36, .44, 0, delay)
      note('noise', 640, 85, .58, .52, 0, delay)
    }
    note('noise', 1520, 510, .14, 1, -.32, .1, .12)
  }

  function wave() {
    for (const delay of [0, .48]) {
      note('triangle', 145, 147, .14, 1.6, 0, delay, .08)
      note('sine', 220, 219, .09, 1.7, .31, delay, .09)
      note('noise', 650, 180, .26, 1.1, -.23, delay)
    }
  }

  function relay(complete) {
    // A breaker snaps shut, followed by the coil locking into tune.
    note('noise', 3600, 760, .36, .12)
    note('triangle', 209, 67, .22, .28, 0, .04)
    note('noise', 1100, 230, .4, .22, 0, .056)
    note('sine', 280, 294, .13, .85, 0, .09, .028)
    if (!complete) return
    note('sine', 60, 98, .15, 1.75, 0, .13, .18)
    for (const [i, hz] of [440, 587, 880].entries()) {
      const delay = .2 + i * .145
      note('triangle', hz, hz, .095, 1.4, (i - 1) * .42, delay, .02)
      note('sine', hz * 1.008, hz, .06, 1.8, (1 - i) * .42, delay + .04, .09)
    }
  }

  let nextCrew = 0
  function crew(x, z) {
    if (!playing || ctx.currentTime < nextCrew) return
    const distance = Math.hypot(x, z)
    if (!(distance <= 16)) return
    const pan = .93 * x / Math.max(.5, distance)
    const volume = 1 / (1 + distance * distance * .025)
    const duration = random(.85, 1.65)
    const rate = ctx.sampleRate
    const buffer = ctx.createBuffer(1, Math.ceil(duration * rate), rate)
    const samples = buffer.getChannelData(0)
    const pitch = random(65, 103)
    const throat = random(.82, 1.08)

    // Irregular glottal pulses excite three decaying vocal resonances.
    // The jaw opens mid-groan, then pitch collapses into a broken rasp.
    let phase = 0, period = 1, strength = 0
    for (let i = 0; i < samples.length; i++) {
      const u = i / samples.length
      const jaw = Math.sin(Math.PI * u)
      if (phase >= period || !i) {
        phase = 0
        period = random(.91, 1.09) / (pitch * (1 + jaw * .23 - u * .39))
        strength = random(.45, 1)
        if (Math.random() < .2) period *= 1.8
      }
      const angle = Math.PI * 2 * phase * throat
      const low = Math.sin(angle * (315 + 220 * jaw))
      const mid = Math.sin(angle * (960 + 170 * jaw))
      const high = Math.sin(angle * 2350)
      const decay = Math.exp(-phase * 195)
      const voice = low + decay * (mid * .65 + high * (z < 0 ? .09 : .28))
      samples[i] = strength * decay * voice * jaw
      phase += 1 / rate
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    route(src, pan, mix).value = .57 * volume
    voices.add(src)
    src.onended = () => voices.delete(src)
    src.start()
    note('noise', z < 0 ? 860 : 1630, 390, .32 * volume, duration, pan, 0, duration * .32)
    nextCrew = ctx.currentTime + duration + .24
  }

  let foot = .16
  function step(lounge, sprint) {
    if (!playing) return
    foot = -foot
    const weight = random(.87, 1.08) * (sprint ? 1.9 : 1.45)
    const pitch = random(.94, 1.06)
    const toe = sprint ? .043 : .074
    // Heel, rolling sole, then either a carpet scuff or the grating rattling.
    note('sine', 131 * pitch, 55, .094 * weight, .18, foot)
    note('noise', lounge ? 520 : 880, 145, .19 * weight, .155, foot)
    if (lounge) {
      note('noise', 1650 * pitch, 540, .082 * weight, .21, foot, toe, .03)
    } else {
      note('noise', 2370 * pitch, 680, .119 * weight, .105, foot, toe)
      note('triangle', 296 * pitch, 284 * pitch, .037 * weight, .26, foot, toe)
      note('sine', 815 * pitch, 790 * pitch, .019 * weight, .19, -foot, toe + .019)
    }
  }

  function beacon() {
    if (!playing) return
    // Radio squelch opens, a drifting carrier transmits SOS, then cuts out.
    note('noise', 2850, 1070, .22, .39, -.15)
    note('noise', 1640, 840, .092, 2.1, .12, .2, .46)
    let delay = .13
    for (const duration of [.06, .18, .06]) {
      for (let i = 0; i < 3; i++) {
        const hz = 737 - delay * 11
        note('triangle', hz, hz - 6, .107, duration + .055, -.08, delay, .014)
        note('sine', hz * 1.99, hz * 2, .021, duration + .12, .21, delay + .016)
        delay += duration + .06
      }
      delay += .12
    }
    note('noise', 1120, 3200, .135, .12, 0, delay - .13)
    note('triangle', 167, 74, .051, .14, 0, delay - .08)
  }

  function lift(up) {
    // Brake release, cable whine, then a pair of passing joints.
    note('noise', 2400, 460, .34, .32, -.35)
    note('triangle', 171, 59, .12, .35, .32, .06)
    note('sine', up ? 44 : 96, up ? 96 : 44, .21, 2.25, 0, .1, .51)
    note('noise', 170, 560, .43, 2.13, -.18, .19, .74)
    for (const t of [.6, 1.16, 1.72]) {
      note('noise', 810, 126, .29, .32, .28, t)
      note('sine', 124, 56, .15, .3, -.26, t + .04)
    }
  }

  function arrive() {
    note('noise', 830, 105, .48, .36)
    note('sine', 89, 40, .21, .39)
    for (const [index, hz] of [659, 1319, 1939].entries()) {
      note('sine', hz, hz * .999, .085 / (index + 1), 1.54, .12, .04)
    }
  }

  function end() {
    if (!playing) return
    clearTimeout(timer)
    bed.gain.setTargetAtTime(0, ctx.currentTime, .12)
    for (const hz of [73, 110, 147, 220]) {
      note('triangle', hz, hz * .52, .1, 2.5, random(-.6, .6), 0, .2)
    }
    note('noise', 2100, 110, .24, 2.3, 0, 0, .16)
    playing = false
    timer = setTimeout(pause, 2550)
  }

  return {deck, engine, course, start, pause, pulse, hit, hurt, wave, relay, crew, step, beacon, lift, arrive, end}
}
