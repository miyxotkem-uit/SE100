import { useEffect, useState } from 'react'

export default function ReceiptLink({ path, signUrl }) {
  const [link, setLink] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => { setLink(null); setError('') }, [path])
  if (!path) return null

  async function openReceipt() {
    setLoading(true)
    setError('')
    try {
      const url = await signUrl(path)
      setLink({ path, url })
    } catch (err) {
      setError(err.message || 'Không mở được biên nhận.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button type="button" className="staff-button secondary" disabled={loading} onClick={openReceipt}>
        {loading ? 'Đang tạo liên kết…' : 'Mở / làm mới liên kết biên nhận'}
      </button>
      {link?.path === path && <p><a href={link.url} target="_blank" rel="noreferrer">Xem biên nhận ↗</a></p>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
