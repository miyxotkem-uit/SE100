import { useEffect, useState } from 'react'
import { danhGiaTuoiDuLieuPhong } from '../../domain/luat-tuoi-du-lieu-phong.ts'

const ONE_HOUR_MS = 60 * 60 * 1000
const formatLoadedAt = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh',
})

export function getRoomFreshness(rooms, now = Date.now()) {
  if (!rooms.length) return { loadedAt: null, canBook: false }
  let oldest = Infinity
  for (const room of rooms) {
    const time = room.fetched_at ? new Date(room.fetched_at).getTime() : NaN
    if (!Number.isFinite(time) || time > now) return { loadedAt: null, canBook: false }
    oldest = Math.min(oldest, time)
  }
  return {
    loadedAt: oldest,
    canBook: danhGiaTuoiDuLieuPhong(new Date(oldest), new Date(now)).conDungDuoc,
  }
}

export function useRoomFreshness(rooms, holdExpiresAt = null) {
  const [, refresh] = useState(0)
  const now = Date.now()
  const freshness = getRoomFreshness(rooms, now)
  const holdActive = holdExpiresAt !== null && holdExpiresAt > now
  const roomBoundary = freshness.canBook ? freshness.loadedAt + ONE_HOUR_MS + 1 : Infinity
  const boundary = Math.min(roomBoundary, holdActive ? holdExpiresAt : Infinity)
  useEffect(() => {
    if (!Number.isFinite(boundary)) return
    const timer = window.setTimeout(() => refresh((value) => value + 1), Math.max(0, boundary - Date.now()))
    return () => window.clearTimeout(timer)
  }, [boundary])
  return { ...freshness, holdActive }
}

export default function RoomReplicaNotice({ loadedAt, canBook }) {
  if (loadedAt === null) return <p className="search-error" role="alert">Không tải được dữ liệu phòng. Vui lòng tải lại danh sách phòng.</p>
  return <p className={canBook ? 'form-hint' : 'search-error'} role={canBook ? 'status' : 'alert'}>
    Đang dùng bản sao dữ liệu phòng. Tải lần cuối: <time dateTime={new Date(loadedAt).toISOString()}>{formatLoadedAt.format(loadedAt)} (giờ Việt Nam)</time>.
    {!canBook && ' Dữ liệu phòng đã cũ hơn 1 giờ. Bạn vẫn có thể xem phòng, nhưng chưa thể xác nhận đơn mới.'}
  </p>
}
