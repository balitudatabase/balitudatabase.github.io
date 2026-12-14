function iniciarBalituPremium() {
    "use strict";

    const byId = id => document.getElementById(id);
    const panel = byId("playerPanel");
    const audio = byId("audio");

    if (!panel || !audio) return;

    const format = value => {
        if (!Number.isFinite(value) || value < 0) return "--:--:--";
        const n = Math.floor(value);
        const h = Math.floor(n / 3600);
        const m = Math.floor((n % 3600) / 60);
        const s = n % 60;

        return [h, m, s]
            .map(v => String(v).padStart(2, "0"))
            .join(":");
    };

    const cover = document.createElement("img");
    cover.className = "bp-cover";
    cover.alt = "Capa do audiolivro";
    cover.hidden = true;

    const title = byId("playingTitle");
    title.insertAdjacentElement("afterend", cover);

    const controls = document.createElement("div");
    controls.className = "bp-controls";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "bp-skip";
    back.textContent = "-15";
    back.title = "Voltar 15 segundos";
    back.setAttribute("aria-label", "Voltar 15 segundos");

    const forward = document.createElement("button");
    forward.type = "button";
    forward.className = "bp-skip";
    forward.textContent = "+15";
    forward.title = "Avançar 15 segundos";
    forward.setAttribute("aria-label", "Avançar 15 segundos");

    const play = byId("play");
    play.parentNode.insertBefore(controls, play);
    controls.append(back, play, forward);

    back.addEventListener("click", () => {
        audio.currentTime = Math.max(0, audio.currentTime - 15);
    });

    forward.addEventListener("click", () => {
        if (Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(
                audio.duration,
                audio.currentTime + 15
            );
        }
    });

    const totals = document.createElement("div");
    totals.className = "bp-totals";

    const stat = (label) => {
        const box = document.createElement("div");
        box.className = "bp-stat";

        const small = document.createElement("small");
        small.textContent = label;

        const strong = document.createElement("strong");
        strong.textContent = "--:--:--";

        box.append(small, strong);
        totals.append(box);

        return strong;
    };

    const listened = stat("Tempo ouvido");
    const duration = stat("Duração total");
    const remaining = stat("Tempo restante");

    const playback = byId("playbackOptions");
    playback.append(totals);

    let lastBook = null;

    function getState() {
        try {
            return window.__balituReaderState?.() || null;
        } catch {
            return null;
        }
    }

    function update() {
        const state = getState();
        const book = state?.current;
        const index = state?.partIndex ?? 0;

        // A linha do tempo da parte atual continua funcionando.
        byId("elapsed").textContent = format(audio.currentTime);

        if (Number.isFinite(audio.duration)) {
            byId("duration").textContent = format(audio.duration);
        }

        if (!book) return;

        if (book.id !== lastBook) {
            lastBook = book.id;

            // Usa a capa do próprio audiolivro (a mesma da biblioteca).
            const source = book.coverUrl
                ? book.coverUrl + (book.coverUrl.includes("?") ? "" : "?v=3")
                : "";

            cover.onerror = () => { cover.hidden = true; };

            if (source) {
                cover.src = source;
                cover.hidden = false;
            } else {
                cover.removeAttribute("src");
                cover.hidden = true;
            }
        }

        const parts = Array.isArray(book.parts) ? book.parts : [];

        if (!parts.length) {
            listened.textContent = format(audio.currentTime);
            duration.textContent = format(audio.duration);
            remaining.textContent = Number.isFinite(audio.duration)
                ? format(Math.max(0, audio.duration - audio.currentTime))
                : "--:--:--";
            return;
        }

        let total = 0;
        let before = 0;
        let complete = true;

        parts.forEach((part, i) => {
            const value = Number(part.duration);

            const seconds = i === index &&
                Number.isFinite(audio.duration) &&
                audio.duration > 0
                    ? audio.duration
                    : value;

            if (!Number.isFinite(seconds) || seconds <= 0) {
                complete = false;
                return;
            }

            total += seconds;

            if (i < index) before += seconds;
        });

        const played = before + (audio.currentTime || 0);

        listened.textContent = format(played);

        if (complete) {
            const left = Math.max(0, total - played);
            const speed = audio.playbackRate || 1;

            duration.textContent = format(total);
            remaining.textContent = format(left / speed);
            remaining.title = speed === 1
                ? "Tempo restante do livro"
                : "Tempo estimado na velocidade selecionada";
        } else {
            duration.textContent = "Calculando";
            remaining.textContent = "Calculando";
        }
    }

    // Atualiza também quando o leitor troca de livro ou parte.
    audio.addEventListener("timeupdate", update);
    audio.addEventListener("loadedmetadata", update);
    audio.addEventListener("durationchange", update);
    audio.addEventListener("ratechange", update);
    audio.addEventListener("seeked", update);

    // Observa mudanças da interface, sem modificar o player original.
    const observer = new MutationObserver(update);
    observer.observe(byId("playingTitle"), {
        childList: true,
        characterData: true,
        subtree: true
    });

    update();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarBalituPremium, { once: true });
} else {
    iniciarBalituPremium();
}






/* BALITU CONTROLS V9 */
(function () {
  "use strict";

  function init() {
    const panel = document.getElementById("playerPanel");
    if (!panel || panel.dataset.controlsV9) return;

    const back = panel.querySelector(".bp-controls .bp-skip:first-child");
    const forward = panel.querySelector(".bp-controls .bp-skip:last-child");

    if (!back || !forward) return;

    panel.dataset.controlsV9 = "1";

    function icon(direction) {
      const arrow = direction === "back"
        ? '<path d="M19 12H5m0 0 5-5m-5 5 5 5"/>'
        : '<path d="M5 12h14m0 0-5-5m5 5-5 5"/>';

      return '<span class="bp-icon-stack">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
        'aria-hidden="true">' + arrow + '</svg>' +
        '<span>15s</span></span>';
    }

    back.innerHTML = icon("back");
    forward.innerHTML = icon("forward");

    back.setAttribute("aria-label", "Voltar 15 segundos");
    forward.setAttribute("aria-label", "Avancar 15 segundos");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
/* END BALITU CONTROLS V9 */
/* BALITU COMPACT SCRIPT V10 */
(function () {
  "use strict";

  function init() {
    const panel = document.getElementById("playerPanel");
    if (!panel || panel.dataset.compactV10) return;

    panel.dataset.compactV10 = "1";

    // Oculta apenas o aviso visual de revisao.
    // Nao altera o estado das faixas.
    function hideReviewNotice() {
      const nodes = panel.querySelectorAll(
        "div, p, span, small, aside"
      );

      for (const el of nodes) {
        if (el.classList.contains("bp-review-hidden")) continue;

        const text = (el.textContent || "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();

        if (
          text.length < 180 &&
          /falas?\s+aguardam?\s+revis[aã]o/.test(text)
        ) {
          const childMatches = Array.from(el.children).some(child =>
            /falas?\s+aguardam?\s+revis[aã]o/i.test(
              child.textContent || ""
            )
          );

          if (!childMatches) {
            el.classList.add("bp-review-hidden");
          }
        }
      }
    }

    hideReviewNotice();

    const observer = new MutationObserver(hideReviewNotice);
    observer.observe(panel, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
/* END BALITU COMPACT SCRIPT V10 */
/* BALITU APP SCRIPT V12 */
(function () {
  "use strict";

  function init() {
    const panel = document.getElementById("playerPanel");
    const title = document.getElementById("playingTitle");

    if (!panel || !title || panel.dataset.appV12) return;
    panel.dataset.appV12 = "1";

    // Coloca a capa antes do titulo, sem duplicar elementos.
    const cover = panel.querySelector(".bp-cover");
    if (cover && cover.parentNode === title.parentNode) {
      title.parentNode.insertBefore(cover, title);
    }

    // Organiza o seletor de faixas sem modificar seus eventos.
    const selects = [...panel.querySelectorAll("select")];
    const partSelect = selects.find(el =>
      /parte|faixa/i.test(
        (el.id || "") + " " +
        (el.getAttribute("aria-label") || "") + " " +
        (el.parentElement?.textContent || "").slice(0, 100)
      )
    );

    if (partSelect) {
      const parent = partSelect.parentElement;
      if (parent) parent.classList.add("bp-part-row");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {once:true});
  } else {
    init();
  }
})();
/* END BALITU APP SCRIPT V12 */
/* BALITU SEEK V13 */
(function () {
  "use strict";

  function init() {
    const seek = document.getElementById("seek");
    const audio = document.getElementById("audio");

    if (!seek || !audio || seek.dataset.seekV13) return;
    seek.dataset.seekV13 = "1";

    const preview = document.createElement("div");
    preview.className = "bp-seek-live";
    preview.hidden = true;
    preview.setAttribute("aria-live", "off");
    seek.insertAdjacentElement("beforebegin", preview);

    function format(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return "--:--:--";

      const n = Math.floor(seconds);
      return [
        Math.floor(n / 3600),
        Math.floor((n % 3600) / 60),
        n % 60
      ].map(x => String(x).padStart(2, "0")).join(":");
    }

    function showPreview() {
      const duration = audio.duration;
      const min = Number(seek.min) || 0;
      const max = Number(seek.max) || 1000;
      const value = Number(seek.value);

      if (!Number.isFinite(duration) || duration <= 0 ||
          !Number.isFinite(value) || max <= min) {
        preview.hidden = true;
        return;
      }

      const fraction = Math.max(
        0, Math.min(1, (value - min) / (max - min))
      );

      preview.textContent =
        "Ir para " + format(duration * fraction);

      preview.hidden = false;
    }

    let hideTimer;

    function hideLater() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        preview.hidden = true;
      }, 1200);
    }

    seek.addEventListener("pointerdown", () => {
      clearTimeout(hideTimer);
      showPreview();
    });

    seek.addEventListener("input", () => {
      clearTimeout(hideTimer);
      showPreview();
    });

    seek.addEventListener("pointerup", hideLater);
    seek.addEventListener("pointercancel", hideLater);
    seek.addEventListener("change", hideLater);

    seek.addEventListener("keydown", event => {
      if (["ArrowLeft", "ArrowRight", "Home",
           "End", "PageUp", "PageDown"].includes(event.key)) {
        requestAnimationFrame(showPreview);
      }
    });

    seek.addEventListener("blur", hideLater);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {once:true});
  } else {
    init();
  }
})();
/* END BALITU SEEK V13 */

/* BALITU REFERENCE LAYOUT V2 START */
(function () {
  "use strict";

  function organizarPlayer() {
    const panel = document.getElementById("playerPanel");
    const playback = document.getElementById("playbackOptions");

    if (!panel || !playback) return;

    const controls = panel.querySelector(".bp-controls");
    const seek = document.getElementById("seek");
    const timeline = playback.querySelector(".timeline");
    const speed = playback.querySelector(".speed");
    const totals = playback.querySelector(".bp-totals");

    if (!controls || !seek || !timeline || !speed || !totals) {
      console.warn("Balitu: controles ainda nao disponiveis.");
      return;
    }

    // Reutiliza os elementos originais.
    // Nao cria outro audio, seek ou botao Play.
    let progress = panel.querySelector(".br-progress");

    if (!progress) {
      progress = document.createElement("div");
      progress.className = "br-progress";
    }

    controls.parentNode.insertBefore(progress, controls);

    // Preserva a previa de tempo existente.
    const preview = playback.querySelector(".bp-seek-live");
    if (preview) progress.appendChild(preview);

    progress.appendChild(seek);
    progress.appendChild(timeline);

    let extras = panel.querySelector(".br-extras");

    if (!extras) {
      extras = document.createElement("div");
      extras.className = "br-extras";
    }

    controls.insertAdjacentElement("afterend", extras);

    const partChoice = document.getElementById("partChoice");

    if (partChoice) {
      partChoice.classList.add("br-chapters");
      extras.appendChild(partChoice);
    }

    speed.classList.add("br-speed");
    extras.appendChild(speed);

    // Os tres tempos continuam atualizados pelo JS original.
    extras.insertAdjacentElement("afterend", totals);

    panel.classList.add("br-reference-layout");
    console.info("Balitu: layout de referencia organizado.");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      organizarPlayer,
      { once: true }
    );
  } else {
    organizarPlayer();
  }
})();
/* BALITU REFERENCE LAYOUT V2 END */





/* BALITU CONTINUE V8 START */
(function () {
  "use strict";

  const normalize = text => String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  function atualizarCapa() {
    const continueCard =
      document.getElementById("continueListening");

    const library =
      document.getElementById("items");

    if (!continueCard || !library || continueCard.hidden) {
      return;
    }

    const savedTitle =
      continueCard.querySelector("strong")?.textContent || "";

    const bookName = normalize(
      savedTitle.replace(
        /\s*[-–]\s*(ambientada|normal).*$/i,
        ""
      )
    );

    if (!bookName) return;

    const cards = [...library.children];

    const match = cards.find(card => {
      const text = normalize(card.innerText);

      return text.includes(bookName);
    });

    if (!match) return;

    const image = match.querySelector("img");

    if (!image) return;

    const source = image.currentSrc || image.src;

    if (!source) return;

    let visual =
      continueCard.querySelector(".br-continue-visual");

    if (!visual) {
      visual = document.createElement("div");
      visual.className = "br-continue-visual";
      visual.setAttribute("aria-hidden", "true");
      continueCard.prepend(visual);
    }

    let cover = visual.querySelector("img");

    if (!cover) {
      cover = document.createElement("img");
      cover.alt = "";
      cover.decoding = "async";
      visual.replaceChildren(cover);
    }

    if (cover.src !== source) {
      cover.src = source;
    }

    cover.onerror = () => {
      visual.remove();
      continueCard.classList.remove("br-continue-v7");
    };

    continueCard.classList.add("br-continue-v7");

    // Limpa apenas os elementos extras da antiga V6.
    continueCard.querySelector(".br-continue-meta")?.remove();
    continueCard.querySelector(".br-continue-progress")?.remove();
  }

  function iniciar() {
    const library = document.getElementById("items");
    const card = document.getElementById("continueListening");

    if (!library || !card) return;

    let scheduled = false;

    function schedule() {
      if (scheduled) return;

      scheduled = true;

      requestAnimationFrame(() => {
        scheduled = false;
        atualizarCapa();
      });
    }

    schedule();

    const observer = new MutationObserver(schedule);

    observer.observe(library, {
      childList: true
    });

    observer.observe(card, {
      attributes: true,
      attributeFilter: ["hidden"]
    });

    // Atualiza ao voltar para a pagina.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) schedule();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      iniciar,
      { once: true }
    );
  } else {
    iniciar();
  }
})();
/* BALITU CONTINUE V8 END */
/* BALITU PROGRESS V10 START */
(function () {
  "use strict";

  const STORAGE_KEY = "balitu-reader-duration-v10";

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s*[-–]\s*(ambientada|normal)\s*$/i, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function partNumber(value) {
    const match = String(value || "").match(/parte\s*(\d+)/i);
    return match ? Number(match[1]) : null;
  }

  function parseTime(value) {
    const parts = String(value || "").split(":").map(Number);
    if (
      parts.length < 2 ||
      parts.length > 3 ||
      parts.some(n => !Number.isFinite(n))
    ) return null;

    return parts.reduce((total, n) => total * 60 + n, 0);
  }

  function formatTime(seconds) {
    const s = Math.floor(seconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;

    return h
      ? `${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`
      : `${m}:${String(sec).padStart(2,"0")}`;
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return data && typeof data === "object" ? data : {};
    } catch {
      return {};
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Sem armazenamento, o player continua funcionando.
    }
  }

  function playerIdentity() {
    const title = document.getElementById("playingTitle")
      ?.textContent?.trim();

    const picker = document.getElementById("partPicker");
    const selected = picker?.selectedOptions?.[0]?.textContent;

    const label = document.getElementById("partLabel")
      ?.textContent;

    const part = partNumber(selected) ?? partNumber(label);

    if (!title || !part) return null;

    return {
      title: normalize(title),
      part
    };
  }

  function cacheKey(identity) {
    return `${identity.title}::parte-${identity.part}`;
  }

  function rememberDuration() {
    const audio = document.getElementById("audio");
    const identity = playerIdentity();

    if (
      !audio ||
      !identity ||
      !audio.currentSrc ||
      !Number.isFinite(audio.duration) ||
      audio.duration <= 0
    ) return;

    const data = load();
    const key = cacheKey(identity);
    const duration = Math.round(audio.duration);

    if (data[key] !== duration) {
      data[key] = duration;
      save(data);
    }

    updateProgress();
  }

  function savedIdentity(card) {
    const title = card.querySelector("strong")?.textContent;
    const meta = card.querySelector("#continueWhere")?.textContent;

    const part = partNumber(meta);

    if (!title || !part) return null;

    return {
      title: normalize(title),
      part
    };
  }

  function savedSeconds(card) {
    const meta = card.querySelector("#continueWhere")
      ?.textContent || "";

    const match = meta.match(/\d+:\d{2}(?::\d{2})?/);
    return match ? parseTime(match[0]) : null;
  }

  function updateProgress() {
    const card = document.getElementById("continueListening");
    if (!card || card.hidden) return;

    const identity = savedIdentity(card);
    const elapsed = savedSeconds(card);

    const existing = card.querySelector(".br-progress-v10");

    if (!identity || elapsed === null) {
      existing?.remove();
      return;
    }

    const duration = load()[cacheKey(identity)];

    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      elapsed > duration
    ) {
      existing?.remove();
      return;
    }

    const percentage = Math.max(
      0, Math.min(100, elapsed / duration * 100)
    );

    let wrapper = existing;

    if (!wrapper) {
      wrapper = document.createElement("div");
      wrapper.className = "br-progress-v10";
      wrapper.innerHTML =
        '<div class="br-progress-track-v10">' +
          '<span class="br-progress-fill-v10"></span>' +
        '</div>' +
        '<div class="br-progress-label-v10">' +
          '<span class="br-progress-text-v10"></span>' +
          '<span class="br-progress-percent-v10"></span>' +
        '</div>';

      card.appendChild(wrapper);
    }

    const fill = wrapper.querySelector(".br-progress-fill-v10");
    const text = wrapper.querySelector(".br-progress-text-v10");
    const percent = wrapper.querySelector(".br-progress-percent-v10");

    const width = percentage.toFixed(3) + "%";
    const remaining = "Restam " + formatTime(duration - elapsed);
    const label = percentage.toFixed(1).replace(".", ",") + "%";

    if (fill.style.width !== width) fill.style.width = width;
    if (text.textContent !== remaining) text.textContent = remaining;
    if (percent.textContent !== label) percent.textContent = label;
  }

  function init() {
    const audio = document.getElementById("audio");
    const card = document.getElementById("continueListening");
    const picker = document.getElementById("partPicker");

    if (!audio || !card) return;

    audio.addEventListener("loadedmetadata", rememberDuration);
    audio.addEventListener("durationchange", rememberDuration);

    picker?.addEventListener("change", () => {
      // Aguarda os metadados da nova parte.
      updateProgress();
    });

    let scheduled = false;

    function schedule() {
      if (scheduled) return;
      scheduled = true;

      requestAnimationFrame(() => {
        scheduled = false;
        updateProgress();
      });
    }

    // O cartao pode ser preenchido depois do carregamento.
    const observer = new MutationObserver(schedule);

    observer.observe(card, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["hidden"]
    });

    rememberDuration();
    updateProgress();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {once:true});
  } else {
    init();
  }
})();
/* BALITU PROGRESS V10 END */