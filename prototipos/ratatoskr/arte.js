/*
 * Arte del juego. Los personajes son ilustraciones (img/*.webp); los símbolos
 * todavía son dibujos provisorios en SVG hasta que lleguen sus ilustraciones.
 */
(function (root) {
  'use strict';
  var S = {};

  S.hoja = '<defs><linearGradient id="gh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9be36b"/><stop offset="1" stop-color="#2f8a3a"/></linearGradient></defs>' +
    '<path d="M50 8 C80 22 88 55 52 92 C14 60 20 24 50 8Z" fill="url(#gh)" stroke="#1d5a26" stroke-width="3"/>' +
    '<path d="M51 16 L51 88 M51 40 L66 30 M51 55 L70 46 M51 40 L36 30 M51 55 L33 47 M51 70 L64 63 M51 70 L38 64" stroke="#1d5a26" stroke-width="2.5" fill="none" stroke-linecap="round"/>';

  S.bellota = '<defs><radialGradient id="gb" cx=".35" cy=".35"><stop offset="0" stop-color="#e2a35c"/><stop offset="1" stop-color="#8a4f1d"/></radialGradient></defs>' +
    '<ellipse cx="50" cy="60" rx="24" ry="29" fill="url(#gb)" stroke="#5a3010" stroke-width="3"/>' +
    '<path d="M22 42 C24 24 76 24 78 42 C66 48 34 48 22 42Z" fill="#6b4422" stroke="#3e2410" stroke-width="3"/>' +
    '<path d="M30 36 l6 -4 M42 33 l6 -4 M54 33 l6 -4 M66 36 l5 -4" stroke="#a87445" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M50 27 C50 18 56 14 60 12" stroke="#3e2410" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="41" cy="56" rx="5" ry="9" fill="#fff" opacity=".25"/>';

  S.pina = '<defs><linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a4b"/><stop offset="1" stop-color="#6e3d17"/></linearGradient></defs>' +
    '<path d="M50 8 C74 26 78 62 50 94 C22 62 26 26 50 8Z" fill="url(#gp)" stroke="#4a2810" stroke-width="3"/>' +
    '<path d="M34 34 Q50 44 66 34 M30 48 Q50 58 70 48 M31 62 Q50 72 69 62 M37 76 Q50 84 63 76 M50 14 L50 90" stroke="#4a2810" stroke-width="2.5" fill="none"/>' +
    '<path d="M44 12 l-4 -3 M56 12 l4 -3 M30 36 l-4 0 M70 36 l4 0" stroke="#e8f6ff" stroke-width="3" stroke-linecap="round"/>';

  S.hongo = '<path d="M38 56 L36 88 Q50 94 64 88 L62 56Z" fill="#f6ecd6" stroke="#8e7a55" stroke-width="3"/>' +
    '<path d="M10 58 C10 20 90 20 90 58 C70 66 30 66 10 58Z" fill="#e23b3b" stroke="#7a1414" stroke-width="3"/>' +
    '<circle cx="32" cy="42" r="6" fill="#fff"/><circle cx="54" cy="32" r="7" fill="#fff"/><circle cx="72" cy="46" r="5" fill="#fff"/><circle cx="48" cy="52" r="4" fill="#fff"/>' +
    '<path d="M18 50 C22 34 34 26 44 24" stroke="#ff9a9a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>';

  S.pluma = '<defs><linearGradient id="gpl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9f4ff"/><stop offset=".55" stop-color="#5aa4e6"/><stop offset="1" stop-color="#1f4e9c"/></linearGradient></defs>' +
    '<path d="M80 10 C40 18 18 48 20 86 C52 80 82 52 80 10Z" fill="url(#gpl)" stroke="#173c78" stroke-width="3"/>' +
    '<path d="M80 12 L14 94" stroke="#173c78" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M64 30 L50 28 M56 44 L40 44 M46 58 L32 60 M70 36 L72 50 M60 52 L62 64" stroke="#173c78" stroke-width="2" stroke-linecap="round" opacity=".6"/>';

  S.ambar = '<defs><radialGradient id="ga" cx=".4" cy=".35"><stop offset="0" stop-color="#ffe08a"/><stop offset=".6" stop-color="#f29a1f"/><stop offset="1" stop-color="#a2520a"/></radialGradient></defs>' +
    '<path d="M50 6 L88 28 L88 72 L50 94 L12 72 L12 28Z" fill="url(#ga)" stroke="#6e3400" stroke-width="3"/>' +
    '<path d="M50 6 L50 30 L88 28 M50 30 L12 28 M50 30 L70 50 L50 70 L30 50Z" stroke="#ffd27a" stroke-width="2" fill="none" opacity=".7"/>' +
    '<ellipse cx="50" cy="52" rx="5" ry="3" fill="#5a2a00"/><path d="M46 50 l-5 -4 M54 50 l5 -4 M46 54 l-5 3 M54 54 l5 3" stroke="#5a2a00" stroke-width="1.5"/>';

  S.cristal = '<defs><linearGradient id="gc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e1ff"/><stop offset=".5" stop-color="#a66bff"/><stop offset="1" stop-color="#4b1d9e"/></linearGradient></defs>' +
    '<path d="M50 4 L66 30 L60 90 L40 90 L34 30Z" fill="url(#gc)" stroke="#2f0f6b" stroke-width="3"/>' +
    '<path d="M24 34 L36 52 L34 90 L18 88 L14 52Z" fill="url(#gc)" stroke="#2f0f6b" stroke-width="3"/>' +
    '<path d="M78 30 L88 50 L84 88 L66 90 L66 50Z" fill="url(#gc)" stroke="#2f0f6b" stroke-width="3"/>' +
    '<path d="M50 8 L50 88 M44 26 L56 26" stroke="#fff" stroke-width="2" opacity=".6"/>';

  S.huevo = '<defs><radialGradient id="ge" cx=".38" cy=".3"><stop offset="0" stop-color="#fff6c2"/><stop offset=".5" stop-color="#f5c431"/><stop offset="1" stop-color="#a06a00"/></radialGradient></defs>' +
    '<path d="M50 6 C76 6 88 48 86 64 C84 84 68 94 50 94 C32 94 16 84 14 64 C12 48 24 6 50 6Z" fill="url(#ge)" stroke="#6e4800" stroke-width="3"/>' +
    '<path d="M18 56 Q34 46 50 56 T82 56 M20 70 Q34 62 50 70 T80 70" stroke="#8a5c00" stroke-width="3" fill="none"/>' +
    '<circle cx="50" cy="34" r="7" fill="none" stroke="#8a5c00" stroke-width="3"/>' +
    '<ellipse cx="36" cy="28" rx="6" ry="10" fill="#fff" opacity=".45" transform="rotate(-20 36 28)"/>';

  S.ardilla = '<defs><radialGradient id="gq" cx=".4" cy=".35"><stop offset="0" stop-color="#ffab5e"/><stop offset="1" stop-color="#c2410c"/></radialGradient></defs>' +
    '<path d="M60 86 C96 84 100 40 80 22 C66 10 50 18 58 32 C66 44 84 44 76 62 C70 74 58 72 60 86Z" fill="#e8772a" stroke="#7a2a05" stroke-width="3"/>' +
    '<path d="M70 28 C80 34 84 46 80 56" stroke="#ffc98f" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="44" cy="66" rx="20" ry="22" fill="url(#gq)" stroke="#7a2a05" stroke-width="3"/>' +
    '<ellipse cx="44" cy="70" rx="10" ry="13" fill="#ffe2c2"/>' +
    '<circle cx="38" cy="38" r="18" fill="url(#gq)" stroke="#7a2a05" stroke-width="3"/>' +
    '<path d="M26 26 L22 8 L34 22Z M44 22 L50 6 L52 24Z" fill="#e8772a" stroke="#7a2a05" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="32" cy="36" r="4" fill="#1b0b02"/><circle cx="45" cy="36" r="4" fill="#1b0b02"/><circle cx="33" cy="35" r="1.4" fill="#fff"/><circle cx="46" cy="35" r="1.4" fill="#fff"/>' +
    '<ellipse cx="38" cy="45" rx="3" ry="2" fill="#4a1a04"/><path d="M33 49 Q38 53 44 49" stroke="#4a1a04" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<rect x="50" y="58" width="14" height="11" rx="2" fill="#7b4a22" stroke="#3e2410" stroke-width="2"/>';

  S.chisme = '<path d="M18 22 L74 22 Q84 22 84 32 L84 70 Q84 80 74 80 L28 80 Q18 80 18 70Z" fill="#f4e3b8" stroke="#8a6a32" stroke-width="3"/>' +
    '<ellipse cx="20" cy="51" rx="7" ry="29" fill="#e6cf95" stroke="#8a6a32" stroke-width="3"/>' +
    '<path d="M32 36 H72 M32 48 H66 M32 60 H70" stroke="#a78550" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M44 80 L44 92 M52 80 L56 92" stroke="#c0262d" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M62 6 Q90 4 90 18 Q90 28 76 28 L72 34 L70 28 Q60 26 60 18 Q60 8 62 6Z" fill="#fff" stroke="#333" stroke-width="2"/>' +
    '<text x="75" y="22" font-size="14" font-weight="900" text-anchor="middle" fill="#c0262d" font-family="sans-serif">!</text>';

  S.runa = '<defs><radialGradient id="gr" cx=".4" cy=".35"><stop offset="0" stop-color="#9aa4ad"/><stop offset="1" stop-color="#3d454d"/></radialGradient>' +
    '<filter id="fr"><feGaussianBlur stdDeviation="2.5"/></filter></defs>' +
    '<circle cx="50" cy="50" r="42" fill="url(#gr)" stroke="#1f252a" stroke-width="3"/>' +
    '<g stroke="#38f2d2" stroke-width="7" stroke-linecap="round" fill="none" filter="url(#fr)" opacity=".9"><path d="M50 22 V78 M50 34 L34 22 M50 34 L66 22 M50 66 L34 78 M50 66 L66 78"/></g>' +
    '<g stroke="#d4fff6" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M50 22 V78 M50 34 L34 22 M50 34 L66 22 M50 66 L34 78 M50 66 L66 78"/></g>';

  S.aguila = '<defs><linearGradient id="gag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#a8741d"/></linearGradient></defs>' +
    '<path d="M100 60 C70 30 30 26 4 40 C30 44 46 52 56 64Z" fill="#8a5a1a" stroke="#3e2608" stroke-width="3"/>' +
    '<path d="M100 60 C130 30 170 26 196 40 C170 44 154 52 144 64Z" fill="#8a5a1a" stroke="#3e2608" stroke-width="3"/>' +
    '<path d="M24 42 l10 8 M44 40 l8 10 M156 40 l-8 10 M176 42 l-10 8" stroke="#3e2608" stroke-width="2.5"/>' +
    '<ellipse cx="100" cy="72" rx="30" ry="24" fill="url(#gag)" stroke="#3e2608" stroke-width="3"/>' +
    '<circle cx="100" cy="42" r="20" fill="#fdf4dc" stroke="#3e2608" stroke-width="3"/>' +
    '<path d="M96 46 L112 50 L100 62 Q94 54 96 46Z" fill="#f5a623" stroke="#3e2608" stroke-width="2.5"/>' +
    '<path d="M86 34 L98 38 M114 34 L102 38" stroke="#3e2608" stroke-width="3.5" stroke-linecap="round"/>' +
    '<circle cx="92" cy="40" r="3" fill="#1a0f02"/><circle cx="108" cy="40" r="3" fill="#1a0f02"/>' +
    '<path d="M94 22 L100 14 L106 22" fill="#6a6a6a" stroke="#2a2a2a" stroke-width="2"/>';

  S.dragon = '<defs><linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f9a55"/><stop offset="1" stop-color="#173f22"/></linearGradient></defs>' +
    '<path d="M6 70 C30 44 54 88 80 64 C100 46 120 86 150 66" stroke="url(#gd)" stroke-width="22" fill="none" stroke-linecap="round"/>' +
    '<path d="M6 70 C30 44 54 88 80 64 C100 46 120 86 150 66" stroke="#0e2a15" stroke-width="2" fill="none" stroke-dasharray="4 8"/>' +
    '<path d="M140 50 C160 34 192 40 196 58 C198 70 186 80 166 78 C150 76 140 66 140 50Z" fill="url(#gd)" stroke="#0e2a15" stroke-width="3"/>' +
    '<path d="M150 44 L146 26 L158 40 M168 40 L172 22 L176 42" fill="#2e6a37" stroke="#0e2a15" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M168 70 L196 64" stroke="#0e2a15" stroke-width="3"/>' +
    '<path d="M172 68 l3 6 l3 -7 l3 6 l3 -7 l3 5" stroke="#fff" stroke-width="2" fill="none"/>' +
    '<ellipse cx="174" cy="52" rx="6" ry="4" fill="#ffb020"/><path d="M172 52 h4" stroke="#1a0f02" stroke-width="2.5"/>' +
    '<path d="M164 46 L182 48" stroke="#0e2a15" stroke-width="3.5" stroke-linecap="round"/>';

  var ORDEN = ['hoja', 'bellota', 'pina', 'hongo', 'pluma', 'ambar', 'cristal', 'huevo', 'ardilla', 'chisme', 'runa'];
  var uid = 0;

  function svg(nombre, vb) {
    // ids únicos por copia para que los degradados no choquen
    var n = ++uid, cuerpo = S[nombre].replace(/id="(\w+)"/g, 'id="$1_' + n + '"').replace(/url\(#(\w+)\)/g, 'url(#$1_' + n + ')');
    return '<svg viewBox="' + (vb || '0 0 100 100') + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + cuerpo + '</svg>';
  }

  function img(nombre) { return '<img src="img/' + nombre + '.webp" alt="" draggable="false">'; }

  root.Arte = {
    simbolo: function (i) { return i === 8 ? img('ardilla') : svg(ORDEN[i]); },
    nombre: function (i) { return ORDEN[i]; },
    aguila: function () { return img('aguila'); },
    dragon: function () { return img('dragon'); },
    ardilla: function () { return img('ardilla'); },
    chisme: function () { return img('ardilla-chisme'); }
  };
})(this);
