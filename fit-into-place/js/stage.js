// Escenario: renderer, luces, entorno, fondo pastel, prismas de parallax y cámara.

import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { CONFIG } from './config.js';
import { Environments } from './envs.js';

// Paletas de fondo (arriba, abajo). Rotan con el progreso.
export const SKIES = [
  ['#7CC8FF', '#F4B6E8'],
  ['#9BB8FF', '#FFC6D9'],
  ['#8FE3D8', '#C9B8FF'],
  ['#FFD59E', '#F7A8D8'],
  ['#B49BFF', '#8FD6FF'],
  ['#FFB8A8', '#B8C8FF'],
];

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    // Rendimiento: sin chequeo síncrono de shaders (cada consulta frena el hilo hasta que el driver
    // termina de compilar: tirones de 20–100 ms en Android la primera vez que aparece un material).
    this.renderer.debug.checkShaderErrors = false;
    this.quality = 1; // escala de resolución adaptativa (1 = la de siempre); ver adapt()
    this._perf = { buf: new Float32Array(48), n: 0, cool: 1.5, slowWins: 0 };
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = false; // las piezas flotan: sin sombras proyectadas
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this._buildEnvironment();
    // Pérdida del contexto WebGL (Android la provoca al pasar a segundo plano con poca memoria, o el
    // driver al reiniciarse). three.js pide recuperarlo y vuelve a subir geometrías y texturas solo;
    // lo único que no puede rehacer es el mapa de entorno (se generó en la GPU): se arma de nuevo.
    this.contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this._buildEnvironment();
      this.prewarm();
    }, false);

    this.fogColor = new THREE.Color(SKIES[0][1]);
    this.scene.fog = new THREE.Fog(this.fogColor, 22, 62);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xf3c6e6, 0.9);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.1);
    key.position.set(4, 9, 6);
    key.castShadow = false;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = -4; sc.right = 4; sc.top = 4; sc.bottom = -4; sc.near = 1; sc.far = 30;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
    key.target.position.set(0, 0, -1.5);
    this.scene.add(key, key.target);
    this.key = key;
    const rim = new THREE.DirectionalLight(0xd6e4ff, 0.7);
    rim.position.set(-6, 3, -6);
    this.scene.add(rim);

    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 80);
    this.baseCamPos = new THREE.Vector3(...CONFIG.camera.offset);
    this.lookAt = new THREE.Vector3(...CONFIG.camera.lookAt);
    this.camKick = 0; // empuje breve en encastres
    this.focus = 0; // 0..1: cuánto se acercó la pieza (la cámara acompaña)
    this.camFovKick = 0;
    this.camMode = 'play';
    this.showcase = { t: 0, length: 10 };
    // máquina modular: la cámara de encastre se corre hasta el zócalo activo (focusOffset, en
    // mundo) y al completar un módulo hace un revelado corto (reveal) y vuelve.
    this.focusOffset = new THREE.Vector3();
    this._fo = new THREE.Vector3();
    this.reveal = null;
    // modo niveles: alejamiento suave para piezas grandes y cámara de cinemática libre
    this.zoomTarget = 1;
    this.zoom = 1;
    this.cine = null;

    // Marco del ensamblaje: +Z local = dirección desde la que llegan las piezas (hacia abajo-derecha
    // y hacia la cámara). La cadena se aleja por -Z local: arriba-izquierda, al fondo.
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
    this.setAxis(new THREE.Vector3(...CONFIG.camera.axis));

    this._buildProps();
    for (const m of this.props) m.visible = false; // reemplazados por los entornos 3D
    this.skyIndex = 0;
    this.setSky(0, true);
    this.resize();
    this.env = new Environments(this);
    window.addEventListener('resize', () => this.resize());
  }

  _buildProps() {
    // Prismas pastel flotando (como en la referencia), reciclados al pasar.
    this.props = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(geo, mat);
      this._placeProp(m, true);
      this.scene.add(m);
      this.props.push(m);
    }
  }

  _placeProp(m, initial) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (3.5 + Math.random() * 9);
    const w = 0.9 + Math.random() * 1.6;
    const h = 3 + Math.random() * 9;
    m.scale.set(w, h, w);
    m.position.set(x, -6 - Math.random() * 5 + h * 0.5 - 2, initial ? -40 + Math.random() * 48 : -42 - Math.random() * 8);
  }

  /** Giro del rig para un eje de ensamblaje (sin aplicarlo). */
  rigQuat(dir) {
    const axis = dir.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    // "arriba" del rig lo más cerca posible del arriba del mundo (sin giro raro)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const worldUpProj = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
    const ang = Math.atan2(new THREE.Vector3().crossVectors(up, worldUpProj).dot(axis), up.dot(worldUpProj));
    return q.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, ang));
  }

  setAxis(dir) {
    this.axis = dir.clone().normalize();
    this.rig.quaternion.copy(this.rigQuat(this.axis));
    this.rig.updateMatrixWorld(true);
    this.localGravity = new THREE.Vector3(0, -1, 0).applyQuaternion(this.rig.quaternion.clone().invert());
  }

  setSky(index, instant = false) {
    this.skyIndex = index % SKIES.length;
    const [top, bottom] = SKIES[this.skyIndex];
    const bg = document.getElementById('bg');
    if (bg) {
      bg.style.setProperty('--sky-top', top);
      bg.style.setProperty('--sky-bottom', bottom);
      if (instant) bg.classList.add('instant');
      else bg.classList.remove('instant');
    }
    this.targetFog = this.envFog ? this.envFog.clone() : new THREE.Color(bottom).lerp(new THREE.Color(top), 0.35);
    if (instant) this.fogColor.copy(this.targetFog);
  }

  /**
   * Densidad de píxeles: la del equipo (máx. 2) y como mucho ~2.3 Mpx (tablets), por la escala
   * adaptativa. En un teléfono a 60 fps estable es exactamente la misma de antes.
   */
  pixelRatio() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const area = Math.max(1, window.innerWidth * window.innerHeight);
    const cap = Math.sqrt(2.3e6 / area);
    // nunca por debajo de 1 píxel real por píxel CSS (antes podía caer a 0.75 y todo se veía borroso)
    return Math.max(Math.min(1, dpr), Math.min(dpr, cap) * this.quality);
  }

  /**
   * Resolución adaptativa: si el equipo no sostiene ~60 fps (mediana de 48 fotogramas > 19 ms),
   * baja la resolución interna un escalón (nunca la lógica ni los efectos). No vuelve a subir en
   * la sesión para no oscilar. Los tirones sueltos no cuentan: se mira la mediana.
   */
  adapt(rawDt) {
    const P = this._perf;
    if (P.cool > 0) { P.cool -= rawDt; return; }
    if (rawDt > 0.25) return; // pestaña en pausa, carga, etc.
    P.buf[P.n++] = rawDt;
    if (P.n < P.buf.length) return;
    P.n = 0;
    const med = P.buf.slice().sort()[P.buf.length >> 1];
    if (P.prev) {
      // ¿bajar la resolución sirvió? Si no mejoró nada, el límite no es la GPU (p. ej. ahorro de
      // batería que fija 30 fps): se vuelve a la resolución anterior y no se toca más.
      const { q, med: m0 } = P.prev;
      P.prev = null;
      if (med > m0 * 0.93) { this.quality = q; this.resize(); P.done = true; return; }
    }
    if (P.done) return;
    if (med > 0.019 && this.quality > 0.71) {
      // dos ventanas lentas seguidas antes de tocar nada (evita reaccionar a un pico del sistema)
      if (++P.slowWins >= 2) {
        P.slowWins = 0;
        P.prev = { q: this.quality, med };
        this.quality = Math.max(0.7, this.quality * 0.82);
        this.resize();
        P.cool = 1;
      }
    } else P.slowWins = 0;
  }

  /** Compila de antemano los shaders de todo lo que hay en escena (sin bloquear si se puede). */
  _buildEnvironment() {
    const old = this.scene.environment;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    if (old) old.dispose();
  }

  prewarm() {
    try {
      const r = this.renderer;
      if (r.compileAsync) r.compileAsync(this.scene, this.camera).catch(() => {});
      else r.compile(this.scene, this.camera);
    } catch (_) { /* no es crítico */ }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = this.pixelRatio();
    if (pr !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // En pantallas angostas alejamos la cámara para que el encastre siempre entre de ancho.
    // Encuadre pensado para 9:19.5; en pantallas más anchas la cámara se acerca un poco.
    this.fitScale = Math.min(1.3, Math.max(0.72, Math.pow(0.46 / this.camera.aspect, 0.5)));
    this.camera.updateProjectionMatrix();
  }

  /** speed: 0..1 (sensación de velocidad), dt en segundos. */
  update(dt, time, speed, extra = {}) {
    const flow = 4 + speed * 22;
    for (const m of this.props) {
      m.position.z += dt * flow * 0.6;
      if (m.position.z > 10) this._placeProp(m, false);
    }
    this.fogColor.lerp(this.targetFog, Math.min(1, dt * 1.5));

    // ---- cámara ----
    this.camKick *= Math.exp(-dt * 9);
    this.camFovKick *= Math.exp(-dt * 6);
    const cam = this.camera;
    const tp = this._tp || (this._tp = new THREE.Vector3());
    const tl = this._tl || (this._tl = new THREE.Vector3());
    let fov = CONFIG.camera.fov;
    let rate = 3;
    if (this.camMode === 'play') {
      // zoom en escala logarítmica: de un conector chico a un conjunto grande sin arrastrarse
      // (en el modo infinito el zoom es siempre 1 y esto no cambia nada)
      this.zoom *= Math.pow(this.zoomTarget / this.zoom, Math.min(1, dt * 3));
      // racha del Infinito (0..1): la cámara se arrima apenas (calma, sin mareo)
      const ck = this.comboCam || 0;
      const s = this.fitScale * this.zoom * (1 + speed * 0.05) * (1 + Math.min(0.1, (extra.length || 0) * 0.005)) * (1 - 0.03 * ck);
      // vaivén y empujón proporcionales a la distancia (con la cámara cerca no marean)
      const zk = Math.min(1, this.zoom);
      const sway = (Math.sin(time * (0.35 + 0.05 * ck)) * 0.18 * (1 + 0.5 * ck)) * zk;
      tp.set(this.baseCamPos.x * s + sway, this.baseCamPos.y * s + Math.sin(time * 0.5) * 0.06 * (1 + 0.5 * ck) * zk, this.baseCamPos.z * s + this.camKick * zk);
      // con la cámara muy cerca (conectores chicos, zoom < 0.3) el punto de mira se arrima al zócalo en
      // la misma proporción: el encuadre queda igual al de zoom 0.3 y el zócalo no se va hacia arriba
      tl.copy(this.lookAt).multiplyScalar(Math.min(1, this.zoom / 0.3));
      // a medida que la pieza llega, la cámara se arrima al punto de encastre
      tp.lerp(tl, 0.07 * this.focus * this.focus);
      // seguir al zócalo activo (columna = 0: el encuadre aprobado queda intacto)
      this._fo.lerp(this.focusOffset, 1 - Math.exp(-dt * 5));
      tp.add(this._fo);
      tl.add(this._fo);
      fov += speed * 4 + this.camFovKick;
      if (this.reveal) {
        const w = this._revealWeight(dt);
        if (w > 0) {
          const r = this.reveal;
          const c = r.center();
          // un poco más lejos y apenas girada: se ve el módulo entero y en relieve
          const back = this._rb || (this._rb = new THREE.Vector3());
          back.copy(this.baseCamPos).sub(this.lookAt).multiplyScalar(this.fitScale * r.zoom);
          back.applyAxisAngle(new THREE.Vector3(0, 1, 0), r.orbit * w);
          const rp = c.clone().add(back);
          tp.lerp(rp, w);
          tl.lerp(c, w);
        }
      }
      // vuelta de una toma de cine al encuadre de armado (en los niveles, más lenta y suave)
      this.blend = Math.min(1, (this.blend ?? 1) + dt * (this.blendSlow ? 0.55 : 1.6));
      rate = 2.5 + this.blend * this.blend * 40;
    } else if (this.camMode === 'menu') {
      const a = time * 0.22;
      tp.set(this.baseCamPos.x * this.fitScale + Math.sin(a) * 2.2, this.baseCamPos.y * this.fitScale + Math.sin(time * 0.4) * 0.3, this.baseCamPos.z * this.fitScale * 1.12);
      tl.copy(this.lookAt).addScaledVector(this.axis, -3.4);
      tl.y += 1.2; // la estructura queda debajo del logo
      rate = 2;
    } else if (this.camMode === 'showcase') {
      const L = Math.max(4, extra.length ?? 10);
      this.showcase.t += dt;
      const a = 0.95 + Math.sin(this.showcase.t * 0.22) * 0.2;
      const mid = this.axis.clone().multiplyScalar(-L * 0.6);
      const dist = (L * 1.5 + 16) * this.fitScale;
      const side = new THREE.Vector3(Math.sin(a) * 0.35, 0.18, Math.cos(a)).normalize();
      tp.copy(mid).addScaledVector(side, dist);
      tl.copy(mid);
      tl.y -= dist * 0.1; // deja lugar al panel inferior
      rate = 1.6;
      cam.far = Math.max(80, dist + L * 1.2 + 30);
    } else if (this.camMode === 'cine' && this.cine) {
      tp.copy(this.cine.pos);
      tl.copy(this.cine.look);
      rate = this.cine.rate ?? 2;
      fov = this.cine.fov ?? fov;
      cam.far = 160;
    }
    cam.far = 480; // el entorno vive lejos (80–300 u)
    if (this.env) this.env.update(dt, { building: this.camMode === 'play', cine: this.camMode === 'cine' || this.camMode === 'showcase' });
    const k = 1 - Math.exp(-dt * rate);
    if (!this._camInit) {
      cam.position.copy(tp);
      this._look = tl.clone();
      this._camInit = true;
    }
    cam.position.lerp(tp, k);
    // cuánto le falta a la cámara para llegar a su encuadre (relativo a la distancia al objetivo)
    this.camErr = cam.position.distanceTo(tp) / Math.max(1e-3, tp.distanceTo(tl));
    this._look.lerp(tl, k);
    cam.lookAt(this._look);
    cam.fov += (fov - cam.fov) * Math.min(1, k * 2);
    // Plano cercano proporcional a la distancia al punto de mira: con 0.1 fijo y la cámara a 20–40 u
    // el buffer de profundidad (16/24 bits en muchos Android) no alcanza a separar caras a pocas
    // milésimas (fondos de zócalo, calcos, franjas) y titilan. Lo cercano siempre queda bien
    // adelante del 12 % del camino (las piezas llegan de costado, no desde la cámara). Con la cámara
    // cerca (explorar con zoom, conectores chicos) vuelve a 0.05: ahí la precisión sobra.
    const dLook = cam.position.distanceTo(this._look);
    cam.near = Math.min(4, Math.max(0.05, (dLook - 4) * 0.12));
    cam.updateProjectionMatrix();
  }

  /**
   * Revelado de módulo: center() devuelve el centro del módulo en mundo (se sigue cada fotograma).
   * Entra en ~0.4 s, se queda, y vuelve suave a la cámara de encastre.
   */
  startReveal(center, { dur = 1.6, zoom = 1.25, orbit = 0.22 } = {}) {
    this.reveal = { center, dur, zoom, orbit, t: 0 };
  }

  _revealWeight(dt) {
    const r = this.reveal;
    r.t += dt;
    const tin = 0.45, tout = 0.55;
    let w;
    if (r.t < tin) w = r.t / tin;
    else if (r.t < r.dur - tout) w = 1;
    else w = Math.max(0, (r.dur - r.t) / tout);
    if (r.t >= r.dur) this.reveal = null;
    return w * w * (3 - 2 * w);
  }

  /** Sombras más amplias para máquinas grandes (modo niveles). */
  /** Sin sombras proyectadas (las piezas flotan). Se conserva por compatibilidad. */
  levelShadows() {}

  setCamMode(mode) {
    if (mode === 'play' && this.camMode !== 'play') this.blend = 0;
    if (mode === 'showcase') this.showcase.t = 0;
    this.camMode = mode;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    if (this.overlay) this.overlay.render(); // capas encima de la escena (lupa del encastre)
  }
}
