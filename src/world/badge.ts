/** A number on a round shield that floats over bosses and cages. */
export function drawBadge(canvas: HTMLCanvasElement, text: string) {
  const size = (canvas.width = canvas.height = 256)
  const g = canvas.getContext('2d')!
  const disc = (r: number, fill: string | CanvasGradient) => {
    g.beginPath()
    g.arc(size / 2, size / 2, r, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
  }
  const metal = g.createLinearGradient(0, 0, 0, size)
  metal.addColorStop(0, '#ffe58a')
  metal.addColorStop(0.5, '#f2ab1d')
  metal.addColorStop(1, '#a85c08')
  disc(124, '#2a1640')
  disc(116, metal)
  disc(94, '#2a1640')
  const face = g.createRadialGradient(108, 90, 10, 128, 128, 100)
  face.addColorStop(0, '#7a4fd6')
  face.addColorStop(1, '#40248c')
  disc(89, face)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    g.beginPath()
    g.arc(size / 2 + Math.cos(a) * 105, size / 2 + Math.sin(a) * 105, 6, 0, Math.PI * 2)
    g.fillStyle = '#fff3c4'
    g.fill()
  }
  g.font = `800 ${text.length > 2 ? 104 : 136}px "Baloo 2", sans-serif`
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.lineWidth = 16
  g.strokeStyle = '#2a1640'
  g.strokeText(text, size / 2, 178, 170)
  g.fillStyle = '#ffffff'
  g.fillText(text, size / 2, 174, 170)
}
