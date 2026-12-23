export function distanceFromInput(minutes: number, mode: string, input: string) {
  const text = input.trim().replace(',', '.')
  if (!text) return null
  if (mode === 'pace') {
    if (!/^\d{1,3}:[0-5]\d$/.test(text)) return NaN
    const [min, sec] = text.split(':').map(Number)
    return minutes * 60 / (min * 60 + sec)
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return NaN
  return mode === 'speed' ? Number(text) * minutes / 60 : Number(text)
}

export function cardioText(minutes: number, distance?: number | null) {
  if (!distance) return minutes + ' мин'
  const seconds = Math.round(minutes * 60 / distance)
  const pace = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const speed = (distance * 60 / minutes).toLocaleString('ru-RU', { maximumFractionDigits: 2 })
  return minutes + ' мин · ' + distance.toLocaleString('ru-RU') + ' км · ' + speed + ' км/ч · ' + pace + ' мин/км'
}
