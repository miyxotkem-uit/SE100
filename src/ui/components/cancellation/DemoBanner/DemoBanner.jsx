import './DemoBanner.css'

export default function DemoBanner() {
  return (
    <div className="demo-banner" role="note" aria-label="Lưu ý minh họa">
      <div className="demo-banner-content">
        <span className="demo-banner-tag">BẢN MINH HỌA</span>
        <span className="demo-banner-divider">|</span>
        <span className="demo-banner-text">
          Dữ liệu và điều kiện hoàn cọc là ví dụ, chưa phải chính sách chính thức của Knock.
        </span>
      </div>
    </div>
  )
}
