import { createScene } from './scene'
import { setSound, playChime, playWish } from './music'

const $ = (selector) => document.querySelector(selector)
const canvas = $('#scene')
const scene = await createScene(canvas)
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

let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
function updateMotion() {
  scene.motion(motion)
  if (motion) icon($('#motion'), 'Pause animation', 'M9 6v12m6-12v12')
  else icon($('#motion'), 'Play animation', 'M7 5v14l11-7z')
}
updateMotion()
$('#motion').onclick = () => {
  motion = !motion
  updateMotion()
}

$('#help').onclick = () => $('#guide').showModal()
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
  scene.sparkle(x, y)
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
  if (dx) scene.rotate(dx)
  drag.speed = (1000 * dx) / Math.max(8, e.timeStamp - drag.time)
  drag.last = e.clientX
  drag.time = e.timeStamp
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return
  scene.release(drag.moved && e.timeStamp - drag.time < 80 ? drag.speed : 0)
  drag = null
}
canvas.onpointerup = (e) => {
  if (drag?.id === e.pointerId && !drag.moved) twinkle(e.clientX, e.clientY)
}
canvas.onkeydown = (e) => {
  if (e.key === 'ArrowRight') scene.rotate(24)
  if (e.key === 'ArrowLeft') scene.rotate(-24)
  if (e.key === 'Enter' || e.key === ' ') {
    scene.sparkle()
    playChime(4)
  }
}
