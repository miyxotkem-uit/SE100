const { createClient } = require('@supabase/supabase-js')
require('dotenv').config()

const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY

let supabase = null

if (supabaseUrl && supabaseKey && !supabaseUrl.includes('your-project-id')) {
  supabase = createClient(supabaseUrl, supabaseKey)
} else {
  console.warn('[WARN] Chưa cấu hình SUPABASE_URL hoặc SUPABASE_KEY trong .env')
}

module.exports = { supabase }
