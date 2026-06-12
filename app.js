/* ============================================================
   Ταξίδι στο Διάστημα — Λογική εφαρμογής
   - Αφήγηση στα ελληνικά (Web Speech API)
   - Ηχητικά εφέ (Web Audio API)
   - Υποστήριξη αφής + ποντικιού + πληκτρολογίου
   ============================================================ */

(function () {
  "use strict";

  /* ---------- Κατάσταση ---------- */
  const state = {
    soundOn: true,
    greekVoice: null,
    currentBodyId: null,
    journeyIndex: 0,
  };

  const $ = (sel) => document.querySelector(sel);

  /* ============================================================
     ΗΧΟΣ — Αφήγηση (Text To Speech)
     ============================================================ */
  const synth = window.speechSynthesis || null;

  function pickGreekVoice() {
    if (!synth) return;
    const voices = synth.getVoices();
    // Προτίμησε ελληνική φωνή
    state.greekVoice =
      voices.find((v) => /el(-|_)?GR/i.test(v.lang)) ||
      voices.find((v) => /^el/i.test(v.lang)) ||
      voices.find((v) => /greek/i.test(v.name)) ||
      null;
  }

  if (synth) {
    pickGreekVoice();
    if (typeof synth.onvoiceschanged !== "undefined") {
      synth.onvoiceschanged = pickGreekVoice;
    }
  }

  function speak(text, onWordCb) {
    if (!synth || !state.soundOn || !text) return;
    synth.cancel(); // σταμάτα προηγούμενη αφήγηση
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "el-GR";
    if (state.greekVoice) u.voice = state.greekVoice;
    u.rate = 0.92;   // λίγο πιο αργά για παιδιά
    u.pitch = 1.08;  // φιλικός τόνος
    u.volume = 1;
    synth.speak(u);
    return u;
  }

  function stopSpeak() {
    if (synth) synth.cancel();
  }

  /* ============================================================
     ΗΧΟΣ — Ηχητικά εφέ (χαρούμενα μπιπ)
     ============================================================ */
  let audioCtx = null;
  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playChime(freq = 660, dur = 0.18, type = "sine") {
    if (!state.soundOn) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  function playPop() {
    playChime(523.25, 0.12, "triangle");
    setTimeout(() => playChime(783.99, 0.14, "triangle"), 90);
  }

  /* ============================================================
     ΔΗΜΙΟΥΡΓΙΑ ΑΣΤΕΡΙΩΝ ΦΟΝΤΟΥ
     ============================================================ */
  function buildStars() {
    const container = $("#stars");
    const count = window.innerWidth < 600 ? 50 : 90;
    let html = "";
    for (let i = 0; i < count; i++) {
      const size = (Math.random() * 2.5 + 1).toFixed(1);
      const top = (Math.random() * 100).toFixed(2);
      const left = (Math.random() * 100).toFixed(2);
      const dur = (Math.random() * 3 + 2).toFixed(2);
      html += `<span class="star" style="width:${size}px;height:${size}px;top:${top}%;left:${left}%;--dur:${dur}s"></span>`;
    }
    container.innerHTML = html;
  }

  /* ============================================================
     ΔΗΜΙΟΥΡΓΙΑ ΠΛΑΝΗΤΗ (ζωγραφιά)
     ============================================================ */
  function makePlanetEl(body, sizeOverride) {
    const wrap = document.createElement("div");
    const size = sizeOverride || body.size;
    const planet = document.createElement("div");
    planet.className = "planet " + body.cls;
    planet.style.width = size + "px";
    planet.style.height = size + "px";

    // Κρόνος: πρόσθεσε κρίκο
    if (body.cls === "body-saturn") {
      const ring = document.createElement("div");
      ring.className = "ring";
      planet.appendChild(ring);
    }
    wrap.appendChild(planet);
    return planet;
  }

  /* ============================================================
     ΔΗΜΙΟΥΡΓΙΑ ΗΛΙΑΚΟΥ ΣΥΣΤΗΜΑΤΟΣ — Κινούμενες τροχιές
     ============================================================ */
  function buildSolarSystem() {
    const container = $("#orbitSystem");
    container.innerHTML = "";

    // --- Ήλιος στο κέντρο ---
    const sun = SPACE_DATA.bodies.sun;
    const sunBtn = document.createElement("button");
    sunBtn.className = "sun-core";
    sunBtn.setAttribute("role", "listitem");
    sunBtn.setAttribute("aria-label", sun.name);
    const sunPlanet = makePlanetEl(sun, 88);
    sunBtn.appendChild(sunPlanet);
    const sunLabel = document.createElement("span");
    sunLabel.className = "body-label";
    sunLabel.textContent = sun.name;
    sunBtn.appendChild(sunLabel);
    sunBtn.addEventListener("click", () => { playPop(); openDetail("sun"); });
    container.appendChild(sunBtn);

    // --- Πλανήτες σε τροχιά (από Ερμή έως Ποσειδώνα) ---
    const planets = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
    const baseDiam = 26;   // % διάμετρος της πιο κοντινής τροχιάς
    const stepDiam = 9.7;  // % βήμα ανάμεσα στις τροχιές

    planets.forEach((id, i) => {
      const body = SPACE_DATA.bodies[id];
      const diam = baseDiam + i * stepDiam; // % του container

      const ring = document.createElement("div");
      ring.className = "orbit-ring";
      ring.style.width = diam + "%";
      ring.style.height = diam + "%";

      const spinner = document.createElement("div");
      spinner.className = "orbit-spinner";
      // Οι κοντινοί πλανήτες γυρίζουν πιο γρήγορα (όπως στην πραγματικότητα)
      const dur = 14 + i * 7; // δευτερόλεπτα
      spinner.style.setProperty("--dur", dur + "s");
      // τυχαία αρχική θέση ώστε να μην είναι ευθυγραμμισμένοι
      spinner.style.animationDelay = "-" + (Math.random() * dur).toFixed(1) + "s";

      const holder = document.createElement("div");
      holder.className = "orbit-holder";

      const btn = document.createElement("button");
      btn.className = "orbit-body";
      btn.setAttribute("role", "listitem");
      btn.setAttribute("aria-label", body.name);
      btn.dataset.id = id;
      btn.style.setProperty("--dur", dur + "s");
      btn.style.animationDelay = spinner.style.animationDelay;

      const dispSize = Math.max(20, Math.min(Math.round(body.size * 0.55), 54));
      const planet = makePlanetEl(body, dispSize);
      btn.appendChild(planet);

      const label = document.createElement("span");
      label.className = "body-label";
      label.textContent = body.name;
      btn.appendChild(label);

      btn.addEventListener("click", () => { playPop(); openDetail(id); });

      // Φεγγάρι γύρω από τη Γη
      if (id === "earth") {
        const moonSpin = document.createElement("div");
        moonSpin.className = "moon-spinner";
        moonSpin.style.width = (dispSize + 26) + "px";
        moonSpin.style.height = (dispSize + 26) + "px";
        const moonDot = document.createElement("div");
        moonDot.className = "moon-dot";
        moonSpin.appendChild(moonDot);
        planet.appendChild(moonSpin);
      }

      holder.appendChild(btn);
      spinner.appendChild(holder);
      ring.appendChild(spinner);
      container.appendChild(ring);
    });
  }

  /* ============================================================
     ΔΗΜΙΟΥΡΓΙΑ ΚΑΡΤΩΝ ΣΥΜΠΑΝΤΟΣ
     ============================================================ */
  function buildUniverse() {
    const grid = $("#universeGrid");
    grid.innerHTML = "";
    SPACE_DATA.universe.forEach((topic) => {
      const btn = document.createElement("button");
      btn.className = "uni-card " + topic.cls;
      btn.setAttribute("role", "listitem");
      btn.setAttribute("aria-label", topic.name);
      btn.innerHTML = `<span class="uni-emoji">${topic.emoji}</span><span>${topic.name}</span>`;
      btn.addEventListener("click", () => {
        playPop();
        openUniverseTopic(topic);
      });
      grid.appendChild(btn);
    });
  }

  /* ============================================================
     ΛΕΠΤΟΜΕΡΕΙΕΣ
     ============================================================ */
  function renderDetail(name, emoji, intro, facts, planetEl) {
    $("#detailName").textContent = emoji + " " + name;
    $("#detailText").textContent = intro;

    const stage = $("#detailPlanet");
    stage.innerHTML = "";
    if (planetEl) stage.appendChild(planetEl);
    else stage.innerHTML = `<div style="font-size:7rem">${emoji}</div>`;

    const list = $("#factList");
    list.innerHTML = "";
    facts.forEach((f) => {
      const li = document.createElement("li");
      li.textContent = f;
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      const readIt = () => {
        playChime(880, 0.1, "sine");
        markReading(li);
        speak(f);
      };
      li.addEventListener("click", readIt);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); readIt(); }
      });
      list.appendChild(li);
    });

    showScreen("screen-detail");
    // Αφήγηση εισαγωγής
    speak(name + ". " + intro);
  }

  function markReading(li) {
    document.querySelectorAll(".fact-list li.reading").forEach((el) => el.classList.remove("reading"));
    li.classList.add("reading");
  }

  function openDetail(id) {
    state.currentBodyId = id;
    const body = SPACE_DATA.bodies[id];
    const planetEl = makePlanetEl(body, Math.min(body.size + 30, 190));
    // πλοήγηση prev/next μόνο για σώματα ηλιακού συστήματος
    $("#prevBtn").style.display = "";
    $("#nextBtn").style.display = "";
    renderDetail(body.name, body.emoji, body.intro, body.facts, planetEl);
  }

  function openUniverseTopic(topic) {
    state.currentBodyId = null;
    // κρύψε prev/next (δεν έχει νόημα στη λίστα συμπαντος)
    $("#prevBtn").style.display = "none";
    $("#nextBtn").style.display = "none";
    renderDetail(topic.name, topic.emoji, topic.intro, topic.facts, null);
    // φόντο emoji μεγάλο
    $("#detailPlanet").innerHTML = `<div style="font-size:8rem" class="planet-stage">${topic.emoji}</div>`;
  }

  function navBody(delta) {
    if (!state.currentBodyId) return;
    const order = SPACE_DATA.order;
    let idx = order.indexOf(state.currentBodyId);
    idx = (idx + delta + order.length) % order.length;
    playPop();
    openDetail(order[idx]);
  }

  /* ============================================================
     ΤΑΞΙΔΙ ΜΕ ΤΟΝ ΠΥΡΑΥΛΟ
     ============================================================ */
  function buildJourneyProgress() {
    const bar = $("#journeyProgress");
    bar.innerHTML = "";
    SPACE_DATA.journey.forEach((_, i) => {
      const dot = document.createElement("span");
      dot.className = "progress-dot";
      bar.appendChild(dot);
    });
  }

  function updateJourneyProgress() {
    const dots = document.querySelectorAll("#journeyProgress .progress-dot");
    dots.forEach((d, i) => {
      d.classList.toggle("done", i < state.journeyIndex);
      d.classList.toggle("current", i === state.journeyIndex);
    });
  }

  function renderJourney(animateRocket) {
    const zone = SPACE_DATA.journey[state.journeyIndex];
    const scene = $("#journeyScene");

    // φόντο ζώνης
    scene.className = "journey-scene " + zone.cls;

    $("#journeyEmoji").textContent = zone.emoji;
    $("#journeyDistance").textContent = zone.distance;
    $("#journeyName").textContent = zone.name;
    $("#journeyText").textContent = zone.intro;

    // γεγονότα (κλικ για ανάγνωση)
    const list = $("#journeyFacts");
    list.innerHTML = "";
    zone.facts.forEach((f) => {
      const li = document.createElement("li");
      li.textContent = f;
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      const readIt = () => { playChime(880, 0.1, "sine"); markReading(li); speak(f); };
      li.addEventListener("click", readIt);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); readIt(); }
      });
      list.appendChild(li);
    });

    // κουμπιά πλοήγησης
    $("#journeyPrev").style.visibility = state.journeyIndex === 0 ? "hidden" : "visible";
    const isLast = state.journeyIndex === SPACE_DATA.journey.length - 1;
    $("#journeyNext").style.visibility = isLast ? "hidden" : "visible";

    updateJourneyProgress();

    // εφέ πυραύλου
    const rocket = $("#journeyRocket");
    if (animateRocket) {
      rocket.classList.remove("flying");
      void rocket.offsetWidth; // restart animation
      rocket.classList.add("flying");
    }

    // αφήγηση
    speak(zone.name + ". " + zone.intro);
  }

  function startJourney() {
    state.journeyIndex = 0;
    showScreen("screen-journey");
    renderJourney(true);
  }

  function journeyMove(delta) {
    const next = state.journeyIndex + delta;
    if (next < 0 || next >= SPACE_DATA.journey.length) return;
    state.journeyIndex = next;
    playChime(delta > 0 ? 740 : 520, 0.12, "triangle");
    renderJourney(delta > 0);
  }

  /* ============================================================
     ΟΘΟΝΕΣ
     ============================================================ */
  function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    const target = document.getElementById(screenId);
    if (target) target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goHome() {
    stopSpeak();
    showScreen("screen-home");
  }

  /* ============================================================
     ΗΧΟΣ ON/OFF
     ============================================================ */
  function toggleSound() {
    state.soundOn = !state.soundOn;
    const btn = $("#soundBtn");
    btn.textContent = state.soundOn ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", String(state.soundOn));
    if (!state.soundOn) stopSpeak();
    else playChime(700, 0.12);
  }

  /* ============================================================
     ΠΛΗΚΤΡΟΛΟΓΙΟ
     ============================================================ */
  function handleKeydown(e) {
    const detailActive = $("#screen-detail").classList.contains("active");
    const journeyActive = $("#screen-journey").classList.contains("active");
    switch (e.key) {
      case "Escape":
        goHome();
        break;
      case "ArrowRight":
        if (detailActive) { e.preventDefault(); navBody(1); }
        else if (journeyActive) { e.preventDefault(); journeyMove(1); }
        break;
      case "ArrowLeft":
        if (detailActive) { e.preventDefault(); navBody(-1); }
        else if (journeyActive) { e.preventDefault(); journeyMove(-1); }
        break;
    }
  }

  /* ============================================================
     ΣΥΝΔΕΣΗ ΓΕΓΟΝΟΤΩΝ
     ============================================================ */
  function bindEvents() {
    $("#homeBtn").addEventListener("click", () => { playChime(600, 0.1); goHome(); });
    $("#soundBtn").addEventListener("click", toggleSound);

    $("#goUniverse").addEventListener("click", () => { playPop(); showScreen("screen-universe"); });
    $("#backHome").addEventListener("click", () => { playChime(600, 0.1); goHome(); });
    $("#backHome2").addEventListener("click", () => { playChime(600, 0.1); goHome(); });

    // Ταξίδι με τον πύραυλο
    $("#goJourney").addEventListener("click", () => { playPop(); startJourney(); });
    $("#journeyPrev").addEventListener("click", () => journeyMove(-1));
    $("#journeyNext").addEventListener("click", () => journeyMove(1));
    $("#journeySpeak").addEventListener("click", () => {
      const zone = SPACE_DATA.journey[state.journeyIndex];
      speak(zone.name + ". " + zone.intro);
    });
    $("#journeyExit").addEventListener("click", () => { playChime(600, 0.1); goHome(); });

    $("#speakBtn").addEventListener("click", () => {
      const id = state.currentBodyId;
      if (id) {
        const b = SPACE_DATA.bodies[id];
        speak(b.name + ". " + b.intro);
      } else {
        speak($("#detailText").textContent);
      }
    });
    $("#prevBtn").addEventListener("click", () => navBody(-1));
    $("#nextBtn").addEventListener("click", () => navBody(1));

    document.addEventListener("keydown", handleKeydown);

    // Start overlay — ξεκλειδώνει ήχο με την πρώτη χειρονομία χρήστη
    $("#startBtn").addEventListener("click", () => {
      ensureAudioCtx();
      $("#startOverlay").classList.add("hidden");
      playPop();
      // μικρό καλωσόρισμα
      setTimeout(() => speak("Καλώς ήρθες στο ταξίδι στο διάστημα! Διάλεξε έναν πλανήτη."), 250);
    });
  }

  /* ============================================================
     ΕΚΚΙΝΗΣΗ
     ============================================================ */
  function init() {
    buildStars();
    buildSolarSystem();
    buildUniverse();
    buildJourneyProgress();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
