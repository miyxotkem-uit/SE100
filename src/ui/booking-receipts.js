export const RECEIPT_BUCKET = 'booking-receipts'
export const RECEIPT_LINK_SECONDS = 300

export function receiptExtension(file) {
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[file?.type]
  if (!extension || !Number.isFinite(file?.size) || file.size <= 0 || file.size > 10 * 1024 * 1024) {
    throw new RangeError('Biên nhận phải là JPG, PNG hoặc PDF, tối đa 10 MB.')
  }
  return extension
}

export function encodeStoragePath(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

export async function signedReceiptUrl(baseUrl, publicKey, accessToken, path) {
  if (typeof path !== 'string' || !/^[^/]+\/(?:receipt|[0-9a-f-]{36}\.(?:jpg|png|pdf))$/.test(path)
    || path.split('/').includes('..')) throw new Error('Biên nhận cũ cần được đối chiếu và tải lại vào kho riêng tư.')
  const response = await fetch(`${baseUrl}/storage/v1/object/sign/${RECEIPT_BUCKET}/${encodeStoragePath(path)}`, {
    method: 'POST',
    headers: { apikey: publicKey, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: RECEIPT_LINK_SECONDS }),
  })
  if (!response.ok) throw new Error('Không mở được biên nhận. Hãy kiểm tra phiên đăng nhập và quyền đọc tệp.')
  const result = await response.json()
  const signed = result.signedURL || result.signedUrl
  if (!signed) throw new Error('Hệ thống chưa cấp được liên kết biên nhận.')
  return signed.startsWith('http') ? signed : `${baseUrl}/storage/v1${signed}`
}
