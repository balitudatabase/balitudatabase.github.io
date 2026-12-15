// Balitu World’s v9 — Ninja Adventure, Pixel-boy & AAA (CC0).
// Atlas conferido nas pranchas qa-balitu-online/v9-atlas-*.png (coluna, linha):
// Field: grama lisa (3,3), terra lisa (3,0), bordas TL/T/TR/L/R/BL/B/BR (0,0)/(1,0)/(4,0)/(0,1)/(4,1)/(0,2)/(1,2)/(2,2).
// Water: miolo liso (11,0). Nature: árvore inteira começa em (0,0), mede 2×3.
// House: casa inteira começa em (0,0), mede 4×4; cerca vertical é a peça (10,4).
const BALITU_HORA_TESTE = new URL(location.href).searchParams.has("hora")
    ? Math.max(
        0,
        Math.min(23, Number(new URL(location.href).searchParams.get("hora"))),
      )
    : null,
  BALITU_CHUVA_TESTE = new URL(location.href).searchParams.get("chuva") === "1";
document.head.insertAdjacentHTML(
  "beforeend",
  '<style>#dpad{display:none!important}.janela{background:linear-gradient(135deg,rgba(9,25,66,.93),rgba(20,52,104,.88))!important;background-image:none!important;border-color:#bfe9ff!important;box-shadow:0 3px 0 #07132e,0 8px 20px #0009!important}#dialogo{background:linear-gradient(135deg,rgba(7,20,59,.94),rgba(21,58,119,.9))!important}#dialogo:has(.textoRpg)::after{content:"▾";position:absolute;right:13px;bottom:8px;color:#fff6b6;font-size:22px;animation:balitu-seta .65s steps(2,end) infinite}@keyframes balitu-seta{50%{opacity:.2;transform:translateY(3px)}}#capa.sumir{display:none!important}</style>',
);
setTimeout(() => {
  let c = document.querySelector("#tela"),
    down = 0,
    last = 0;
  if (!c) return;
  c.addEventListener(
    "pointerdown",
    (e) => {
      if (e.isTrusted) down = e.pointerId;
    },
    true,
  );
  c.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== down || performance.now() - last < 90) return;
      last = performance.now();
      c.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          clientX: e.clientX,
          clientY: e.clientY,
        }),
      );
    },
    true,
  );
  for (let t of ["pointerup", "pointercancel"])
    c.addEventListener(
      t,
      (e) => {
        if (e.pointerId === down) down = 0;
      },
      true,
    );
}, 0);
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    cv = $("#tela"),
    g = cv.getContext("2d"),
    mini = $("#mini"),
    mg = mini.getContext("2d"),
    T = 32,
    url = new URL(location.href),
    SERV = (
      /^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(
        url.searchParams.get("servidor") || "",
      )
        ? url.searchParams.get("servidor")
        : "wss://balitu-porteiro.alaorfrangullysjunior.workers.dev"
    ).replace(/\/$/, ""),
    ART = "/balitu-online-arte/";
  const CHARACTERS = ["Pessoa01","Pessoa02","Pessoa03","Pessoa04","Pessoa05","Pessoa06","Pessoa07","Pessoa08","Pessoa09","Pessoa10","Pessoa11","Pessoa12","Pessoa13","Pessoa14","Pessoa15","Pessoa16"],
    NPC_SKIN = {
      sonia: "Woman",
      jorge: "OldMan",
      rosa: "Villager4",
      rita: "NinjaRed",
      paulo: "Villager",
      dora: "NinjaYellow",
      nina: "Princess",
      beto: "Hunter",
      tiao: "OldMan2",
      vulto: "NinjaDark",
      prof: "NinjaMageOrange",
      delegado: "Inspector",
      pol1: "Samurai",
      pol2: "Samurai",
      contador: "Noble",
    },
    VEL = 7,
    FOLGA_REDE = 100,
    BLOQUEIO = new Set([
      "T",
      "~",
      "k",
      "v",
      "D",
      "t",
      "g",
      "r",
      "w",
      "F",
      "X",
      "C",
      "A",
      "B",
      "E",
      "M",
      "V",
      "R",
      "o",
      "u",
      "*",
    ]);
  const FILES = [
      "Backgrounds/Tilesets/TilesetField.png",
      "Backgrounds/Tilesets/TilesetNature.png",
      "Backgrounds/Tilesets/TilesetWater.png",
      "Backgrounds/Tilesets/TilesetHouse.png",
      "Backgrounds/Tilesets/TilesetFloor.png",
      "Backgrounds/Tilesets/TilesetElement.png",
      "Actor/Character/Shadow.png",
      "Actor/Animal/Dog/SpriteSheet.png",
      "Actor/Animal/CatOrange/SpriteSheet.png",
      "Actor/Animal/Chicken/SpriteSheetWhite.png",
      "FX/Particle/Leaf.png",
      "UI/Dialog/DialogBox.png",
      "UI/Theme/Theme Wood/nine_path_panel.png",
      "UI/Theme/Theme Wood/button_normal.png",
      "UI/Skill Icon/Items & Weapon/Money.png",
      "UI/Skill Icon/Job & Action/Talk.png",
      ...CHARACTERS.map((n) => "Actor/Character/" + n + "/SpriteSheet.png"),
    ],
    images = {},
    ents = new Map(),
    chunks = new Map(),
    keys = new Set(),
    OBRAS = new Map(),
    // Falas vivem no canvas: acompanham a posição interpolada e ficam acima
    // da cenografia, em vez de ficarem presas a um elemento do DOM.
    falas = new Map();
  let ws,
    W = 0,
    H = 0,
    MAPA = "",
    NPCS = [],
    MARC = [],
    SEG = [],
    LOTES = [],
    PLACAS = [],
    INFO = {},
    CORES = [],
    eu,
    id = "",
    fid = "",
    con = false,
    ready = false,
    sc = 1,
    vw = 0,
    vh = 0,
    cam = { x: 0, y: 0 },
    target = { x: 0, y: 0 },
    last = 0,
    fps = 60,
    badFps = 0,
    quality = localStorage.balituGrafico || "bonito",
    walkTimer = 0,
    ultimoEixo = "y",
    obra = false,
    acao = "piso",
    cor = "#efe2c4",
    pickerOpen = false,
    miniMapa = null;
  const key = (f) => f.replace(/[^a-z0-9]/gi, "_"),
    I = (f) => images[key(f)],
    crop = (z, im, sx, sy, sw, sh, x, y, w = sw * 2, h = sh * 2) =>
      im && z.drawImage(im, sx, sy, sw, sh, x, y, w, h),
    send = (m) => {
      if (ws?.readyState === 1) ws.send(JSON.stringify(m));
    },
    hash = (s) => {
      let h = 2166136261;
      for (let c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      return h >>> 0;
    };
  function loadArt() {
    let done = 0;
    $("#capaTxt").textContent = "Preparando a arte Ninja Adventure… 0%";
    return Promise.all(
      FILES.map(
        (f) =>
          new Promise((ok) => {
            let im = new Image();
            im.onload = () => {
              images[key(f)] = im;
              done++;
              $("#capaTxt").textContent =
                "Preparando a arte Ninja Adventure… " +
                Math.round((done * 100) / FILES.length) +
                "%";
              $("#loadBar").style.width =
                Math.round((done * 100) / FILES.length) + "%";
              ok();
            };
            im.onerror = () => {
              done++;
              console.warn("Arte não carregou:", f);
              ok();
            };
            im.src = ART + f;
          }),
      ),
    ).then(() => {
      ready = true;
      window.__balituAbertura?.pronta?.();
      $("#btnEntrar").disabled = false;
      $("#capaTxt").textContent =
        "Arte pronta. Escolha seu personagem ou entre no mundo.";
      conectar();
    });
  }
  async function token() {
    try {
      let r = await fetch("/api/nuvem/meu-token", { cache: "no-store" });
      return r.ok ? (await r.json()).token : null;
    } catch (e) {
      console.error(e);
      return null;
    }
  }
  async function conectar() {
    if (ws || !ready) return;
    $("#capaTxt").textContent = "Conectando ao mundo…";
    let t = await token();
    if (!t) {
      $("#capaTxt").textContent =
        "Entre com sua conta Google no site para jogar.";
      return;
    }
    ws = new WebSocket(SERV + "/mundo?t=" + encodeURIComponent(t));
    let mine = ws;
    mine.onmessage = (e) => {
      try {
        receber(JSON.parse(e.data));
      } catch (err) {
        console.error("Balitu World’s:", err);
        setTimeout(() => {
          throw err;
        });
      }
    };
    mine.onerror = (e) => console.error("WebSocket Balitu:", e);
    mine.onclose = () => {
      if (ws === mine) {
        ws = null;
        con = false;
        setTimeout(() => !con && conectar(), 1500);
      }
    };
  }
  function receber(m) {
    if (m.t === "oi") {
      id = m.eu;
      fid = m.fid;
      W = m.w;
      H = m.h;
      MAPA = m.mapa;
      NPCS = m.npcs || [];
      MARC = m.marcadores || [];
      SEG = m.segredos || [];
      LOTES = m.lotes || [];
      PLACAS = m.placas || [];
      CASA = !!m.casa;
      ZONAS_C = m.zonas || [];
      if (m.imagem && (!casaImg || casaImg.dataset.src !== m.imagem)) { casaImg = new Image(); casaImg.dataset.src = m.imagem; casaImg.onload = () => miniBase(); casaImg.src = ART + m.imagem; }
      if (!m.imagem) casaImg = null;
      if (CASA) { BLOQUEIO.clear(); for (const b of ["F", "M", "T"]) BLOQUEIO.add(b); tamanho(); }
      INFO = m.pecasInfo || {};
      CORES = m.cores || [];
      cor = CORES[0] || cor;
      OBRAS.clear();
      for (let q of m.pecas || [])
        OBRAS.set(q[0] + ":" + q[1], {
          tipo: q[2],
          cor: q[3],
          hp: q[4],
          camada: q[1],
        });
      chunks.clear();
      con = true;
      $("#capa").classList.add("sumir");
      setTimeout(() => ($("#capa").style.display = "none"), 250);
      miniBase();
      return;
    }
    if (m.t === "v") return atualizar(m);
    if (m.t === "obra") {
      if (m.lotes) LOTES = m.lotes;
      for (let q of m.p || []) {
        let k = q[0] + ":" + q[1];
        q[2]
          ? OBRAS.set(k, { tipo: q[2], cor: q[3], hp: q[4], camada: q[1] })
          : OBRAS.delete(k);
      }
      return;
    }
    if (m.t === "chat") chat(m);
    if (m.t === "falaNpc") mostrarFala(m.id, m.txt);
    if (m.t === "aviso") aviso(m.txt);
    if (m.t === "pong")
      $("#ping").textContent =
        Math.round(performance.now() - m.at) + " ms · " + m.n + " online";
  }
  function longe(a, b, x, y, n = 3) {
    return Math.max(Math.abs(a - x), Math.abs(b - y)) > n;
  }
  function ponto(e, x, y) {
    let q = e.fila.at(-1);
    return q && q.x === x && q.y === y;
  }
  function atualizar(m) {
    let now = performance.now(),
      v = new Set();
    for (let a of m.e || []) {
      let [eid, tipo, x, y, dir, hp, look, nome, flags, nivel, afid, site, roupa] = a;
      v.add(eid);
      let e = ents.get(eid),
        local = eid === id;
      if (!e)
        e = {
          id: eid,
          x,
          y,
          dx: x,
          dy: y,
          fila: [],
          folga: 0,
          passos: 0,
          parado: true,
          local,
          plano: [],
          andarAte: 0,
        };
      else if (!local && (e.x !== x || e.y !== y)) {
        if (longe(e.dx, e.dy, x, y)) {
          // Um pacote atrasado nÃ£o pode teletransportar outro jogador. Troca
          // a previsÃ£o antiga pelo ponto autoritativo, que Ã© alcanÃ§ado pela
          // mesma interpolaÃ§Ã£o usada em passos normais.
          e.fila = [{ x, y }];
          e.folga = 0;
        } else if (!ponto(e, x, y)) {
          let vazia = !e.fila.length;
          e.fila.push({ x, y });
          if (vazia && now - (e.movEm || 0) > 400) e.folga = now + FOLGA_REDE;
        }
      }
      Object.assign(e, {
        tipo,
        x,
        y,
        dir,
        look,
        nome,
        flags,
        fid: afid,
        nivel,
        site: site || null,
        roupa: roupa || null,
        local,
      });
      if (local) {
        let d = Math.max(Math.abs(e.dx - x), Math.abs(e.dy - y));
        if (d > 4) {
          // Mesmo depois de uma reconexÃ£o ou de um servidor atrasado, mantenha
          // os pÃ©s no chÃ£o: abandona o plano local e alcanÃ§a a posiÃ§Ã£o
          // confirmada suavemente no prÃ³ximo quadro, sem salto visual.
          e.plano = [];
          e.andarAte = 0;
        }
      }
      ents.set(eid, e);
    }
    for (let k of ents.keys()) if (!v.has(k)) ents.delete(k);
    if (m.eu) {
      eu = m.eu;
      hud();
    }
  }
  function moverVisual(e, alvoX, alvoY, dt) {
    if (Math.max(Math.abs(alvoX - e.dx), Math.abs(alvoY - e.dy)) > 3) { e.dx = alvoX; e.dy = alvoY; e.parado = false; return; }
    let ox = e.dx,
      oy = e.dy,
      dx = alvoX - e.dx,
      dy = alvoY - e.dy,
      d = Math.max(Math.abs(dx), Math.abs(dy)),
      atraso =
        (e.fila?.length || 0) +
        (e.local && !e.plano?.length
          ? Math.max(
              0,
              Math.max(Math.abs(e.x - e.dx), Math.abs(e.y - e.dy)) - 1,
            )
          : 0),
      // O jogador local nunca acelera para "alcançar" o servidor: essa antiga
      // compensação podia exceder uma casa por ciclo e parecia um salto. Cada
      // casa é percorrida sempre a VEL constante; só os remotos recuperam uma
      // fila atrasada, sem ultrapassar a velocidade máxima normal.
      passo =
        ((e.local ? VEL : Math.min(VEL, 5.5 * (1 + Math.min(0.25, Math.max(0, atraso - 1) * 0.1)))) *
          (e.correndo > performance.now() ? 1.5 : 1) *
          dt) /
        1000;
    if (d <= passo || d < 0.0001) {
      e.dx = alvoX;
      e.dy = alvoY;
    } else {
      e.dx += (dx / d) * passo;
      e.dy += (dy / d) * passo;
    }
    let andou = Math.hypot(e.dx - ox, e.dy - oy);
    if (andou > 0.0001) e.movEm = performance.now();
    e.passos = (e.passos || 0) + andou;
    e.parado = andou < 0.0001;
    if (andou > 0.0001) {
      e.dir =
        Math.abs(e.dy - oy) >= Math.abs(e.dx - ox)
          ? e.dy > oy
            ? 2
            : 0
          : e.dx > ox
            ? 1
            : 3;
    }
  }
  function animar(now, dt) {
    for (let e of ents.values()) {
      if (e.local) {
        if (e.plano?.length) {
          let p = e.plano[0];
          moverVisual(e, p.x, p.y, dt);
          if (Math.hypot(e.dx - p.x, e.dy - p.y) < 0.002) {
            e.plano.shift();
            if (!e.plano.length) {
              e.fim = { x: p.x, y: p.y };
              e.esperaAte = now + 700;
            }
          }
        } else if (e.andarAte > now) {
          let d = e.andar;
          moverVisual(e, e.dx + d.x * 2, e.dy + d.y * 2, dt);
        } else if (
          e.fim &&
          now < e.esperaAte &&
          (e.x !== e.fim.x || e.y !== e.fim.y)
        ) {
          e.parado = true;
        } else if (
          Math.max(Math.abs(e.x - e.dx), Math.abs(e.y - e.dy)) > 0.002
        ) {
          e.fim = null;
          moverVisual(e, e.x, e.y, dt);
        } else {
          e.parado = true;
        }
      } else if (e.fila?.length && now >= e.folga) {
        let p = e.fila[0];
        moverVisual(e, p.x, p.y, dt);
        if (Math.hypot(e.dx - p.x, e.dy - p.y) < 0.002) e.fila.shift();
      } else e.parado = true;
    }
  }
  function caminhoLocal(tx, ty) {
    let me = ents.get(id);
    if (!me || BLOQUEIO.has(tile(tx, ty))) return [];
    let sx = Math.round(me.dx),
      sy = Math.round(me.dy),
      ini = sx + "," + sy,
      fila = [[sx, sy]],
      de = new Map([[ini, null]]),
      fim = null;
    for (let n = 0; n < fila.length && n < 6000; n++) {
      let [x, y] = fila[n];
      if (x === tx && y === ty) {
        fim = x + "," + y;
        break;
      }
      // Sem atalhos diagonais: cada destino é a próxima casa cardinal.
      for (let par of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        let X = x + par[0],
          Y = y + par[1],
          k = X + "," + Y;
        if (
          !de.has(k) &&
          X >= 0 &&
          Y >= 0 &&
          X < W &&
          Y < H &&
          !BLOQUEIO.has(tile(X, Y)) &&
          !NPCS.some((n) => n.x === X && n.y === Y)
        ) {
          de.set(k, [x, y]);
          fila.push([X, Y]);
        }
      }
    }
    if (!fim) return [];
    let r = [];
    for (let k = fim; k !== ini; ) {
      let [x, y] = k.split(",").map(Number);
      r.unshift({ x, y });
      let p = de.get(k);
      k = p[0] + "," + p[1];
    }
    return r;
  }
  function preverIr(x, y) {
    let e = ents.get(id);
    if (e) {
      e.plano = caminhoLocal(x, y);
      let p = e.plano[0];
      // A direção já muda antes do primeiro quadro desenhado.
      if (p) {
        let dx = p.x - Math.round(e.dx),
          dy = p.y - Math.round(e.dy);
        if (dx || dy) e.dir = dy < 0 ? 0 : dy > 0 ? 2 : dx > 0 ? 1 : 3;
      }
      e.andarAte = 0;
    }
  }
  function preverAndar(x, y) {
    let e = ents.get(id);
    if (e) {
      e.plano = [];
      e.andar = { x, y };
      if (x || y) e.dir = y < 0 ? 0 : y > 0 ? 2 : x > 0 ? 1 : 3;
      e.andarAte = performance.now() + 840;
      e.parado = false;
    }
  }
  function tamanho() {
    let r = cv.getBoundingClientRect(),
      d = Math.min(3, devicePixelRatio || 1);
    cv.width = Math.max(1, (r.width * d) | 0);
    cv.height = Math.max(1, (r.height * d) | 0);
    // No celular, 48 px deixam nove casas legÃ­veis. No PC, 72 px dÃ£o a
    // leitura mais fechada do RPG Maker (cerca de 18 casas em 1280 px).
    // A escala inclui o DPR porque o canvas usa pixels fÃ­sicos.
    // Câmera aberta: pelo menos 13 casas no celular e 24–28 no PC.
    const tileNaTela = CASA && !(r.height > r.width && r.width <= 760) ? Math.max(18, Math.min(r.width / W, (r.height - 40) / H)) : r.width <= 760 ? 31 : 48;
    sc = (tileNaTela * d) / T;
    vw = cv.width / sc;
    vh = cv.height / sc;
    g.imageSmoothingEnabled = false;
  }
  const tile = (x, y) =>
      x < 0 || y < 0 || x >= W || y >= H ? "T" : MAPA[y * W + x],
    base = (c) =>
      ({
        T: ".",
        t: ".",
        g: ".",
        ",": ".",
        r: "p",
        w: "p",
        d: "p",
        X: "p",
        k: "p",
        v: "p",
        D: "p",
        F: "p",
        h: ".",
        ":": "p",
        q: "p",
        "=": "p",
        a: "p",
        s: "p",
        c: "p",
        C: "p",
        A: "p",
        B: "p",
        E: "p",
        M: "p",
        V: "p",
        R: "p",
      })[c] || c;
  const FIELD = "Backgrounds/Tilesets/TilesetField.png",
    FLOOR = "Backgrounds/Tilesets/TilesetFloor.png",
    WATER = "Backgrounds/Tilesets/TilesetWater.png",
    NATURE = "Backgrounds/Tilesets/TilesetNature.png",
    HOUSE = "Backgrounds/Tilesets/TilesetHouse.png";
  const cut = (z, file, c, r, x, y, w = T, h = T) =>
      crop(z, I(file), c * 16, r * 16, 16, 16, x, y, w, h),
    earthAt = (x, y) => base(tile(x, y)) === "p",
    // A ponte cobre o leito: ela conta como água para não criar uma margem
    // interna, invertida, ao lado das tábuas.
    waterAt = (x, y) => {
      const c = tile(x, y);
      return c === "~" || c === "=";
    };
  function dirt(z, x, y, gx, gy) {
    let u = earthAt(gx, gy - 1),
      d = earthAt(gx, gy + 1),
      l = earthAt(gx - 1, gy),
      r = earthAt(gx + 1, gy),
      p = [3, 0];
    // Atlas conferido: linha 0 é a margem de cima; linha 2 a de baixo.
    // Coluna 0 fica à esquerda e 4 à direita, inclusive nos quatro cantos.
    if (!u && !l) p = [0, 0];
    else if (!u && !r) p = [4, 0];
    else if (!d && !l) p = [0, 2];
    else if (!d && !r) p = [2, 2];
    else if (!u) p = [1, 0];
    else if (!d) p = [1, 2];
    else if (!l) p = [0, 1];
    else if (!r) p = [4, 1];
    if (u && d && l && r && hash(gx + ":" + gy) % 4 === 0)
      cut(z, FLOOR, 1 + (hash(gx + ":" + gy) % 4), 5, x * T, y * T);
    else cut(z, FIELD, p[0], p[1], x * T, y * T);
  }
  function water(z, x, y, gx, gy) {
    let u = waterAt(gx, gy - 1),
      d = waterAt(gx, gy + 1),
      l = waterAt(gx - 1, gy),
      r = waterAt(gx + 1, gy),
      X = x * T,
      Y = y * T;
    // As peças de margem do atlas têm pontas brancas por tile. Em uma margem
    // longa elas viram uma escada serrilhada. A água continua pixelada, mas a
    // borda agora é uma linha contínua, com os cantos definidos pelo mapa.
    z.fillStyle = "#72b4c8";
    z.fillRect(X, Y, T, T);
    z.fillStyle = "#82c5d2";
    if (hash("agua:" + gx + ":" + gy) % 3 === 0) {
      z.fillRect(X + 8, Y + 9, 10, 1);
      z.fillRect(X + 13, Y + 10, 7, 1);
    }
    z.fillStyle = "#d5f1e4";
    if (!u) z.fillRect(X, Y, T, 1);
    if (!d) z.fillRect(X, Y + T - 1, T, 1);
    if (!l) z.fillRect(X, Y, 1, T);
    if (!r) z.fillRect(X + T - 1, Y, 1, T);
    z.fillStyle = "#3a91aa";
    if (!u) z.fillRect(X, Y + 1, T, 2);
    if (!d) z.fillRect(X, Y + T - 3, T, 2);
    if (!l) z.fillRect(X + 1, Y, 2, T);
    if (!r) z.fillRect(X + T - 3, Y, 2, T);
  }
  function detalheChao(z, raw, x, y, gx, gy) {
    let n = hash("chao:" + gx + ":" + gy),
      X = x * T,
      Y = y * T;
    if (raw === "." && n % 5 === 0) {
      z.fillStyle = n % 2 ? "#55983e" : "#8fc64c";
      z.fillRect(X + 5 + (n % 13), Y + 7 + ((n >>> 4) % 15), 2, 4);
      z.fillRect(X + 7 + (n % 13), Y + 9 + ((n >>> 4) % 15), 3, 2);
    } else if ((raw === "p" || raw === ":" || raw === "a") && n % 7 === 0) {
      z.fillStyle = "#d78d50";
      z.fillRect(X + 7 + (n % 15), Y + 8 + ((n >>> 5) % 14), 3, 1);
      z.fillRect(X + 9 + (n % 12), Y + 10 + ((n >>> 5) % 14), 1, 2);
    }
  }
  function ground(z, c, x, y, gx, gy) {
    if (CASA) return chaoCasa(z, c, x, y, gx, gy);
    let raw = c;
    c = base(c);
    if (raw === "=") cut(z, WATER, 0, 12, x * T, y * T);
    else if (c === ".") cut(z, FIELD, 3, 3, x * T, y * T);
    else if (c === "~") water(z, x, y, gx, gy);
    else dirt(z, x, y, gx, gy);
    detalheChao(z, raw, x, y, gx, gy);
  }
  function chunk(cx, cy) {
    let k = cx + ":" + cy;
    if (chunks.has(k)) return chunks.get(k);
    let C = document.createElement("canvas");
    C.width = 16 * T;
    C.height = 12 * T;
    let z = C.getContext("2d");
    z.imageSmoothingEnabled = false;
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 16; x++) {
        let gx = cx * 16 + x,
          gy = cy * 12 + y;
        ground(z, tile(gx, gy), x, y, gx, gy);
      }
    chunks.set(k, C);
    return C;
  }
  function tree(x, y) {
    // As duas copas completas da primeira linha do atlas: outras células são
    // fragmentos de copa/tronco e não podem aparecer isoladas no mapa.
    const p = [[0, 0], [1, 0]][hash("arvore:" + x + ":" + y) % 2];
    crop(g, I(NATURE), p[0] * 32, p[1] * 32, 32, 32, x * T - 16, y * T - 32, 64, 64);
  }
  function shrub(x, y, variant = 0) {
    // Os recortes pequenos do atlas deixam um halo circular translÃºcido.
    // Este arbusto Ã© composto apenas de pixels opacos e sempre ocupa uma
    // silhueta inteira, inclusive a base e a sombra no chÃ£o.
    const X = x * T,
      Y = y * T,
      shift = variant % 2;
    g.fillStyle = "#315a31";
    g.fillRect(X + 5, Y + 24, 23, 4);
    g.fillStyle = "#173c2a";
    g.fillRect(X + 8, Y + 9, 16, 17);
    g.fillRect(X + 5, Y + 13, 22, 10);
    g.fillRect(X + 10, Y + 6, 12, 4);
    g.fillStyle = "#397a3e";
    g.fillRect(X + 7, Y + 14, 18, 9);
    g.fillRect(X + 10, Y + 10, 13, 7);
    g.fillStyle = shift ? "#6eae45" : "#62a542";
    g.fillRect(X + 11, Y + 11, 7, 4);
    g.fillRect(X + 8 + shift * 5, Y + 16, 8, 4);
    g.fillStyle = "#a8cf58";
    g.fillRect(X + 13, Y + 10, 3, 2);
  }
  function grassTuft(x, y) {
    const X = x * T,
      Y = y * T;
    g.fillStyle = "#34733b";
    g.fillRect(X + 10, Y + 22, 2, 5);
    g.fillRect(X + 14, Y + 19, 2, 8);
    g.fillRect(X + 18, Y + 21, 2, 6);
    g.fillStyle = "#8dbe4d";
    g.fillRect(X + 12, Y + 21, 2, 4);
    g.fillRect(X + 16, Y + 20, 2, 5);
  }
  function fence(x, y) {
    cut(g, HOUSE, 10, 4, x * T, y * T);
  }
  function building(x, y) {
    crop(g, I(HOUSE), 0, 0, 64, 64, x * T, y * T - 64, 128, 128);
  }
  const SITE_LABEL = {
      C: "CINEMA",
      A: "FLIPERAMA",
      B: "BIBLIOTECA",
      E: "ESCOLA",
      M: "MUSEU",
      V: "PRACA",
      R: "RADIO",
    },
    ELEMENT = "Backgrounds/Tilesets/TilesetElement.png";
  function propSite(c, x, y) {
    if (c === "C") {
      crop(g, I(ELEMENT), 9 * 16, 0, 16, 16, x * T + 32, y * T - 24, 32, 32);
      for (let n = 0; n < 3; n++)
        crop(
          g,
          I(ELEMENT),
          11 * 16,
          0,
          16,
          16,
          (x + n) * T,
          y * T + 116,
          32,
          32,
        );
    } else if (c === "A") {
      crop(
        g,
        I(ELEMENT),
        8 * 16,
        3 * 16,
        16,
        16,
        x * T + 32,
        y * T - 24,
        32,
        32,
      );
      for (let n = 0; n < 3; n++)
        crop(
          g,
          I(ELEMENT),
          3 * 16,
          7 * 16,
          16,
          16,
          (x + n) * T,
          y * T + 116,
          32,
          32,
        );
    } else if (c === "B") {
      crop(
        g,
        I(ELEMENT),
        3 * 16,
        7 * 16,
        32,
        32,
        x * T + 30,
        y * T - 42,
        64,
        64,
      );
      for (let n = 0; n < 3; n++)
        crop(
          g,
          I(ELEMENT),
          6 * 16,
          13 * 16,
          16,
          16,
          (x + n) * T,
          y * T + 116,
          32,
          32,
        );
    } else if (c === "M")
      crop(g, I(ELEMENT), 4 * 16, 0, 16, 16, x * T + 34, y * T - 24, 32, 32);
    else if (c === "R")
      crop(
        g,
        I(ELEMENT),
        6 * 16,
        3 * 16,
        16,
        16,
        x * T + 32,
        y * T - 24,
        32,
        32,
      );
  }
  function decor(x0, x1, y0, y1, alto) {
    if (CASA) return moveisCasa();
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        let c = tile(x, y),
          l = tile(x - 1, y),
          u = tile(x, y - 1);
        const grupoArvores = tile(x - 1, y) === "T" || tile(x + 1, y) === "T" || tile(x, y - 1) === "T" || tile(x, y + 1) === "T";
        if (c === "T" && (!grupoArvores || (x + y) % 2 === 0))
          alto.push({ x, y: y + 1, desenhar: () => tree(x, y) });
        else if (c === ",") shrub(x, y, hash("arbusto:" + x + ":" + y));
        else if (c === "g" && (x * 7 + y * 11) % 3 === 0) grassTuft(x, y);
        else if (c === "F")
          alto.push({ x, y: y + 1, desenhar: () => fence(x, y) });
        else if ((c === "r" || SITE_LABEL[c]) && l !== c && u !== c)
          alto.push({
            x,
            y: y + 2,
            desenhar: () => {
              building(x, y);
              if (SITE_LABEL[c]) {
                propSite(c, x, y);
                text(SITE_LABEL[c], x * T + 64, y * T - 54, "#fff3bd", 8);
              }
            },
          });
        else if (c === "*")
          alto.push({
            x,
            y: y + 1,
            desenhar: () =>
              crop(g, I(ELEMENT), 1 * 16, 0, 16, 16, x * T, y * T - 16, 32, 32),
          });
        else if (c === "o")
          alto.push({
            x,
            y: y + 1,
            desenhar: () =>
              crop(
                g,
                I(ELEMENT),
                6 * 16,
                9 * 16,
                16,
                16,
                x * T,
                y * T - 12,
                32,
                32,
              ),
          });
        else if (c === "u")
          alto.push({
            x,
            y: y + 1,
            desenhar: () =>
              crop(g, I(ELEMENT), 1 * 16, 0, 16, 16, x * T, y * T - 16, 32, 32),
          });
        else if (c === "X")
          alto.push({
            x,
            y: y + 1,
            desenhar: () =>
              crop(
                g,
                I(ELEMENT),
                0,
                10 * 16,
                32,
                32,
                x * T - 16,
                y * T - 28,
                64,
                64,
              ),
          });
      }
  }
  function skin(e) {
    if (CHARACTERS.includes(e.look)) return e.look;
    let n = NPCS.find((q) => q.n === e.nome || q.id === e.id);
    return (
      n?.personagem ||
      NPC_SKIN[n?.id] ||
      CHARACTERS[hash(e.nome || e.id) % CHARACTERS.length]
    );
  }
  function person(e) {
    let f = e.parado ? 1 : [0, 1, 2, 1][Math.floor((e.passos || 0) * 4) % 4],
      im = I("Actor/Character/" + skin(e) + "/SpriteSheet.png"),
      X = Math.round((e.dx ?? e.x) * T),
      Y = Math.round((e.dy ?? e.y) * T),
      // Protocolo: 0 cima, 1 direita, 2 baixo, 3 esquerda. No atlas, as
      // colunas laterais são 3 (direita) e 2 (esquerda), não o contrário.
      col = [1, 3, 0, 2][e.dir ?? 2];
    crop(
      g,
      I("Actor/Character/Shadow.png"),
      0,
      0,
      12,
      7,
      X + 5,
      Y + 25,
      22,
      8,
    );
    const pessoa = skin(e).startsWith("Pessoa"), gente = skin(e).startsWith("Gente") || pessoa;
    if (im && e.roupa && !gente) im = tingir(im, e.roupa, skin(e));
    const grande = gente && CASA && casaImg ? 1 : 0, sobe = grande * 24;
    // Pessoa01..16 (2026-12-15): folha 4x4 de quadros 48x72; linhas baixo, esquerda, direita, cima; coluna 1 = parado.
    const linhaP = (d) => [3, 2, 0, 1][d ?? 2],
      colP = e.parado ? 1 : Math.floor((e.passos || 0) * 2) % 4;
    const quadro = (d, c, x, y, w, h) => {
      if (!im) return;
      if (pessoa) crop(g, im, c * 48, linhaP(d) * 72, 48, 72, x, y, w, h);
      else crop(g, im, [1, 3, 0, 2][d ?? 2] * 32, (c === 3 ? 1 : c) * 48, 32, 48, x, y, w, h);
    };
    const tx = Math.round(e.dx ?? e.x), ty = Math.round(e.dy ?? e.y),
      noLugar = Math.abs((e.dx ?? e.x) - tx) < 0.05 && Math.abs((e.dy ?? e.y) - ty) < 0.05 && e.parado !== false,
      lugarSite = e.site?.lugar, tp = performance.now() / 1000 + (hash(e.id || "") % 50) / 7;
    const sentado = grande && noLugar && lugarSite === "cinema" && e.dir === 0 && [20, 22, 24, 26, 28].includes(tx) && (ty === 8 || ty === 10);
    const naMaquina = grande && noLugar && lugarSite === "fliperama" && e.dir === 0 && [6, 8, 10, 12, 14].includes(tx) && ty === 8;
    const naPoltrona = grande && noLugar && lugarSite === "biblioteca" && tx === 40 && ty === 10;
    const lendo = grande && noLugar && lugarSite === "biblioteca" && !naPoltrona && e.dir === 2;
    const CARTEIRA = { "6,20": [206, 610], "10,20": [316, 610], "13,20": [424, 610], "6,22": [206, 682], "10,22": [316, 682], "13,22": [424, 682] };
    const carteira = grande && noLugar && lugarSite === "escola" && e.dir === 0 && CARTEIRA[tx + "," + ty];
    const olhando = grande && noLugar && (lugarSite === "galeria" || lugarSite === "fotos") && e.dir === 0;
    const celular = grande && noLugar && (lugarSite === "sala" || lugarSite === "praca") && e.dir === 2;
    const fixo = sentado || naMaquina || naPoltrona || carteira;
    if (sentado) {
      // cinema: sentado de costas; o encosto da poltrona (da própria imagem) vai por cima
      quadro(0, 1, X - 8, Y - 30, 48, 72);
      g.drawImage(casaImg, X - 14, Y + 8, 60, 40, X - 14, Y + 8, 60, 40);
    } else if (naMaquina) {
      // de costas mexendo na máquina: ombros balançam
      quadro(0, 1, X - 8 + Math.round(Math.sin(tp * 9)), Y - 40 + (Math.sin(tp * 5) > 0.6 ? 1 : 0), 48, 72);
    } else if (naPoltrona) {
      // sentado na poltrona verde, de frente, lendo; braços e assento da poltrona por cima das pernas
      // corpo inteiro até o quadril; as pernas encolhidas na metade da altura = joelhos dobrados no assento
      if (pessoa && im) { crop(g, im, 48, linhaP(2) * 72, 48, 48, 1272, 270, 48, 48); crop(g, im, 48, linhaP(2) * 72 + 48, 48, 24, 1270, 318, 52, 13); }
      else quadro(2, 1, 1272, 268, 48, 72);
      livro(1296, 312, tp);
    } else if (carteira) {
      // na carteira, de costas, escrevendo; a cadeira (da imagem) cobre as pernas
      const [cx, cy] = carteira;
      quadro(0, 1, cx - 24, cy - 6, 48, 72);
      g.drawImage(casaImg, cx - 26, cy + 50, 52, 20, cx - 26, cy + 50, 52, 20);
      lapis(cx + 10, cy + 4, tp);
    } else if (grande) {
      quadro(e.dir, colP, X - 8 + (olhando && Math.sin(tp * 0.8) > 0.7 ? 1 : 0), Y - 40, 48, 72);
      if (lendo) livro(X + 16, Y + 2, tp);
      if (celular) telefone(X + 24, Y + 0, tp);
    } else if (im && gente) quadro(e.dir, pessoa ? colP : f, X, Y - 16, T, T + 16);
    else if (im) crop(g, im, col * 16, f * 16, 16, 16, X, Y - 16, T, T + 16);
    if (e.site && (sentado || naMaquina || !grande || !(naPoltrona || carteira || lendo || olhando || celular))) atividade(e, X + (grande ? 10 : 0), Y - (grande ? 14 : 0));
    if (olhando && e.site) { g.save(); g.globalAlpha = 0.5 + 0.5 * Math.sin(tp * 2); g.font = "900 14px system-ui"; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText("✨", X + 30, Y - 34); g.restore(); }
    if (e.site && fixo) text(e.nome, naPoltrona ? 1296 : carteira ? carteira[0] : X + 16, naPoltrona ? 360 : carteira ? carteira[1] + 76 : Y + (sentado ? 50 : 42), "#fff7d1", 12);
    else if (e.site) {
      if (!grande) text(e.site.icone, X + 16, Y - 31, "#ffe35b", 9);
      text(e.nome, X + 16, grande ? Y - 46 : Y - 43, "#fff7d1", grande ? 15 : 9);
      let aco = e.site.acao || "no site",
        t = e.site.titulo
          ? aco + " " + String(e.site.titulo).slice(0, 20)
          : aco;
      text(t, X + 16, grande ? Y - 62 : Y - 54, "#dcecff", grande ? 12 : 7);
    } else if (e.nome) text(e.nome, X + 16, Y - 20 - sobe, "#fff7d1", grande ? 15 : 9);
  }
  function linhasFala(txt) {
    const limite = 19,
      max = 3,
      palavras = String(txt || "").replace(/\s+/g, " ").trim().split(" ");
    let linhas = [],
      linha = "";
    for (let palavra of palavras) {
      while (palavra.length > limite) {
        if (linha) linhas.push(linha);
        linhas.push(palavra.slice(0, limite - 1) + "-");
        linha = "";
        palavra = palavra.slice(limite - 1);
      }
      let proxima = linha ? linha + " " + palavra : palavra;
      if (proxima.length > limite) {
        if (linha) linhas.push(linha);
        linha = palavra;
      } else linha = proxima;
      if (linhas.length >= max) break;
    }
    if (linha && linhas.length < max) linhas.push(linha);
    if (linhas.length > max) linhas.length = max;
    if (palavras.join(" ").length > linhas.join(" ").replace(/-/g, "").length)
      linhas[linhas.length - 1] = linhas.at(-1).slice(0, Math.max(1, limite - 1)) + "…";
    return linhas.length ? linhas : ["…"];
  }
  function mostrarFala(eid, txt) {
    txt = String(txt || "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (txt) falas.set(String(eid), { txt, ate: performance.now() + 5000 });
  }
  function balao(e, fala) {
    const linhas = linhasFala(fala.txt),
      largura = Math.max(52, Math.min(116, Math.max(...linhas.map((l) => l.length)) * 6 + 16)),
      altura = linhas.length * 10 + 10,
      X = Math.round((e.dx ?? e.x) * T) + 16,
      fundo = Math.round((e.dy ?? e.y) * T) - 31,
      Y = fundo - altura;
    g.save();
    g.fillStyle = "#fffdf3";
    g.strokeStyle = "#18243a";
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(X - largura / 2, Y, largura, altura, 5);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(X - 5, Y + altura - 1);
    g.lineTo(X, fundo + 6);
    g.lineTo(X + 5, Y + altura - 1);
    g.closePath();
    g.fill();
    g.stroke();
    g.font = "700 7px system-ui";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#172033";
    linhas.forEach((linha, i) => g.fillText(linha, X, Y + 7 + i * 10));
    g.restore();
  }
  function animal(a, x, y, type) {
    let f = Math.floor(a / 250) % 2,
      im =
        type === "cat"
          ? I("Actor/Animal/CatOrange/SpriteSheet.png")
          : type === "chicken"
            ? I("Actor/Animal/Chicken/SpriteSheetWhite.png")
            : I("Actor/Animal/Dog/SpriteSheet.png");
    crop(g, im, f * 16, 0, 16, 16, x * T, y * T - 12, 32, 32);
  }
  function objectPiece(x, y, o) {
    let X = x * T,
      Y = y * T;
    if (o.tipo === "piso") cut(g, FIELD, 3, 0, X, Y);
    else if (o.tipo === "cerca") fence(x, y);
    else if (o.tipo === "planta") cut(g, NATURE, 1, 10, X, Y);
    else cut(g, HOUSE, o.tipo === "porta" ? 2 : 3, 2, X, Y);
  }
  function text(t, x, y, c = "#fff", s = 10) {
    g.font = "800 " + s + "px system-ui";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.strokeStyle = "#172033";
    g.strokeText(t, x, y);
    g.fillStyle = c;
    g.fillText(t, x, y);
  }
  function particles(a, x0, x1, y0, y1) {
    if (CASA) return;
    if (quality === "leve") return;
    let leaf = I("FX/Particle/Leaf.png");
    for (let i = 0; i < 8; i++) {
      let x = x0 + ((i * 17 + a / 120) % Math.max(1, x1 - x0)),
        y = y0 + ((i * 11 + a / 170) % Math.max(1, y1 - y0));
      crop(g, leaf, 0, 0, 16, 16, x * T, y * T, 16, 16);
    }
    if (BALITU_CHUVA_TESTE) {
      g.strokeStyle = "#d4f7ff99";
      for (let i = 0; i < 55; i++) {
        let x = x0 * T + ((i * 43 + a / 2) % Math.max(1, (x1 - x0) * T)),
          y = y0 * T + ((i * 29 + a) % Math.max(1, (y1 - y0) * T));
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 5, y + 12);
        g.stroke();
      }
    }
  }
  function noite() { return 0; }
  // Balitu World's (2026-12-15): a casa. Cada cômodo é uma parte do site. Desenho original em código.
  var casaImg = null,
    CASA = false,
    ZONAS_C = [];
  var COR_COMODO = {
      a: ["#4a2370", "#552a80", "#c86bff"],
      c: ["#7d1a27", "#8e2030", "#ff6b5f"],
      b: ["#24508c", "#2b5d9e", "#70c8ff"],
      e: ["#d8a92a", "#e5b836", "#ffe15b"],
      g: ["#13857f", "#179690", "#67f0d4"],
      s: ["#b06a35", "#bd773f", "#ff9ed2"],
    },
    LETRA_COMODO = { Fliperama: "a", Cinema: "c", Biblioteca: "b", Escola: "e", Galeria: "g", Sala: "s" },
    tintas = new Map();
  function comodoDe(x, y) {
    const z = ZONAS_C.find((q) => x >= q.r[0] && y >= q.r[1] && x <= q.r[2] && y <= q.r[3]);
    return (z && LETRA_COMODO[z.n]) || "s";
  }
  function zonaRet(nome) {
    return (ZONAS_C.find((q) => q.n === nome) || { r: [0, 0, 0, 0] }).r;
  }
  function chaoCasa(z, c, x, y, gx, gy) {
    const X = x * T,
      Y = y * T;
    if (c === "F" || c === "T") {
      z.fillStyle = "#3a2d4c";
      z.fillRect(X, Y, T, T);
      z.fillStyle = "#4f4068";
      z.fillRect(X, Y, T, 5);
      return;
    }
    const k = c === "M" ? comodoDe(gx, gy) : c,
      p = COR_COMODO[k] || COR_COMODO.s;
    z.fillStyle = (gx + gy) % 2 ? p[0] : p[1];
    z.fillRect(X, Y, T, T);
    z.fillStyle = "rgba(255,255,255,.08)";
    z.fillRect(X, Y, T, 1);
    z.fillRect(X, Y, 1, T);
    const cima = tile(gx, gy - 1);
    if (cima === "F" || cima === "T") {
      // parede de frente, clara, com rodapé
      z.fillStyle = "#f6e7c8";
      z.fillRect(X, Y, T, 11);
      z.fillStyle = "#cfa775";
      z.fillRect(X, Y + 11, T, 3);
    }
  }
  function rr(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  const VIVAS = ["#ff4fd8", "#4fd8ff", "#ffe15b", "#7dff8a", "#ff8a3d", "#b07dff"];
  function moveisCasa() {
    if (casaImg) return;
    const t = performance.now();
    // Fliperama: máquinas encostadas na parede
    let [a0, a1, a2] = zonaRet("Fliperama");
    for (let x = a0; x <= a2; x += 2) {
      const X = x * T + 4,
        Y = a1 * T - 12,
        cor = VIVAS[(x / 2) % VIVAS.length | 0];
      rr(X, Y, 26, 42, "#22163a");
      rr(X + 2, Y + 2, 22, 6, cor);
      rr(X + 4, Y + 11, 18, 13, (t / 400 + x) % 2 < 1.7 ? "#0d1430" : cor);
      rr(X + 6, Y + 14, 14, 7, cor + "99");
      rr(X + 3, Y + 28, 20, 5, "#3b2a5c");
      rr(X + 7, Y + 29, 3, 3, "#ff3b3b");
      rr(X + 15, Y + 29, 3, 3, "#ffe15b");
    }
    // Cinema: telão na parede e poltronas vermelhas
    let [c0, c1, c2] = zonaRet("Cinema");
    rr((c0 + 1) * T - 4, (c1 - 1) * T + 6, (c2 - c0 - 1) * T + 8, 34, "#15151f");
    rr((c0 + 1) * T, (c1 - 1) * T + 9, (c2 - c0 - 1) * T, 28, "#dff3ff");
    rr((c0 + 1) * T, (c1 - 1) * T + 9, (c2 - c0 - 1) * T, 28, "rgba(120,190,255," + (0.25 + 0.15 * Math.sin(t / 700)) + ")");
    for (let y of [c1 + 4, c1 + 6])
      for (let x = c0 + 2; x <= c2 - 3; x += 2) {
        rr(x * T + 4, y * T + 6, 24, 10, "#a8182a");
        rr(x * T + 4, y * T + 14, 24, 12, "#d6283c");
      }
    // Biblioteca: estantes e tapete azul
    let [b0, b1, b2] = zonaRet("Biblioteca");
    for (let x = b0; x <= b2; x++) {
      const X = x * T,
        Y = b1 * T - 14;
      rr(X + 1, Y, 30, 44, "#6b4426");
      for (let p = 0; p < 3; p++) {
        rr(X + 3, Y + 3 + p * 13, 26, 10, "#3d2614");
        for (let l = 0; l < 6; l++) rr(X + 4 + l * 4, Y + 4 + p * 13, 3, 9, VIVAS[(x + l + p) % VIVAS.length]);
      }
    }
    rr((b0 + 2) * T, (b1 + 3) * T, 8 * T, 4 * T, "#1d63b8");
    rr((b0 + 2) * T + 4, (b1 + 3) * T + 4, 8 * T - 8, 4 * T - 8, "#3a86e0");
    // Escola: lousa, carteiras e armários
    let [e0, e1, e2, e3] = zonaRet("Escola");
    rr((e0 + 7) * T, (e1 - 1) * T + 2, 4 * T, 24, "#7b4a22");
    rr((e0 + 7) * T + 3, (e1 - 1) * T + 5, 4 * T - 6, 18, "#2f6b4a");
    text("A B C", (e0 + 9) * T, (e1 - 1) * T + 19, "#ffffff", 10);
    for (let y of [e1 + 4, e1 + 6]) for (let x = e0 + 2; x <= e0 + 8; x += 2) rr(x * T + 4, y * T + 20, 24, 8, "#d9a35c");
    for (let x = e0; x <= e2; x++) {
      rr(x * T + 2, e3 * T + 2, 28, 28, "#f2c94c");
      rr(x * T + 5, e3 * T + 6, 22, 9, VIVAS[x % VIVAS.length]);
      rr(x * T + 5, e3 * T + 17, 22, 9, VIVAS[(x + 2) % VIVAS.length]);
    }
    // Galeria: quadros coloridos e vasos
    let [g0, g1, g2, g3] = zonaRet("Galeria");
    for (let x = g0; x <= g2; x++) {
      if (Math.abs(x - (g0 + g2) / 2) < 2) continue;
      rr(x * T + 4, (g1 - 1) * T + 4, 24, 20, "#e8c15a");
      rr(x * T + 7, (g1 - 1) * T + 7, 18, 14, VIVAS[x % VIVAS.length]);
      rr(x * T + 9, (g1 - 1) * T + 14, 14, 5, VIVAS[(x + 3) % VIVAS.length]);
    }
    for (let x = g0; x <= g2; x += 2) {
      rr(x * T + 8, g3 * T + 14, 16, 16, "#f4f1ea");
      rr(x * T + 10, g3 * T + 2, 12, 12, VIVAS[(x + 1) % VIVAS.length]);
    }
    // Sala: TV, tapete colorido, sofá e plantas
    let [s0, s1, s2, s3] = zonaRet("Sala");
    rr((s0 + 1) * T, (s1 - 1) * T + 3, 3 * T, 24, "#1b1b26");
    rr((s0 + 1) * T + 3, (s1 - 1) * T + 6, 3 * T - 6, 18, "#4fd8ff");
    for (let i = 0; i < 5; i++) rr((s0 + 2) * T, (s1 + 2 + i) * T / 1, 8 * T, T, VIVAS[i % VIVAS.length] + "cc");
    rr((s0 + 1) * T, s3 * T - 4, (s2 - s0 - 1) * T, 34, "#e2574c");
    rr((s0 + 1) * T, s3 * T - 10, (s2 - s0 - 1) * T, 10, "#c23d33");
    for (let x of [s0, s2]) {
      rr(x * T + 9, s3 * T + 16, 14, 14, "#9a5b2e");
      rr(x * T + 4, s3 * T - 6, 24, 22, "#2fa84f");
      rr(x * T + 9, s3 * T - 12, 14, 12, "#45c766");
    }
  }
  // O que a pessoa está fazendo no site vira uma animação pequena em cima dela (2026-12-15).
  // Tela do cinema (2026-12-15): quem está na Flix faz a tela "passar o filme", com o nome embaixo.
  let cinemaQuadro = -1, quadroN = 0;
  function telaCinema(e, t) {
    if (cinemaQuadro === quadroN) return;
    cinemaQuadro = quadroN;
    const x = 652, y = 112, w = 234, h = 108;
    g.save();
    g.globalAlpha = 0.3 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1);
    g.fillStyle = "hsl(" + Math.floor((t * 40) % 360) + ",80%,60%)";
    g.fillRect(x, y, w, h);
    // feixe de luz do projetor
    g.globalAlpha = 0.08 + 0.04 * Math.sin(t * 5);
    g.fillStyle = "#fff6c8";
    g.beginPath(); g.moveTo(x + w / 2 - 14, y + h + 150); g.lineTo(x + 10, y + h); g.lineTo(x + w - 10, y + h); g.closePath(); g.fill();
    g.globalAlpha = 0.85;
    g.fillStyle = "#000";
    g.fillRect(x, y, w, 20);
    g.globalAlpha = 1;
    g.font = "900 13px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    g.fillText("▶ " + String(e.site?.titulo || "BalituFlix").slice(0, 30), x + w / 2, y + 10);
    g.restore();
  }
  function telaFliper(tx, t) {
    const cx = tx * 32 + 14, cy = 202;
    g.save();
    g.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(t * 6 + tx));
    g.fillStyle = ["#40ffb0", "#ff5edb", "#5ec8ff", "#ffe15b"][Math.floor(t * 2 + tx) % 4];
    g.fillRect(cx - 15, cy - 11, 30, 22);
    g.globalAlpha = 1;
    g.fillStyle = "#14102a";
    const bx = cx - 12 + ((t * 18 + tx * 5) % 22);
    g.fillRect(bx, cy - 3 + Math.round(Math.sin(t * 10) * 3), 4, 4);
    g.fillRect(cx - 12, cy + 6, 24, 2);
    const s = Math.floor(t * 4) % 2;
    g.fillStyle = "#fff";
    g.font = "900 " + (10 + s * 3) + "px system-ui"; g.textAlign = "center";
    g.fillText("✦", cx + 13, cy - 16 - s * 3);
    g.restore();
  }
  // Objetos pequenos das poses (2026-12-15): livro, lápis e celular desenhados em pixel.
  function livro(cx, cy, t) {
    const vira = Math.floor(t * 0.7) % 4 === 0;
    g.fillStyle = "#3b1d0e"; g.fillRect(cx - 11, cy - 2, 22, 13);
    g.fillStyle = "#b8452f"; g.fillRect(cx - 10, cy - 1, 20, 11);
    g.fillStyle = "#fffbea"; g.fillRect(cx - 9, cy - 1, 8, 9); g.fillRect(cx + 1, cy - 1, 8, 9);
    g.fillStyle = "#9aa0b4"; for (let i = 0; i < 3; i++) { g.fillRect(cx - 8, cy + 1 + i * 2, 6, 1); g.fillRect(cx + 2, cy + 1 + i * 2, 6, 1); }
    if (vira) { g.fillStyle = "#ffffff"; g.fillRect(cx + 1 - ((t * 20) % 8), cy - 3, 3, 10); }
  }
  function lapis(x, y, t) {
    const dx = Math.round(Math.sin(t * 7) * 4), dy = Math.round(Math.cos(t * 11) * 1.5);
    g.save(); g.translate(x + dx, y + dy); g.rotate(-0.6);
    g.fillStyle = "#ffcf3a"; g.fillRect(-2, -10, 4, 12); g.fillStyle = "#f2a0a0"; g.fillRect(-2, -12, 4, 2); g.fillStyle = "#3b2a1a"; g.fillRect(-1, 2, 2, 2);
    g.restore();
  }
  function telefone(x, y, t) {
    g.fillStyle = "#1b1530"; g.fillRect(x - 5, y - 9, 10, 15);
    const brilho = 0.6 + 0.4 * Math.sin(t * 4);
    g.fillStyle = "rgba(120,220,255," + brilho + ")"; g.fillRect(x - 4, y - 8, 8, 12);
    if (Math.floor(t * 3) % 2) { g.fillStyle = "#ffffff"; g.fillRect(x - 2, y - 5 + (Math.floor(t * 3) % 3) * 3, 4, 1); }
  }
  function atividade(e, X, Y) {
    const t = performance.now() / 1000 + (hash(e.id || e.nome || "") % 100) / 37,
      cx = X + 16,
      topo = Y - 20,
      l = e.site?.lugar;
    const sobe = (i, n) => {
      const f = (t * 0.6 + i / n) % 1;
      return { f, y: topo - f * 26, a: f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85 };
    };
    if (casaImg && l === "cinema") { telaCinema(e, t); return; }
    if (casaImg && l === "fliperama" && e.dir === 0 && [6, 8, 10, 12, 14].includes(Math.round(e.dx ?? e.x)) && Math.round(e.dy ?? e.y) === 8) { telaFliper(Math.round(e.dx ?? e.x), t); return; }
    g.save();
    if (casaImg) { g.translate(cx, Y); g.scale(1.8, 1.8); g.translate(-cx, -Y); }
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (l === "biblioteca" || /ouv|m[uú]sica|audio/i.test(e.site?.acao || "")) {
      // notas musicais saindo (ouvindo audiolivro ou música)
      for (let i = 0; i < 3; i++) {
        const s = sobe(i, 3);
        g.globalAlpha = Math.max(0, s.a);
        g.font = "900 " + (12 + i * 2) + "px system-ui";
        g.fillStyle = ["#ffe15b", "#ff72d2", "#70c8ff"][i];
        g.strokeStyle = "#1b1530";
        g.lineWidth = 3;
        const x = cx + 10 + Math.sin((s.f + i) * 6) * 6;
        g.strokeText(i % 2 ? "♫" : "♪", x, s.y);
        g.fillText(i % 2 ? "♫" : "♪", x, s.y);
      }
    } else if (l === "fliperama") {
      // controle balançando e estrelinhas
      g.font = "16px system-ui";
      g.fillText("🎮", cx + 14 + Math.sin(t * 9) * 2, topo + 2);
      for (let i = 0; i < 2; i++) {
        const s = sobe(i, 2);
        g.globalAlpha = Math.max(0, s.a);
        g.font = "900 11px system-ui";
        g.fillStyle = "#ffe15b";
        g.fillText("✦", cx + 22 + i * 6, s.y);
      }
    } else if (l === "cinema") {
      // pipoca pulando
      g.font = "15px system-ui";
      g.fillText("🍿", cx + 15, topo + 4 - Math.abs(Math.sin(t * 4)) * 5);
    } else if (l === "escola") {
      g.font = "15px system-ui";
      g.fillText("✏️", cx + 15 + Math.sin(t * 8) * 3, topo + 4);
    } else if (l === "galeria" || l === "fotos") {
      // flash da câmera
      g.font = "15px system-ui";
      g.fillText("📷", cx + 15, topo + 4);
      const p = (t * 0.7) % 1;
      if (p < 0.12) {
        g.globalAlpha = 1 - p / 0.12;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(cx + 15, topo + 2, 6 + p * 90, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // conversando: balãozinho com pontinhos
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#1b1530";
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect ? g.roundRect(cx + 6, topo - 8, 22, 14, 6) : g.rect(cx + 6, topo - 8, 22, 14);
      g.fill();
      g.stroke();
      for (let i = 0; i < 3; i++) {
        g.fillStyle = Math.floor(t * 3) % 3 === i ? "#1b1530" : "#9aa0b4";
        g.fillRect(cx + 10 + i * 6, topo - 2, 3, 3);
      }
    }
    g.restore();
  }

  function placaCasa(P) {
    g.save();
    g.font = "900 " + (casaImg ? 22 : 15) + "px system-ui";
    const w = g.measureText(P.txt).width + 18,
      h = casaImg ? 30 : 22,
      x = P.x * T + 16 - w / 2,
      y = (P.y - 1) * T + 2;
    g.fillStyle = "#1b1530";
    g.fillRect(Math.round(x) - 2, y - 2, Math.round(w) + 4, h + 4);
    g.fillStyle = P.cor || "#ffe15b";
    g.fillRect(Math.round(x), y, Math.round(w), h);
    g.fillStyle = "#1b1530";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(P.txt, P.x * T + 16, y + h / 2 + 1);
    g.restore();
  }
  function tingir(im, cor, nome) {
    const k = nome + cor;
    if (tintas.has(k)) return tintas.get(k);
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const z = c.getContext("2d");
    z.drawImage(im, 0, 0);
    try {
      const d = z.getImageData(0, 0, c.width, c.height),
        p = d.data,
        R = parseInt(cor.slice(1, 3), 16),
        G = parseInt(cor.slice(3, 5), 16),
        B = parseInt(cor.slice(5, 7), 16);
      for (let i = 0; i < p.length; i += 4) {
        if (!p[i + 3]) continue;
        const r = p[i], gg = p[i + 1], b = p[i + 2],
          mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0;
        // pele e cabelo (tons quentes de laranja/marrom) e contorno escuro ficam como estão
        const quente = r >= gg && gg >= b && r - b > 40;
        if (sat < 0.28 || mx < 60 || quente) continue;
        const l = (r + gg + b) / 3 / 160;
        p[i] = Math.min(255, R * l);
        p[i + 1] = Math.min(255, G * l);
        p[i + 2] = Math.min(255, B * l);
      }
      z.putImageData(d, 0, 0);
    } catch {
      return im;
    }
    tintas.set(k, c);
    return c;
  }

  function draw(a) {
    quadroN++;
    requestAnimationFrame(draw);
    if (!eu || !MAPA) return;
    let dt = Math.min(80, last ? a - last : 16);
    last = a;
    animar(a, dt);
    fps = fps * 0.92 + (1000 / Math.max(1, dt)) * 0.08;
    if (fps < 29 && quality === "bonito" && ++badFps > 100) {
      quality = "leve";
      localStorage.balituGrafico = "leve";
      aviso("Gráfico Leve ativado para manter o jogo fluido.");
    } else if (fps > 35) badFps = 0;
    let me = ents.get(id),
      mx = me?.dx ?? eu.x,
      my = me?.dy ?? eu.y;
    target.x = W * T <= vw ? (W * T - vw) / 2 : Math.max(0, Math.min(W * T - vw, mx * T - vw / 2 + 16));
    target.y = H * T <= vh ? (H * T - vh) / 2 : Math.max(0, Math.min(H * T - vh, my * T - vh / 2 + 16));
    cam.x += (target.x - cam.x) * Math.min(0.22, dt / 100);
    cam.y += (target.y - cam.y) * Math.min(0.22, dt / 100);
    let cx = Math.round(cam.x * sc) / sc,
      cy = Math.round(cam.y * sc) / sc;
    g.setTransform(sc, 0, 0, sc, -cx * sc, -cy * sc);
    let x0 = Math.floor(cam.x / T) - 3,
      x1 = Math.ceil((cam.x + vw) / T) + 3,
      y0 = Math.floor(cam.y / T) - 4,
      y1 = Math.ceil((cam.y + vh) / T) + 4;
    if (CASA && casaImg) {
      g.fillStyle = "#4f9d3a";
      g.fillRect(cam.x - 64, cam.y - 64, vw + 128, vh + 128);
      if (casaImg.complete) g.drawImage(casaImg, 0, 0, W * T, H * T);
    } else
    for (let yy = Math.floor(y0 / 12); yy <= Math.floor(y1 / 12); yy++)
      for (let xx = Math.floor(x0 / 16); xx <= Math.floor(x1 / 16); xx++)
        g.drawImage(chunk(xx, yy), xx * 16 * T, yy * 12 * T);
    let alto = [];
    decor(x0, x1, y0, y1, alto);
    for (let l of LOTES) {
      let r = l[4];
      if (r && r[2] >= x0 && r[0] <= x1 && r[3] >= y0 && r[1] <= y1) {
        g.strokeStyle = l[1] ? "#7dfff2" : "#ffe87a";
        g.globalAlpha = 0.45;
        g.setLineDash([4, 3]);
        g.strokeRect(
          r[0] * T + 5,
          r[1] * T + 5,
          (r[2] - r[0] + 1) * T - 10,
          (r[3] - r[1] + 1) * T - 10,
        );
        g.setLineDash([]);
        g.globalAlpha = 1;
      }
    }
    for (let [k, o] of OBRAS) {
      let n = +k.split(":")[0],
        x = n % W,
        y = Math.floor(n / W);
      if (o.tipo === "piso") objectPiece(x, y, o);
      else alto.push({ x, y: y + 1, desenhar: () => objectPiece(x, y, o) });
    }
    if (!CASA) for (let [e, x, y, t] of [
      [null, 55, 37, "dog"],
      [null, 61, 30, "chicken"],
      [null, 93, 24, "cat"],
    ])
      alto.push({ x, y: y + 1, desenhar: () => animal(a, x, y, t) });
    for (let e of ents.values())
      alto.push({ x: e.dx, y: (e.dy ?? e.y) + 1, desenhar: () => person(e) });
    for (let n of NPCS)
      alto.push({
        x: n.x,
        y: n.y + 1,
        desenhar: () =>
          person({
            ...n,
            id: "n" + n.id,
            nome: n.n,
            dir: 2,
            look: n.personagem || NPC_SKIN[n.id],
            dx: n.x,
            dy: n.y,
            parado: true,
            passos: 0,
          }),
      });
    alto.sort((q, r) => q.y - r.y || q.x - r.x);
    for (let q of alto) q.desenhar();
    // Camada final: não fica atrás de copa, telhado ou personagem algum.
    for (let [eid, fala] of falas) {
      if (fala.ate <= performance.now()) {
        falas.delete(eid);
        continue;
      }
      let e = ents.get(eid);
      if (!e && eid.startsWith("n")) {
        let n = NPCS.find((q) => "n" + q.id === eid);
        if (n) e = { x: n.x, y: n.y, dx: n.x, dy: n.y };
      }
      if (e) balao(e, fala);
    }
    for (let s of SEG) {
      let [, x, y] = s;
      text("♦", x * T + 16, y * T + 1, "#e8a9ff", 16);
    }
    for (let m of MARC)
      text(
        "!",
        m.x * T + 16,
        m.y * T - 12 - Math.sin(a / 150) * 3,
        "#ffe35b",
        20,
      );
    for (let P of PLACAS) CASA ? placaCasa(P) : text(P.txt, P.x * T + 16, P.y * T - 5, "#fff3bd", 7);
    particles(a, x0, x1, y0, y1);
    let n = noite();
    if (n) {
      g.fillStyle = "rgba(8,22,58," + n + ")";
      g.fillRect(cam.x - 10, cam.y - 10, vw + 20, vh + 20);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    drawMini(me);
  }
  function miniBase() {
    const w = mini.width, h = mini.height, b = document.createElement("canvas");
    b.width = w;
    b.height = h;
    const z = b.getContext("2d");
    z.imageSmoothingEnabled = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (CASA && casaImg?.complete && y === 0 && x === 0) { z.drawImage(casaImg, 0, 0, w, h); y = H; break; }
      const raw = tile(x, y), c = base(raw);
      if (CASA) { z.fillStyle = raw === "F" || raw === "T" ? "#2a2238" : raw === "M" ? "#6b5640" : (COR_COMODO[raw] || COR_COMODO.s)[2]; const a0 = Math.floor(x * w / W), b0 = Math.floor(y * h / H); z.fillRect(a0, b0, Math.ceil((x + 1) * w / W) - a0, Math.ceil((y + 1) * h / H) - b0); continue; }
      const cor = raw === "~" ? "#3d9cc0" : raw === "=" ? "#a97945" : raw === "T" ? "#27643b" : raw === "r" || raw === "w" || raw === "k" || raw === "v" || raw === "D" || SITE_LABEL[raw] ? "#bd6247" : c === "p" ? "#d7ad69" : raw === "," ? "#79a94b" : "#5e9b4a";
      const x0 = Math.floor(x * w / W), y0 = Math.floor(y * h / H), x1 = Math.ceil((x + 1) * w / W), y1 = Math.ceil((y + 1) * h / H);
      z.fillStyle = cor;
      z.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    miniMapa = b;
    mg.drawImage(b, 0, 0);
  }
  function drawMini(e) {
    if (!miniMapa || !e) return;
    mg.clearRect(0, 0, mini.width, mini.height);
    mg.drawImage(miniMapa, 0, 0);
    if (CASA) for (const o of ents.values()) { if (o === e) continue; mg.fillStyle = o.roupa || "#fff"; mg.fillRect(((o.dx ?? o.x) + 0.5) / W * mini.width - 2, ((o.dy ?? o.y) + 0.5) / H * mini.height - 2, 4, 4); }
    const x = ((e.dx ?? e.x) + 0.5) / W * mini.width, y = ((e.dy ?? e.y) + 0.5) / H * mini.height;
    mg.fillStyle = "#fff8d1";
    mg.beginPath();
    mg.arc(x, y, 3, 0, Math.PI * 2);
    mg.fill();
    mg.fillStyle = "#e43d42";
    mg.beginPath();
    mg.arc(x, y, 1.5, 0, Math.PI * 2);
    mg.fill();
  }
  function hud() {
    if (!eu) return;
    $("#hNome").textContent = eu.nome;
    $("#hPocao").textContent = eu.zona || "";
  }
  function aviso(t) {
    let d = document.createElement("div");
    d.textContent = t;
    $("#avisos").replaceChildren(d);
    setTimeout(() => d.remove(), 3600);
  }
  function banner(a, b) {
    let d = $("#banner");
    d.innerHTML = "<h2>" + a + "</h2><p>" + b + "</p>";
    d.style.display = "block";
    setTimeout(() => (d.style.display = "none"), 3500);
  }
  function toast(t, ops = []) {
    let d = $("#toast");
    d.replaceChildren(document.createTextNode(t));
    for (let [o, f] of ops) {
      let b = document.createElement("button");
      b.textContent = o;
      b.onclick = () => {
        d.style.display = "none";
        f();
      };
      d.append(b);
    }
    d.style.display = "block";
  }
  function chat(m) {
    let p = document.createElement("p");
    p.textContent = m.de + ": " + m.txt;
    $("#log").append(p);
    $("#log").scrollTop = 99999;
    mostrarFala(m.id, m.txt);
  }
  function dialogo(m) {
    let d = $("#dialogo");
    if (m.fechar) {
      d.style.display = "none";
      return;
    }
    d.querySelector("h3").textContent = m.nome;
    d.querySelector("p").textContent = m.texto;
    let o = d.querySelector(".ops");
    o.innerHTML = "";
    for (let a of m.ops || []) {
      let b = document.createElement("button");
      b.textContent = "▷ " + a.txt;
      b.onclick = () => {
        send({ t: "escolha", npc: m.npc, op: a.op });
        if (a.op === "tchau") d.style.display = "none";
      };
      o.append(b);
    }
    d.style.display = "block";
  }
  function caixa(m) {
    let p = $("#caixaPainel");
    p.innerHTML =
      "<div>Cliente " +
      (m.n + 1) +
      "/" +
      m.de +
      ": " +
      m.itens.map((a) => a[2] + "× " + a[0] + " (" + a[1] + ")").join(" · ") +
      "</div>";
    for (let n of m.opcoes) {
      let b = document.createElement("button");
      b.textContent = n + " moedas";
      b.onclick = () => {
        send({ t: "caixa", r: n });
        p.style.display = "none";
      };
      p.append(b);
    }
    p.style.display = "flex";
  }
  function picker() {
    let p = $("#personagens"),
      grid = $("#personagensGrid");
    pickerOpen = !pickerOpen;
    p.style.display = pickerOpen ? "flex" : "none";
    if (!pickerOpen) return;
    let tools = p.querySelector(".pickTools"),
      nome = (n) => /^(Gente|Pessoa)/.test(n) ? "Pessoa " + (CHARACTERS.indexOf(n) + 1) : n.replace(/([A-Z])/g, " $1").trim(),
      escolher = (n) => {
        send({ t: "personagem", personagem: n });
        if (eu) eu.personagem = n;
        let q = p.querySelector("[data-nome-personagem]");
        if (q) q.textContent = "Escolhido: " + nome(n);
        pickerOpen = false;
        p.style.display = "none";
        aviso("Personagem salvo: " + nome(n));
      };
    if (!tools) {
      tools = document.createElement("div");
      tools.className = "pickTools";
      tools.style.cssText =
        "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px";
      let atual = document.createElement("b");
      atual.dataset.nomePersonagem = "1";
      atual.textContent =
        "Escolhido: " + nome(eu?.personagem || skin(ents.get(id) || {}));
      let aleatorio = document.createElement("button");
      aleatorio.textContent = "Aleatorio";
      aleatorio.onclick = () =>
        escolher(CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]);
      tools.append(atual, aleatorio);
      grid.before(tools);
    }
    if (grid.childElementCount) return;
    for (let n of CHARACTERS) {
      let b = document.createElement("button"),
        im = I("Actor/Character/" + n + "/SpriteSheet.png"),
        c = document.createElement("canvas");
      b.className = "personagem";
      c.width = 32;
      c.height = 38;
      let z = c.getContext("2d");
      z.imageSmoothingEnabled = false;
      if (im && n.startsWith("Pessoa")) z.drawImage(im, 48, 0, 48, 72, 2, 0, 28, 42);
      else if (im && n.startsWith("Gente")) z.drawImage(im, 0, 0, 32, 48, 4, 0, 25, 38);
      else if (im) z.drawImage(im, 0, 0, 16, 16, 0, 2, 32, 32);
      b.append(c, document.createTextNode(nome(n)));
      b.onclick = () => escolher(n);
      grid.append(b);
    }
  }
  function menu(q = "missoes") {
    let M = $("#menu"),
      nav = M.querySelector("nav"),
      body = $("#menuCorpo");
    nav.innerHTML = "";
    for (let [k, n] of [
      ["missoes", "★ Missões"],
      ["obra", "🔨 Obra"],
      ["eu", "🧍 Você"],
      ["online", "🌎 Online"],
      ["grafico", "✦ Gráfico"],
    ]) {
      let b = document.createElement("button");
      b.textContent = n;
      b.className = k === q ? "on" : "";
      b.onclick = () => menu(k);
      nav.append(b);
    }
    let close = document.createElement("button");
    close.textContent = "×";
    close.className = "fechar";
    close.onclick = () => (M.style.display = "none");
    nav.append(close);
    body.innerHTML = "";
    let add = (t, s, fn, label = "Ir") => {
      let d = document.createElement("div");
      d.className = "item";
      d.innerHTML = "<div>" + t + "<small>" + s + "</small></div>";
      if (fn) {
        let b = document.createElement("button");
        b.textContent = label;
        b.onclick = fn;
        d.append(b);
      }
      body.append(d);
    };
    if (q === "missoes") {
      add("Missões livres", "Nenhuma é obrigatória.");
      for (let [k, m] of Object.entries(window.__balituOnline.missoes || {})) {
        let n = NPCS.find((x) => x.id === m.npc);
        if (n)
          add(m.n, "Começa com " + n.n, () => {
            send({ t: "ir", x: n.x, y: n.y });
            M.style.display = "none";
          });
      }
    } else if (q === "obra") {
      let l = LOTES.find((x) => x[1] === fid);
      add(
        l ? "Seu terreno " + l[0] : "Sem terreno",
        l ? "Use Obra e toque perto da casa." : "Rosa vende um por 300 moedas.",
        !l ? () => send({ t: "terreno", acao: "comprar" }) : null,
      );
      for (let [k, v] of Object.entries(INFO))
        add(
          v.n,
          (eu?.itens?.[k] || 0) + " no inventário",
          () => {
            obra = true;
            acao = k;
            M.style.display = "none";
            barraObra();
          },
          "Usar",
        );
    } else if (q === "eu") {
      add("Moedas", eu?.ouro || 0);
      add(
        "Segredos achados",
        (eu?.segredos || 0) + "/" + (eu?.segredosTotal || 0),
      );
      add(
        "Personagem",
        eu?.personagem || skin(ents.get(id) || {}),
        () => picker(),
        "Trocar",
      );
    } else if (q === "online") {
      send({ t: "lista" });
      for (let p of window.__balituOnline.online || []) add(p.n, p.z);
    } else {
      add(
        "Modo atual",
        quality === "bonito"
          ? "Bonito — efeitos e partículas"
          : "Leve — prioriza desempenho",
      );
      add(
        "FPS aproximado",
        Math.round(fps) + " fps",
        () => {
          quality = quality === "bonito" ? "leve" : "bonito";
          localStorage.balituGrafico = quality;
          menu("grafico");
        },
        quality === "bonito" ? "Usar Leve" : "Usar Bonito",
      );
    }
    M.style.display = "flex";
  }
  function barraObra() {
    let b = $("#obraBar");
    b.innerHTML = "";
    if (!obra) {
      b.style.display = "none";
      return;
    }
    for (let [k, v] of Object.entries(INFO))
      if (eu?.itens?.[k]) {
        let z = document.createElement("button");
        z.textContent = v.n + " " + eu.itens[k];
        z.onclick = () => {
          acao = k;
          barraObra();
        };
        b.append(z);
      }
    for (let [k, n] of [
      ["remover", "Remover"],
      ["pintar", "Pintar"],
      ["quebrar", "Quebrar"],
    ]) {
      let z = document.createElement("button");
      z.textContent = n;
      z.onclick = () => {
        acao = k;
        barraObra();
      };
      b.append(z);
    }
    b.style.display = "flex";
  }
  function dir() {
    let x = 0,
      y = 0;
    for (let k of keys) {
      let d = {
        ArrowUp: [0, -1],
        KeyW: [0, -1],
        ArrowDown: [0, 1],
        KeyS: [0, 1],
        ArrowLeft: [-1, 0],
        KeyA: [-1, 0],
        ArrowRight: [1, 0],
        KeyD: [1, 0],
      }[k];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    // Duas teclas pressionadas não produzem deslize diagonal. O último eixo
    // escolhido tem prioridade; ao soltar, o eixo restante continua andando.
    if (ultimoEixo === "x" && x) return [Math.sign(x), 0];
    if (ultimoEixo === "y" && y) return [0, Math.sign(y)];
    return y ? [0, Math.sign(y)] : [Math.sign(x), 0];
  }
  function mover() {
    let [x, y] = dir();
    if (x || y) {
      preverAndar(x, y);
      send({ t: "andar", dx: x, dy: y });
    }
  }
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input")) return;
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
      ].includes(e.code)
    ) {
      keys.add(e.code);
      ultimoEixo =
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight" ||
        e.code === "KeyA" ||
        e.code === "KeyD"
          ? "x"
          : "y";
      if (!walkTimer) {
        mover();
        walkTimer = setInterval(mover, 80);
      }
      e.preventDefault();
    }
    if (e.key === "Enter") $("#msg").focus();
    if (e.key === "Escape") {
      $("#dialogo").style.display = "none";
      $("#menu").style.display = "none";
      $("#personagens").style.display = "none";
    }
  });
  document.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (!keys.size && walkTimer) {
      clearInterval(walkTimer);
      walkTimer = 0;
      let q = ents.get(id);
      if (q) q.andarAte = performance.now();
      send({ t: "parar" });
    }
  });
  $("#chatForm").onsubmit = (e) => {
    e.preventDefault();
    let i = $("#msg");
    if (i.value.trim())
      send({ t: "falar", txt: i.value, canal: $("#canal").value });
    i.value = "";
  };
  function menuV13() {
    let M = $("#menu"), nav = M.querySelector("nav"), body = $("#menuCorpo");
    nav.innerHTML = ""; body.innerHTML = "";
    for (const [id,label] of [["personagem","🧍 Personagem"],["opcoes","⚙ Opções"]]) {
      const b = document.createElement("button"); b.textContent = label; b.onclick = () => menuV13Aba(id); nav.append(b);
    }
    const fechar = document.createElement("button"); fechar.className = "fechar"; fechar.textContent = "×"; fechar.onclick = () => M.style.display = "none"; nav.append(fechar);
    M.style.display = "flex"; menuV13Aba("personagem");
    function menuV13Aba(aba) { body.innerHTML = ""; const add = (a,b,fn) => { const d=document.createElement("div"); d.className="item"; d.innerHTML="<div>"+a+"<small>"+b+"</small></div>"; if(fn){const x=document.createElement("button");x.textContent="Abrir";x.onclick=fn;d.append(x)} body.append(d); };
      if(aba === "personagem") add("Personagem",(p=>/^(Gente|Pessoa)/.test(p)?"Pessoa "+(CHARACTERS.indexOf(p)+1):p)(eu?.personagem || skin(ents.get(id)||{})),picker); else add("Gráficos",quality === "bonito" ? "Bonito" : "Leve",()=>{quality=quality === "bonito" ? "leve" : "bonito";localStorage.balituGrafico=quality;menuV13();}); }
  }
  if ($("#btnAvatar")) $("#btnAvatar").onclick = () => picker();
  $("#btnMenu").onclick = () =>
    $("#menu").style.display === "flex"
      ? ($("#menu").style.display = "none")
      : menuV13();
  $("#aFalar").onclick = () => {
    $("#app").classList.toggle("chat-aberto");
    $("#msg").focus();
  };
  $("#btnPersonagem")?.addEventListener("click", picker);
  $("#btnEscolherCapa").onclick = picker;
  cv.addEventListener("pointerdown", (e) => {
    if (!eu) return;
    let r = cv.getBoundingClientRect(),
      d = cv.width / r.width,
      x = Math.floor((((e.clientX - r.left) * d) / sc + cam.x) / T),
      y = Math.floor((((e.clientY - r.top) * d) / sc + cam.y) / T);
    let n = NPCS.find((n) => n.x === x && n.y === y);
    if (n) send({ t: "npc", id: n.id });
    else {
      if (window.__balituV11?.clicar?.({ x, y })) return;
      preverIr(x, y);
      send({ t: "ir", x, y });
    }
  });
  for (let b of document.querySelectorAll("#dpad button[data-d]")) {
    let rep = 0,
      up = () => {
        if (rep) {
          clearInterval(rep);
          rep = 0;
          let q = ents.get(id);
          if (q) q.andarAte = performance.now();
          send({ t: "parar" });
        }
      };
    b.onpointerdown = (e) => {
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      let [x, y] = b.dataset.d.split(",").map(Number),
        go = () => {
          preverAndar(x, y);
          send({ t: "andar", dx: x, dy: y });
        };
      go();
      clearInterval(rep);
      rep = setInterval(go, 180);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
    b.oncontextmenu = (e) => e.preventDefault();
  }
  window.addEventListener("blur", () =>
    document
      .querySelectorAll("#dpad button")
      .forEach((b) => b.onpointerup && b.onpointerup()),
  );
  $("#btnEntrar").onclick = conectar;
  setInterval(() => send({ t: "ping", at: performance.now() }), 4000);
  window.addEventListener("resize", tamanho);
  tamanho();
  requestAnimationFrame(draw);
  window.__balituOnline = {
    ents,
    get eu() {
      return eu;
    },
    get fid() {
      return fid;
    },
    get mapa() {
      return MAPA;
    },
    get largura() {
      return W;
    },
    get altura() {
      return H;
    },
    tile,
    get obras() {
      return OBRAS;
    },
    get lotes() {
      return LOTES;
    },
    get conectado() {
      return con;
    },
    get fps() {
      return fps;
    },
    get desenhado() {
      let e = ents.get(id);
      return e && { x: e.dx, y: e.dy, passos: e.passos, parado: e.parado };
    },
    get baloes() {
      return Object.fromEntries(
        [...falas].filter(([, fala]) => fala.ate > performance.now()),
      );
    },
    mandar: (m) => {
      if (m?.t === "ir") preverIr(m.x, m.y);
      if (m?.t === "andar") preverAndar(m.dx, m.dy);
      if (m?.t === "parar") {
        let e = ents.get(id);
        if (e) e.andarAte = performance.now();
      }
      send(m);
    },
    missoes: {},
  };
  loadArt();
  window.addEventListener("error", (e) =>
    console.error("Balitu v10:", e.error?.stack || e.message),
  );
})();
