// Seeded randomness. Everything in the piece draws from here, so every run is identical.

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const rngFor = (name, seed = 2026) => {
  let h = seed
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 2654435761)
  return mulberry32(h)
}

export const range = (r, a, b) => a + (b - a) * r()
export const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length]
