// ONLINE (Firebase): iniciar sesión con Google, rankings Mundial / País y copia del perfil en la nube.
//
// Se activa solo si hay configuración (js/online-config.js o window.__FIP_FIREBASE). Sin ella el juego
// funciona igual que siempre y el perfil muestra "Ranking online: pronto".
// El SDK de Firebase se carga recién cuando hace falta (al abrir el ranking o al iniciar sesión):
// no pesa en el arranque ni en la partida.
//
// Datos en Firestore (reglas en tools/firebase/firestore.rules):
//   scores_endless/{uid}  { name, country, avatar, score, pieces, combo, at }   (público, uno por jugador)
//   players/{uid}         { profile, at }                                (privado: solo su dueño)

import { FIREBASE_CONFIG } from './online-config.js';
import { isNative, plugin } from './platform/native.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
const cfg = () => (typeof window !== 'undefined' && window.__FIP_FIREBASE) || FIREBASE_CONFIG;

// Firestore reintenta en silencio si no hay red: a los 10 s se da por fallado (la pantalla ofrece reintentar)
const within = (p, ms = 10000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export const onlineAvailable = () => !!(cfg() && cfg().apiKey && cfg().projectId);

let fb = null; // { app, auth, db, A (auth), F (firestore) }
let loading = null;
const listeners = new Set();
let user = null;
let redirectError = null; // error de la vuelta de una redirección (se muestra en el perfil)

// marca propia de "se fue a Google por redirección": al volver hay que arrancar Firebase sí o sí para
// completar el inicio de sesión (antes solo se arrancaba si ya había una sesión guardada y se perdía)
// (fuera de los prefijos del juego: no entra en el respaldo nativo de guardados)
const REDIRECT_KEY = 'fipAuth.redirect';
const SEEN_KEY = 'fipAuth.seen';
function redirectPending() {
  try { return Date.now() - Number(localStorage.getItem(REDIRECT_KEY) || 0) < 10 * 60 * 1000; } catch (_) { return false; }
}
function setRedirectPending(on) {
  try { if (on) localStorage.setItem(REDIRECT_KEY, String(Date.now())); else localStorage.removeItem(REDIRECT_KEY); } catch (_) { /* sin storage */ }
}

/** Error de la última vuelta por redirección (y se olvida). */
export function takeRedirectError() { const e = redirectError; redirectError = null; return e; }

/**
 * Navegadores dentro de otras apps (Instagram, Facebook, TikTok, WebView de Android...): Google no deja
 * iniciar sesión ahí (error 403 disallowed_useragent). Hay que abrir el juego en Chrome o Safari.
 */
export function inAppBrowser(ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '') {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|Bytedance|Snapchat|Twitter|; wv\)/i.test(ua);
}

// import con URL armada en tiempo de ejecución: el empaquetador no intenta incluir el SDK
const load = (name) => import(/* @vite-ignore */ SDK + name);

async function boot() {
  if (fb) return fb;
  if (!onlineAvailable()) throw new Error('sin configuración de Firebase');
  if (!loading) {
    loading = (async () => {
      const [appM, A, F] = await Promise.all([load('firebase-app.js'), load('firebase-auth.js'), load('firebase-firestore.js')]);
      const app = appM.initializeApp(cfg());
      const auth = A.getAuth(app);
      const db = F.getFirestore(app);
      try { await A.setPersistence(auth, A.browserLocalPersistence); } catch (_) { /* navegador sin storage */ }
      // vuelta de un inicio de sesión por redirección (celulares que bloquean ventanas emergentes)
      try { await A.getRedirectResult(auth); } catch (e) { redirectError = e; }
      if (redirectPending()) {
        setRedirectPending(false);
        // volvió de Google pero el navegador no dejó leer la sesión (bloqueo de almacenamiento de terceros)
        if (!auth.currentUser && !redirectError) { redirectError = new Error('redirect sin sesión'); redirectError.code = 'fip/redirect-lost'; }
      } else redirectError = null;
      A.onAuthStateChanged(auth, (u) => {
        user = u ? { uid: u.uid, name: u.displayName || '', photo: u.photoURL || '' } : null;
        try { if (u) localStorage.setItem(SEEN_KEY, '1'); else localStorage.removeItem(SEEN_KEY); } catch (_) { /* sin storage */ }
        for (const f of listeners) f(user);
      });
      fb = { app, auth, db, A, F };
      return fb;
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/** Arranca Firebase en segundo plano si ya había una sesión (no bloquea nada). */
export function warmup() {
  if (!onlineAvailable()) return;
  let had = false;
  try { had = Object.keys(localStorage).some((k) => k.startsWith('firebase:authUser:')); } catch (_) { /* sin storage */ }
  // también al volver de una redirección (todavía sin sesión guardada) o si la sesión quedó guardada
  // en IndexedDB (persistencia por defecto de Firebase) en vez de localStorage
  try { had = had || !!localStorage.getItem(SEEN_KEY); } catch (_) { /* sin storage */ }
  if (had || redirectPending()) boot().catch(() => {});
}

/** Precarga el SDK (al abrir el perfil): así el botón abre la ventana de Google en el mismo toque. */
export function preload() {
  if (!onlineAvailable() || fb || isNative()) return;
  boot().catch(() => {});
}

export function onUser(fn) { listeners.add(fn); fn(user); return () => listeners.delete(fn); }
export const currentUser = () => user;

/** App Android: el selector de cuentas de Google es nativo (dentro del WebView no hay ventanas emergentes). */
async function signInGoogleNative({ auth, A }) {
  const FA = plugin('FirebaseAuthentication');
  if (!FA) {
    const e = new Error('Inicio de sesión con Google no configurado en esta versión de la app');
    e.code = 'fip/native-auth-unavailable';
    throw e;
  }
  let res;
  try {
    // skipNativeAuth (capacitor.config.ts): Android solo entrega la credencial de Google
    res = await FA.signInWithGoogle();
  } catch (e) {
    // el jugador cerró el selector de cuentas: no es un error
    if (/cancel/i.test(`${e?.code || ''} ${e?.message || ''}`)) return user;
    throw e;
  }
  const idToken = res?.credential?.idToken;
  if (!idToken) return user;
  // la sesión la abre el mismo SDK web que usa el navegador: misma cuenta de Firebase (mismo uid),
  // mismos datos en Firestore; no se crea una cuenta nueva
  await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(idToken));
  return user;
}

export function signInGoogle() {
  // Con el SDK ya cargado (preload al abrir el perfil) la ventana de Google se abre SIN esperar nada:
  // los navegadores de celular (sobre todo Safari) bloquean una ventana que se abre después de una
  // espera, y la alternativa por redirección no funciona en navegadores que bloquean el almacenamiento
  // de terceros (el inicio de sesión "no entra" en el celu).
  if (fb) return signInWith(fb);
  return boot().then(signInWith);
}

async function signInWith({ auth, A }) {
  if (isNative()) return signInGoogleNative({ auth, A });
  const prov = new A.GoogleAuthProvider();
  prov.setCustomParameters({ prompt: 'select_account' });
  try {
    await A.signInWithPopup(auth, prov);
  } catch (e) {
    const code = e?.code || '';
    if (/popup-closed-by-user|cancelled-popup-request/.test(code)) return user;
    // ventana emergente bloqueada o no soportada: por redirección (marcada, para completarla al volver)
    if (/popup-blocked|operation-not-supported|popup-closed-by-browser/.test(code)) {
      setRedirectPending(true);
      await A.signInWithRedirect(auth, prov);
      return user;
    }
    throw e;
  }
  return user;
}

/** Solo para pruebas. */
export const _signInGoogleNative = signInGoogleNative;

export async function signOut() {
  if (!fb) return;
  await fb.A.signOut(fb.auth);
  // app Android: también se olvida la cuenta elegida en el selector nativo
  if (isNative()) { try { await plugin('FirebaseAuthentication')?.signOut(); } catch (_) { /* sin plugin */ } }
}

/**
 * Borra la cuenta online: la fila del ranking, la copia del perfil en la nube y la cuenta de Firebase.
 * El progreso guardado en este dispositivo no se toca. Google Play exige poder hacerlo desde la app.
 * Si Firebase pide un inicio de sesión reciente, se vuelve a elegir la cuenta y se reintenta.
 */
export async function deleteAccount() {
  return deleteAccountWith(await boot(), isNative());
}

async function deleteAccountWith({ auth, db, A, F }, native) {
  const u = auth.currentUser;
  if (!u) return false;
  await within(F.deleteDoc(F.doc(db, 'scores_endless', u.uid)));
  await within(F.deleteDoc(F.doc(db, 'players', u.uid)));
  try {
    await A.deleteUser(u);
  } catch (e) {
    if (e?.code !== 'auth/requires-recent-login') throw e;
    if (native) {
      const res = await plugin('FirebaseAuthentication')?.signInWithGoogle();
      const idToken = res?.credential?.idToken;
      if (!idToken) throw e;
      await A.reauthenticateWithCredential(u, A.GoogleAuthProvider.credential(idToken));
    } else {
      await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
    }
    await A.deleteUser(u);
  }
  if (native) { try { await plugin('FirebaseAuthentication')?.signOut(); } catch (_) { /* sin plugin */ } }
  return true;
}

/** Solo para pruebas. */
export const _deleteAccount = deleteAccountWith;

/** Sube el récord del Infinito (solo si mejora el que ya está en el ranking). */
export async function submitScore({ name, country, avatar = '', score, pieces = 0, combo = 0 }) {
  if (!user || !(score > 0)) return false;
  const { db, F } = await boot();
  const ref = F.doc(db, 'scores_endless', user.uid);
  const prev = await within(F.getDoc(ref));
  const old = prev.exists() ? prev.data() : null;
  const row = { name: cleanName(name), country: country || '', avatar: /^[a-z0-9-]{0,20}$/.test(avatar) ? avatar : '', score: Math.floor(score), pieces: Math.floor(pieces), combo: Math.floor(combo), at: F.serverTimestamp() };
  if (old && old.score >= row.score) {
    // mismo puntaje: igual se actualizan nombre y país si cambiaron
    if (old.name !== row.name || old.country !== row.country || old.avatar !== row.avatar) await F.setDoc(ref, { ...old, name: row.name, country: row.country, avatar: row.avatar, at: F.serverTimestamp() });
    return false;
  }
  await F.setDoc(ref, row);
  return true;
}

/** Top del ranking. country: código ISO ('AR') o null = mundial. */
export async function topScores({ country = null, n = 50 } = {}) {
  const { db, F } = await boot();
  const col = F.collection(db, 'scores_endless');
  const q = country ? F.query(col, F.where('country', '==', country), F.orderBy('score', 'desc'), F.limit(n)) : F.query(col, F.orderBy('score', 'desc'), F.limit(n));
  const snap = await within(F.getDocs(q));
  return snap.docs.map((d, i) => ({ rank: i + 1, uid: d.id, ...d.data(), me: !!user && d.id === user.uid }));
}

/** Puesto de un puntaje (cuántos tienen más + 1). */
export async function rankOf(score, country = null) {
  const { db, F } = await boot();
  const col = F.collection(db, 'scores_endless');
  const q = country ? F.query(col, F.where('country', '==', country), F.where('score', '>', score)) : F.query(col, F.where('score', '>', score));
  const c = await within(F.getCountFromServer(q));
  return c.data().count + 1;
}

/** Copia del perfil en la nube (para no perderlo al cambiar de celular). */
export async function loadCloudProfile() {
  if (!user) return null;
  const { db, F } = await boot();
  const s = await within(F.getDoc(F.doc(db, 'players', user.uid)));
  return s.exists() ? s.data().profile || null : null;
}
export async function saveCloudProfile(profile) {
  if (!user) return;
  const { db, F } = await boot();
  await F.setDoc(F.doc(db, 'players', user.uid), { profile: JSON.parse(JSON.stringify(profile)), at: F.serverTimestamp() });
}

export function cleanName(s) {
  return (String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16)) || 'Jugador';
}
