/* Proxy serverless untuk worker bot Spendly.

   Browser di Vercel (HTTPS) tidak boleh memanggil langsung http://IP:port
   karena mixed content. Endpoint ini memanggil bot dari sisi server, lalu
   meneruskan JSON-nya ke frontend dengan origin yang sama. */

const UPSTREAM = (
  process.env.SPENDLY_API_URL ||
  process.env.VITE_SPENDLY_API_URL ||
  ''
).replace(/\/$/, '')
const TIMEOUT_MS = 8000

function sendJson(res, status, payload) {
  res.status(status)
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function callBot(pathname, options = {}) {
  if (!UPSTREAM) {
    throw new Error('SPENDLY_API_URL belum dikonfigurasi di Vercel.')
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(`${UPSTREAM}${pathname}`, {
      ...options,
      signal: controller.signal,
    })
    const text = await response.text()
    let data = {}
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = {}
    }
    return { ok: response.ok, status: response.status, data }
  } finally {
    clearTimeout(timer)
  }
}

export default async function handler(req, res) {
  const action = String(req.query?.action || 'health')

  try {
    if (action === 'health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD')
        return sendJson(res, 405, { ok: false, error: 'Method tidak diizinkan.' })
      }

      const { ok, status, data } = await callBot('/health')
      return sendJson(
        res,
        ok ? 200 : 502,
        ok
          ? data
          : { ...data, error: data?.error || `Worker bot mengembalikan HTTP ${status}.` }
      )
    }

    if (action === 'test') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST')
        return sendJson(res, 405, { ok: false, error: 'Method tidak diizinkan.' })
      }

      const secretHeader = req.headers['x-webhook-secret']
      if (!secretHeader) {
        return sendJson(res, 400, { ok: false, error: 'Webhook secret belum dikirim.' })
      }
      const secret = Array.isArray(secretHeader) ? secretHeader[0] : secretHeader

      let body = {}
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
      } catch {
        body = {}
      }

      const { ok, status, data } = await callBot('/webhook/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': secret,
        },
        body: JSON.stringify({ ...body, source: 'spendly-web' }),
      })

      return sendJson(
        res,
        ok ? 200 : 502,
        ok
          ? data
          : { ...data, ok: false, error: data?.error || `Worker bot mengembalikan HTTP ${status}.` }
      )
    }

    return sendJson(res, 400, { ok: false, error: `Action tidak dikenal: ${action}` })
  } catch (error) {
    const message =
      error?.name === 'AbortError'
        ? 'Worker bot tidak merespons (timeout).'
        : error?.message || 'Gagal menghubungi worker bot.'
    return sendJson(res, 502, { ok: false, error: message })
  }
}
