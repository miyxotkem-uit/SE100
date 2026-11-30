// Preload explicitly with --require for the offline suite, never for a real-DB test.
// All Supabase access below is a memory fixture or fetch mock owned by the tests.
const path = require('node:path')

for (const key of Object.keys(process.env)) {
  if (/^(?:VITE_|SUPABASE_)/.test(key)) delete process.env[key]
}
require('dotenv').config = () => ({ parsed: {} })

// Legacy UI tests expect configuration but replace fetch before making requests.
process.env.VITE_SUPABASE_URL = 'https://audit.invalid'
process.env.VITE_SUPABASE_ANON_KEY = 'audit-public-key'

const denied = () => { throw new Error('TD02_TEST_NETWORK_DISABLED') }
globalThis.fetch = async () => denied()
for (const name of ['node:http', 'node:https']) {
  const api = require(name)
  api.request = denied
  api.get = denied
}
require('node:net').connect = denied
require('node:net').createConnection = denied
require('node:tls').connect = denied

require(path.join(__dirname, 'supabase-memory.cjs'))
