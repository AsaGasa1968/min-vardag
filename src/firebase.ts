import { initializeApp } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import type { State } from './types'

// Firebase-projektets webbinställningar. De är inte hemliga; åtkomsten styrs av firestore.rules.

const app = initializeApp({
  apiKey: 'AIzaSyC6MezM7kDqzpJqiKseX-5sdOtaEHJLN_E',
  // Måste vara firebaseapp.com: det är den adressen Google-inloggningen godkänner.
  authDomain: 'min-vardag.firebaseapp.com',
  projectId: 'min-vardag',
  storageBucket: 'min-vardag.firebasestorage.app',
  messagingSenderId: '361782143233',
  appId: '1:361782143233:web:c62aea08a5984f1a311300',
})

export const auth = getAuth(app)
const db = getFirestore(app)
const stateDoc = doc(db, 'familj', 'data')

export function watchUser(cb: (u: User | null) => void) {
  return onAuthStateChanged(auth, cb)
}

export async function login() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
    } else {
      throw e
    }
  }
}

export const logout = () => signOut(auth)

export function watchState(cb: (s: State | null) => void, onError: (e: Error) => void) {
  return onSnapshot(
    stateDoc,
    (snap) => cb(snap.exists() ? (JSON.parse(snap.data().json as string) as State) : null),
    onError,
  )
}

export function saveState(s: State) {
  // Hela planeringen sparas som ett dokument; för en familj är det gott om plats.
  return setDoc(stateDoc, { json: JSON.stringify(s), updatedAt: new Date().toISOString(), by: auth.currentUser?.email ?? '' })
}

const oversatt = httpsCallable<{ texts: string[]; lang: string }, Record<string, string>>(getFunctions(app, 'europe-west1'), 'oversatt')
export async function callTranslate(texts: string[], lang: string) {
  return (await oversatt({ texts, lang })).data
}

const pushFn = httpsCallable<Record<string, unknown>, unknown>(getFunctions(app, 'europe-west1'), 'push')
export async function callPush(data: Record<string, unknown>) {
  return (await pushFn(data)).data
}
