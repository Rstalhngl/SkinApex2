"use client"

import { useEffect, useRef, useState } from "react"
import { isWinterSeason } from "@/lib/winter"

type Flake = {
  x: number
  y: number
  r: number
  speed: number
  drift: number
  phase: number
  opacity: number
}

function makeFlakes(width: number, height: number): Flake[] {
  const count = Math.min(70, Math.max(22, Math.round(width / 26)))
  return Array.from({ length: count }, () => spawn(width, height, true))
}

function spawn(width: number, height: number, anywhere: boolean): Flake {
  const depth = Math.random()
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -8,
    r: 0.5 + depth * 1.4,
    speed: 0.16 + depth * 0.38,
    drift: 0.08 + Math.random() * 0.22,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.35 + depth * 0.45,
  }
}

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [active, setActive] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    setActive(isWinterSeason() && !reduce)
  }, [])

  useEffect(() => {
    if (!active) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    let frame = 0
    let flakes: Flake[] = []
    let width = 0
    let height = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = makeFlakes(width, height)
    }

    const draw = () => {
      if (document.hidden) {
        frame = window.requestAnimationFrame(draw)
        return
      }
      ctx.clearRect(0, 0, width, height)
      for (const flake of flakes) {
        flake.y += flake.speed
        flake.x += Math.sin(flake.phase + flake.y * 0.01) * flake.drift
        if (flake.y > height + 6) {
          const next = spawn(width, height, false)
          flake.x = next.x
          flake.y = next.y
        }
        if (flake.x > width + 6) flake.x = -6
        if (flake.x < -6) flake.x = width + 6
        ctx.beginPath()
        ctx.fillStyle = `rgba(255,255,255,${flake.opacity})`
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = window.requestAnimationFrame(draw)
    }

    resize()
    frame = window.requestAnimationFrame(draw)
    window.addEventListener("resize", resize)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
    }
  }, [active])

  if (!active) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-snowfall
      className="pointer-events-none fixed inset-0 z-[35]"
    />
  )
}
