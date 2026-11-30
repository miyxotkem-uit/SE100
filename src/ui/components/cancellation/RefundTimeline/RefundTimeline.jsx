import './RefundTimeline.css'

export default function RefundTimeline({
  status,
  isUndo = false,
  refundAmount,
  receivedTimestamp,
}) {
  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'
  const isRefunded = status === 'refunded'

  const steps = [
    {
      id: 1,
      title: 'Đã nhận tài khoản mới',
      desc: receivedTimestamp || 'Thông tin tài khoản đã được ghi nhận.',
      state: 'completed', // always completed in screen 2 and screen 3
    },
    {
      id: 2,
      title: isRefunded ? 'Đã kiểm tra thông tin tài khoản' : 'Đang kiểm tra thông tin tài khoản',
      desc: 'Knock kiểm tra thông tin trước khi thực hiện khoản hoàn.',
      state: isRefunded ? 'completed' : 'active',
    },
    {
      id: 3,
      title: isUndo ? 'Chuyển khoản hoàn tiền' : 'Chuyển khoản hoàn cọc',
      desc: isRefunded
        ? `${money(refundAmount)} · Đã hoàn tất`
        : `${money(refundAmount)} · Thực hiện sau khi xác nhận tài khoản hợp lệ`,
      state: isRefunded ? 'completed' : 'pending',
    },
  ]

  return (
    <section className="refund-timeline-section" aria-labelledby="timeline-title">
      <h3 id="timeline-title" className="timeline-title">Tiếp theo, Knock sẽ làm gì?</h3>

      <div className="timeline-steps">
        {steps.map((step) => {
          const isDone = step.state === 'completed'
          return (
            <div key={step.id} className={`timeline-item item-${step.state}`}>
              <div className="timeline-marker" aria-hidden="true">
                {isDone ? (
                  <span className="marker-icon marker-checked">✓</span>
                ) : (
                  <span className="marker-icon marker-number">{step.id}</span>
                )}
              </div>
              <div className="timeline-content">
                <strong className="timeline-step-title">{step.title}</strong>
                <p className="timeline-step-desc">{step.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

    </section>
  )
}
