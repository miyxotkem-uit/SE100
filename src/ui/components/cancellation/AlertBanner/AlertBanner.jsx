import './AlertBanner.css'

const ALERT_CONFIG = {
  'confirm-cancel': {
    title: 'Đặt phòng chưa được hủy.',
    description: 'Xem lại khoản cọc dự kiến được hoàn và xác nhận hủy trước khi cập nhật tài khoản nhận tiền.',
  },
  'confirm-cancellation': {
    title: 'Đặt phòng chưa được hủy.',
    description: 'Xem lại khoản cọc dự kiến được hoàn và xác nhận hủy trước khi cập nhật tài khoản nhận tiền.',
  },
  'update-account': {
    title: 'Khoản hoàn chưa được chuyển tới tài khoản hiện tại.',
    description: 'Vui lòng cung cấp lại tài khoản nhận hoàn. Số tiền hoàn không thay đổi.',
  },
  'account-received': {
    title: 'Đã tiếp nhận thông tin tài khoản nhận hoàn mới.',
    description: 'Khoản hoàn đang được xử lý, chưa chuyển tiền. Bạn không cần gửi lại form.',
  },
  'refunded': {
    title: 'Khoản hoàn cọc đã được chuyển thành công.',
    description: 'Mở lại link chỉ xem trạng thái, không hủy lần nữa.',
  },
}

export default function AlertBanner({ status = 'update-account', isUndo = false }) {
  const content = ALERT_CONFIG[status] || ALERT_CONFIG['update-account']
  const title = isUndo && status === 'refunded' ? 'Khoản hoàn tiền đã được chuyển thành công.' : content.title

  return (
    <div className="alert-banner" role="alert">
      <div className="alert-icon-wrapper" aria-hidden="true">
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="10" r="8" />
          <polyline points="6 10 9 13 14 8" />
        </svg>
      </div>
      <div className="alert-body">
        <strong className="alert-title">{title}</strong>
        <p className="alert-description">{content.description}</p>
      </div>
    </div>
  )
}
