import { useEffect, useState } from 'react'
import { reviewApi } from '../review-api.js'
import './RoomReviews.css'

export default function RoomReviews({ roomId, compact = false }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!roomId) return undefined
    const controller = new AbortController()
    setResult(null)
    setError('')
    reviewApi.list({ roomId: String(roomId), pageSize: compact ? 1 : 2, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult(data) })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [roomId, compact, revision])

  if (!roomId) return null
  if (error) return <p className="room-reviews-error" role="alert">Chưa tải được đánh giá. <button type="button" onClick={() => setRevision((value) => value + 1)}>Thử lại</button></p>
  if (!result) return <p className="room-reviews-status" role="status">Đang tải đánh giá…</p>
  const { items, summary } = result
  return <section className={`room-reviews ${compact ? 'room-reviews-compact' : ''}`} aria-label="Đánh giá phòng">
    <strong>{summary.count ? `${Number(summary.average).toFixed(1)} ★ · ${summary.count} đánh giá` : 'Chưa có đánh giá'}</strong>
    {!compact && items.map((review) => <blockquote key={review.id}>
      <span>{review.rating} ★ · {review.name}</span>
      <p>{review.text}</p>
    </blockquote>)}
  </section>
}
