// Pantalla PERFIL (menú > Perfil) y avisos de desafíos cumplidos durante la partida.
// Datos y reglas en profile.js; online (Google + rankings) en online.js.
// La sección y su CSS se inyectan desde acá (no pisa index.html ni style.css, como campaign-ui.js).

import {
  loadProfile, saveProfile, rollDaily, evaluate, migrateFrom, recordSeat, recordRun, recordProject, recordTime,
  campaignContext, accuracy, achState, ACHIEVEMENTS, TIER_NAMES, dailyDef, mergeProfiles, toProfileSnapshot, AVATARS, randomAvatar,
} from './profile.js';
import { WORKSHOPS } from './campaign.js';
import { loadProgress } from './level.js';
import * as online from './online.js';
import { isNative } from './platform/native.js';
import { LANG, locale } from './i18n.js';

const $ = (id) => document.getElementById(id);
const svg = (id, cls = 'ic') => `<svg class="${cls}"${id === 'inf' ? ' viewBox="0 0 30 24"' : ''}><use href="#i-${id}"/></svg>`;
const fmt = (n) => Math.floor(n || 0).toLocaleString(locale());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// build de un solo archivo (dist): las imágenes vienen embebidas en window.__SNAP_IMG
const asset = (path) => (globalThis.__SNAP_IMG && globalThis.__SNAP_IMG[path]) || path;
const avatarSrc = (id) => (AVATARS.includes(id) ? asset(`img/avatars/${id}.webp`) : '');
const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🌐');
// países (ISO 3166-1); el nombre lo da el navegador en castellano
const COUNTRIES = 'AR,UY,CL,PY,BO,BR,PE,EC,CO,VE,MX,ES,US,CA,GT,HN,SV,NI,CR,PA,CU,DO,PR,IT,FR,DE,PT,GB,IE,NL,BE,CH,AT,PL,SE,NO,DK,FI,IS,CZ,SK,HU,RO,BG,GR,HR,SI,RS,BA,ME,MK,AL,UA,BY,RU,LT,LV,EE,MD,GE,AM,AZ,TR,IL,LB,JO,SY,IQ,IR,SA,AE,QA,KW,BH,OM,YE,EG,LY,TN,DZ,MA,NG,GH,CI,SN,CM,KE,ET,TZ,UG,RW,AO,MZ,ZA,ZW,ZM,NA,BW,MG,IN,PK,BD,LK,NP,CN,HK,TW,JP,KR,MN,VN,TH,MY,SG,ID,PH,KH,LA,MM,AU,NZ,FJ,JM,TT,BS,BB,HT,BZ,GY,SR,KZ,UZ,TM,KG,TJ,AF,LU,MT,CY,AD,MC,SM,LI'.split(',');
let names = null;
const countryName = (cc) => {
  try { names = names || new Intl.DisplayNames([LANG], { type: 'region' }); return names.of(cc) || cc; } catch (_) { return cc; }
};
// zona horaria -> país: dice dónde está el equipo; el idioma del navegador muchas veces es en-US
// aunque la persona esté en Argentina (por eso antes salía "Estados Unidos")
const TZ_CC = {
  Argentina: 'AR', Buenos_Aires: 'AR', Cordoba: 'AR', Mendoza: 'AR', Montevideo: 'UY', Santiago: 'CL', Punta_Arenas: 'CL',
  Asuncion: 'PY', La_Paz: 'BO', Sao_Paulo: 'BR', Bahia: 'BR', Fortaleza: 'BR', Recife: 'BR', Manaus: 'BR', Belem: 'BR',
  Lima: 'PE', Guayaquil: 'EC', Bogota: 'CO', Caracas: 'VE', Mexico_City: 'MX', Monterrey: 'MX', Cancun: 'MX', Merida: 'MX',
  Tijuana: 'MX', Chihuahua: 'MX', Hermosillo: 'MX', Mazatlan: 'MX', Guatemala: 'GT', Tegucigalpa: 'HN', El_Salvador: 'SV',
  Managua: 'NI', Costa_Rica: 'CR', Panama: 'PA', Havana: 'CU', Santo_Domingo: 'DO', Puerto_Rico: 'PR', Madrid: 'ES',
  Canary: 'ES', Ceuta: 'ES', Rome: 'IT', Paris: 'FR', Berlin: 'DE', Lisbon: 'PT', London: 'GB', Dublin: 'IE',
};
function countryFromTimeZone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const part of tz.split('/').reverse()) if (TZ_CC[part]) return TZ_CC[part];
  } catch (_) { /* nada */ }
  return '';
}
function guessCountry() {
  const tz = countryFromTimeZone();
  if (tz) return tz;
  try {
    for (const l of navigator.languages || [navigator.language]) { const m = /[-_]([A-Za-z]{2})$/.exec(l || ''); if (m && COUNTRIES.includes(m[1].toUpperCase())) return m[1].toUpperCase(); }
  } catch (_) { /* nada */ }
  return '';
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
}
function untilMidnight() {
  const n = new Date();
  const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n;
  const h = Math.floor(t / 3600000), m = Math.floor((t % 3600000) / 60000);
  return h ? `${h} h ${m} min` : `${m} min`;
}
const ACH_ICON = { box: 'box', star: 'star', spark: 'spark', hand: 'hand', inf: 'inf', layers: 'layers', cup: 'cup', gear: 'gear', check: 'check', redo: 'redo', film: 'film' };
const G_LOGO = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const CSS = `
#profile { justify-content: flex-start; gap: 12px; background: linear-gradient(180deg, rgba(36, 19, 95, .25), rgba(36, 19, 95, .55)); }
#profile .l-head { max-width: 560px; }
#profile .l-head .chip { white-space: nowrap; flex: none; }
/* menú principal: Desafíos y Ranking con el ícono en una medalla de color y un contador arriba */
.tile.hot .ic { box-sizing: content-box; padding: 5px; border-radius: 12px; }
.tile.ch .ic { fill: #fff; background: linear-gradient(180deg, #FFD95C, #FFB21A); box-shadow: 0 2px 0 var(--ui-yellow-d); }
.tile.lb .ic { fill: #fff; background: linear-gradient(180deg, #A07BFF, var(--ui-violet)); box-shadow: 0 2px 0 var(--ui-violet-d); }
.tile .tl-pill { position: absolute; top: -8px; left: 50%; transform: translateX(-50%); white-space: nowrap; font: 700 10px/1 var(--font); letter-spacing: .04em; padding: 3px 7px; border-radius: 7px; color: var(--ui-ink); background: var(--ui-yellow); box-shadow: 0 2px 0 var(--ui-yellow-d); font-variant-numeric: tabular-nums; }
.tile .tl-pill.full { color: #fff; background: var(--ui-green); box-shadow: 0 2px 0 var(--ui-green-d); }
.tile.lb .tl-pill { color: #fff; background: var(--ui-violet); box-shadow: 0 2px 0 var(--ui-violet-d); }
.tile .tl-pill.dot::after { content: ''; position: absolute; top: -3px; right: -4px; width: 8px; height: 8px; border-radius: 50%; background: var(--ui-red); box-shadow: 0 0 0 2px #fff; }
body.menu-show .tile.hot .ic { width: calc(var(--mu) * 5.2); height: calc(var(--mu) * 5.2); padding: calc(var(--mu) * 1.1); border-radius: calc(var(--mu) * 3); }
body.menu-show .tile .tl-pill { top: calc(var(--mu) * -3.2); font-size: calc(var(--mu) * 2.5); padding: calc(var(--mu) * .7) calc(var(--mu) * 1.6); }
#pf-body { width: 100%; max-width: 560px; flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; display: flex; flex-direction: column; gap: 12px; padding: 2px 2px 18px; }
.pf-card { background: #fff; border-radius: 22px; padding: 14px; box-shadow: 0 5px 0 rgba(36, 19, 95, .2), 0 12px 22px rgba(20, 8, 70, .14); color: var(--ui-ink); }
.pf-h { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; color: #fff; font-weight: 700; font-size: 17px; letter-spacing: .03em; padding: 4px 4px 0; text-shadow: 0 2px 0 rgba(36, 19, 95, .25); }
.pf-h small { font-size: 12.5px; font-weight: 600; opacity: .9; letter-spacing: 0; }
.pf-id { display: flex; align-items: center; gap: 12px; }
.pf-ava { flex: none; width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; font: 700 30px var(--font); color: #fff; background: linear-gradient(160deg, #A98BFF, var(--ui-violet-d)); box-shadow: 0 4px 0 rgba(36, 19, 95, .2); overflow: hidden; }
.pf-ava img { width: 100%; height: 100%; object-fit: cover; }
button.pf-ava { pointer-events: auto; position: relative; border: 0; padding: 0; cursor: pointer; overflow: visible; }
button.pf-ava img { border-radius: 20px; }
.pf-ava-ed { position: absolute; right: -5px; bottom: -5px; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: #fff; box-shadow: 0 2px 0 rgba(36, 19, 95, .2); }
.pf-ava-ed svg { width: 14px; height: 14px; fill: var(--ui-violet); }
.pf-lr .av { width: 36px; height: 36px; border-radius: 12px; overflow: hidden; display: grid; place-items: center; font-weight: 700; color: #fff; background: linear-gradient(160deg, #A98BFF, var(--ui-violet-d)); }
.pf-lr .av img { width: 100%; height: 100%; object-fit: cover; }
.pf-pick { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; justify-content: flex-end; background: rgba(21, 12, 56, .45); opacity: 0; pointer-events: none; transition: opacity .2s; }
.pf-pick.show { opacity: 1; pointer-events: auto; }
/* cerrada no se puede tocar: sus fotos tienen pointer-events propio y, invisibles, cambiaban la foto al tocar el perfil */
.pf-pick:not(.show) { visibility: hidden; transition: opacity .2s, visibility 0s .2s; }
.pf-pick:not(.show), .pf-pick:not(.show) * { pointer-events: none !important; }
.pf-pick .sheet { background: #fff; border-radius: 28px 28px 0 0; padding: 16px 16px calc(16px + var(--safe-bottom)); max-height: 78%; display: flex; flex-direction: column; gap: 12px; transform: translateY(30px); transition: transform .3s cubic-bezier(.2, 1.2, .4, 1); width: 100%; max-width: 560px; margin: 0 auto; }
.pf-pick.show .sheet { transform: none; }
@media (orientation: landscape) and (max-height: 520px) { .pf-pick .sheet { max-height: 92%; } }
.pf-pick .hd { display: flex; align-items: center; justify-content: space-between; font-weight: 700; font-size: 20px; color: var(--ui-ink); }
.pf-grid { flex: 1 1 auto; min-height: 0; overflow-y: auto; touch-action: pan-y; display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); grid-auto-rows: max-content; align-content: start; gap: 10px; padding: 4px 2px 6px; }
.pf-opt { pointer-events: auto; position: relative; aspect-ratio: 1; align-self: start; min-height: 0; border: 0; padding: 0; border-radius: 18px; overflow: hidden; cursor: pointer; background: var(--ui-soft); box-shadow: 0 3px 0 rgba(36, 19, 95, .15); display: grid; place-items: center; font: 700 26px var(--font); color: #fff; }
.pf-opt img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pf-opt.letter { background: linear-gradient(160deg, #A98BFF, var(--ui-violet-d)); }
.pf-opt.on { box-shadow: 0 0 0 3px #fff, 0 0 0 6px var(--ui-violet); }
.pf-opt:active { transform: scale(.94); }
.pf-who { flex: 1; min-width: 0; display: grid; gap: 4px; }
.pf-name { pointer-events: auto; display: flex; align-items: center; gap: 6px; border: 0; background: none; padding: 0; font: 700 22px var(--font); color: var(--ui-ink); cursor: pointer; text-align: left; min-width: 0; }
.pf-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pf-name .pen { flex: none; width: 16px; height: 16px; fill: var(--ui-violet); opacity: .8; }
.pf-input { pointer-events: auto; width: 100%; font: 700 20px var(--font); color: var(--ui-ink); border: 2px solid var(--ui-violet); border-radius: 12px; padding: 4px 8px; user-select: text; -webkit-user-select: text; touch-action: auto; outline: none; }
.pf-country { pointer-events: auto; position: relative; display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; font: 600 13.5px var(--font); color: var(--ui-ink-soft); background: var(--ui-soft); border-radius: 10px; padding: 3px 9px; }
.pf-country select { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; font-size: 16px; }
.pf-acct { margin-top: 12px; display: grid; gap: 8px; }
.pf-google { pointer-events: auto; display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 48px; border-radius: 16px; border: 2px solid #E4DEFA; background: #fff; font: 700 16px var(--font); color: var(--ui-ink); cursor: pointer; box-shadow: 0 3px 0 #E4DEFA; }
.pf-google:active { transform: translateY(2px); box-shadow: 0 1px 0 #E4DEFA; }
.pf-google .g { width: 22px; height: 22px; }
.pf-google[disabled] { cursor: default; opacity: .6; transform: none; }
.pf-note { font-size: 12.5px; font-weight: 500; color: var(--ui-ink-soft); text-align: center; line-height: 1.3; }
.pf-signed { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13.5px; font-weight: 600; color: var(--ui-green-d); }
.pf-signed .link { font-size: 13.5px; padding: 4px 6px; }
.pf-del { justify-self: center; font-size: 12.5px; padding: 2px 6px; color: var(--ui-ink-soft); }
.pf-rec { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pf-rec .pf-best { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; background: linear-gradient(150deg, #FFE48A, var(--ui-yellow)); border-radius: 18px; padding: 12px 14px; box-shadow: 0 4px 0 var(--ui-yellow-d); }
.pf-rec .pf-best .ic { width: 40px; height: 40px; fill: var(--ui-ink); }
.pf-rec .pf-best b { display: block; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.pf-rec .pf-best span { font-size: 12.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; opacity: .75; }
.pf-rec .pf-best .rk { margin-left: auto; text-align: right; font-size: 12.5px; font-weight: 700; line-height: 1.3; }
.pf-stat { background: var(--ui-soft); border-radius: 16px; padding: 10px 12px; display: grid; gap: 2px; }
.pf-stat b { font-size: 22px; line-height: 1.05; font-variant-numeric: tabular-nums; }
.pf-stat span { font-size: 12px; font-weight: 600; color: var(--ui-ink-soft); }
.pf-list { display: grid; gap: 0; }
.pf-row { display: flex; align-items: center; gap: 10px; padding: 9px 2px; border-bottom: 1px solid #EEEAFB; font-size: 15px; font-weight: 600; }
.pf-row:last-child { border-bottom: 0; }
.pf-row .ic { width: 20px; height: 20px; fill: var(--ui-violet); }
.pf-row b { margin-left: auto; font-variant-numeric: tabular-nums; }
.pf-ws { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px 10px; padding: 7px 2px; font-size: 14px; font-weight: 600; }
.pf-ws b { font-size: 13px; font-variant-numeric: tabular-nums; color: var(--ui-ink-soft); }
.pf-bar { grid-column: 1 / -1; height: 8px; border-radius: 8px; background: rgba(36, 19, 95, .1); overflow: hidden; }
.pf-bar i { display: block; height: 100%; border-radius: 8px; background: var(--ws-fill, var(--ui-violet)); }
.pf-ch { display: flex; align-items: center; gap: 12px; }
.pf-ch .badge { flex: none; width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; background: var(--ui-soft); }
.pf-ch .badge .ic { width: 24px; height: 24px; fill: var(--ui-violet); }
.pf-ch.done .badge { background: var(--ui-green); box-shadow: 0 3px 0 var(--ui-green-d); }
.pf-ch.done .badge .ic { fill: #fff; }
.pf-ch .tx { flex: 1; min-width: 0; display: grid; gap: 6px; }
.pf-ch .t1 { font-size: 15px; font-weight: 700; line-height: 1.2; }
.pf-ch .t2 { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; color: var(--ui-ink-soft); font-variant-numeric: tabular-nums; }
.pf-ch .t2 .pf-bar { flex: 1; }
.pf-ch.done .pf-bar i { background: var(--ui-green); }
.pf-streak { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: var(--ui-ink-soft); }
.pf-streak b { color: var(--ui-ink); font-size: 18px; }
.pf-streak .ic { width: 22px; height: 22px; fill: var(--ui-orange, #FF8A3D); }
.pf-ach { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #EEEAFB; }
.pf-ach:last-child { border-bottom: 0; }
.pf-ach .badge { flex: none; width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; background: #EDEAF7; }
.pf-ach .badge .ic { width: 24px; height: 24px; fill: #B4AED0; }
.pf-ach.t1 .badge { background: linear-gradient(150deg, #F3C49A, #C9824B); box-shadow: 0 3px 0 #9E5F2F; }
.pf-ach.t2 .badge { background: linear-gradient(150deg, #F2F4FA, #A9B2C6); box-shadow: 0 3px 0 #7D879E; }
.pf-ach.t3 .badge { background: linear-gradient(150deg, #FFE48A, #F2B21C); box-shadow: 0 3px 0 #C58A06; }
.pf-ach:is(.t1, .t2, .t3) .badge .ic { fill: #fff; filter: drop-shadow(0 1px 0 rgba(0, 0, 0, .2)); }
.pf-ach .tx { flex: 1; min-width: 0; display: grid; gap: 5px; }
.pf-ach .t1x { display: flex; align-items: center; gap: 6px; font-size: 15px; font-weight: 700; }
.pf-ach .pips { display: inline-flex; gap: 3px; margin-left: auto; }
.pf-ach .pips i { width: 9px; height: 9px; border-radius: 50%; background: #E2DDF3; }
.pf-ach .pips i.p1 { background: #C9824B; } .pf-ach .pips i.p2 { background: #A9B2C6; } .pf-ach .pips i.p3 { background: #F2B21C; }
.pf-ach .t2x { display: grid; gap: 5px; font-size: 12.5px; font-weight: 600; color: var(--ui-ink-soft); }
.pf-ach .t2x .pf-bar { height: 7px; }
.pf-ach .new { font-size: 10px; font-weight: 700; letter-spacing: .06em; color: #fff; background: var(--ui-red); padding: 1px 6px; border-radius: 6px; }
.pf-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.pf-seg button { pointer-events: auto; border: 0; border-radius: 14px; padding: 10px; font: 700 15px var(--font); background: var(--ui-soft); color: var(--ui-ink); cursor: pointer; }
.pf-seg button.on { background: var(--ui-violet); color: #fff; box-shadow: 0 3px 0 var(--ui-violet-d); }
.pf-lb { display: grid; }
.pf-lr { display: grid; grid-template-columns: 30px 36px 1fr auto; align-items: center; gap: 8px; padding: 9px 4px; border-bottom: 1px solid #EEEAFB; font-size: 15px; font-weight: 600; }
.pf-lr:last-child { border-bottom: 0; }
.pf-lr .n { font-weight: 700; text-align: center; color: var(--ui-ink-soft); font-variant-numeric: tabular-nums; }
.pf-lr .n.m1 { color: #C58A06; } .pf-lr .n.m2 { color: #7D879E; } .pf-lr .n.m3 { color: #9E5F2F; }
.pf-lr .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pf-lr b { font-variant-numeric: tabular-nums; }
.pf-lr.me { background: #F1ECFF; border-radius: 12px; border-bottom-color: transparent; }
.pf-empty { display: grid; justify-items: center; gap: 8px; text-align: center; padding: 10px 6px; }
.pf-empty .ic { width: 40px; height: 40px; fill: var(--ui-violet); }
.pf-empty b { font-size: 18px; }
.pf-empty p { font-size: 13.5px; font-weight: 500; color: var(--ui-ink-soft); line-height: 1.35; }
.pf-soon { display: inline-block; font-size: 10.5px; font-weight: 700; letter-spacing: .08em; background: var(--ui-ink); color: #fff; padding: 2px 8px; border-radius: 7px; }
#pf-toast { position: fixed; left: 50%; top: calc(var(--safe-top) + 100px); z-index: 20; transform: translate(-50%, -16px); opacity: 0; pointer-events: none; display: flex; align-items: center; gap: 10px;
  width: max-content; max-width: calc(100vw - 32px); background: #fff; color: var(--ui-ink); border-radius: 18px; padding: 8px 14px 8px 8px; box-shadow: 0 4px 0 rgba(36, 19, 95, .18), 0 12px 24px rgba(20, 8, 70, .22); transition: opacity .25s, transform .3s cubic-bezier(.2, 1.3, .4, 1); }
#pf-toast.show { opacity: 1; transform: translate(-50%, 0); }
#pf-toast .badge { flex: none; width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: var(--ui-green); box-shadow: 0 3px 0 var(--ui-green-d); }
#pf-toast.ach .badge { background: linear-gradient(150deg, #FFE48A, #F2B21C); box-shadow: 0 3px 0 #C58A06; }
#pf-toast .badge .ic { width: 20px; height: 20px; fill: #fff; }
#pf-toast b { display: block; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--ui-green-d); }
#pf-toast.ach b { color: #B07A00; }
#pf-toast span { display: block; font-size: 14.5px; font-weight: 600; line-height: 1.2; }
@media (prefers-reduced-motion: reduce) { #pf-toast { transition: opacity .2s; } }
`;

const HTML = `
<div class="l-head">
  <button id="pf-back" class="iconbtn" aria-label="Volver"><svg class="ic"><use href="#i-back"/></svg></button>
  <div class="panel-t" id="pf-title">PERFIL</div>
  <span class="chip" title="Logros conseguidos"><svg class="ic cup"><use href="#i-cup"/></svg><span id="pf-chip">0</span></span>
</div>
<div id="pf-body"></div>`;

export class ProfileUI {
  constructor(game) {
    this.game = game;
    this.p = loadProfile();
    this.tab = 'me';
    this.lbScope = 'world';
    this.dirty = false;
    this.saveT = 0;
    this.queue = [];
    this.toastT = null;
    this.user = null;
    this.ctx = this.context();
    // primera vez: arranca con lo que ya estaba jugado (solo lee las claves viejas)
    if (!this.p.migrated) {
      migrateFrom(this.p, { levels: loadProgress(), best: game.best || 0 });
      if (!this.p.country) this.p.country = guessCountry();
      evaluate(this.p, { ...this.ctx, silent: true });
      this.dirty = true;
    }
    // perfiles creados antes con el país sacado del idioma (salía Estados Unidos en Argentina): si la
    // persona nunca lo eligió a mano y la zona horaria dice otro país, se corrige una sola vez
    if (!this.p.ccPicked && !this.p.ccFix) {
      const tz = countryFromTimeZone();
      if (tz && tz !== this.p.country) this.p.country = tz;
      this.p.ccFix = 1;
      this.dirty = true;
    }
    // foto fija desde el principio: antes la inicial del nombre hacía de foto y "cambiaba sola"
    // al iniciar sesión (nombre de Google) o al editar el nombre
    if (!this.p.avatar) { this.p.avatar = randomAvatar(); this.p.avatarAuto = 1; this.dirty = true; }
    rollDaily(this.p);
    this.flush();
    this.mount();
    addEventListener('pagehide', () => this.flush());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    online.onUser((u) => this.onUser(u));
    online.warmup();
  }

  context() {
    return { ...campaignContext(loadProgress(), WORKSHOPS), best: this.game.best || 0 };
  }

  // ------------------------------------------------------------ eventos de la partida
  seat(result, slammed, combo, endless = true) {
    rollDaily(this.p);
    recordSeat(this.p, { result, slammed, combo, endless });
    this.after();
  }
  miss() { recordSeat(this.p, { result: 'miss' }); this.dirty = true; }
  /** Fin de una partida de Infinito (si revive y vuelve a perder, la misma partida solo suma la diferencia). */
  runEnd(run) {
    rollDaily(this.p);
    const prev = this._run && this._run.ref === run ? this._run.score : null;
    recordRun(this.p, { score: run.score, pieces: run.pieces, bestCombo: run.bestCombo }, prev);
    this._run = { ref: run, score: run.score };
    this.ctx.best = this.game.best || 0;
    this.after(true);
    this.pushOnline(true);
  }
  project(result) {
    rollDaily(this.p);
    recordProject(this.p, result || {});
    this.ctx = this.context();
    this.after(true);
    this.pushOnline(false);
  }
  tick(dt) {
    recordTime(this.p, dt);
    this.dirty = true;
    this.saveT += dt;
    if (this.saveT > 8) { this.saveT = 0; this.after(true); }
  }
  after(save = false) {
    const fresh = evaluate(this.p, this.ctx);
    this.dirty = true;
    if (fresh.length) { this.queue.push(...fresh); this.showToast(); save = true; }
    if (save) this.flush();
  }
  flush() { if (this.dirty) { saveProfile(this.p); this.dirty = false; } }

  // ------------------------------------------------------------ aviso en partida
  showToast() {
    if (this.toastT || !this.queue.length) return;
    const f = this.queue.shift();
    const el = $('pf-toast');
    el.className = f.type === 'ach' ? 'ach' : '';
    el.innerHTML = `<span class="badge">${svg(f.type === 'ach' ? 'cup' : 'check')}</span><span><b>${f.type === 'ach' ? 'Logro' : 'Desafío cumplido'}</b><span>${esc(f.type === 'ach' ? f.name : f.text)}</span></span>`;
    void el.offsetWidth;
    el.classList.add('show');
    this.game.audio?.ui?.();
    this.toastT = setTimeout(() => {
      el.classList.remove('show');
      this.toastT = setTimeout(() => { this.toastT = null; this.showToast(); }, 320);
    }, 2600);
    this.badge();
  }

  // ------------------------------------------------------------ pantalla
  mount() {
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    const sec = document.createElement('section');
    sec.id = 'profile';
    sec.className = 'screen';
    sec.innerHTML = HTML;
    document.body.appendChild(sec);
    const toast = document.createElement('div');
    toast.id = 'pf-toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) sec.addEventListener(ev, (e) => { if (e.target.closest('button, input, select')) e.stopPropagation(); });
    sec.addEventListener('keydown', (e) => e.stopPropagation());
    $('pf-back').addEventListener('click', (e) => { e.stopPropagation(); this.close(); });
    $('pf-body').addEventListener('click', (e) => this.onClick(e));
    $('pf-body').addEventListener('change', (e) => {
      if (e.target.id === 'pf-cc') { this.p.country = e.target.value; this.p.ccPicked = 1; this.dirty = true; this.flush(); this.pushOnline(true); this.render(); }
    });
    // botón del menú: deja de estar en PRONTO
    const tile = document.querySelector('[data-future="profile"]');
    if (tile) {
      tile.classList.remove('soon');
      tile.removeAttribute('aria-disabled');
      tile.removeAttribute('tabindex');
      tile.id = 'profile-open';
      tile.addEventListener('click', (e) => { e.stopPropagation(); this.open('me'); });
    }
    // Desafíos y Ranking: accesos propios en el menú (el perfil queda solo con el resumen)
    $('challenges-open')?.addEventListener('click', (e) => { e.stopPropagation(); this.open('ch'); });
    $('ranking-open')?.addEventListener('click', (e) => { e.stopPropagation(); this.open('lb'); });
    this.badge();
  }

  /** Contadores del menú: desafíos del día cumplidos (con punto si hay algo nuevo) y puesto en el ranking. */
  badge() {
    if (rollDaily(this.p)) this.dirty = true;
    const ch = $('ch-pill');
    if (ch) {
      const n = this.p.daily.ids.length, k = this.p.daily.done.length;
      ch.hidden = !n;
      ch.textContent = `${k}/${n}`;
      ch.classList.toggle('full', n > 0 && k >= n);
      ch.classList.toggle('dot', this.p.unseen.length > 0);
    }
    const lb = $('lb-pill');
    if (lb) {
      const r = this.myRank?.world;
      lb.hidden = !r;
      if (r) lb.textContent = `#${fmt(r)}`;
    }
  }

  open(tab = 'me') {
    this.game.audio?.unlock?.();
    this.game.audio?.ui?.();
    rollDaily(this.p);
    this.ctx = this.context();
    evaluate(this.p, this.ctx);
    this.flush();
    this.game.ui.el.start.classList.remove('show');
    $('profile').classList.add('show');
    this.show(tab);
    // el SDK de Google queda listo antes de tocar "Iniciar sesión" (si no, el celu bloquea la ventana)
    if (!this.user) online.preload();
  }
  close() {
    $('pf-pick')?.classList.remove('show');
    this.game.audio?.ui?.();
    $('profile').classList.remove('show');
    this.editing = false;
    this.flush();
    this.badge();
    this.game.ui.showStart(this.game.best);
  }
  get isOpen() { return $('profile')?.classList.contains('show'); }

  show(tab) {
    this.tab = tab;
    $('pf-title').textContent = { me: 'PERFIL', ch: 'DESAFÍOS', lb: 'RANKING' }[tab] || 'PERFIL';
    $('pf-chip').parentElement.hidden = tab === 'lb'; // los logros no van en el ranking
    this.render();
    $('pf-body').scrollTop = 0;
    if (tab === 'lb') this.loadBoard();
    // lo nuevo se marca como visto al mirarlo (el punto queda en el botón de Desafíos del menú hasta entonces)
    if (tab === 'ch' && this.p.unseen.length) { this._seen = new Set(this.p.unseen); this.p.unseen = []; this.dirty = true; this.flush(); this.badge(); }
  }

  render() {
    const body = $('pf-body');
    if (!body) return;
    $('pf-chip').textContent = `${Object.keys(this.p.ach).length} / ${ACHIEVEMENTS.reduce((a, x) => a + x.tiers.length, 0)}`;
    body.innerHTML = this.tab === 'me' ? this.htmlMe() : this.tab === 'ch' ? this.htmlChallenges() : this.htmlBoard();
    if (this.editing) { const i = $('pf-name-in'); if (i) { i.focus(); i.select(); } }
  }

  /** Foto de perfil: avatar elegido, foto de Google o la inicial del nombre. */
  avatarHTML(name) {
    const id = this.p.avatar;
    if (id === 'google' && this.user?.photo) return `<img src="${esc(this.user.photo)}" alt="" referrerpolicy="no-referrer">`;
    if (avatarSrc(id)) return `<img src="${avatarSrc(id)}" alt="">`;
    return esc(name.trim()[0]?.toUpperCase() || 'J');
  }

  /** Hoja con las fotos para elegir (se arma la primera vez que se abre). */
  openPicker() {
    const sec = $('profile');
    let el = $('pf-pick');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pf-pick';
      el.className = 'pf-pick';
      sec.appendChild(el);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-av]');
        if (b) {
          this.p.avatar = b.dataset.av;
          this.p.avatarAt = Date.now();
          this.p.avatarAuto = 0;
          this.dirty = true;
          this.flush();
          this.pushOnline(true);
          this.game.audio?.ui?.();
        } else if (!e.target.closest('[data-close]') && e.target.closest('.sheet')) return;
        el.classList.remove('show');
        this.render();
      });
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());
    }
    const cur = this.p.avatar;
    const opts = [
      this.user?.photo ? `<button class="pf-opt${cur === 'google' ? ' on' : ''}" data-av="google" aria-label="Foto de Google"><img src="${esc(this.user.photo)}" alt="" referrerpolicy="no-referrer"></button>` : '',
      ...AVATARS.map((id) => `<button class="pf-opt${cur === id ? ' on' : ''}" data-av="${id}" aria-label="${id.replace(/-/g, ' ')}"><img src="${avatarSrc(id)}" alt="" loading="lazy"></button>`),
    ].join('');
    el.innerHTML = `<div class="sheet"><div class="hd">Elegí tu foto<button class="iconbtn" data-close aria-label="Cerrar"><svg class="ic"><use href="#i-x"/></svg></button></div><div class="pf-grid">${opts}</div></div>`;
    void el.offsetWidth;
    el.classList.add('show');
  }

  htmlMe() {
    const p = this.p, c = this.ctx;
    const name = p.name || this.user?.name?.split(' ')[0] || 'Jugador';
    const best = Math.max(c.best || 0, p.endless.bestScore);
    const ava = this.avatarHTML(name);
    const opts = ['<option value="">Sin país</option>', ...COUNTRIES.map((cc) => ({ cc, n: countryName(cc) })).sort((a, b) => a.n.localeCompare(b.n, LANG)).map(({ cc, n }) => `<option value="${cc}"${cc === p.country ? ' selected' : ''}>${flag(cc)} ${esc(n)}</option>`)].join('');
    const nameEl = this.editing
      ? `<input id="pf-name-in" class="pf-input" maxlength="16" value="${esc(p.name)}" placeholder="Tu nombre" enterkeyhint="done" autocomplete="nickname">`
      : `<button class="pf-name" data-act="edit"><span${p.name ? ' translate="no"' : ''}>${esc(name)}</span><svg class="pen" viewBox="0 0 24 24"><path d="M3 17.2V21h3.8L17.9 9.9l-3.8-3.8zM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.9 1.9 3.8 3.8z"/></svg></button>`;
    let acct;
    if (!online.onlineAvailable()) acct = `<button class="pf-google" disabled>${G_LOGO}Iniciar sesión con Google</button><div class="pf-note"><span class="pf-soon">PRONTO</span> Guardá tu perfil en la nube y aparecé en los rankings. Por ahora tu perfil vive en este dispositivo.</div>`;
    else if (this.user) acct = `<div class="pf-signed"><span>${svg('check')} Conectado con Google</span><button class="link" data-act="signout">Cerrar sesión</button></div><button class="link pf-del" data-act="delete">Borrar mi cuenta online</button>${this.authErr ? `<div class="pf-note" style="color:var(--ui-red-d)">${esc(this.authErr)}</div>` : ''}`;
    else acct = `<button class="pf-google" data-act="signin">${G_LOGO}Iniciar sesión con Google</button><div class="pf-note">Guardá tu perfil en la nube y sumate a los rankings mundial y de tu país.</div>${this.authErr ? `<div class="pf-note" style="color:var(--ui-red-d)">${esc(this.authErr)}</div>` : ''}`;
    const rank = this.myRank ? `<div class="rk">#${fmt(this.myRank.world)} mundial${this.myRank.country ? `<br>#${fmt(this.myRank.country)} en ${esc(countryName(p.country))}` : ''}</div>` : '';
    const ws = c.workshops.filter((w) => w.playable).map((w) => `<div class="pf-ws hue-${w.hue}"><span>${esc(w.name)}</span><b>${w.done} / ${w.total}</b><div class="pf-bar"><i style="width:${Math.round((100 * w.done) / Math.max(1, w.total))}%"></i></div></div>`).join('');
    return `
<div class="pf-card">
  <div class="pf-id"><button class="pf-ava" data-act="pick" aria-label="Cambiar foto de perfil">${ava}<span class="pf-ava-ed"><svg viewBox="0 0 24 24"><path d="M3 17.2V21h3.8L17.9 9.9l-3.8-3.8zM20.7 7.1a1 1 0 0 0 0-1.4l-2.4-2.4a1 1 0 0 0-1.4 0l-1.9 1.9 3.8 3.8z"/></svg></span></button><div class="pf-who">${nameEl}<label class="pf-country">${flag(p.country)} <span>${p.country ? esc(countryName(p.country)) : 'Elegí tu país'}</span><select id="pf-cc" aria-label="País">${opts}</select></label></div></div>
  <div class="pf-acct">${acct}</div>
</div>
<div class="pf-h">Récords</div>
<div class="pf-card pf-rec">
  <div class="pf-best">${svg('cup')}<div><span>Récord Infinito</span><b>${best > 0 ? fmt(best) : '—'}</b></div>${rank}</div>
  <div class="pf-stat"><b>${fmt(p.endless.bestPieces)}</b><span>piezas en una partida</span></div>
  <div class="pf-stat"><b>×${fmt(p.bestCombo)}</b><span>mejor combo</span></div>
  <div class="pf-stat"><b>${p.totals.perfects + p.totals.goods + p.totals.misses >= 10 ? `${Math.round(accuracy(p) * 100)}%` : '—'}</b><span>precisión</span></div>
  <div class="pf-stat"><b>${fmt(c.projectsDone)}<small style="font-size:14px;color:var(--ui-ink-soft)"> / ${c.projectsTotal}</small></b><span>máquinas armadas</span></div>
</div>
<div class="pf-h">Estadísticas</div>
<div class="pf-card pf-list">
  <div class="pf-row">${svg('box')}Piezas encastradas<b>${fmt(p.totals.pieces)}</b></div>
  <div class="pf-row">${svg('star')}Encastres precisos<b>${fmt(p.totals.perfects)}</b></div>
  <div class="pf-row">${svg('hand')}Clavadas tocando<b>${fmt(p.totals.snaps)}</b></div>
  <div class="pf-row">${svg('inf')}Partidas de Infinito<b>${fmt(p.endless.runs)}</b></div>
  <div class="pf-row">${svg('cup')}Proyectos terminados<b>${fmt(p.totals.projects)}</b></div>
  <div class="pf-row">${svg('check')}Desafíos cumplidos<b>${fmt(p.dailyTotal)}</b></div>
  <div class="pf-row">${svg('film')}Tiempo jugado<b>${fmtTime(p.totals.playTime)}</b></div>
</div>
<div class="pf-h">Talleres</div>
<div class="pf-card">${ws}</div>`;
  }

  htmlChallenges() {
    const p = this.p;
    const seen = this._seen || new Set();
    const daily = p.daily.ids.map((id) => {
      const d = dailyDef(id);
      if (!d) return '';
      const v = Math.min(d.goal, p.daily.prog[id] || 0);
      const done = p.daily.done.includes(id);
      const ic = { pieces: 'box', perfects: 'star', snaps: 'hand', combo: 'spark', runScore: 'inf', runPieces: 'layers', runs: 'inf', projects: 'cup', flawless: 'check' }[d.stat] || 'star';
      return `<div class="pf-card pf-ch${done ? ' done' : ''}"><span class="badge">${svg(done ? 'check' : ic)}</span><div class="tx"><div class="t1">${esc(d.text(d.goal))}</div><div class="t2"><div class="pf-bar"><i style="width:${Math.round((100 * v) / d.goal)}%"></i></div>${done ? '¡Listo!' : `${fmt(v)} / ${fmt(d.goal)}`}</div></div></div>`;
    }).join('');
    const nAch = ACHIEVEMENTS.reduce((a, x) => a + x.tiers.length, 0);
    const ach = ACHIEVEMENTS.map((a) => {
      const s = achState(a, p, this.ctx);
      const isNew = [1, 2, 3].some((t) => seen.has(`${a.id}:${t}`));
      const pips = a.tiers.map((_, i) => `<i class="${i < s.tier ? `p${i + 1}` : ''}"></i>`).join('');
      const sub = s.done ? `Completo · ${TIER_NAMES[2]}` : `${esc(a.text(s.goal))}`;
      const prog = s.done ? '' : `<div class="pf-bar"><i style="width:${Math.round(s.k * 100)}%"></i></div>`;
      return `<div class="pf-ach t${s.tier}"><span class="badge">${svg(ACH_ICON[a.icon] || 'star')}</span><div class="tx"><div class="t1x">${esc(a.name)}${isNew ? '<span class="new">NUEVO</span>' : ''}<span class="pips">${pips}</span></div><div class="t2x"><span>${sub}</span>${prog}</div></div></div>`;
    }).join('');
    const streak = p.streak.n && (p.streak.last === p.daily.day || p.streak.last) ? p.streak.n : 0;
    return `
<div class="pf-h">Desafíos del día <small>se renuevan en ${untilMidnight()}</small></div>
${daily}
<div class="pf-card pf-streak">${svg('spark')}<span>Racha: <b>${streak}</b> ${streak === 1 ? 'día' : 'días'} cumpliendo los tres · mejor: ${p.streak.best}</span></div>
<div class="pf-h">Logros <small>${Object.keys(p.ach).length} de ${nAch}</small></div>
<div class="pf-card">${ach}</div>`;
  }

  htmlBoard() {
    const p = this.p;
    const best = Math.max(this.ctx.best || 0, p.endless.bestScore);
    const seg = `<div class="pf-seg"><button data-act="scope" data-scope="world" class="${this.lbScope === 'world' ? 'on' : ''}">🌐 Mundial</button><button data-act="scope" data-scope="country" class="${this.lbScope === 'country' ? 'on' : ''}">${flag(p.country)} ${p.country ? esc(countryName(p.country)) : 'País'}</button></div>`;
    if (!online.onlineAvailable()) {
      return `<div class="pf-card">${seg}</div>
<div class="pf-card pf-empty">${svg('cup')}<b>Rankings online <span class="pf-soon">PRONTO</span></b><p>Vas a poder competir con tu récord del Infinito contra todo el mundo y contra los jugadores de tu país, iniciando sesión con Google.</p><p>Tu récord ahora: <b style="font-size:16px;color:var(--ui-ink)">${best > 0 ? fmt(best) : '—'}</b></p></div>`;
    }
    if (this.lbScope === 'country' && !p.country) return `<div class="pf-card">${seg}</div><div class="pf-card pf-empty">${svg('info')}<b>Elegí tu país</b><p>Lo cambiás en tu Perfil, debajo de tu nombre.</p></div>`;
    const st = this.board;
    let list;
    if (!st || st.loading) list = '<div class="pf-empty"><p>Cargando…</p></div>';
    else if (st.error) list = `<div class="pf-empty"><p>No se pudo cargar el ranking. Revisá la conexión.</p><button class="link" data-act="reload">Reintentar</button></div>`;
    else if (!st.rows.length) list = '<div class="pf-empty"><p>Todavía no hay puntajes. ¡Sé el primero!</p></div>';
    else list = `<div class="pf-lb">${st.rows.map((r) => `<div class="pf-lr${r.me ? ' me' : ''}"><span class="n${r.rank <= 3 ? ` m${r.rank}` : ''}">${r.rank}</span><span class="av">${avatarSrc(r.avatar) ? `<img src="${avatarSrc(r.avatar)}" alt="" loading="lazy">` : esc((r.name || 'J')[0].toUpperCase())}</span><span class="nm" translate="no">${flag(r.country)} ${esc(r.name)}</span><b>${fmt(r.score)}</b></div>`).join('')}</div>`;
    const mine = this.user
      ? `<div class="pf-note">Tu récord: <b>${best > 0 ? fmt(best) : '—'}</b>${this.myRank ? ` · puesto #${fmt(this.lbScope === 'world' ? this.myRank.world : this.myRank.country || 0)}` : ''}</div>`
      : `<button class="pf-google" data-act="signin">${G_LOGO}Iniciá sesión para aparecer</button>`;
    return `<div class="pf-card">${seg}</div><div class="pf-card">${list}</div><div class="pf-card">${mine}</div>`;
  }

  async loadBoard() {
    if (!online.onlineAvailable()) return;
    const country = this.lbScope === 'country' ? this.p.country : null;
    if (this.lbScope === 'country' && !country) return;
    const key = this.lbScope + (country || '');
    this.board = { key, loading: true, rows: [] };
    this.render();
    try {
      const rows = await online.topScores({ country });
      if (this.board?.key === key) { this.board = { key, rows }; if (this.tab === 'lb') this.render(); }
    } catch (e) {
      console.warn('[perfil] ranking', e);
      if (this.board?.key === key) { this.board = { key, error: true, rows: [] }; if (this.tab === 'lb') this.render(); }
    }
  }

  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    e.stopPropagation();
    const act = b.dataset.act;
    if (act === 'edit') { this.editing = true; this.render(); this.bindName(); }
    else if (act === 'pick') this.openPicker();
    else if (act === 'signin') this.signIn();
    else if (act === 'signout') online.signOut().catch(() => {});
    else if (act === 'delete') this.askDelete();
    else if (act === 'scope') { this.lbScope = b.dataset.scope; this.render(); this.loadBoard(); }
    else if (act === 'reload') this.loadBoard();
  }

  bindName() {
    const i = $('pf-name-in');
    if (!i) return;
    const done = () => {
      if (!this.editing) return;
      this.editing = false;
      const nv = online.cleanName(i.value) === 'Jugador' && !i.value.trim() ? '' : online.cleanName(i.value);
      if (nv !== this.p.name) { this.p.name = nv; this.p.nameAt = Date.now(); }
      this.dirty = true;
      this.flush();
      this.pushOnline(true);
      this.render();
    };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
    i.addEventListener('blur', done);
  }

  /** Borrar la cuenta online (ranking, copia en la nube y cuenta). El progreso del dispositivo queda. */
  askDelete() {
    this.game.ui.confirm({
      title: '¿Borrar tu cuenta online?',
      text: 'Se borran tu fila del ranking, la copia de tu perfil en la nube y tu cuenta de Fit Into Place. Tu progreso en este dispositivo no se toca. No se puede deshacer.',
      yes: 'Borrar',
      onYes: async () => {
        this.authErr = '';
        try { await online.deleteAccount(); } catch (e) {
          console.warn('[perfil] borrar cuenta', e);
          this.authErr = 'No se pudo borrar la cuenta. Probá de nuevo.';
          this.render();
        }
      },
    });
  }

  async signIn() {
    this.authErr = '';
    // Google no deja iniciar sesión dentro de Instagram, Facebook, TikTok, etc.: avisar antes de fallar
    if (!isNative() && online.inAppBrowser()) {
      this.authErr = 'Para iniciar sesión, abrí el juego en Chrome o Safari (desde este navegador Google no lo permite).';
      this.render();
      return;
    }
    try { await online.signInGoogle(); } catch (e) { this.authFailed(e); }
  }

  authFailed(e) {
    console.warn('[perfil] login', e);
    const code = e?.code || '';
    const msg = e?.message || '';
    this.authErr = /unauthorized-domain/.test(code) ? 'Este sitio todavía no está autorizado para iniciar sesión.'
      : code === 'fip/native-auth-unavailable' ? 'El inicio de sesión todavía no está configurado en esta versión de la app.'
        : /network-request-failed|timeout/.test(code + msg) ? 'Sin conexión. Revisá internet y probá de nuevo.'
          : /web-storage-unsupported|fip\/redirect-lost/.test(code) ? 'Tu navegador no dejó completar el inicio de sesión. Probá en Chrome o Safari, fuera del modo incógnito.'
            : /popup-blocked/.test(code) ? 'El navegador bloqueó la ventana de Google. Tocá de nuevo «Iniciar sesión».'
              : /\b10:|DEVELOPER_ERROR|Developer console/i.test(msg) ? 'El inicio de sesión de esta versión de la app no está habilitado. Actualizá la app o probá más tarde.'
                : 'No se pudo iniciar sesión. Probá de nuevo.';
    if (this.isOpen) this.render();
  }

  /** Cambió la sesión: trae la copia de la nube, la une con la local y sube el récord. */
  async onUser(u) {
    this.user = u;
    // volvió de Google por redirección sin poder abrir la sesión: decirlo en vez de no hacer nada
    const lost = online.takeRedirectError();
    if (lost && !u) this.authFailed(lost);
    this.myRank = null;
    this.badge();
    if (u) {
      try {
        const cloud = await online.loadCloudProfile();
        if (cloud) {
          const unseen = this.p.unseen;
          this.p = mergeProfiles(this.p, cloud);
          this.p.unseen = unseen;
          rollDaily(this.p);
          evaluate(this.p, { ...this.ctx, silent: true });
          this.dirty = true;
          this.flush();
        }
        if (!this.p.name && u.name) { this.p.name = online.cleanName(u.name.split(' ')[0]); this.dirty = true; this.flush(); }
        // mostrar ya lo que vino de la nube (antes recién se veía en el próximo toque, como "editar nombre")
        if (this.isOpen && !this.editing) this.render();
        await this.pushOnline(true);
      } catch (e) { console.warn('[perfil] sincronizar', e); }
    }
    if (this.isOpen && !this.editing) { this.render(); if (this.tab === 'lb') this.loadBoard(); }
  }

  /** Sube récord y copia del perfil (si hay sesión). Nunca frena el juego. */
  async pushOnline(score) {
    if (!this.user) return;
    const snap = toProfileSnapshot(this.p, this.ctx);
    try {
      if (score && snap.endlessBest > 0) {
        await online.submitScore({ name: snap.name, country: snap.country || '', avatar: snap.avatar, score: snap.endlessBest, pieces: this.p.endless.bestPieces, combo: this.p.endless.bestCombo });
        const world = await online.rankOf(snap.endlessBest);
        const country = this.p.country ? await online.rankOf(snap.endlessBest, this.p.country) : null;
        this.myRank = { world, country };
        this.badge();
      }
      await online.saveCloudProfile(this.p);
      if (this.isOpen && this.tab !== 'ch' && !this.editing) this.render();
    } catch (e) { console.warn('[perfil] online', e); }
  }
}
