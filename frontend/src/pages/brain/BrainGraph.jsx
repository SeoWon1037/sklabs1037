// ============================================
// 🧠 세컨드 브레인 그래프 (canvas) — 141에서 옵시디언 그래프처럼 다시 그림
// - 주제 태그가 허브(큰 원), 노트가 점. 점은 "가장 구체적인 주제"(노트가 가장 적은 주제) 허브 둘레에 모임
//   (예: 코드 기록은 모두 #spring 이 붙어 있지만 #mock · #couple 처럼 더 좁은 주제 쪽에 놓임 → 한쪽에 몰리지 않음)
// - 색: 주제별 무지개색 (이웃한 무리끼리 이웃한 색), 노트는 자기 주제 색
//   종류는 모양으로: 메모 = 점 · AI 정리 = 큰 점 + 흰 테 · 결과물 = 네모
// - 자리: 점끼리 밀어내고 주제 허브로 당기는 힘을 몇백 번 계산해서 정함 (번호로 정해진 시작점 → 새로고침해도 같은 그림)
// - 선: 평소엔 자기 주제로 가는 선 하나만 흐리게, 노트에 올리면 그 노트의 모든 주제 선 · 출처 선이 진하게
//   허브에 올리면 그 주제 노트만 밝게
// - 마우스를 올리면 제목, 누르면 onSelect(노트 id) / onHub(주제)
// - 움직임 줄이기를 켠 기기에서는 멈춘 그림
// ============================================
import { useEffect, useMemo, useRef } from 'react'

const BG = '#0d1220'
const NONE = '#8b93a8'   // 주제가 없는 노트

// 번호로 정해지는 난수 (같은 노트는 언제나 같은 자리)
function rng(seed) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const hsl = (h, s = 78, l = 62) => `hsl(${Math.round(h)} ${s}% ${l}%)`

function layout(graph) {

  const R = rng(1037)
  const hubList = graph.hubs.map((h) => ({ ...h }))
  const hubById = new Map(hubList.map((h) => [h.id, h]))

  // 노트마다 대표 주제 = 가진 주제 중 노트 수가 가장 적은 것 (가장 구체적인 주제)
  const nodes = graph.nodes.map((n) => {
    const own = n.topics.map((t) => hubById.get(`t:${t}`)).filter(Boolean)
    own.sort((a, b) => a.count - b.count)
    return { ...n, hub: own[0] ?? null, hubs: own }
  })
  const members = new Map(hubList.map((h) => [h.id, 0]))
  for (const n of nodes) if (n.hub) members.set(n.hub.id, members.get(n.hub.id) + 1)

  // 시작 자리: 허브는 해바라기 씨 모양으로 고르게, 노트는 자기 허브 근처
  const GOLD = 2.39996
  hubList.forEach((h, i) => {
    const r = 0.25 + 0.75 * Math.sqrt((i + 0.5) / Math.max(1, hubList.length))
    h.x = Math.cos(i * GOLD) * r
    h.y = Math.sin(i * GOLD) * r
    h.vx = 0
    h.vy = 0
    h.m = members.get(h.id)
  })
  for (const n of nodes) {
    const r = rng(n.id * 7919 + 13)
    const a = r() * 6.283
    const d = 0.05 + r() * 0.12
    n.x = (n.hub ? n.hub.x : (r() - 0.5) * 1.6) + Math.cos(a) * d
    n.y = (n.hub ? n.hub.y : (r() - 0.5) * 1.6) + Math.sin(a) * d
    n.vx = 0
    n.vy = 0
    n.ph = r() * 6.28
  }

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const links = graph.edges.filter((e) => e.type === 'link').map((e) => [byId.get(e.a), byId.get(e.b)]).filter(([a, b]) => a && b)

  // 힘 계산 (점 수백 개 → 한 번에 0.1초 남짓, 처음 한 번만)
  const all = [...hubList, ...nodes]
  const N = all.length
  const ITER = N > 900 ? 120 : 220
  for (let it = 0; it < ITER; it++) {
    const alpha = 1 - it / ITER
    // 서로 밀어내기 (허브끼리는 세게 · 노트와 자기 허브는 서로 밀지 않음 → 노트가 허브를 빙 둘러쌈)
    for (let i = 0; i < N; i++) {
      const a = all[i]
      const aHub = a.m != null
      for (let j = i + 1; j < N; j++) {
        const b = all[j]
        const bHub = b.m != null
        if ((aHub && b.hub === a) || (bHub && a.hub === b)) continue
        let dx = a.x - b.x
        let dy = a.y - b.y
        let d2 = dx * dx + dy * dy
        if (d2 < 1e-6) { dx = (R() - 0.5) * 1e-3; dy = (R() - 0.5) * 1e-3; d2 = 1e-6 }
        if (d2 > 0.36) continue   // 먼 점은 건너뜀
        if (aHub !== bHub && d2 > 0.012) continue   // 남의 허브는 바로 옆에서만 밀어냄 (무리가 바깥으로 쏠리지 않게)
        if (!aHub && !bHub && a.hub !== b.hub && d2 > 0.006) continue   // 다른 무리의 노트도 바로 옆에서만
        const k = aHub && bHub ? (6 + a.m * 0.15) * (6 + b.m * 0.15) : aHub || bHub ? 4 : 1
        const f = (0.00006 * k * alpha) / d2
        a.vx += dx * f
        a.vy += dy * f
        b.vx -= dx * f
        b.vy -= dy * f
      }
    }
    // 노트 → 대표 허브로 당기기 (무리가 클수록 조금 멀리)
    for (const n of nodes) {
      if (!n.hub) continue
      const rest = 0.04 + Math.sqrt(n.hub.m) * 0.012
      const dx = n.hub.x - n.x
      const dy = n.hub.y - n.y
      const d = Math.sqrt(dx * dx + dy * dy) || 1e-3
      const f = (d - rest) * 0.08 * alpha
      n.vx += (dx / d) * f
      n.vy += (dy / d) * f
      n.vx += n.hub.vx * 0.5   // 허브가 움직이면 무리도 같이
      n.vy += n.hub.vy * 0.5
    }
    // 정리 문서 ↔ 출처 메모 (약하게)
    for (const [a, b] of links) {
      const dx = b.x - a.x
      const dy = b.y - a.y
      a.vx += dx * 0.01 * alpha
      a.vy += dy * 0.01 * alpha
      b.vx -= dx * 0.01 * alpha
      b.vy -= dy * 0.01 * alpha
    }
    // 가운데로 (흩어지지 않게) — 허브만 당김, 노트는 자기 허브를 따라감 (무리가 한쪽으로 쏠리지 않게)
    for (const p of all) {
      if (p.m != null || !p.hub) {
        p.vx -= p.x * 0.004
        p.vy -= p.y * 0.004
      }
      p.x += p.vx
      p.y += p.vy
      p.vx *= 0.55
      p.vy *= 0.55
    }
  }

  // 마무리: 무리마다 노트의 가운데를 허브에 맞춤 (계산 중 허브가 움직여 한쪽으로 끌려간 것을 바로잡음)
  for (const h of hubList) {
    const own = nodes.filter((n) => n.hub === h)
    if (own.length < 2) continue
    const mx = own.reduce((s, n) => s + n.x, 0) / own.length - h.x
    const my = own.reduce((s, n) => s + n.y, 0) / own.length - h.y
    for (const n of own) { n.x -= mx; n.y -= my }
  }

  // 화면에 맞게: -1~1 로
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of all) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const sx = (maxX - minX) / 2 || 1
  const sy = (maxY - minY) / 2 || 1
  for (const p of all) {
    p.u = (p.x - cx) / sx
    p.v = (p.y - cy) / sy
  }

  // 무지개색: 허브를 가운데 기준 각도 순서로 세워서 색상환을 고르게 나눔 → 이웃한 무리는 이웃한 색
  const order = [...hubList].sort((a, b) => Math.atan2(a.v, a.u) - Math.atan2(b.v, b.u))
  order.forEach((h, i) => { h.color = hsl((i * 360) / Math.max(1, order.length) + 8) })
  for (const n of nodes) n.color = n.hub ? n.hub.color : NONE

  const hubs = new Map(hubList.map((h) => [h.id, h]))
  return { hubs, nodes: new Map(nodes.map((n) => [n.id, n])), links }

}

function BrainGraph({ graph, selectedId, onSelect, onHub }) {

  const canvas = useRef(null)
  const state = useRef({ hover: null, pulses: [] })
  const L = useMemo(() => (graph ? layout(graph) : null), [graph])   // 자리 계산은 그래프가 바뀔 때만

  useEffect(() => {
    const cv = canvas.current
    if (!cv || !L) return undefined
    const ctx = cv.getContext('2d')
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let W = 0
    let H = 0
    let t = 0
    let frame = 0

    const size = () => {
      const dpr = window.devicePixelRatio || 1
      W = cv.clientWidth
      H = W < 600 ? Math.round(W * 1.1) : Math.max(300, Math.min(560, Math.round(W * 0.66)))   // 휴대폰은 거의 정사각형으로
      cv.style.height = `${H}px`
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const sx = (u) => W / 2 + u * (W / 2 - 44)
    const sy = (v) => H / 2 + v * (H / 2 - 34)
    const drift = (p, k = 1.1) => (still ? [sx(p.u), sy(p.v)] : [sx(p.u) + Math.sin(t * 0.7 + (p.ph ?? 0)) * k, sy(p.v) + Math.cos(t * 0.6 + (p.ph ?? 0)) * k])
    const hubR = (h) => Math.min(18, 5 + Math.sqrt(h.count) * 1.3)

    const draw = () => {
      ctx.fillStyle = BG
      ctx.fillRect(0, 0, W, H)

      const hover = state.current.hover
      const focus = hover?.type === 'node' ? hover.id : selectedId
      const focusHub = hover?.type === 'hub' ? hover.id : null
      const fNode = focus ? L.nodes.get(focus) : null
      const lit = (n) => (focusHub ? n.hubs.some((h) => h.id === focusHub) : true)

      // 선: 노트 → 대표 허브 (흐리게)
      ctx.lineWidth = 0.6
      for (const n of L.nodes.values()) {
        if (!n.hub) continue
        const [x, y] = drift(n)
        ctx.globalAlpha = focusHub ? (lit(n) ? 0.5 : 0.04) : 0.16
        ctx.strokeStyle = n.color
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(sx(n.hub.u), sy(n.hub.v))
        ctx.stroke()
      }

      // 올린 노트: 모든 주제로 가는 선을 진하게
      if (fNode) {
        const [x, y] = drift(fNode)
        ctx.lineWidth = 1.4
        for (const h of fNode.hubs) {
          ctx.globalAlpha = 0.9
          ctx.strokeStyle = h.color
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(sx(h.u), sy(h.v))
          ctx.stroke()
        }
      }

      // 노트끼리 연결 (정리 문서 → 출처 메모)
      ctx.lineWidth = 1.1
      ctx.strokeStyle = '#ffffff'
      for (const [a, b] of L.links) {
        const [ax, ay] = drift(a)
        const [bx, by] = drift(b)
        ctx.globalAlpha = focus === a.id || focus === b.id ? 0.95 : 0.3
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.stroke()
      }

      // 연결선을 따라 흐르는 빛
      if (!still && L.links.length) {
        const ps = state.current.pulses
        if (Math.random() < 0.1 && ps.length < 20) ps.push({ e: L.links[Math.floor(Math.random() * L.links.length)], k: 0 })
        for (let i = ps.length - 1; i >= 0; i--) {
          const q = ps[i]
          q.k += 0.015
          if (q.k >= 1) { ps.splice(i, 1); continue }
          const [ax, ay] = drift(q.e[0])
          const [bx, by] = drift(q.e[1])
          ctx.globalAlpha = 1 - q.k * 0.6
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(bx + (ax - bx) * q.k, by + (ay - by) * q.k, 1.8, 0, 6.283)
          ctx.fill()
        }
      }

      // 노트 (종류는 모양으로)
      for (const n of L.nodes.values()) {
        const [x, y] = drift(n)
        const on = focus === n.id
        ctx.globalAlpha = lit(n) ? 1 : 0.12
        ctx.fillStyle = n.color
        if (n.kind === 'OUTPUT') {
          const s = on ? 9 : 6.4
          ctx.fillRect(x - s / 2, y - s / 2, s, s)
        } else {
          const r = n.kind === 'WIKI' ? (on ? 7 : 5) : (on ? 5 : 3)
          ctx.beginPath()
          ctx.arc(x, y, r, 0, 6.283)
          ctx.fill()
          if (n.kind === 'WIKI') {
            ctx.lineWidth = 1.5
            ctx.strokeStyle = '#ffffff'
            ctx.stroke()
          }
        }
        if (n.id === selectedId) {
          ctx.globalAlpha = 1
          ctx.lineWidth = 2
          ctx.strokeStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(x, y, 9, 0, 6.283)
          ctx.stroke()
        }
      }

      // 허브 + 이름
      ctx.textAlign = 'center'
      for (const h of L.hubs.values()) {
        const x = sx(h.u)
        const y = sy(h.v)
        const r = hubR(h)
        const dim = focusHub && focusHub !== h.id
        ctx.globalAlpha = dim ? 0.35 : 1
        ctx.fillStyle = h.color
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 6.283)
        ctx.fill()
        ctx.lineWidth = focusHub === h.id ? 3 : 1.4
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'
        ctx.stroke()
        ctx.font = '600 12px system-ui, -apple-system, "Malgun Gothic", sans-serif'
        ctx.lineWidth = 3
        ctx.strokeStyle = BG
        ctx.strokeText(`#${h.label}`, x, y + r + 14)
        ctx.fillStyle = '#eef0f7'
        ctx.fillText(`#${h.label}`, x, y + r + 14)
      }

      // 올린 것의 제목
      if (hover) {
        const label = hover.type === 'hub' ? `#${hover.label} · 노트 ${hover.count}개` : hover.title
        const text = label.length > 32 ? `${label.slice(0, 32)}…` : label
        ctx.font = '13px system-ui, -apple-system, "Malgun Gothic", sans-serif'
        const w = ctx.measureText(text).width + 16
        const x = Math.min(W - w - 6, Math.max(6, hover.x + 12))
        const y = Math.max(6, hover.y - 34)
        ctx.globalAlpha = 0.95
        ctx.fillStyle = '#1b2440'
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(x, y, w, 26, 6)
        else ctx.rect(x, y, w, 26)
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'left'
        ctx.fillText(text, x + 8, y + 17)
      }
      ctx.globalAlpha = 1
    }

    const loop = () => {
      t += 0.016
      draw()
      if (!still) frame = requestAnimationFrame(loop)
    }

    // 마우스 · 손가락 위치에서 가장 가까운 노트 · 허브
    const pick = (ev) => {
      const r = cv.getBoundingClientRect()
      const mx = ev.clientX - r.left
      const my = ev.clientY - r.top
      let best = null
      let bd = 14 * 14
      for (const n of L.nodes.values()) {
        const [x, y] = drift(n)
        const d = (x - mx) ** 2 + (y - my) ** 2
        if (d < bd) { bd = d; best = { type: 'node', id: n.id, title: n.title, x: mx, y: my } }
      }
      for (const h of L.hubs.values()) {
        const d = (sx(h.u) - mx) ** 2 + (sy(h.v) - my) ** 2
        const hr = hubR(h) + 4
        if (d < Math.max(bd, hr * hr)) { bd = d; best = { type: 'hub', id: h.id, label: h.label, count: h.count, x: mx, y: my } }
      }
      return best
    }
    const onMove = (ev) => {
      state.current.hover = pick(ev)
      cv.style.cursor = state.current.hover ? 'pointer' : 'default'
      if (still) draw()
    }
    const onLeave = () => {
      state.current.hover = null
      if (still) draw()
    }
    const onClick = (ev) => {
      const p = pick(ev)
      if (p?.type === 'node') onSelect?.(p.id)
      if (p?.type === 'hub') onHub?.(p.label)
    }

    cv.addEventListener('mousemove', onMove)
    cv.addEventListener('mouseleave', onLeave)
    cv.addEventListener('click', onClick)
    const ro = new ResizeObserver(() => { size(); draw() })
    ro.observe(cv)
    size()
    loop()

    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      cv.removeEventListener('mousemove', onMove)
      cv.removeEventListener('mouseleave', onLeave)
      cv.removeEventListener('click', onClick)
    }
  }, [L, selectedId, onSelect, onHub])

  return <canvas ref={canvas} className="brain-canvas" role="img" aria-label={`내 노트 ${graph?.nodes.length ?? 0}개와 주제 ${graph?.hubs.length ?? 0}개를 이은 그래프`} />
}

export default BrainGraph
