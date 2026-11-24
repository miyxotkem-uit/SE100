// #131 (C8, C9, ADR-0003): pg_cron gọi qua pg_net mỗi 15 phút (migration 20261124_lich_dong_bo_phong.sql).
// Deploy với --no-verify-jwt; tự kiểm khóa riêng để chỉ lịch chạy gọi được, không mở thêm lượt gọi API ngoài.
import { createClient } from 'npm:@supabase/supabase-js@2.49.1'
import { dongBoPhong, taoApiPhongClient, taoBoGioiHan } from './dong-bo.ts'

// Một bộ đếm cho mỗi isolate, như boGioiHanChung của bản Node.
const boGioiHan = taoBoGioiHan()

Deno.serve(async (req) => {
  const khoa = Deno.env.get('DONG_BO_PHONG_SECRET')
  if (!khoa || req.headers.get('x-dong-bo-phong-secret') !== khoa) {
    return Response.json({ error: 'Không có quyền chạy đồng bộ phòng' }, { status: 401 })
  }
  try {
    const ketQua = await dongBoPhong({
      api: taoApiPhongClient({ baseUrl: Deno.env.get('API_PHONG_URL') ?? '', boGioiHan }),
      // SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY do Supabase cấp sẵn cho Edge Function, không nằm trong kho.
      db: createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),
    })
    console.log(JSON.stringify(ketQua))
    return Response.json(ketQua)
  } catch (error) {
    // Lỗi thì bản sao và fetched_at giữ nguyên; trả 500 để net._http_response ghi lượt hỏng.
    console.error((error as Error).message)
    return Response.json({ error: (error as Error).message, code: (error as any).code ?? null }, { status: 500 })
  }
})
