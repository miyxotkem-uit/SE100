import roomNook1 from '../assets/room-nook1.png'
import roomNook2 from '../assets/room-nook2.png'

/**
 * Mock data kho dữ liệu hủy phòng theo mã đặt phòng (Booking Code).
 * Sau này khi có API backend thực tế, chỉ cần thay bằng cuộc gọi:
 *   fetch(`/api/dat-phong/${bookingCode}/huy`)
 */
export const MOCK_CANCELLATIONS = {
  'KN-261024-084': {
    bookingCode: 'KN-261024-084',
    roomCode: 'NK-01',
    roomName: 'Nook 1',
    roomImage: roomNook1,
    guests: '2 người lớn',
    nights: 2,
    checkInDate: '24/10/2026',
    checkInTime: '14:00 · Thứ Bảy',
    checkOutDate: '26/10/2026',
    checkOutTime: '12:00 · Thứ Hai',
    totalStay: 2400000,
    depositPaid: 1200000,
    deduction: 0,
    refundAmount: 1200000,
    cancelTime: '10:32 · 14/10/2026 (UTC+7)',
    cancelStatus: 'Đã hủy · Không thể khôi phục',
    maskedEmail: 'm•••@gmail.com',
    initialStatus: 'update-account',
    policyRule: 'Áp dụng ví dụ: hủy trước 14:00 · 17/10/2026, hoàn 100% cọc.',
    accountInfo: {
      bank: 'ACB · Ngân hàng Á Châu',
      maskedAccountNumber: '•••• 7890',
      accountHolder: 'NGUYEN MINH AN',
      receivedAt: '11:05 · 14/10/2026 (UTC+7)',
      previousAccountNote: 'Thông tin minh họa · Tài khoản mới thay thế Vietcombank · •••• 4826.',
    },
    refundDetails: {
      account: 'Vietcombank · •••• 4826',
      note: 'Hoàn về tài khoản đã chuyển cọc · Thông tin minh họa.',
      estimatedDate: '15–19/10/2026',
      completedAt: '09:15 · 16/10/2026 (UTC+7)',
      transactionCode: 'RF-261016-0084',
    },
  },
  'DEMO-KNOCK-2410': {
    bookingCode: 'DEMO-KNOCK-2410',
    roomCode: 'NK-02',
    roomName: 'Nook 2',
    roomImage: roomNook2,
    guests: '2 người lớn',
    nights: 2,
    checkInDate: '25/10/2026',
    checkInTime: '14:00 · Chủ Nhật',
    checkOutDate: '27/10/2026',
    checkOutTime: '12:00 · Thứ Ba',
    totalStay: 2800000,
    depositPaid: 1400000,
    deduction: 0,
    refundAmount: 1400000,
    cancelTime: '08:45 · 15/10/2026 (UTC+7)',
    cancelStatus: 'Đã hủy · Không thể khôi phục',
    maskedEmail: 'm•••@gmail.com',
    initialStatus: 'account-received',
    policyRule: 'Áp dụng ví dụ: hủy trước 14:00 · 17/10/2026, hoàn 100% cọc.',
    accountInfo: {
      bank: 'Vietcombank · Ngân hàng Ngoại thương',
      maskedAccountNumber: '•••• 4826',
      accountHolder: 'NGUYEN MINH AN',
      receivedAt: '09:00 · 15/10/2026 (UTC+7)',
      previousAccountNote: 'Thông tin minh họa · Tài khoản nhận hoàn ban đầu.',
    },
    refundDetails: {
      account: 'Vietcombank · •••• 4826',
      note: 'Hoàn về tài khoản đã chuyển cọc · Thông tin minh họa.',
      estimatedDate: '16–20/10/2026',
      completedAt: '09:15 · 16/10/2026 (UTC+7)',
      transactionCode: 'RF-261016-0084',
    },
  },
}

export function getCancellationData(code = 'KN-261024-084') {
  return MOCK_CANCELLATIONS[code] || MOCK_CANCELLATIONS['KN-261024-084']
}
