// ============================================
// 작은 선 그래프 (값 배열 → SVG)
// - <Spark values={[1, 2, 3]} />  오른쪽 끝이 처음보다 높으면 빨강, 낮으면 파랑
// - area: 선 아래를 옅게 채움 / tone: 'up' · 'down' · 'plain' 으로 색을 직접 정함
// - 값이 2개 미만이면 아무것도 그리지 않음
// ============================================
import './Spark.css'

function Spark({ values, width = 96, height = 32, area = false, tone, className = '' }) {

  const list = (values || []).map(Number).filter((v) => Number.isFinite(v))
  if (list.length < 2) return null

  const min = Math.min(...list)
  const max = Math.max(...list)
  const pad = 3
  const y = (v) => (max === min ? height / 2 : pad + (1 - (v - min) / (max - min)) * (height - pad * 2))
  const points = list.map((v, i) => `${((i / (list.length - 1)) * width).toFixed(1)},${y(v).toFixed(1)}`)
  const color = tone || (list[list.length - 1] >= list[0] ? 'up' : 'down')

  return (
    <svg className={`spark spark-${color} ${className}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {area && <path className="spark-area" d={`M${points.join(' L')} L${width},${height} L0,${height}Z`} />}
      <polyline points={points.join(' ')} />
    </svg>
  )
}

export default Spark
