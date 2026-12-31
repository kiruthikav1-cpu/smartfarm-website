// SmartFarm dashboard prototype.
// This file uses simulated browser data. It does NOT control real hardware yet.
(() => {
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = "smartfarm_demo_v1";
  const state = {
    pumpOn: false,
    timerEnd: null,
    timerInterval: null,
    pumpStartedAt: null,
    runtimeMs: 0,
    schedules: [],
    history: []
  };

  function loadSaved() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      state.schedules = Array.isArray(saved.schedules) ? saved.schedules : [];
      state.history = Array.isArray(saved.history) ? saved.history : [];
      state.runtimeMs = Number(saved.runtimeMs) || 0;
    } catch (_) {
      state.schedules = []; state.history = []; state.runtimeMs = 0;
    }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      schedules: state.schedules, history: state.history.slice(0, 40), runtimeMs: state.runtimeMs
    }));
  }
  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function addHistory(title, detail) {
    state.history.unshift({ title, detail, time: new Date().toISOString() });
    state.history = state.history.slice(0, 40);
    save(); renderHistory();
  }
  function formatDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }
  function setPump(on, source = "Dashboard") {
    if (state.pumpOn === on) return;
    state.pumpOn = on;
    if (on) {
      state.pumpStartedAt = Date.now();
      addHistory("Pump started", `${source} · Demo action`);
      toast("Demo pump switched ON");
    } else {
      if (state.pumpStartedAt) state.runtimeMs += Date.now() - state.pumpStartedAt;
      state.pumpStartedAt = null;
      addHistory("Pump stopped", `${source} · Demo action`);
      toast("Demo pump switched OFF");
    }
    save(); renderPump();
  }
  function renderPump() {
    $("pumpStatus").textContent = state.pumpOn ? "RUNNING" : "STOPPED";
    $("pumpPill").textContent = state.pumpOn ? "ON" : "OFF";
    $("pumpPill").className = `pill ${state.pumpOn ? "on" : "neutral"}`;
    $("pumpSubtext").textContent = state.pumpOn ? "Demo pump is running." : "Pump is currently switched off.";
    $("pumpVisual").classList.toggle("running", state.pumpOn);
    $("pumpVisualText").textContent = state.pumpOn ? "Pump is running" : "Pump is stopped";
    $("pumpVisualHint").textContent = state.pumpOn ? "Demo operation in progress" : "Ready when you are";
    $("startPumpBtn").disabled = state.pumpOn;
    $("stopPumpBtn").disabled = !state.pumpOn;
  }
  function currentRuntime() {
    return state.runtimeMs + (state.pumpOn && state.pumpStartedAt ? Date.now() - state.pumpStartedAt : 0);
  }
  function renderRuntime() { $("runtimeToday").textContent = formatDuration(currentRuntime()); }
  function renderHistory() {
    const list = $("activityList");
    $("activityCount").textContent = `${state.history.length} record${state.history.length === 1 ? "" : "s"}`;
    if (!state.history.length) {
      list.innerHTML = '<p class="empty-state">No activity yet. Start the pump to create a demo record.</p>';
      return;
    }
    list.innerHTML = state.history.slice(0, 8).map(item => {
      const time = new Date(item.time);
      return `<div class="activity-item"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.detail)}</small></div><small>${time.toLocaleString()}</small></div>`;
    }).join("");
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }
  function selectedMinutes() {
    const selected = $("timerDuration").value;
    if (selected === "custom") {
      const n = Number($("customDuration").value);
      if (!Number.isInteger(n) || n < 1 || n > 720) {
        toast("Enter a custom duration from 1 to 720 minutes.");
        return null;
      }
      return n;
    }
    return Number(selected);
  }
  function renderTimer() {
    if (!state.timerEnd) {
      $("timerDisplay").textContent = "00:00";
      $("timerMessage").textContent = "No timer running";
      $("startTimerBtn").disabled = false;
      $("cancelTimerBtn").disabled = true;
      return;
    }
    const remaining = Math.max(0, state.timerEnd - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    $("timerDisplay").textContent = `${String(Math.floor(seconds / 60)).padStart(2,"0")}:${String(seconds % 60).padStart(2,"0")}`;
    $("timerMessage").textContent = "Demo countdown · pump will be stopped in this webpage";
    $("startTimerBtn").disabled = true;
    $("cancelTimerBtn").disabled = false;
    if (remaining <= 0) {
      clearInterval(state.timerInterval);
      state.timerInterval = null; state.timerEnd = null;
      setPump(false, "Timer completed");
      $("timerMessage").textContent = "Timer completed";
      renderTimer();
      toast("Timer completed. Demo pump stopped.");
    }
  }
  function startTimer() {
    const minutes = selectedMinutes();
    if (!minutes) return;
    if (!state.pumpOn) setPump(true, "Timer");
    state.timerEnd = Date.now() + minutes * 60000;
    addHistory("Timer started", `${minutes} minute(s) · Demo`);
    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(renderTimer, 250);
    renderTimer();
    toast(`Demo timer set for ${minutes} minutes`);
  }
  function cancelTimer() {
    if (!state.timerEnd) return;
    clearInterval(state.timerInterval); state.timerInterval = null; state.timerEnd = null;
    renderTimer(); addHistory("Timer cancelled", "Cancelled from dashboard");
    toast("Timer cancelled. Pump state unchanged.");
  }
  function renderSchedules() {
    const list = $("scheduleList");
    if (!state.schedules.length) {
      list.innerHTML = '<p class="empty-state">No schedules added yet.</p>'; return;
    }
    list.innerHTML = state.schedules.map(item => `<div class="schedule-item"><div><strong>${escapeHTML(item.label || "Irrigation schedule")}</strong><small>${escapeHTML(item.date)} at ${escapeHTML(item.time)} · ${item.duration} min</small></div><div class="schedule-actions"><span class="pill demo-pill">${item.enabled ? "DEMO" : "PAUSED"}</span><button class="mini-button" data-toggle="${item.id}" type="button">${item.enabled ? "Pause" : "Resume"}</button><button class="mini-button" data-delete="${item.id}" type="button">Delete</button></div></div>`).join("");
  }
  function checkSchedules() {
    const now = new Date();
    state.schedules.forEach(item => {
      if (!item.enabled || item.fired) return;
      const scheduled = new Date(`${item.date}T${item.time}:00`);
      if (now >= scheduled && now - scheduled < 60000) {
        item.fired = true; item.enabled = false;
        setPump(true, "Scheduled demo start");
        addHistory("Schedule triggered", `${item.label || "Irrigation"} · ${item.duration} min`);
        // Demo-only browser timer. A browser must remain open for this simulation.
        state.timerEnd = Date.now() + item.duration * 60000;
        clearInterval(state.timerInterval);
        state.timerInterval = setInterval(renderTimer, 250);
        renderTimer(); renderSchedules(); save();
      }
    });
  }
  function init() {
    loadSaved();
    $("currentDate").textContent = new Date().toLocaleDateString(undefined, { weekday:"short", year:"numeric", month:"short", day:"numeric" });
    $("scheduleDate").min = new Date().toISOString().slice(0,10);
    $("scheduleDate").value = new Date().toISOString().slice(0,10);
    $("startPumpBtn").addEventListener("click", () => setPump(true));
    $("stopPumpBtn").addEventListener("click", () => setPump(false));
    $("timerDuration").addEventListener("change", () => $("customDurationWrap").classList.toggle("hidden", $("timerDuration").value !== "custom"));
    $("startTimerBtn").addEventListener("click", startTimer);
    $("cancelTimerBtn").addEventListener("click", cancelTimer);
    $("scheduleForm").addEventListener("submit", event => {
      event.preventDefault();
      const date = $("scheduleDate").value, time = $("scheduleTime").value;
      const duration = Number($("scheduleDuration").value);
      if (!date || !time) { toast("Choose a date and start time."); return; }
      if (new Date(`${date}T${time}:00`) <= new Date()) { toast("Choose a future date and time."); return; }
      state.schedules.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, date, time, duration, label: $("scheduleLabel").value.trim(), enabled: true, fired: false });
      save(); renderSchedules(); addHistory("Schedule created", `${date} ${time} · ${duration} min`);
      $("scheduleLabel").value = ""; toast("Demo schedule added.");
    });
    $("scheduleList").addEventListener("click", event => {
      const toggle = event.target.dataset.toggle, del = event.target.dataset.delete;
      if (toggle) {
        const item = state.schedules.find(x => x.id === toggle);
        if (item) { item.enabled = !item.enabled; save(); renderSchedules(); toast(item.enabled ? "Schedule resumed." : "Schedule paused."); }
      }
      if (del) {
        state.schedules = state.schedules.filter(x => x.id !== del);
        save(); renderSchedules(); toast("Schedule deleted.");
      }
    });
    $("clearHistoryBtn").addEventListener("click", () => {
      if (!confirm("Clear all activity records saved in this browser?")) return;
      state.history = []; save(); renderHistory(); toast("Activity history cleared.");
    });
    renderPump(); renderTimer(); renderSchedules(); renderHistory(); renderRuntime();
    setInterval(() => { renderRuntime(); checkSchedules(); }, 1000);
  }
  document.addEventListener("DOMContentLoaded", init);
})();
