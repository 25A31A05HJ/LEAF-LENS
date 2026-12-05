(() => {
  const $ = (id) => document.getElementById(id);
  const state = { image: null, mediaType: "image/jpeg", diagnosis: null, history: [], busy: false };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const list = (arr) => Array.isArray(arr) && arr.length ? "<ul>" + arr.map((x) => `<li>${esc(x)}</li>`).join("") + "</ul>" : "<p>—</p>";
  const lang = () => $("lang").value;

  async function post(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let data = {};
    try { data = await res.json(); } catch { /* ignore */ }
    if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ").");
    return data;
  }

  function setStatus(msg, isError) {
    const el = $("status");
    el.textContent = msg || "";
    el.classList.toggle("error", !!isError);
  }

  /* ---------- splash ---------- */
  const splash = $("splash");
  const closeSplash = () => splash.classList.add("gone");
  $("enterBtn").addEventListener("click", closeSplash);
  setTimeout(closeSplash, 6500);

  /* ---------- image selection ---------- */
  const drop = $("drop");
  const openPicker = () => $("file").click();
  drop.addEventListener("click", openPicker);
  drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPicker(); } });
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => handleFile(e.dataTransfer.files[0]));
  $("file").addEventListener("change", (e) => handleFile(e.target.files[0]));
  $("camera").addEventListener("change", (e) => handleFile(e.target.files[0]));
  $("cameraBtn").addEventListener("click", () => $("camera").click());

  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setStatus("Please choose an image file (JPG, PNG or WebP).", true);
    if (file.size > 15 * 1024 * 1024) return setStatus("That image is too large. Choose one under 15 MB.", true);
    const reader = new FileReader();
    reader.onerror = () => setStatus("Could not read that file. Try another image.", true);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => setStatus("That image could not be opened. Try a JPG or PNG.", true);
      img.onload = () => {
        // Shrink to max 1024px so uploads are fast and stay under server limits.
        const max = 1024;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const dataUrl = c.toDataURL("image/jpeg", 0.85);
        state.image = dataUrl.split(",")[1];
        state.mediaType = "image/jpeg";
        $("preview").src = dataUrl;
        $("previewWrap").hidden = false;
        $("dropHint").hidden = true;
        $("analyzeBtn").disabled = false;
        $("resetBtn").hidden = false;
        $("result").hidden = true;
        setStatus("Photo ready. Press “Check this leaf”.");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  $("resetBtn").addEventListener("click", () => {
    state.image = null;
    state.diagnosis = null;
    $("file").value = ""; $("camera").value = "";
    $("preview").removeAttribute("src");
    $("previewWrap").hidden = true;
    $("dropHint").hidden = false;
    $("analyzeBtn").disabled = true;
    $("resetBtn").hidden = true;
    $("result").hidden = true;
    $("chatCtx").textContent = "Ask anything about plants";
    setStatus("");
  });

  /* ---------- analysis ---------- */
  $("analyzeBtn").addEventListener("click", async () => {
    if (!state.image || state.busy) return;
    state.busy = true;
    $("analyzeBtn").disabled = true;
    $("scanLine").hidden = false;
    $("result").hidden = true;
    setStatus("Scanning the leaf… this takes a few seconds.");
    try {
      const { result } = await post("/.netlify/functions/analyze", { image: state.image, mediaType: state.mediaType, language: lang() });
      state.diagnosis = result;
      renderResult(result);
      setStatus("Done. Scroll down for the full report.");
      $("result").scrollIntoView({ behavior: "smooth", block: "start" });
      if (result.is_plant !== false) {
        $("chatCtx").textContent = "Knows your scan: " + (result.condition || "result");
      }
    } catch (err) {
      setStatus(err.message || "Something went wrong. Please try again.", true);
    } finally {
      state.busy = false;
      $("analyzeBtn").disabled = false;
      $("scanLine").hidden = true;
    }
  });

  function renderResult(r) {
    const box = $("result");
    if (r.is_plant === false) {
      box.innerHTML = `<div class="empty"><h4>We couldn't see a clear leaf</h4><p>${esc(r.summary || "Try a sharper photo in daylight with one leaf filling the frame.")}</p></div>`;
      box.hidden = false;
      return;
    }
    const conf = Math.max(0, Math.min(100, Number(r.confidence) || 0));
    const sevMap = { none: 0, mild: 33, moderate: 66, severe: 100 };
    const sev = String(r.severity || "none").toLowerCase();
    const sevPct = sevMap[sev] ?? 0;
    const sevClass = sev === "none" ? "ok" : sev === "severe" ? "bad" : "";
    const t = r.treatment || {};
    box.innerHTML = `
      <div class="verdict">
        <div class="plant">${esc(r.plant || "Plant")}</div>
        <h3>${esc(r.healthy ? (r.condition || "Looks healthy") : r.condition)}</h3>
        <p>${esc(r.summary)}</p>
        <div class="meters">
          <div class="meter"><label><span>AI confidence</span><span>${conf}%</span></label><div class="bar"><i id="cBar" style="width:0"></i></div></div>
          <div class="meter"><label><span>Severity</span><span>${esc(sev)}</span></label><div class="bar"><i id="sBar" class="${sevClass}" style="width:0"></i></div></div>
        </div>
      </div>
      <div class="grid">
        <div class="panel"><h4>What you may notice</h4>${list(r.symptoms)}</div>
        <div class="panel"><h4>Why it happens</h4>${list(r.causes)}</div>
        <div class="panel treat"><h4>What to do</h4>
          <div class="treat-cols">
            <div><h5>Right now</h5>${list(t.immediate)}</div>
            <div><h5>Natural options</h5>${list(t.organic)}</div>
            <div><h5>Chemical options</h5>${list(t.chemical)}</div>
          </div>
        </div>
        <div class="panel"><h4>Prevent it next time</h4>${list(r.prevention)}</div>
        ${r.see_expert ? `<div class="expert"><strong>When to ask an expert</strong><p>${esc(r.see_expert)}</p></div>` : ""}
      </div>
      <div class="ask-row"><button class="btn primary" id="askAbout">Ask LeafBuddy about this result</button></div>`;
    box.hidden = false;
    requestAnimationFrame(() => {
      $("cBar").style.width = conf + "%";
      $("sBar").style.width = sevPct + "%";
    });
    $("askAbout").addEventListener("click", () => {
      openChat();
      send("Explain this result in simple words and tell me the first three things I should do.");
    });
  }

  /* ---------- chat ---------- */
  const chat = $("chat"), msgs = $("msgs"), input = $("chatInput");
  const chipsData = ["How do I water correctly?", "Is this disease contagious?", "What is a fungicide?", "Best organic spray?"];

  function openChat() {
    chat.hidden = false; $("fab").hidden = true;
    if (!msgs.children.length) {
      addMsg("bot", "Hi! I'm LeafBuddy. Ask me about plant diseases, pests, watering or treatments. If you've scanned a leaf, I can explain the result too.");
      renderChips();
    }
    input.focus();
  }
  function closeChat() { chat.hidden = true; $("fab").hidden = false; }
  $("chatOpen").addEventListener("click", openChat);
  $("fab").addEventListener("click", openChat);
  $("chatClose").addEventListener("click", closeChat);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !chat.hidden) closeChat(); });

  function renderChips() {
    $("chips").innerHTML = "";
    chipsData.forEach((q) => {
      const b = document.createElement("button");
      b.textContent = q;
      b.addEventListener("click", () => send(q));
      $("chips").appendChild(b);
    });
  }

  // Tiny safe formatter: escape first, then support "- item" bullets and **bold**.
  function format(text) {
    const lines = esc(text).split("\n");
    let html = "", open = false;
    lines.forEach((ln) => {
      const m = ln.match(/^\s*[-*•]\s+(.*)$/);
      if (m) { if (!open) { html += "<ul>"; open = true; } html += `<li>${m[1]}</li>`; }
      else { if (open) { html += "</ul>"; open = false; } if (ln.trim()) html += `<p style="margin:.3rem 0">${ln}</p>`; }
    });
    if (open) html += "</ul>";
    return html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  function addMsg(who, text, cls) {
    const d = document.createElement("div");
    d.className = "msg " + who + (cls ? " " + cls : "");
    if (who === "bot") d.innerHTML = format(text); else d.textContent = text;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  async function send(text) {
    text = (text || "").trim();
    if (!text || state.busy === "chat") return;
    if (chat.hidden) openChat();
    $("chips").innerHTML = "";
    addMsg("user", text);
    state.history.push({ role: "user", content: text });
    input.value = "";
    const wait = addMsg("bot", "Thinking…", "typing");
    const wasBusy = state.busy;
    state.busy = "chat";
    try {
      const { reply } = await post("/.netlify/functions/chat", { messages: state.history, diagnosis: state.diagnosis, language: lang() });
      wait.remove();
      addMsg("bot", reply);
      state.history.push({ role: "assistant", content: reply });
    } catch (err) {
      wait.remove();
      addMsg("bot", "Sorry, I couldn't answer: " + (err.message || "please try again."));
      state.history.pop(); // keep history alternating user/assistant
    } finally {
      state.busy = wasBusy;
    }
  }

  $("sendBtn").addEventListener("click", () => send(input.value));
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(input.value); } });
})();
