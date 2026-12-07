// Översätter aktiviteternas namn och steg från svenska.
// Varje text översätts bara en gång; resultatet sparas i Firestore (oversattningar/<språk>).
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')
const { createHash } = require('node:crypto')
const { v2 } = require('@google-cloud/translate')

initializeApp()
const translator = new v2.Translate()

// Samma konton som i firestore.rules.
const FAMILJ = ['asa.helander@gmail.com', 'axel.helander55@gmail.com']
const SPRAK = ['en', 'de', 'es']

const key = (text) => createHash('sha1').update(text).digest('hex')

exports.oversatt = onCall({ region: 'europe-west1', maxInstances: 2, memory: '256MiB' }, async (req) => {
  const token = req.auth && req.auth.token
  if (!token || !token.email_verified || !FAMILJ.includes(token.email)) throw new HttpsError('permission-denied', 'Ingen åtkomst')
  const { texts, lang } = req.data || {}
  if (!SPRAK.includes(lang) || !Array.isArray(texts)) throw new HttpsError('invalid-argument', 'Fel indata')
  const unique = [...new Set(texts.filter((t) => typeof t === 'string' && t.trim() && t.length <= 2000))].slice(0, 200)

  const ref = getFirestore().doc(`oversattningar/${lang}`)
  const cached = (await ref.get()).data() || {}
  const missing = unique.filter((t) => !(key(t) in cached))
  const fresh = {}
  if (missing.length) {
    const [out] = await translator.translate(missing, { from: 'sv', to: lang, format: 'text' })
    const list = Array.isArray(out) ? out : [out]
    missing.forEach((t, i) => { fresh[key(t)] = list[i] })
    await ref.set(fresh, { merge: true })
  }
  const result = {}
  for (const t of unique) result[t] = fresh[key(t)] ?? cached[key(t)] ?? t
  return result
})

// ---------- Larm och påminnelser när appen är stängd (webbpush) ----------
const { onSchedule } = require('firebase-functions/v2/scheduler')
const webpush = require('web-push')

async function vapid() {
  const ref = getFirestore().doc('hemligt/vapid')
  const snap = await ref.get()
  if (snap.exists) return snap.data()
  const keys = webpush.generateVAPIDKeys()
  await ref.set(keys)
  return keys
}

function kollaFamilj(req) {
  const token = req.auth && req.auth.token
  if (!token || !token.email_verified || !FAMILJ.includes(token.email)) throw new HttpsError('permission-denied', 'Ingen åtkomst')
  return token.email
}

// op: 'nyckel' | 'prenumerera' | 'avprenumerera' | 'synka'
exports.push = onCall({ region: 'europe-west1', maxInstances: 2, memory: '256MiB' }, async (req) => {
  const email = kollaFamilj(req)
  const db = getFirestore()
  const { op } = req.data || {}
  if (op === 'nyckel') return { publicKey: (await vapid()).publicKey }
  if (op === 'prenumerera' || op === 'avprenumerera') {
    const sub = req.data.sub
    if (!sub || typeof sub.endpoint !== 'string') throw new HttpsError('invalid-argument', 'Fel indata')
    const ref = db.doc(`push/${key(sub.endpoint)}`)
    if (op === 'avprenumerera') await ref.delete()
    else await ref.set({ sub, email, updatedAt: Date.now() })
    return { ok: true }
  }
  if (op === 'synka') {
    // Hela listan med kommande larm ersätter den gamla.
    const list = Array.isArray(req.data.larm) ? req.data.larm.slice(0, 300) : []
    const col = db.collection('larm')
    const old = await col.get()
    const want = new Map()
    for (const l of list) {
      if (typeof l.id !== 'string' || typeof l.at !== 'number' || l.at < Date.now() - 60_000) continue
      want.set(key(l.id), { at: l.at, title: String(l.title || '').slice(0, 200), body: String(l.body || '').slice(0, 500), url: String(l.url || '/').slice(0, 300), alarm: !!l.alarm, tag: l.id })
    }
    const batch = db.batch()
    for (const d of old.docs) if (!want.has(d.id)) batch.delete(d.ref)
    for (const [id, v] of want) batch.set(col.doc(id), v)
    await batch.commit()
    return { ok: true, count: want.size }
  }
  throw new HttpsError('invalid-argument', 'Okänd åtgärd')
})

exports.skickaLarm = onSchedule({ schedule: 'every 1 minutes', region: 'europe-west1', memory: '256MiB', maxInstances: 1 }, async () => {
  const db = getFirestore()
  const due = await db.collection('larm').where('at', '<=', Date.now() + 15_000).get()
  if (due.empty) return
  const keys = await vapid()
  webpush.setVapidDetails('https://min-vardag.web.app', keys.publicKey, keys.privateKey)
  const subs = await db.collection('push').get()
  for (const d of due.docs) {
    const l = d.data()
    const payload = JSON.stringify({ title: l.title, body: l.body, url: l.url, alarm: l.alarm, tag: l.tag })
    for (const s of subs.docs) {
      try {
        await webpush.sendNotification(s.data().sub, payload, { TTL: 3600, urgency: 'high' })
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await s.ref.delete()
      }
    }
    await d.ref.delete()
  }
})
