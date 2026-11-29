import { LuatDanhGiaService } from '../domain/luat-danh-gia.service.ts'

/** Browser use case: early validation only. RPC remains the authoritative write gate. */
export function createReviewOperations(repository) {
  const rules = new LuatDanhGiaService()
  return {
    isConfigured: repository.isConfigured,
    async getContext(input) {
      const context = await repository.getContext(input)
      if (context.booking.status !== 'da_hoan_tac') rules.kiemTraDuocPhepDanhGia(context.booking.status, false)
      return context
    },
    list: (input) => repository.list(input),
    async submit({ bookingCode, token, rating, comment }) {
      const context = await this.getContext({ bookingCode, token })
      rules.kiemTraDuocPhepDanhGia(context.booking.status, Boolean(context.review))
      const valid = rules.kiemTraHopLeYeuCau({ rating, comment })
      return repository.submit({ bookingCode, token, ...valid })
    },
    createInvitation: (input) => repository.createInvitation(input),
  }
}
