// HUD del Infinito: el combo va pegado a la derecha del puntaje.
//
// El puntaje está centrado y su ancho cambia con cada número, así que el combo se acomoda solo cada vez
// que cambia el puntaje o aparece el combo. Si el par (puntaje + combo) no entra entre la pausa y la
// columna de vidas y piezas, el puntaje se corre un poco a la izquierda (y si aun así no entra, se
// achica) (con la propiedad translate,
// para no pisar las animaciones de transform). Fuera del Infinito no toca nada.

const GAP = 8; // px entre el número y el combo
const MARGIN = 6; // px libres contra la pausa y contra vidas/piezas

export function startHudCombo(doc = document) {
  const score = doc.getElementById('score');
  const combo = doc.getElementById('combo');
  if (!score || !combo) return;
  let raf = 0;

  const place = () => {
    raf = 0;
    const on = doc.body.classList.contains('endless') && combo.classList.contains('show');
    if (!on) { score.style.translate = ''; score.style.fontSize = ''; combo.style.left = ''; return; }
    score.style.fontSize = '';
    const r = doc.createRange();
    r.selectNodeContents(score);
    let w = r.getBoundingClientRect().width;
    const cw = combo.offsetWidth;
    const vw = doc.documentElement.clientWidth;
    const pause = doc.getElementById('lv-pause')?.getBoundingClientRect();
    const info = doc.getElementById('hud-info')?.getBoundingClientRect();
    const left = (pause && pause.width ? pause.right : 0) + MARGIN;
    const right = (info && info.width ? info.left : vw) - MARGIN;
    // número muy largo (1,234,567): se achica lo justo para que el par entre en el hueco
    const room = right - left - GAP - cw;
    if (w > room && w > 0) {
      const k = Math.max(0.55, room / w);
      score.style.fontSize = `${(parseFloat(getComputedStyle(score).fontSize) * k).toFixed(1)}px`;
      w *= k;
    }
    // centrado en la pantalla si entra; si no, todo el par se corre a la izquierda lo justo
    let shift = Math.max(0, vw / 2 + w / 2 + GAP + cw - right);
    shift = Math.min(shift, Math.max(0, vw / 2 - w / 2 - left));
    score.style.translate = shift ? `${-Math.round(shift)}px 0` : '';
    combo.style.left = `${Math.round(vw / 2 + w / 2 + GAP - shift)}px`;
  };
  const later = () => { if (!raf) raf = requestAnimationFrame(place); };

  new MutationObserver(later).observe(score, { childList: true, characterData: true, subtree: true });
  new MutationObserver(later).observe(combo, { attributes: true, attributeFilter: ['class'], childList: true, characterData: true, subtree: true });
  new MutationObserver(later).observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', later);
  later();
}
