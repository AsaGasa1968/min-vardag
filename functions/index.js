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
