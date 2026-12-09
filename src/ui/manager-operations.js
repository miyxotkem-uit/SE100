import { LuatQuanLyCore } from '../domain/luat-quan-ly.core.ts'
import { undoRefundAmounts } from '../domain/booking-refund-amounts.js'
import * as repository from './manager-repository.js'

const roomsIn = (booking) => [...new Set([...(booking.room_ids || []), booking.room_id].filter(Boolean).map(String))]
const money = (value, label) => {
  const number = Number(value)
  if (!Number.isSafeInteger(number) || number < 0) throw new RangeError(`${label} không hợp lệ.`)
  return number
}
const totalWithFees = (booking) => money(booking.total_price, 'Tổng tiền')
  + money(booking.early_checkin_fee ?? 0, 'Phụ thu nhận sớm')
  + money(booking.late_checkout_fee ?? 0, 'Phụ thu trả trễ')
  + money(booking.additional_fee ?? 0, 'Phụ thu phát sinh')

// Đơn có dòng trong bảng/CSV doanh thu; no_show chỉ tính tiền thực nhận (#160).
const REVENUE_STATUSES = ['da_dat', 'da_nhan_phong', 'da_tra_phong', 'no_show', 'da_hoan_tac']
export function revenueBookings(bookings, report) {
  const excludedIds = new Set((report?.excludedBookings || []).map((item) => item.id))
  return bookings.filter((booking) => !excludedIds.has(booking.id) && REVENUE_STATUSES.includes(booking.status))
}

// Phải thu / thực thu / còn nợ của một dòng CSV, cùng cách tính với tinhBaoCaoDoanhThu.
export function revenueAmounts(booking) {
  const received = money(booking.deposit_paid ?? 0, 'Tiền cọc') + money(booking.additional_paid ?? 0, 'Tiền thu thêm')
  const due = booking.status === 'no_show' ? received : totalWithFees(booking)
  return { due, received, debt: due - received }
}

const vietnamDate = (date) => new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10)
const nextDate = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)

// Kỳ UI gồm cả hai đầu; core lấp đầy dùng [from, endExclusive).
export function validateReportPeriod(period) {
  const validDay = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && Number.isFinite(Date.parse(`${day}T00:00:00Z`))
    && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day
  if (!period || !validDay(period.from) || !validDay(period.to) || period.from > period.to) {
    throw new RangeError('Kỳ báo cáo không hợp lệ: cần đủ ngày hợp lệ và ngày bắt đầu không sau ngày kết thúc.')
  }
  const endExclusive = nextDate(period.to)
  if (!validDay(endExclusive)) throw new RangeError('Ngày cuối kỳ vượt giới hạn hỗ trợ.')
  return { from: period.from, to: period.to, endExclusive }
}

export function currentReportMonth(now = new Date()) {
  const day = vietnamDate(now)
  const firstOfNextMonth = new Date(`${day.slice(0, 7)}-01T00:00:00Z`)
  firstOfNextMonth.setUTCMonth(firstOfNextMonth.getUTCMonth() + 1)
  return { from: `${day.slice(0, 7)}-01`, to: new Date(firstOfNextMonth.getTime() - 86400000).toISOString().slice(0, 10) }
}

export function bookingsInReportPeriod(bookings, period) {
  if (!period) return bookings
  const { from, endExclusive } = validateReportPeriod(period)
  return bookings.filter((booking) => booking.check_in >= from && booking.check_in < endExclusive)
}

export function createManagerOperations(repo = repository, rules = new LuatQuanLyCore(), now = () => new Date()) {
  function domainBookings(bookings, activeRoomIds = null) {
    return bookings.flatMap((booking) => roomsIn(booking)
      .filter((id) => !activeRoomIds || activeRoomIds.has(id))
      .map((id) => ({
        maPhong: id, ngayNhan: booking.check_in, ngayTra: booking.check_out,
        trangThai: booking.status,
        batDauGiu: booking.created_at ? new Date(booking.created_at) : undefined,
      })))
  }

  async function load() {
    const data = await repo.readManagerData()
    return { ...data, report: summarize(data.rooms, data.bookings) }
  }

  function summarize(rooms, bookings, period = null) {
    const range = period ? validateReportPeriod(period) : null
    const periodBookings = bookingsInReportPeriod(bookings, range)
    const role = 'manager'
    if (!rules.kiemTraQuyenQuanLy(role, 'xem_doanh_thu')) throw new Error('Không có quyền xem báo cáo.')
    const validBookings = []
    const excludedBookings = []
    for (const booking of periodBookings) {
      try {
        const row = {
          trangThai: booking.status,
          total_price: totalWithFees(booking),
          tienCocDaTra: money(booking.deposit_paid ?? 0, 'Tiền cọc'),
          soTienDaThuThem: money(booking.additional_paid ?? 0, 'Tiền thu thêm'),
        }
        rules.tinhBaoCaoDoanhThu([row])
        validBookings.push(row)
      } catch (error) {
        excludedBookings.push({ id: booking.id, code: booking.booking_code || booking.id, reason: error.message })
      }
    }
    const active = rooms.filter((room) => room.is_active !== false)
    const day = vietnamDate(now())
    const occupancyFrom = range?.from ?? day
    const occupancyEnd = range?.endExclusive ?? nextDate(day)
    // Lọc theo giao đêm lưu trú, độc lập với ngày nhận dùng tính doanh thu.
    const occupancyBookings = bookings.filter((booking) => booking.check_out > occupancyFrom && booking.check_in < occupancyEnd)
    const revenue = rules.tinhBaoCaoDoanhThu(validBookings)
    const included = revenueBookings(periodBookings, { excludedBookings })
    const refunds = included.reduce((total, booking) => {
      const { payable, paid } = undoRefundAmounts(booking)
      return { payable: total.payable + payable, paid: total.paid + paid }
    }, { payable: 0, paid: 0 })
    return {
      period: range,
      refunds: { ...refunds, net: revenue.tongDaThu - refunds.paid },
      roomTypes: rules.thongKeHangPhong(rooms),
      revenue, excludedBookings,
      occupancy: rules.tinhTyLeLapDay(domainBookings(occupancyBookings, new Set(active.map((room) => String(room.id)))), active.length, occupancyFrom, occupancyEnd),
    }
  }

  async function transfer(id, approved, received = 0) {
    const booking = await repo.readManagerBooking(id)
    const total = money(booking.total_price, 'Tổng tiền')
    if (money(booking.deposit_paid ?? 0, 'Tiền cọc hiện có') !== 0) {
      throw new RangeError('Đơn đã nhận tiền cọc; không xử lý theo luồng chờ chuyển khoản.')
    }
    const paid = money(received, 'Tiền cọc đã nhận')
    const status = rules.xuLyChuyenKhoan('manager', booking.status, booking.payment_method, booking.receipt_url, paid, total, approved)
    const patch = approved
      ? { status, deposit_paid: paid }
      : { status, cancelled_at: now().toISOString(), cancellation_reason: 'Quản lý từ chối chuyển khoản', refund_amount: 0, refund_deduction: 0, refund_status: 'khong_hoan' }
    return repo.updateManagerBooking(id, booking.status, patch)
  }

  async function issueOverride(phone, reason) {
    const normalizedPhone = String(phone ?? '').replace(/\s+/g, '')
    if (!/^0\d{9,10}$/.test(normalizedPhone)) throw new RangeError('Số điện thoại phải có 10–11 chữ số và bắt đầu bằng 0.')
    const normalizedReason = String(reason ?? '').trim()
    if (!normalizedReason) throw new RangeError('Vui lòng nhập lý do cấp mã duyệt.')
    return repo.issueBookingOverride(normalizedPhone, normalizedReason)
  }

  return { load, summarize, approve: (id, paid) => transfer(id, true, paid), reject: (id) => transfer(id, false, 0), issueOverride }
}

export const managerOperations = createManagerOperations()
