export function undoRefundAmounts(booking) {
  if (booking.status !== 'da_hoan_tac') return { payable: 0, paid: 0 }
  const payable = Number(booking.refund_amount) || 0
  const paid = booking.refund_status === 'da_hoan_tien' && String(booking.refund_transaction_code ?? '').trim()
    ? Math.max(0, payable - (Number(booking.refund_deduction) || 0)) : 0
  return { payable, paid }
}
