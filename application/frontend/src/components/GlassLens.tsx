import { useEffect, useRef } from 'react'

// A displacement map samples closer to the centre of the glass, with
// stronger refraction at the rounded ends. Rebuild only when the bar resizes.
function lensMap(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const map = ctx.createImageData(width, height)
  const radius = height / 2
  for (let y = 0; y < height; y++) {
    const dy = y + 0.5 - radius
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - width / 2
      const end = Math.sign(dx) * Math.max(0, Math.abs(dx) - width / 2 + radius)
      const edge = Math.min(1, Math.hypot(end, dy) / radius) ** 6
      const i = (y * width + x) * 4
      // Red and green encode horizontal and vertical offsets, neutral at 50%.
      map.data[i] = 128 - 255 * ((dx / width) * 0.48 + (end / height) * edge * 0.38)
      map.data[i + 1] = 128 - 255 * (dy / height) * (0.26 + edge * 0.38)
      map.data[i + 3] = 255
    }
  }
  ctx.putImageData(map, 0, 0)
  return canvas.toDataURL()
}

export function GlassLens() {
  const image = useRef<SVGFEImageElement>(null)
  useEffect(() => {
    const node = image.current!
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const width = Math.round(contentRect.width)
      const height = Math.round(contentRect.height)
      if (width && height) node.setAttribute('href', lensMap(width, height))
    })
    observer.observe(node.ownerSVGElement!)
    return () => observer.disconnect()
  }, [])

  return (
    <svg className="glassLens" aria-hidden="true">
      <defs>
        <filter id="nav-lens" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage ref={image} preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale="64" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  )
}
