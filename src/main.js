import { stops, smooth } from './camera'
import { createScene } from './scene'
import { setSound, playChime, playWish } from './music'

const $ = (selector) => document.querySelector(selector)
const canvas = $('#scene')
const main = $('main')
const views = [...document.querySelectorAll('.stops button')]
const skip = $('#skip')
const make = $('#make')
let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
let current = 0
function onFrame(t, auto, view) {
  current = t
  const full = t === 1
  const state = full ? 'full' : auto ? 'intro' : 'explore'
  if (main.dataset.view !== state) main.dataset.view = state
  if (skip.hidden !== full) skip.hidden = full
  if (make.hidden === full) make.hidden = !full
  main.classList.toggle('at-ornaments', !auto && Math.abs(t - stops[1]) < 0.055)
  const skipLabel = auto ? 'Skip intro' : 'Full tree'
  if (skip.firstElementChild.textContent !== skipLabel) skip.firstElementChild.textContent = skipLabel
  const nearest = stops.reduce((a, b) => (Math.abs(a - t) < Math.abs(b - t) ? a : b))
  views.forEach((button, i) => {
    const selected = String(nearest === stops[i])
    if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected)
  })
  main.style.setProperty('--progress', t * 100 + '%')
  main.style.setProperty('--reveal', smooth(0.89, 0.995, t))
  main.style.setProperty('--lift', view.altitude)
}

// Give the returning globe its destination while the tree renderer loads.
const returning = location.hash === '#tree'
if (returning) {
  main.dataset.view = 'full'
  skip.hidden = true
  make.hidden = false
}
const scene = await createScene($('#model'), onFrame)
if (returning) scene.seek(1, true)
views.forEach(
  (button, i) =>
    (button.onclick = () => {
      scene.seek(stops[i])
      playChime(i * 2)
    }),
)
skip.onclick = () => scene.seek(1, true)
$('#replay').onclick = () => {
  motion = true
  updateMotion()
  scene.replay()
}

let timer
function announce(message, duration = 3400) {
  clearTimeout(timer)
  $('#status').textContent = message
  timer = setTimeout(() => {
    $('#status').textContent = ''
  }, duration)
}

document.querySelectorAll('.choices button').forEach((button, i, buttons) => {
  button.onclick = () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(button === b)))
    scene.palette(i)
    playChime(i * 2)
  }
})
$('#sound').onclick = async function () {
  const enabled = this.getAttribute('aria-pressed') !== 'true'
  try {
    await setSound(enabled)
    this.setAttribute('aria-pressed', String(enabled))
    $('#sound-label').textContent = enabled ? 'Sound on' : 'Sound off'
  } catch {
    announce('Your browser couldn’t start the audio.')
  }
}

function icon(button, title, path) {
  button.setAttribute('aria-label', title)
  button.title = title
  button.querySelector('path').setAttribute('d', path)
}
if (!document.fullscreenEnabled) {
  $('#fullscreen').hidden = true
  $('.rule').hidden = true
} else {
  $('#fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      announce('Fullscreen is unavailable in this window.')
    }
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement)
      icon($('#fullscreen'), 'Exit fullscreen', 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6')
    else icon($('#fullscreen'), 'Enter fullscreen', 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')
  })
}

function updateMotion() {
  scene.motion(motion)
  main.classList.toggle('paused', !motion)
  if (motion) icon($('#motion'), 'Pause animation', 'M9 6v12m6-12v12')
  else icon($('#motion'), 'Play animation', 'M7 5v14l11-7z')
}
updateMotion()
$('#motion').onclick = () => {
  motion = !motion
  updateMotion()
}

$('#help').onclick = () => {
  scene.pauseDialog(true)
  $('#guide').showModal()
}
$('#guide').onclose = () => scene.pauseDialog(false)
$('#make').onclick = () => $('#wish').showModal()
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.querySelectorAll('.close').forEach((button) => (button.onclick = () => dialog.close()))
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close()
  }
})
$('form').onsubmit = (e) => {
  e.preventDefault()
  if (!$('#message').value.trim()) {
    $('#message').value = ''
    $('#message').reportValidity()
    return
  }
  $('#wish').close()
  e.target.reset()
  scene.wish()
  playWish()
  const label = $('#make span')
  label.textContent = 'Wish sent'
  $('#make').disabled = true
  setTimeout(() => {
    label.textContent = 'Make a wish'
    $('#make').disabled = false
  }, 4200)
  announce('Your wish is among the stars.', 4200)
}

function twinkle(x, y) {
  const surprise = scene.sparkle(x, y)
  if (surprise === 'gift') {
    const greetings = [
      'A little joy, just for you.',
      'Wishing you a season of wonder.',
      'May your days be merry and bright.',
    ]
    announce(greetings[Math.min(2, Math.floor((x / innerWidth) * 3))], 2500)
  }
  if (surprise === 'star') {
    playWish()
    if (!motion) announce('You found the Christmas star.')
  }
  playChime(Math.max(0, Math.floor((1 - y / innerHeight) * 10)))
}
let drag
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  scene.grab()
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    last: e.clientX,
    lastY: e.clientY,
    time: e.timeStamp,
    speed: 0,
    moved: false,
  }
}
canvas.onpointermove = (e) => {
  if (!drag && e.pointerType === 'mouse') scene.trail(e.clientX, e.clientY)
  if (drag?.id !== e.pointerId) return
  const dx = e.clientX - drag.last
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true
  const dy = e.clientY - drag.lastY
  if (drag.moved && !drag.axis)
    drag.axis = Math.abs(e.clientX - drag.x) >= Math.abs(e.clientY - drag.y) ? 'x' : 'y'
  if (drag.axis === 'x' && dx) scene.rotate(dx)
  if (drag.axis === 'y' && dy) scene.travel((-dy / innerHeight) * 0.87)
  drag.lastY = e.clientY
  drag.speed = (1000 * dx) / Math.max(8, e.timeStamp - drag.time)
  drag.last = e.clientX
  drag.time = e.timeStamp
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return
  scene.release(drag.axis === 'x' && e.timeStamp - drag.time < 80 ? drag.speed : 0)
  drag = null
}
canvas.onpointerup = (e) => {
  if (drag?.id === e.pointerId && !drag.moved) twinkle(e.clientX, e.clientY)
}
canvas.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || !e.deltaY) return
    e.preventDefault()
    const delta = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1)
    scene.travel(-delta / Math.max(1450, innerHeight * 2.35))
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'ArrowRight') scene.rotate(24)
  else if (e.key === 'ArrowLeft') scene.rotate(-24)
  else if (e.key === 'ArrowUp') scene.seek(stops.find((t) => t > current + 0.01) ?? 1)
  else if (e.key === 'ArrowDown') scene.seek([...stops].reverse().find((t) => t < current - 0.01) ?? 0)
  else if (e.key === 'Escape' || e.key === 'End') scene.seek(1, true)
  else if (e.key === 'Home') scene.seek(0)
  else if (e.target === canvas && (e.key === 'Enter' || e.key === ' ')) {
    scene.sparkle()
    playChime(4)
  } else return
  e.preventDefault()
})
