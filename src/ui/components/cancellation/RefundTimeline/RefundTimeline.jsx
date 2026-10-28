import './RefundTimeline.css'

export default function RefundTimeline({
  status = 'account-received',
  refundAmount = 1200000,
  receivedTimestamp = '11:05 · 14/10/2026 (UTC+7)',
}) {
  const money = (val) => new Intl.NumberFormat('vi-VN').format(val) + ' đ'
  const isRefunded = status === 'refunded'

  const steps = [
    {
      id: 1,
      title: 'Đã nhận tài khoản mới',
      desc: `${receivedTimestamp} · Email xác nhận đã gửi`,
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
      title: 'Chuyển khoản hoàn cọc',
      desc: isRefunded
        ? `${money(refundAmount)} · Đã hoàn tất`
        : `${money(refundAmount)} · Thực hiện sau khi xác nhận tài khoản hợp lệ`,
      state: isRefunded ? 'completed' : 'pending',
    },
    {
      id: 4,
      title: 'Email thông báo hoàn tất',
      desc: isRefunded
        ? 'Đã gửi thông báo hoàn tất đến email đặt phòng.'
        : 'Gửi đến email đặt phòng khi khoản hoàn đã được chuyển.',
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

      {!isRefunded && (
        <p className="timeline-footnote">
          Thời gian minh họa: 1–3 ngày làm việc sau khi xác nhận tài khoản hợp lệ, không tính cuối tuần và ngày lễ. Đây là dự kiến, không phải xác nhận đã chuyển tiền.
        </p>
      )}
    </section>
  )
}
