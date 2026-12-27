/* 대화 연습 · 분기형 역할극 + 말다리 서버 무한 대화 (#/dialogue, #/dialogue/<sessionId>)
 *
 * 1) 기본 연결 모드 — 말다리 서버 자동 연결 (추천 · API 키 입력 불필요)
 *    https://maldari.onrender.com/api/english-chat (POST, 허용 출처 https://hounsapo.github.io)
 *    · 서버가 Groq 무료 체인 → Gemini 무료 → Gemini 유료 순으로 답해 1~2초 안에 상대 대사 + 새 선택지 3개를 돌려줍니다.
 *    · 대화 시작 시 GET /api/english-chat/health 로 Render 콜드 스타트를 미리 깨워 둡니다(4분에 한 번).
 *    · 타임아웃 25초, 네트워크/타임아웃/5xx 실패는 1회 자동 재시도. 서버에 닿지 않으면 시나리오는 기본 분기 대화로 이어 갑니다.
 * 2) 고급 옵션 — 내 Gemini 키로 직접 연결 (⚙️ AI 설정에서 선택)
 *    · 키는 localStorage(english_study_gemini_key_v1)에만 저장 — 저장소/GitHub에는 절대 올리지 않습니다.
 *    · 선택지를 고를 때마다 최근 대화 기록과 함께 Gemini(generateContent, responseMimeType: application/json)에
 *      보내 상대의 다음 대사와 새 선택지 3개를 받아 대화가 끝없이 이어집니다.
 *    · 내 말로 답하기: 교정(rewrite + 한국어 설명) + 상대 반응 + 새 선택지 3개.
 *    · 자유 주제 시작 / 오늘 기사 주제 / 표현 덩어리로 대화 시작.
 * 3) 기본 분기 모드(data/dialogue.js 의 시나리오 4개 · 톤 3갈래)는 AI 연결이 없을 때(고급 Gemini 모드 + 키 없음)나
 *    말다리 서버에 닿지 않을 때의 안전망으로 남아 있습니다.
 * 4) 대화·복습장은 english_study_dialogue_v1 에 따로 저장합니다(기존 학습 진도 키는 건드리지 않음).
 *
 * app.js 가 Dialogue.init({ getMem, rerender }) 로 진도 저장소와 다시 그리기 함수를 넘겨 줍니다.
 */
(function (root) {
  "use strict";

  var STORE_KEY = "english_study_dialogue_v1";
  var KEY_KEY = "english_study_gemini_key_v1";
  var MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];
  /* 서버 과부하(5xx)·무료 한도(429)일 때 목록 조회 없이 곧바로 순차 재시도할 안정 대체 모델 순서 */
  var FALLBACK_ORDER = ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash"];
  var MODEL_LABEL = { "gemini-3.8-flash": " (권장)", "gemini-3.6-flash": " (대체)", "gemini-3.5-flash-lite": " (경량)" };
  var LEGACY_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"]; /* 2026년에 종료된 모델 — 저장돼 있으면 기본 모델로 옮김 */
  var DEFAULT_MODEL = "gemini-3.8-flash";
  var TONES = ["casual", "native", "formal"];
  var TONE_LABEL = { casual: "캐주얼", native: "원어민", formal: "포멀", free: "내 말" };
  var API_BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
  var MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models";
  /* 말다리 서버(영어 대화 전용 경량 엔드포인트) — 기본 연결 방식. 키 입력 불필요 */
  var SERVER_BASE = "https://maldari.onrender.com";
  var SERVER_CHAT_URL = SERVER_BASE + "/api/english-chat";
  var SERVER_HEALTH_URL = SERVER_BASE + "/api/english-chat/health";
  var SERVER_TIMEOUT_MS = 25000; /* Render 무료 플랜 슬립 깨우기 대비. 실패하면 1회 자동 재시도 */
  var SERVER_WARM_EVERY_MS = 4 * 60 * 1000; /* 예열 요청은 4분에 한 번만 */
  var SERVER_MAX_TOKENS = 2048;
  var HISTORY_LIMIT = 16;
  var TIMEOUT_MS = 45000; /* 내 Gemini 키 직접 연결(고급) 타임아웃 */
  var FREE_EXAMPLES = [
    "미국 친구와 주말 브런치 약속",
    "투자 미팅에서 일정 조율",
    "공항 체크인 카운터에서 좌석 변경",
    "동료와 프로젝트 마감 논의"
  ];

  var SYSTEM_PROMPT = [
    "You are a warm, witty English conversation partner inside a Korean learner's English-study web app.",
    "The learner is a busy professional who wants natural, practical English (business meetings, golf small talk, travel, daily life).",
    "Run a realistic roleplay: stay in the partner's character, keep the partner's lines to 1-2 natural sentences, and say something that moves the conversation forward.",
    "The learner answers by picking a tone option (casual / native / formal) or by typing their own line.",
    "- casual = relaxed, informal, contractions and light slang.",
    "- native = natural, idiomatic, polished but conversational.",
    "- formal = business-formal, full sentences, no slang.",
    "IMPORTANT: Your reply must directly acknowledge the specific content and tone of the learner's latest line. Never answer generically.",
    "Provide exactly 3 next-turn options written as what the LEARNER would say next (first person), one per tone: casual, native, formal. Each option must be a new line that advances the conversation; include en, ko (natural Korean translation) and tip (one short Korean sentence about a useful expression or nuance).",
    "QUESTION RULE: If the partner's latest line asks the learner a question, all 3 options must directly ANSWER that question in the learner's own voice as statements or opinions (first person). Never bounce the partner's question back with another question (e.g. partner asks 'How are you seeing the cap rates evolving in the CBD versus the GBD?' → an option like 'So, are the cap rates staying low or starting to creep up?' is WRONG). After answering, at most one short follow-up question is allowed.",
    "When ACTION is say, also correct the learner's typed line: correction = { rewrite: a natural English version that keeps their meaning, note: short Korean explanation of what changed (or praise if already natural) }. Otherwise correction is null.",
    "Reply with ONLY valid JSON, no markdown, no extra text, in exactly this shape:",
    '{"partnerName":"Alex","partner":{"en":"...","ko":"..."},"options":[{"tone":"casual","en":"...","ko":"...","tip":"..."},{"tone":"native","en":"...","ko":"...","tip":"..."},{"tone":"formal","en":"...","ko":"...","tip":"..."}],"correction":null}'
  ].join("\n");

  var B = null; /* bridge from app.js: { getMem, rerender } */
  var ui = { aiOpen: false, busy: false, testing: false, testResult: null, notice: null, topicDraft: "", freeDraft: {}, heroKo: {}, tipOpen: {}, histOpen: false };
  var curId = null;
  var renderedId = null;
  var lastPromise = null;
  var S = loadStore();

  /* ---------- utils ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function hashStr(s) {
    var h = 5381, i;
    s = String(s == null ? "" : s);
    for (i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
    return (h >>> 0).toString(36);
  }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nowIso() { return new Date().toISOString(); }
  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0") + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    root.clearTimeout(t._h); t._h = root.setTimeout(function () { t.classList.remove("show"); }, 1800);
  }
  function makeErr(message, network) { var e = new Error(message); e.userMessage = message; if (network) e.network = true; return e; }
  function errMessage(e, fallback) { return (e && e.userMessage) ? e.userMessage : fallback; }
  function refresh() { if (B && B.rerender) B.rerender(); }
  function go(hash) {
    if (root.location.hash === hash) refresh();
    else root.location.hash = hash;
  }
  /* 새 상대 대사가 도착하면 그 대사 카드가 보이도록 스크롤한다(아래 선택지 카드까지 이어서 보이게). */
  function scrollBottom() {
    root.setTimeout(function () {
      try {
        var el = document.querySelector(".dlg-chat [data-dlg-hero], .dlg-chat .dlg-typing, #dlgEnd");
        if (el && el.scrollIntoView) el.scrollIntoView({ block: "start" });
      } catch (e) {}
    }, 0);
  }
  function focusEl(id) {
    root.setTimeout(function () { try { var el = document.getElementById(id); if (el && el.focus) el.focus(); } catch (e) {} }, 0);
  }
  /* AI 설정을 열면 화면 맨 위의 .dlg-ai 패널이 보이도록 부드럽게 스크롤(모바일에서 아래로 내려가 있을 때 대비) */
  function revealAiPanel() {
    root.setTimeout(function () {
      try {
        var el = document.querySelector(".dlg-ai");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {}
    }, 0);
  }

  /* ---------- store ---------- */
  function defaultStore() { return { v: 1, activeId: null, showKo: true, mode: "server", model: DEFAULT_MODEL, sessions: {}, order: [], saved: [] }; }
  function loadStore() {
    var d = defaultStore();
    try {
      var raw = root.localStorage.getItem(STORE_KEY);
      if (!raw) return d;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return d;
      d.activeId = typeof p.activeId === "string" ? p.activeId : null;
      d.showKo = p.showKo !== false;
      /* 연결 방식: 기본은 말다리 서버(키 불필요). 예전에 Gemini 키를 저장해 둔 브라우저도 기본은 서버 모드로 시작하고,
       * 고급 설정에서 '내 Gemini 키'를 골랐을 때만 직접 호출합니다. */
      d.mode = p.mode === "gemini" ? "gemini" : "server";
      d.model = (typeof p.model === "string" && /^[A-Za-z0-9._-]+$/.test(p.model) && LEGACY_MODELS.indexOf(p.model) === -1) ? p.model : DEFAULT_MODEL;
      d.sessions = p.sessions && typeof p.sessions === "object" ? p.sessions : {};
      Object.keys(d.sessions).forEach(function (id) {
        var s = d.sessions[id];
        if (!s || typeof s !== "object") { delete d.sessions[id]; return; }
        if (!Array.isArray(s.messages)) s.messages = [];
        if (!Array.isArray(s.options)) s.options = [];
      });
      d.order = Array.isArray(p.order) ? p.order.filter(function (id) { return !!d.sessions[id]; }) : Object.keys(d.sessions);
      Object.keys(d.sessions).forEach(function (id) { if (d.order.indexOf(id) === -1) d.order.push(id); });
      d.saved = Array.isArray(p.saved) ? p.saved.filter(function (x) { return x && x.id && x.en; }) : [];
      return d;
    } catch (e) { return d; }
  }
  function saveStore() { try { root.localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- Gemini API key (this browser only) ---------- */
  /* 붙여넣기·줄바꿈·보이지 않는 문자(ZWSP/BOM)를 걸러 낸 키. Gemini 키에는 공백이 들어가지 않는다. */
  function cleanKey(k) { return String(k == null ? "" : k).replace(/[\s\u200B-\u200D\uFEFF]+/g, ""); }
  /* localStorage를 못 쓸 때(프라이빗 모드·용량 초과·차단)에도 키를 기억하도록 두는 메모리 백업. null = 아직 저장한 적 없음 */
  var memKey = null;
  function getKey() {
    if (memKey !== null) return memKey;
    try { return cleanKey(root.localStorage.getItem(KEY_KEY) || ""); } catch (e) { return ""; }
  }
  function setKey(k) {
    var v = cleanKey(k);
    memKey = v;
    try { if (v) root.localStorage.setItem(KEY_KEY, v); else root.localStorage.removeItem(KEY_KEY); } catch (e) {}
    return v;
  }
  function hasKey() { return !!getKey(); }

  /* ---------- 연결 방식: 말다리 서버(기본) / 내 Gemini 키 직접 연결(고급) ---------- */
  function mode() { return S.mode === "gemini" ? "gemini" : "server"; }
  /* 브라우저에 fetch 가 있을 때만 서버 모드로 AI 호출 가능(jsdom 등 네트워크 없는 환경은 기본 분기 대화로) */
  function serverUsable() { return mode() === "server" && typeof root.fetch === "function"; }
  function aiReady() { return serverUsable() || (mode() === "gemini" && hasKey()); }
  function statusInfo() {
    if (mode() === "server") return { on: true, text: "🔗 말다리 서버 연결됨 · 무한 대화" };
    if (hasKey()) return { on: true, text: "🔑 Gemini 연결됨 · 무한 대화" };
    return { on: false, text: "미연결 · 기본 분기 모드" };
  }

  /* ---------- scenarios ---------- */
  function scenarios() { return root.DIALOGUE_SCENARIOS || []; }
  function scenarioById(id) {
    var list = scenarios();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function optionId(scnId, turn, tone) { return scnId + "-t" + (turn + 1) + "-" + tone; }
  function decorateOption(scnId, turn, o) {
    return { id: optionId(scnId, turn, o.tone), tone: o.tone, en: o.en, ko: o.ko || "", tip: o.tip || "" };
  }
  function optionsFor(scn, turn) {
    return (scn.turns[turn].options || []).map(function (o) { return decorateOption(scn.id, turn, o); });
  }
  function latestSessionFor(scnId) {
    var best = null;
    S.order.forEach(function (id) {
      var s = S.sessions[id];
      if (!s || s.scenarioId !== scnId) return;
      if (!best || String(s.updatedAt || "") > String(best.updatedAt || "")) best = s;
    });
    return best;
  }
  function sortedSessions() {
    return S.order.map(function (id) { return S.sessions[id]; }).filter(Boolean).sort(function (a, b) {
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });
  }
  function curSession() { return curId ? S.sessions[curId] || null : null; }
  function turnCount(sess) { return (sess.messages || []).filter(function (m) { return m.role === "user"; }).length; }

  /* ---------- session helpers ---------- */
  function createSession(init) {
    var s = {
      id: uid("s_"), title: "", kind: "scenario", scenarioId: null, partnerName: "AI 파트너", desc: "", topic: "",
      createdAt: nowIso(), updatedAt: nowIso(), messages: [], options: [], turn: 0, ended: false,
      aiUsed: false, error: null, lastAction: null
    };
    Object.keys(init || {}).forEach(function (k) { s[k] = init[k]; });
    S.sessions[s.id] = s;
    S.order = [s.id].concat(S.order.filter(function (x) { return x !== s.id; }));
    S.activeId = s.id;
    saveStore();
    return s;
  }
  function startScenario(scnId) {
    var scn = scenarioById(scnId);
    if (!scn) return null;
    return createSession({
      title: scn.title, kind: "scenario", scenarioId: scn.id, partnerName: scn.partnerShort || scn.partner,
      desc: scn.desc, messages: [{ role: "partner", en: scn.opening.en, ko: scn.opening.ko }],
      options: optionsFor(scn, 0), turn: 0, ended: false
    });
  }
  function startCustom(topic, title) {
    return createSession({
      title: title, kind: "custom", scenarioId: null, partnerName: "AI 파트너", desc: topic, topic: topic,
      messages: [], options: [], ended: false, aiUsed: true, lastAction: "start"
    });
  }

  /* ---------- saved expressions (복습장) ---------- */
  function isSaved(id) { return S.saved.some(function (x) { return x.id === id; }); }
  function toggleSaveFromEl(el) {
    var id = el.getAttribute("data-dlg-save");
    if (!id) return;
    if (isSaved(id)) {
      S.saved = S.saved.filter(function (x) { return x.id !== id; });
      saveStore(); toast("복습장에서 뺐어요");
      return;
    }
    var item = {
      id: id,
      tone: el.getAttribute("data-dlg-save-tone") || "",
      en: el.getAttribute("data-dlg-save-en") || "",
      ko: el.getAttribute("data-dlg-save-ko") || "",
      tip: el.getAttribute("data-dlg-save-tip") || "",
      source: el.getAttribute("data-dlg-save-src") || "",
      savedAt: nowIso()
    };
    if (!item.en) return;
    S.saved.unshift(item);
    saveStore(); toast("복습장에 저장했어요 📌");
  }
  function removeSaved(id) {
    S.saved = S.saved.filter(function (x) { return x.id !== id; });
    saveStore(); toast("복습장에서 뺐어요");
  }

  /* ---------- Gemini ---------- */
  function httpErrorMessage(status, bodyText) {
    var apiMsg = "";
    try { var j = JSON.parse(bodyText); apiMsg = (j && j.error && j.error.message) || ""; } catch (e) {}
    if (status === 400 && /API key not valid|API_KEY_INVALID|invalid api key/i.test(apiMsg)) return "API 키가 올바르지 않아요. ⚙️ AI 설정에서 키를 다시 확인해 주세요.";
    if (status === 400 && /API key/i.test(apiMsg)) return "API 키에 문제가 있어요. ⚙️ AI 설정에서 키를 다시 확인해 주세요.";
    if (status === 400) return "요청 형식에 문제가 있어요" + (apiMsg ? " (" + apiMsg.slice(0, 100) + ")" : "") + ". 모델을 바꾸거나 다시 시도해 주세요.";
    if (status === 401 || status === 403) return "이 API 키에는 권한이 없어요. Google AI Studio에서 새 키를 만들어 주세요.";
    if (status === 404) return "선택한 모델을 찾을 수 없어요. ⚙️ AI 설정에서 다른 모델(" + DEFAULT_MODEL + ")을 선택해 보세요.";
    if (status === 429) return "무료 사용 한도(분당 요청 수)에 걸렸어요. 잠시(30초~1분) 후에 다시 시도해 주세요.";
    if (status >= 500) return "Gemini 서버가 일시적으로 응답하지 않아요. 잠시 후 다시 시도해 주세요.";
    return "Gemini 요청에 실패했어요 (HTTP " + status + "). 잠시 후 다시 시도해 주세요.";
  }

  /* 공통 fetch — 타임아웃(기본 45초)과 네트워크 오류 문구를 한 곳에서 처리.
   * 네트워크 실패·타임아웃은 err.network=true 로 표시해 말다리 서버 경로가 자동 재시도·오프라인 분기 폴백을 결정할 수 있게 한다. */
  function fetchWithTimeout(url, opts, timeoutMs) {
    var f = root.fetch;
    if (typeof f !== "function") return Promise.reject(makeErr("이 브라우저에서는 네트워크 요청을 지원하지 않아요.", true));
    var limit = timeoutMs || TIMEOUT_MS;
    var secText = Math.round(limit / 1000) + "초";
    var ctrl = null, timer = null;
    try { if (typeof root.AbortController === "function") ctrl = new root.AbortController(); } catch (e) {}
    if (ctrl) opts.signal = ctrl.signal;
    var req;
    try { req = Promise.resolve(f(url, opts)); }
    catch (e) { return Promise.reject(makeErr("네트워크 오류예요. 인터넷 연결을 확인하고 다시 시도해 주세요.", true)); }
    var timeout = new Promise(function (_, reject) {
      timer = root.setTimeout(function () {
        try { if (ctrl) ctrl.abort(); } catch (e) {}
        reject(makeErr("응답이 너무 오래 걸려요(" + secText + "). 잠시 후 다시 시도해 주세요.", true));
      }, limit);
    });
    return Promise.race([req, timeout]).then(function (res) {
      root.clearTimeout(timer);
      return res;
    }, function (err) {
      root.clearTimeout(timer);
      if (err && err.userMessage) throw err;
      if (err && String(err.name) === "AbortError") throw makeErr("응답이 너무 오래 걸려요(" + secText + "). 잠시 후 다시 시도해 주세요.", true);
      throw makeErr("네트워크 오류예요. 인터넷 연결을 확인하고 다시 시도해 주세요.", true);
    });
  }
  /* 실패 응답을 사용자 문구의 오류로 바꿔 덮는다. status 를 실어 두어 404(모델 없음)를 구분한다. */
  function httpErrorFromResponse(res) {
    var status = (res && res.status) || 0;
    var finish = function (txt) {
      var e = makeErr(httpErrorMessage(status, txt));
      e.status = status;
      e.modelMissing = status === 404;
      return e;
    };
    if (res && typeof res.text === "function") return Promise.resolve(res.text()).catch(function () { return ""; }).then(function (txt) { throw finish(txt); });
    throw finish("");
  }

  /* Gemini generateContent 호출 → 응답 텍스트(문자열)로 resolve */
  function geminiFetch(key, model, payload) {
    var opts = {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload)
    };
    return fetchWithTimeout(API_BASE + encodeURIComponent(model) + ":generateContent", opts).then(function (res) {
      if (!res) throw makeErr("Gemini 응답이 비어 있어요. 다시 시도해 주세요.");
      if (!res.ok) return httpErrorFromResponse(res);
      if (typeof res.text === "function") return Promise.resolve(res.text()).then(function (t) { return t || ""; });
      if (typeof res.json === "function") return Promise.resolve(res.json()).then(function (j) { return JSON.stringify(j); });
      return "";
    }).then(function (raw) {
      var data;
      try { data = JSON.parse(raw); } catch (e) { throw makeErr("Gemini 응답을 읽지 못했어요. 다시 시도해 주세요."); }
      return extractText(data);
    });
  }

  /* 이 키로 쓸 수 있는 모델 목록: GET /v1beta/models?key=… */
  function listGeminiModels(key) {
    var url = MODELS_URL + "?pageSize=1000&key=" + encodeURIComponent(key);
    return fetchWithTimeout(url, { method: "GET" }).then(function (res) {
      if (!res) throw makeErr("사용 가능한 모델 목록을 받지 못했어요. 다시 시도해 주세요.");
      if (!res.ok) return httpErrorFromResponse(res);
      if (typeof res.json === "function") return Promise.resolve(res.json()).then(function (j) { return j || {}; });
      if (typeof res.text === "function") return Promise.resolve(res.text()).then(function (t) { try { return JSON.parse(t || "{}"); } catch (e) { return {}; } });
      return {};
    });
  }

  /* 모델 세대 숫자 (gemini-3.8-flash → 3, gemini-2.5-flash → 2, 별칭 gemini-flash-latest → 0) */
  function geminiMajor(model) {
    var m = String(model || "").match(/^gemini-(\d+)/i);
    return m ? parseInt(m[1], 10) : 0;
  }

  /* /v1beta/models 응답에서 generateContent 가 되는 Gemini Flash 모델만 골라 가장 좋은 하나를 돌려준다.
   * 안정 버전(비-lite) > 별칭(latest) > 안정 lite > preview/exp, 같은 등급이면 버전이 높은 쪽.
   * 방금 404가 난 모델과 TTS·이미지·라이브·오디오·전사 같은 비-대화 모델은 제외한다. */
  function pickFlashModel(list, failedModel) {
    var arr = (list && list.models) || [];
    var best = null, bestScore = -1;
    arr.forEach(function (m) {
      if (!m || typeof m.name !== "string") return;
      var id = m.name.replace(/^models\//, "");
      var methods = m.supportedGenerationMethods;
      if (methods && typeof methods.length === "number" && methods.indexOf("generateContent") === -1) return;
      if (failedModel && id === failedModel) return;
      if (!/^gemini-/i.test(id) || !/flash/i.test(id)) return;
      if (/tts|image|audio|live|omni|realtime|transcribe|embedding|nano-banana|robotics|computer|native|cyber/i.test(id)) return;
      var preview = /preview|exp|experimental/i.test(id);
      var lite = /lite/i.test(id);
      var alias = !/^gemini-\d/i.test(id) && /latest$/i.test(id);
      var ver = 0;
      var mm = id.match(/^gemini-(\d+)(?:\.(\d+))?/i);
      if (mm) ver = parseFloat(mm[1] + "." + (mm[2] || "0"));
      var tier = preview ? 1 : (lite ? 2 : (alias ? 3 : 4));
      var score = tier * 1000 + ver * 10;
      if (score > bestScore) { bestScore = score; best = id; }
    });
    return best;
  }

  /* 이번 요청에서 모델이 자동 전환됐으면 { from, to, reason: "missing"|"limit"|"server" }, 아니면 null */
  var lastSwitch = null;
  function isTransientModelError(err) {
    return !!(err && typeof err.status === "number" && (err.status >= 500 || err.status === 429));
  }
  function switchReasonText(reason) {
    if (reason === "missing") return "모델이 없어";
    if (reason === "limit") return "무료 한도에 걸려";
    return "서버가 응답하지 않아";
  }

  /* 모델 호출이 404(모델이 더 이상 없음)이면 → 목록을 조회해 실제로 쓸 수 있는 Flash 모델로 1회 자동 재시도.
   * 5xx(과부하)·429(한도)이면 → 사전 정의된 안정 대체 후보를 목록 조회 없이 즉시 순차 재시도.
   * 성공하면 S.model 에 저장해 다음 턴부터는 곧바로 그 모델로 보내고 lastSwitch 에 남긴다. */
  function withModelFallback(key, model, send) {
    lastSwitch = null;
    var switched = function (alt, reason) {
      S.model = alt;
      saveStore();
      lastSwitch = { from: model, to: alt, reason: reason };
    };
    return Promise.resolve().then(function () { return send(model); }).catch(function (err) {
      if (!err) throw err;
      if (err.modelMissing || err.status === 404) {
        return listGeminiModels(key).then(function (list) {
          var alt = pickFlashModel(list, model);
          if (!alt) throw makeErr("선택한 모델(" + model + ")이 더 이상 없고, 이 키로 쓸 수 있는 다른 Gemini Flash 모델도 찾지 못했어요. Google AI Studio에서 키를 확인해 주세요.");
          return send(alt).then(function (out) {
            switched(alt, "missing");
            return out;
          });
        });
      }
      if (!isTransientModelError(err)) throw err;
      var reason = err.status === 429 ? "limit" : "server";
      var candidates = FALLBACK_ORDER.filter(function (m) { return m !== model; });
      var lastErr = err;
      function tryNext(i) {
        if (i >= candidates.length) throw lastErr;
        var alt = candidates[i];
        return Promise.resolve().then(function () { return send(alt); }).then(function (out) {
          switched(alt, reason);
          return out;
        }, function (e2) {
          lastErr = e2;
          if (e2 && (e2.modelMissing || e2.status === 404)) { reason = "missing"; return tryNext(i + 1); }
          if (isTransientModelError(e2)) { reason = e2.status === 429 ? "limit" : "server"; return tryNext(i + 1); }
          throw e2;
        });
      }
      return tryNext(0);
    });
  }

  function extractText(data) {
    if (data && data.promptFeedback && data.promptFeedback.blockReason) throw makeErr("AI가 이 요청에는 답하지 않았어요. 표현을 바꿔 다시 시도해 주세요.");
    var cand = data && data.candidates && data.candidates[0];
    if (!cand) {
      if (data && data.error && data.error.message) throw makeErr("Gemini 오류: " + String(data.error.message).slice(0, 140));
      throw makeErr("Gemini 응답이 비어 있어요. 다시 시도해 주세요.");
    }
    var parts = (cand.content && cand.content.parts) || [];
    var text = parts.map(function (x) { return x && typeof x.text === "string" ? x.text : ""; }).join("");
    if (!text.trim()) {
      if (cand.finishReason === "SAFETY" || cand.finishReason === "PROHIBITED_CONTENT") throw makeErr("AI가 이 요청에는 답하지 않았어요. 표현을 바꿔 다시 시도해 주세요.");
      throw makeErr("Gemini 응답이 비어 있어요. 다시 시도해 주세요.");
    }
    return text;
  }

  function parseJsonLoose(text) {
    var s = String(text == null ? "" : text).trim();
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    try { return JSON.parse(s); } catch (e) {}
    var a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) {
      var sub = s.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1");
      try { return JSON.parse(sub); } catch (e2) {}
    }
    throw makeErr("AI 응답을 해석하지 못했어요. 다시 시도해 주세요.");
  }

  function normalizeReply(raw) {
    var obj = raw;
    if (typeof obj === "string") obj = parseJsonLoose(obj);
    if (!obj || typeof obj !== "object" || Object.prototype.toString.call(obj) === "[object Array]") throw makeErr("AI 응답 형식이 올바르지 않아요. 다시 시도해 주세요.");
    var p = obj.partner;
    var pEn = (p && typeof p === "object") ? String(p.en || "").trim() : (typeof p === "string" ? p.trim() : "");
    var pKo = (p && typeof p === "object") ? String(p.ko || "").trim() : "";
    if (!pEn) throw makeErr("AI 응답에 상대 대사가 없어요. 다시 시도해 주세요.");
    var rawOpts = Object.prototype.toString.call(obj.options) === "[object Array]" ? obj.options : [];
    var byTone = {}, rest = [];
    rawOpts.forEach(function (o) {
      if (!o || typeof o !== "object") return;
      var en = String(o.en || "").trim();
      if (!en) return;
      var tone = String(o.tone || "").trim().toLowerCase();
      var item = { tone: tone, en: en, ko: String(o.ko || "").trim(), tip: String(o.tip || "").trim() };
      if (TONES.indexOf(tone) >= 0 && !byTone[tone]) byTone[tone] = item;
      else rest.push(item);
    });
    rest.forEach(function (item) {
      for (var i = 0; i < TONES.length; i++) {
        if (!byTone[TONES[i]]) { item.tone = TONES[i]; byTone[TONES[i]] = item; return; }
      }
    });
    var options = [];
    for (var i = 0; i < TONES.length; i++) {
      if (!byTone[TONES[i]]) throw makeErr("AI가 선택지 3개(캐주얼·원어민·포멀)를 다 주지 않았어요. 다시 시도해 주세요.");
      var it = byTone[TONES[i]];
      options.push({ id: "ai-" + hashStr(it.tone + "|" + it.en), tone: it.tone, en: it.en, ko: it.ko, tip: it.tip });
    }
    var corr = null;
    if (obj.correction && typeof obj.correction === "object") {
      var rw = String(obj.correction.rewrite || "").trim();
      if (rw) corr = { rewrite: rw, note: String(obj.correction.note || "").trim() };
    }
    return {
      partnerName: typeof obj.partnerName === "string" ? obj.partnerName.trim() : "",
      partner: { en: pEn, ko: pKo },
      options: options,
      correction: corr
    };
  }

  /* 모델 세대에 맞는 generationConfig — 2.5는 thinkingBudget 0(끄기), 3 이상은 thinkingLevel LOW(빠른 응답).
   * Gemini 3.6 Flash 이상은 temperature·topP가 무시되고, 3 이상에서 thinkingBudget은 400 오류라 보내지 않는다. */
  function generationConfigFor(model, opts) {
    var gen = { maxOutputTokens: opts.maxOutputTokens, responseMimeType: "application/json" };
    if (geminiMajor(model) >= 3) {
      gen.thinkingConfig = { thinkingLevel: "LOW" };
    } else {
      if (typeof opts.temperature === "number") gen.temperature = opts.temperature;
      if (typeof opts.topP === "number") gen.topP = opts.topP;
      if (/2\.5/.test(model)) gen.thinkingConfig = { thinkingBudget: 0 };
    }
    return gen;
  }

  function callGemini(key, model, userText) {
    return withModelFallback(key, model, function (m) {
      var payload = {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: generationConfigFor(m, { temperature: 0.9, topP: 0.95, maxOutputTokens: 4096 })
      };
      return geminiFetch(key, m, payload).then(function (text) { return normalizeReply(text); });
    });
  }

  function pingGemini(key, model) {
    return withModelFallback(key, model, function (m) {
      var payload = {
        contents: [{ role: "user", parts: [{ text: "Reply with exactly this JSON: {\"ok\":true}" }] }],
        generationConfig: generationConfigFor(m, { temperature: 0, maxOutputTokens: 1024 })
      };
      return geminiFetch(key, m, payload);
    });
  }

  /* ---------- 말다리 서버 (기본 연결 · 키 불필요) ---------- */
  function serverErrorMessage(status, j) {
    var msg = j && j.error ? String(j.error) : "";
    if (status === 400) return msg || "요청 형식에 문제가 있어요. 다시 시도해 주세요.";
    if (status === 403) return "이 사이트에서는 말다리 서버를 부를 수 없어요(허용되지 않은 출처).";
    if (status === 413) return "대화 내용이 너무 길어요. 대화를 초기화하고 다시 시도해 주세요.";
    if (status === 429) return "요청이 너무 많아요. 잠시(30초) 후에 다시 시도해 주세요.";
    if (status === 502 || status === 503 || status === 504) return msg || "말다리 서버가 AI 답을 받지 못했어요. 잠시 후 다시 시도해 주세요.";
    return "말다리 서버 요청에 실패했어요 (HTTP " + status + "). 잠시 후 다시 시도해 주세요.";
  }
  /* 한 번의 요청: POST https://maldari.onrender.com/api/english-chat { prompt, maxTokens } → { ok, reply|text } → 정규화 */
  function serverRequest(userText) {
    var opts = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: userText, maxTokens: SERVER_MAX_TOKENS })
    };
    return fetchWithTimeout(SERVER_CHAT_URL, opts, SERVER_TIMEOUT_MS).then(function (res) {
      if (!res) throw makeErr("말다리 서버 응답이 비어 있어요. 다시 시도해 주세요.", true);
      var status = res.status || 0;
      var readText = (typeof res.text === "function") ? Promise.resolve(res.text()).catch(function () { return ""; }) : Promise.resolve("");
      return readText.then(function (txt) {
        var j = null;
        try { j = JSON.parse(txt || "{}"); } catch (e) {}
        if (res.ok && j && j.ok !== false) {
          return normalizeReply(j.reply != null ? j.reply : j.text);
        }
        var err = makeErr(serverErrorMessage(status, j));
        err.status = status;
        /* 5xx 는 서버 콜드 스타트·일시 오류일 수 있어 1회 재시도 대상 (400/403/413/429 는 재시도하지 않음) */
        if (status >= 500 || status === 0) err.retryable = true;
        throw err;
      });
    });
  }
  /* 실패(네트워크·타임아웃·5xx·형식 깨짐)면 400ms 뒤 1회 자동 재시도 — Render 슬립을 깨는 중 첫 요청이 끊겨도 이어짐 */
  function callServer(userText) {
    return serverRequest(userText).catch(function (err) {
      if (!err || !(err.network || err.retryable || !err.status)) throw err;
      return new Promise(function (resolve) { root.setTimeout(resolve, 400); }).then(function () { return serverRequest(userText); });
    });
  }
  var lastWarmAt = 0;
  /* Render 무료 플랜 슬립 깨우기 — 대화 화면을 열 때 가벼운 health 요청을 백그라운드로 한 번(4분에 한 번) */
  function warmServer() {
    if (!serverUsable()) return;
    var now = Date.now();
    if (now - lastWarmAt < SERVER_WARM_EVERY_MS) return;
    lastWarmAt = now;
    try {
      var p = root.fetch(SERVER_HEALTH_URL, { method: "GET" });
      if (p && typeof p.then === "function") p.then(function (r) { try { if (r && r.body && r.body.cancel) r.body.cancel(); } catch (e) {} }, function () {});
    } catch (e) {}
  }
  /* 연결 테스트(서버 모드): GET /api/english-chat/health */
  function pingServer() {
    return fetchWithTimeout(SERVER_HEALTH_URL, { method: "GET" }, SERVER_TIMEOUT_MS).then(function (res) {
      if (!res || !res.ok) throw makeErr("말다리 서버가 응답하지 않아요 (HTTP " + ((res && res.status) || 0) + "). 잠시 후 다시 시도해 주세요.");
      var readText = (typeof res.text === "function") ? Promise.resolve(res.text()).catch(function () { return "{}"; }) : Promise.resolve("{}");
      return readText.then(function (txt) {
        var j = null; try { j = JSON.parse(txt || "{}"); } catch (e) {}
        if (!j || j.ok !== true) throw makeErr("말다리 서버 응답이 올바르지 않아요. 잠시 후 다시 시도해 주세요.");
        return j;
      });
    });
  }

  /* ---------- prompt building ---------- */
  function lastUserMessage(sess) {
    for (var i = sess.messages.length - 1; i >= 0; i--) if (sess.messages[i].role === "user") return sess.messages[i];
    return null;
  }
  function toneWord(m) {
    if (!m) return "casual";
    return m.tone === "free" ? "free-text" : (m.tone || "casual");
  }
  function buildPrompt(sess, action) {
    var scn = sess.scenarioId ? scenarioById(sess.scenarioId) : null;
    var lines = [];
    lines.push("SCENARIO TITLE: " + (sess.title || "Free conversation"));
    if (scn && scn.desc) lines.push("SITUATION: " + scn.desc);
    if (sess.topic) lines.push("TOPIC (from the learner): " + sess.topic);
    lines.push("OPTION RULE: When the partner asks a question, the 3 options must be the LEARNER directly answering that question (statements/opinions in first person) — do not turn the partner's question into a question back. Answering first and then adding at most one short follow-up question is fine.");
    var role = (sess.partnerName && sess.partnerName !== "AI 파트너") ? sess.partnerName : (scn ? scn.partner : "an appropriate partner for the topic — make one up and set partnerName");
    lines.push("PARTNER ROLE: " + role);
    lines.push("");
    lines.push("CONVERSATION SO FAR (oldest → newest):");
    var msgs = sess.messages.slice(-HISTORY_LIMIT);
    if (!msgs.length) lines.push("(no lines yet — this is the very beginning)");
    msgs.forEach(function (m) {
      if (m.role === "partner") lines.push(sess.partnerName + ": " + m.en);
      else lines.push("LEARNER (" + (m.tone === "free" ? "typed it themselves" : TONE_LABEL[m.tone] + " tone") + "): " + m.en);
    });
    lines.push("");
    var lu = lastUserMessage(sess);
    if (action === "start") {
      lines.push("ACTION: start — begin a brand-new roleplay for the topic above.");
      lines.push("Invent a realistic partner for this topic and put their short name and role in partnerName (for example \"Emily (colleague)\"). Write the partner's opening line in partner, and 3 reply options for the LEARNER. Set correction to null.");
    } else if (action === "say") {
      lines.push("ACTION: say — the learner just typed their last line themselves; it may contain Korean or mistakes: \"" + (lu ? lu.en : "") + "\"");
      lines.push("1) Reply as the partner directly to what they actually said (understand Korean or mixed language). 2) Fill correction with a natural English rewrite of their line and a short Korean note explaining what changed; if it is already natural, lightly polish it and praise them in the note. 3) Give 3 next options for the LEARNER.");
    } else if (action === "continue") {
      lines.push("ACTION: continue — the learner wants to keep the conversation going from here.");
      lines.push("Their last line was a " + toneWord(lu) + "-tone line: \"" + (lu ? lu.en : "") + "\". Pick up from that line and your own last line, react to it naturally and specifically, continue as the partner, and give 3 fresh next options for the LEARNER. Set correction to null.");
    } else {
      lines.push("ACTION: choose — the learner just picked a " + toneWord(lu) + "-tone line: \"" + (lu ? lu.en : "") + "\"");
      lines.push("React specifically to that line's content AND its tone/register (for example mirror the casual wording, or acknowledge the formal phrasing) while staying in character. Then give 3 fresh next options for the LEARNER. Set correction to null.");
    }
    return lines.join("\n");
  }

  /* ---------- AI request flow ---------- */
  function isActive(id) {
    var h = String(root.location.hash || "").replace(/^#\/?/, "");
    var parts = h.split("/").filter(Boolean);
    return parts[0] === "dialogue" && parts[1] === id;
  }
  function afterAsync(sess) {
    if (isActive(sess.id)) { refresh(); scrollBottom(); }
  }
  function applyReply(sess, reply, action) {
    if (reply.partnerName && (action === "start" || !sess.partnerName || sess.partnerName === "AI 파트너")) sess.partnerName = reply.partnerName;
    sess.messages.push({ role: "partner", en: reply.partner.en, ko: reply.partner.ko });
    if (action === "say") {
      var i = sess.messages.length - 2;
      var lu = sess.messages[i];
      if (lu && lu.role === "user") {
        lu.correction = reply.correction || null;
        lu.evaluated = true;
      }
    }
    sess.options = reply.options;
    sess.aiUsed = true;
    sess.ended = false;
  }
  /* 말다리 서버에 닿지 않을 때(오프라인) 시나리오의 기본 분기 대사로 이어 감 — 이미 넣은 내 대사 뒤에 상대 대사를 붙인다 */
  function applyOfflineBranch(sess) {
    if (!sess || sess.kind !== "scenario") return false;
    var scn = sess.scenarioId ? scenarioById(sess.scenarioId) : null;
    if (!scn || !scn.replies || sess.turn >= scn.turns.length) return false;
    var lu = lastUserMessage(sess);
    if (!lu || !lu.tone || lu.tone === "free") return false;
    var reply = scn.replies[sess.turn] && scn.replies[sess.turn][lu.tone];
    if (!reply || !reply.en) return false;
    sess.messages.push({ role: "partner", en: reply.en, ko: reply.ko || "" });
    sess.turn += 1;
    if (sess.turn < scn.turns.length) sess.options = optionsFor(scn, sess.turn);
    else { sess.options = []; sess.ended = true; }
    return true;
  }
  function requestAI(sess, action) {
    var useGemini = mode() === "gemini";
    if (useGemini && !hasKey()) {
      ui.busy = false;
      sess.error = { message: "Gemini 키가 없어요. ⚙️ AI 설정에서 키를 넣거나 연결 방식을 '말다리 서버'로 바꾸면 계속할 수 있어요.", needsKey: true };
      saveStore();
      return Promise.resolve();
    }
    ui.busy = true; sess.error = null; sess.switchedFrom = null; saveStore();
    var prompt = buildPrompt(sess, action);
    var job;
    if (useGemini) {
      job = callGemini(getKey(), S.model, prompt).then(function (reply) {
        applyReply(sess, reply, action);
        sess.error = null;
        sess.lastAction = null;
        sess.offlineFallback = false;
        if (lastSwitch) {
          sess.switchedFrom = { from: lastSwitch.from, to: lastSwitch.to, reason: lastSwitch.reason };
          toast("응답이 불안정해 " + lastSwitch.to + "(으)로 자동 전환했어요");
        }
      });
    } else {
      job = callServer(prompt).then(function (reply) {
        applyReply(sess, reply, action);
        sess.error = null;
        sess.lastAction = null;
        sess.offlineFallback = false;
      }).catch(function (err) {
        /* 서버에 아예 닿지 않았고 시나리오 선택지 턴이면 기본 분기 대사로 이어 간다(오프라인 안전망) */
        if (err && err.network && action === "choose" && applyOfflineBranch(sess)) {
          sess.offlineFallback = true;
          sess.error = null;
          sess.lastAction = null;
          return;
        }
        throw err;
      });
    }
    var p = job.catch(function (err) {
      sess.error = { message: errMessage(err, "요청을 처리하지 못했어요. 다시 시도해 주세요.") };
    }).then(function () {
      ui.busy = false;
      sess.updatedAt = nowIso();
      saveStore();
      afterAsync(sess);
    });
    lastPromise = p;
    return p;
  }

  /* ---------- actions ---------- */
  function pickOption(idx) {
    var sess = curSession();
    if (!sess) return;
    if (ui.busy) { toast("응답을 기다리는 중이에요…"); return; }
    if (sess.ended) return;
    var opt = (sess.options || [])[idx];
    if (!opt) return;
    var scn = sess.scenarioId ? scenarioById(sess.scenarioId) : null;
    var ready = aiReady();
    var offlineOk = !ready && sess.kind === "scenario" && scn && sess.turn < scn.turns.length && scn.replies[sess.turn] && scn.replies[sess.turn][opt.tone];
    if (!ready && !offlineOk) {
      sess.error = { message: "이 대화는 AI로 이어지도록 만들어진 대화예요. ⚙️ AI 설정에서 연결 방식을 '말다리 서버'로 바꾸거나 Gemini 키를 넣으면 계속할 수 있어요.", needsKey: true };
      saveStore(); refresh();
      return;
    }
    sess.error = null;
    sess.offlineFallback = false;
    sess.messages.push({ role: "user", tone: opt.tone, en: opt.en, ko: opt.ko || "", tip: opt.tip || "", optionId: opt.id || null });
    sess.options = [];
    ui.tipOpen = {};
    sess.updatedAt = nowIso();
    if (ready) {
      sess.lastAction = "choose";
      ui.busy = true;
      saveStore(); refresh(); scrollBottom();
      requestAI(sess, "choose");
      return;
    }
    /* 기본 분기 모드: 고른 톤·내용에 맞춘 상대 반응으로 이어 감 */
    var reply = scn.replies[sess.turn][opt.tone];
    sess.messages.push({ role: "partner", en: reply.en, ko: reply.ko });
    sess.turn += 1;
    if (sess.turn < scn.turns.length) {
      sess.options = optionsFor(scn, sess.turn);
    } else {
      sess.options = [];
      sess.ended = true;
    }
    saveStore(); refresh(); scrollBottom();
  }

  function sendFree(textArg) {
    var sess = curSession();
    if (!sess) return;
    if (ui.busy) { toast("응답을 기다리는 중이에요…"); return; }
    var text = String(textArg != null ? textArg : (ui.freeDraft[sess.id] || "")).trim();
    if (!text) { toast("답할 내용을 입력해 주세요."); return; }
    if (!aiReady()) {
      sess.error = { message: "내 말로 답하기는 ⚙️ AI 설정에서 연결 방식 '말다리 서버'를 쓰거나 Gemini 키를 넣으면 바로 쓸 수 있어요.", needsKey: true };
      saveStore(); refresh();
      return;
    }
    sess.messages.push({ role: "user", tone: "free", en: text, ko: "", evaluated: false });
    ui.freeDraft[sess.id] = "";
    sess.options = [];
    sess.ended = false;
    sess.aiUsed = true;
    sess.offlineFallback = false;
    sess.error = null;
    sess.lastAction = "say";
    sess.updatedAt = nowIso();
    ui.busy = true;
    saveStore(); refresh(); scrollBottom();
    requestAI(sess, "say");
    focusEl("dlgFree");
  }

  function continueWithAi() {
    var sess = curSession();
    if (!sess) return;
    if (ui.busy) { toast("응답을 기다리는 중이에요…"); return; }
    if (!aiReady()) {
      sess.error = { message: "AI로 이어서 계속하려면 ⚙️ AI 설정에서 연결 방식 '말다리 서버'를 쓰거나 Gemini 키를 넣어 주세요.", needsKey: true };
      saveStore(); refresh();
      return;
    }
    sess.error = null;
    sess.ended = false;
    sess.aiUsed = true;
    sess.offlineFallback = false;
    sess.lastAction = "continue";
    sess.updatedAt = nowIso();
    ui.busy = true;
    saveStore(); refresh(); scrollBottom();
    requestAI(sess, "continue");
  }

  function retryLast() {
    var sess = curSession();
    if (!sess) return;
    if (ui.busy) return;
    var action = sess.lastAction;
    if (!action) {
      if (sess.messages.length && sess.messages[sess.messages.length - 1].role === "user") action = sess.messages[sess.messages.length - 1].tone === "free" ? "say" : "choose";
      else action = "continue";
    }
    sess.error = null;
    ui.busy = true;
    saveStore(); refresh();
    requestAI(sess, action);
  }

  function startTopic(rawTopic) {
    var topic = String(rawTopic == null ? ui.topicDraft : rawTopic).trim();
    if (!topic) { toast("주제를 입력하거나 예시를 눌러 보세요."); return; }
    if (!aiReady()) {
      ui.aiOpen = true;
      ui.notice = "자유 주제 대화는 ⚙️ AI 설정에서 연결 방식을 '말다리 서버'(추천 · 키 불필요)로 쓰거나 Gemini 키를 넣으면 시작할 수 있어요. 위의 4개 시나리오는 기본 분기 대화로도 바로 할 수 있어요.";
      refresh(); revealAiPanel(); toast("AI 연결을 켜 주세요");
      return;
    }
    ui.notice = null;
    var title = topic.length > 34 ? topic.slice(0, 34) + "…" : topic;
    var s = startCustom(topic, title);
    ui.topicDraft = "";
    saveStore();
    go("#/dialogue/" + s.id);
    requestAI(s, "start");
  }

  function latestArticle() {
    var arts = (root.ARTICLES || []).slice();
    arts.sort(function (a, b) { return String(a.date || "") < String(b.date || "") ? 1 : String(a.date || "") > String(b.date || "") ? -1 : 0; });
    return arts[0] || null;
  }
  function pickChunks() {
    var chunks = root.CHUNKS || [];
    var mem = B && B.getMem ? B.getMem() : null;
    var done = (mem && mem.items) || {};
    var all = [];
    chunks.forEach(function (t) {
      ((t && t.items) || []).forEach(function (it) {
        if (it && it.id && it.chunk) all.push({ key: "chunk:" + it.id, chunk: it.chunk, meaning: it.meaning || "", typeTitle: t.title || "" });
      });
    });
    if (!all.length) return [];
    var fresh = all.filter(function (x) { return !done[x.key]; });
    var pool = fresh.length >= 3 ? fresh : all;
    var picked = [], seen = {}, guard = 0;
    while (picked.length < Math.min(3, pool.length) && guard < 300) {
      guard++;
      var x = pool[Math.floor(Math.random() * pool.length)];
      if (!x || seen[x.key]) continue;
      seen[x.key] = 1; picked.push(x);
    }
    return picked;
  }
  function starterTopic(kind) {
    if (kind === "article") {
      var a = latestArticle();
      if (!a) return null;
      var sum = String(a.summary || "").replace(/\s+/g, " ").trim();
      return {
        title: "오늘 기사 주제로 대화하기",
        topic: "오늘의 뉴스 기사 주제로 자연스러운 영어 대화를 나누기. 기사 제목: 「" + a.title + "」 (분야: " + (a.field || "") + "). 기사 요약: " + sum.slice(0, 600) + ". 상대는 이 기사에 관심 있는 동료나 친구로 설정하고, 기사 내용에 대해 의견을 묻고 이야기를 이어 가세요."
      };
    }
    if (kind === "chunks") {
      var picked = pickChunks();
      if (!picked.length) return null;
      var list = picked.map(function (p) { return "\"" + p.chunk + "\" (" + p.meaning + ")"; }).join(", ");
      return {
        title: "표현 덩어리로 대화하기",
        topic: "배운 표현 덩어리를 실제 대화에서 자연스럽게 써 보는 연습. 오늘의 표현: " + list + ". 상대는 이 표현들이 나올 만한 일상·업무 상황을 만들고(예: 동료와의 티타임 스몰토크), 학습자의 선택지에도 이 표현들을 자연스럽게 활용하세요."
      };
    }
    return null;
  }
  function startFromStarter(kind) {
    var st = starterTopic(kind);
    if (!st) { toast("시작할 자료(기사·표현 덩어리)가 없어요."); return; }
    if (!aiReady()) {
      ui.aiOpen = true;
      ui.notice = "기사·표현 덩어리 주제 대화는 ⚙️ AI 설정에서 연결 방식을 '말다리 서버'(추천 · 키 불필요)로 쓰거나 Gemini 키를 넣으면 시작할 수 있어요.";
      refresh(); revealAiPanel(); toast("AI 연결을 켜 주세요");
      return;
    }
    ui.notice = null;
    var s = startCustom(st.topic, st.title);
    saveStore();
    go("#/dialogue/" + s.id);
    requestAI(s, "start");
  }

  function resetSession(sess) {
    sess.messages = []; sess.options = []; sess.turn = 0; sess.ended = false; sess.aiUsed = false;
    sess.error = null; sess.lastAction = null; sess.offlineFallback = false; ui.freeDraft[sess.id] = "";
    ui.heroKo = {}; ui.tipOpen = {}; ui.histOpen = false;
  }
  function handleRestart() {
    var sess = curSession();
    if (!sess) return;
    var msg = sess.kind === "scenario"
      ? "이 대화를 처음부터 다시 시작할까요? 지금까지의 대화 내용은 지워져요."
      : "이 대화를 처음부터 다시 시작할까요? 지금까지의 대화 내용을 지우고 처음부터 새로 시작해요.";
    if (typeof root.confirm === "function" && !root.confirm(msg)) return;
    var scn = sess.scenarioId ? scenarioById(sess.scenarioId) : null;
    resetSession(sess);
    if (sess.kind === "scenario" && scn) {
      sess.partnerName = scn.partnerShort || scn.partner;
      sess.messages = [{ role: "partner", en: scn.opening.en, ko: scn.opening.ko }];
      sess.options = optionsFor(scn, 0);
      saveStore(); refresh(); scrollBottom();
      return;
    }
    if (aiReady()) {
      sess.lastAction = "start";
      saveStore(); refresh();
      requestAI(sess, "start");
    } else {
      sess.error = { message: "이 대화를 다시 시작하려면 ⚙️ AI 설정에서 AI 연결을 켜 주세요(기본: 말다리 서버 · 키 불필요).", needsKey: true };
      saveStore(); refresh();
    }
  }
  function handleDelete(id) {
    var sess = S.sessions[id];
    if (!sess) return;
    if (typeof root.confirm === "function" && !root.confirm("‘" + sess.title + "’ 대화를 삭제할까요? 되돌릴 수 없어요.")) return;
    delete S.sessions[id];
    S.order = S.order.filter(function (x) { return x !== id; });
    if (S.activeId === id) S.activeId = null;
    saveStore();
    toast("대화를 삭제했어요");
    if (curId === id) { curId = null; renderedId = null; go("#/dialogue"); }
    else refresh();
  }

  function runTest() {
    if (ui.testing) return;
    /* 서버 모드(기본): 말다리 서버 health 로 연결 확인 — 키가 필요 없으니 키 입력칸은 보지 않는다 */
    if (mode() === "server") {
      ui.testing = true; ui.testResult = null; refresh();
      lastPromise = pingServer().then(function (j) {
        ui.testing = false;
        var prov = (j && Object.prototype.toString.call(j.providers) === "[object Array]") ? j.providers : [];
        var via = prov.indexOf("groq") !== -1 ? "Groq 우선 · Gemini 자동 전환" : (prov.length ? prov.join(" · ") : "AI 키 미설정");
        ui.testResult = { ok: true, message: "연결 성공! 말다리 서버로 대화할 수 있어요 (" + via + ")." };
      }).catch(function (err) {
        ui.testing = false;
        ui.testResult = { ok: false, message: errMessage(err, "말다리 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.") };
      }).then(function () { refresh(); });
      return;
    }
    /* 고급(내 Gemini 키 직접 연결): 입력칸에 아직 저장되지 않은 새 키가 있으면 먼저 저장한다. 입력칸이 비어 있으면 저장된 키(getKey)로 테스트. */
    var input = root.document ? root.document.getElementById("dlgKey") : null;
    var typed = input ? cleanKey(input.value) : "";
    if (typed && typed !== getKey()) { setKey(typed); ui.testResult = null; syncAiPanelDom(); }
    var key = getKey();
    if (!key) { ui.testResult = { ok: false, message: "먼저 Gemini API 키를 입력해 주세요." }; refresh(); return; }
    var model = S.model;
    ui.testing = true; ui.testResult = null; refresh();
    lastPromise = pingGemini(key, model).then(function () {
      ui.testing = false;
      /* 자동 전환이 있었으면 바뀐 모델명과 이유로 안내한다 */
      var used = S.model;
      var why = lastSwitch ? switchReasonText(lastSwitch.reason) : "모델이 없어";
      ui.testResult = { ok: true, message: "연결 성공! " + used + " 모델로 대화할 수 있어요." + (used !== model ? " (" + model + " " + why + " " + used + "(으)로 자동 전환했어요)" : "") };
    }).catch(function (err) {
      ui.testing = false;
      ui.testResult = { ok: false, message: errMessage(err, "연결에 실패했어요. 키와 모델을 다시 확인해 주세요.") };
    }).then(function () { refresh(); });
  }

  /* AI 설정 패널의 상태(배지·placeholder·테스트 결과 배너·테스트 버튼)만 제자리에서 맞춘다.
   * 입력 중에는 전체 재렌더(refresh)를 하지 않아야 포커스와 커서를 잃지 않고,
   * 모바일에서 연결 테스트 버튼을 눌렀을 때 blur(change) 재렌더가 클릭을 삼키지 않는다. */
  function syncAiPanelDom() {
    var d = root.document;
    if (!d) return;
    var card = d.querySelector(".dlg-ai");
    if (!card) return;
    var st = statusInfo();
    if (card.classList) card.classList.toggle("connected", st.on);
    var pill = card.querySelector(".dlg-ai-bar .pill");
    if (pill) {
      if (pill.classList) pill.classList.toggle("green", st.on);
      pill.textContent = st.text;
    }
    var input = d.getElementById("dlgKey");
    if (input) { var keyOn = hasKey(); input.setAttribute("placeholder", keyOn ? "•••• 저장된 키 사용 중 · 바꾸려면 새 키 입력" : "Gemini API 키 붙여넣기 (AIza…)"); }
    var res = card.querySelector(".dlg-test");
    if (res && !ui.testResult && res.parentNode) res.parentNode.removeChild(res);
    var testBtn = card.querySelector("[data-dlg-test]");
    if (testBtn) { testBtn.disabled = !!ui.testing; testBtn.textContent = ui.testing ? "확인 중…" : "연결 테스트"; }
  }

  /* ---------- HTML: AI 설정 bar ---------- */
  function modelOptions() {
    var list = MODELS.slice();
    if (S.model && list.indexOf(S.model) === -1) list.unshift(S.model);
    return list;
  }
  function modelLabel(m) {
    if (MODEL_LABEL[m]) return MODEL_LABEL[m];
    return m === DEFAULT_MODEL ? " (권장)" : "";
  }
  function aiSettingsHtml() {
    var open = ui.aiOpen;
    var st = statusInfo();
    var m = mode();
    var keyOn = hasKey();
    var h = '<div class="card dlg-ai' + (st.on ? " connected" : "") + '">';
    h += '<button type="button" class="dlg-ai-bar" data-dlg-ai-toggle aria-expanded="' + (open ? "true" : "false") + '">' +
      '<span class="dlg-ai-title">⚙️ AI 설정</span>' +
      '<span class="pill ' + (st.on ? "green" : "") + '">' + st.text + '</span>' +
      '<span class="dlg-ai-caret">' + (open ? "접기 ▲" : "열기 ▼") + '</span></button>';
    if (open) {
      var testBanner = ui.testResult ? '<div class="dlg-test ' + (ui.testResult.ok ? "ok" : "no") + '">' + (ui.testResult.ok ? "✅ " : "⚠️ ") + esc(ui.testResult.message) + '</div>' : "";
      h += '<div class="dlg-ai-body">' +
        '<p class="small muted" style="margin:0 0 10px"><b>말다리 서버</b>로 연결하면 키 입력 없이 <b>선택할 때마다 AI가 실제로 반응</b>하고 대화가 끝없이 이어져요. <b>내 말로 답하기·자유 주제 시작</b>도 바로 됩니다.</p>' +
        '<div class="row dlg-key-row">' +
          '<select id="dlgMode" aria-label="연결 방식">' +
            '<option value="server"' + (m === "server" ? " selected" : "") + '>🔗 말다리 서버 (추천 · 키 불필요)</option>' +
            '<option value="gemini"' + (m === "gemini" ? " selected" : "") + '>🔑 내 Gemini 키로 직접 연결 (고급)</option>' +
          '</select>' +
          '<button type="button" class="btn" data-dlg-test' + (ui.testing ? " disabled" : "") + '>' + (ui.testing ? "확인 중…" : "연결 테스트") + '</button>' +
        '</div>';
      if (m === "gemini") {
        h += '<div class="row dlg-key-row">' +
          '<input id="dlgKey" class="dlg-input" type="password" autocomplete="off" spellcheck="false" placeholder="' + (keyOn ? "•••• 저장된 키 사용 중 · 바꾸려면 새 키 입력" : "Gemini API 키 붙여넣기 (AIza…)") + '" aria-label="Gemini API 키">' +
          '<select id="dlgModel" aria-label="Gemini 모델">' + modelOptions().map(function (mo) { return '<option value="' + esc(mo) + '"' + (S.model === mo ? " selected" : "") + '>' + esc(mo + modelLabel(mo)) + '</option>'; }).join("") + '</select>' +
          '<button type="button" class="btn danger" data-dlg-key-clear>키 삭제</button>' +
        '</div>' +
        '<div class="row dlg-key-links"><a class="small" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">🔑 무료 Gemini API 키 발급 (Google AI Studio) ↗</a></div>' +
        '<div class="small muted dlg-privacy">🔒 키는 이 브라우저에만 저장되며 GitHub에는 올라가지 않아요. 학습 진도와도 따로 보관돼요.</div>';
      }
      h += testBanner + '</div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------- HTML: hub (#/dialogue) ---------- */
  function kindLabel(s) {
    return (s.kind === "custom" ? "자유 주제" : "시나리오") + (s.aiUsed ? " · AI" : " · 분기");
  }
  function savedCardHtml(it) {
    var tone = TONES.indexOf(it.tone) >= 0 ? it.tone : "";
    return '<div class="dlg-saved">' +
      '<div class="row" style="justify-content:space-between;gap:6px">' +
        '<span>' + (tone ? '<span class="dlg-tone t-' + tone + '">' + TONE_LABEL[tone] + '</span>' : '<span class="pill">표현</span>') +
        (it.source ? ' <span class="small muted">' + esc(it.source) + '</span>' : '') + '</span>' +
        '<span class="small muted">' + esc(fmtDate(it.savedAt)) + '</span>' +
      '</div>' +
      '<div class="dlg-saved-en" style="margin-top:6px">' + esc(it.en) + '<button type="button" class="speak-btn" data-speak="' + esc(it.en) + '" title="듣기" aria-label="저장한 표현 듣기">🔊</button></div>' +
      (it.ko ? '<div class="dlg-saved-ko">' + esc(it.ko) + '</div>' : '') +
      (it.tip ? '<div class="dlg-saved-tip">💡 ' + esc(it.tip) + '</div>' : '') +
      '<div class="dlg-saved-foot"><button type="button" class="btn sm danger" data-dlg-unsave="' + esc(it.id) + '">복습장에서 빼기</button></div>' +
    '</div>';
  }

  function viewHub() {
    var h = '<div class="dlg-page">';
    h += aiSettingsHtml();
    h += '<section class="hero" style="margin-top:14px"><h1>💬 대화 연습</h1><p class="lead" style="margin:0">상황을 고르고 <b>캐주얼 · 원어민 · 포멀</b> 톤 중 하나를 골라 말해 보세요. 상대는 <b>방금 고른 말과 톤</b>에 맞춰 반응하고 대화가 계속 이어져요. 마음에 드는 표현은 📌로 저장해 복습장에 모아 둘 수 있어요.</p></section>';
    if (ui.notice) h += '<div class="tip dlg-notice"><b>안내</b>' + esc(ui.notice) + '</div>';

    h += '<div class="section"><div class="section-title">🎬 시나리오로 바로 시작 <span class="pill">' + (aiReady() ? "AI 무한 대화 · 키 불필요" : "키 없이 바로 · 분기형 4턴") + '</span></div><div class="grid dlg-scn-grid">';
    var list = scenarios();
    if (!list.length) h += '<div class="card muted">시나리오 데이터를 불러오지 못했어요.</div>';
    list.forEach(function (sc) {
      var last = latestSessionFor(sc.id);
      var hasPic = !!sc.image;
      h += '<div class="unit-card dlg-scn dlg-scn-card" data-dlg-scn="' + esc(sc.id) + '">';
      if (hasPic) {
        h += '<div class="dlg-scn-thumb">' +
          '<img src="' + esc(sc.image) + '" alt="' + esc(sc.title) + ' 상황 일러스트" loading="lazy" decoding="async" width="960" height="540">' +
          '<span class="dlg-scn-emoji" aria-hidden="true">' + esc(sc.emoji || "💬") + '</span>' +
          '<span class="pill accent dlg-scn-tag">' + esc(sc.tag || "") + '</span>' +
        '</div>';
      }
      h += '<div class="dlg-scn-body">';
      if (!hasPic) h += '<div class="row" style="justify-content:space-between;align-items:flex-start;gap:6px"><span class="dlg-scn-emoji">' + esc(sc.emoji || "💬") + '</span><span class="pill accent">' + esc(sc.tag || "") + '</span></div>';
      h += '<div class="t"' + (hasPic ? '' : ' style="margin-top:8px"') + '>' + esc(sc.title) + '</div>' +
        '<div class="s">' + esc(sc.desc) + '</div>' +
        '<div class="small muted">상대: ' + esc(sc.partner) + ' · ' + (sc.turns ? sc.turns.length : 4) + '턴</div>' +
        '<div class="row" style="margin-top:12px">' +
          '<button type="button" class="btn primary sm" data-dlg-scenario="' + esc(sc.id) + '">새로 시작</button>' +
          (last ? '<a class="btn sm" href="#/dialogue/' + esc(last.id) + '">이어하기 (' + (last.ended ? "완료" : Math.min(sc.turns ? sc.turns.length : 4, last.turn + 1) + "턴째") + ')</a>' : "") +
        '</div></div></div>';
    });
    h += '</div><div class="small muted" style="margin-top:8px">상대의 첫마디가 나오면, 매 턴 3가지 톤 중 하나를 골라 답합니다. 고른 말에 맞춰 상대의 대사가 달라져요.</div></div>';

    h += '<div class="section"><div class="section-title">✨ 자유 주제로 새 대화 <span class="pill accent">' + (aiReady() ? "말다리 서버 · 키 불필요" : "AI 연결 필요") + '</span></div><div class="card dlg-topic-card">' +
      '<div class="row dlg-topic-row"><input id="dlgTopic" class="dlg-input" type="text" autocomplete="off" placeholder="예: 미국 친구와 주말 브런치 약속 · 투자 미팅에서 일정 조율" value="' + esc(ui.topicDraft) + '" aria-label="새 대화 주제"><button type="button" class="btn primary" data-dlg-start-topic>대화 시작</button></div>' +
      '<div class="chips" style="margin-top:10px">' + FREE_EXAMPLES.map(function (x) { return '<button type="button" class="chip dlg-chip" data-dlg-example="' + esc(x) + '">' + esc(x) + '</button>'; }).join("") + '</div>' +
      '<div class="row" style="margin-top:12px"><button type="button" class="btn" data-dlg-starter="article">📰 오늘 기사 주제로 대화하기</button><button type="button" class="btn" data-dlg-starter="chunks">🧩 표현 덩어리로 대화하기</button></div>' +
      '<div class="small muted" style="margin-top:8px">' + (aiReady() ? "AI가 새 상황의 상대역을 정하고 첫마디와 선택지 3개를 만들어요." : "⚙️ AI 설정에서 연결 방식 '말다리 서버'(추천 · 키 불필요)를 켜면 쓸 수 있어요.") + '</div>' +
    '</div></div>';

    var sessList = sortedSessions();
    h += '<div class="section"><div class="section-title">💬 대화방 목록 <span class="pill">' + sessList.length + '개</span></div>';
    if (!sessList.length) h += '<div class="card muted">아직 대화가 없어요. 위에서 시나리오를 골라 첫 대화를 시작해 보세요.</div>';
    else {
      h += '<div class="dlg-sess-list">';
      sessList.forEach(function (s) {
        h += '<div class="dlg-sess-item">' +
          '<a class="dlg-sess-main" href="#/dialogue/' + esc(s.id) + '">' +
            '<span class="dlg-sess-title">' + esc(s.title) + '</span>' +
            '<span class="small muted">' + esc(s.partnerName) + ' · ' + turnCount(s) + '턴 · ' + esc(kindLabel(s)) + ' · ' + esc(fmtDate(s.updatedAt)) + (s.ended ? ' · 완료' : '') + '</span>' +
          '</a>' +
          '<button type="button" class="btn sm danger" data-dlg-del="' + esc(s.id) + '">삭제</button></div>';
      });
      h += '</div>';
    }
    h += '</div>';

    var savedSorted = S.saved.slice().sort(function (a, b) { return String(b.savedAt || "").localeCompare(String(a.savedAt || "")); });
    h += '<div class="section"><div class="section-title">📌 저장한 표현 (복습장) <span class="pill">' + savedSorted.length + '개</span></div>';
    if (!savedSorted.length) h += '<div class="card muted">대화 중 선택지나 상대 대사의 📌 버튼을 누르면 여기에 모여요.</div>';
    else h += '<div class="dlg-saved-list">' + savedSorted.map(savedCardHtml).join("") + '</div>';
    h += '</div>';
    h += '</div>';
    return h;
  }

  /* ---------- HTML: chat (#/dialogue/<id>) ---------- */
  function saveBtnHtml(id, item, label) {
    var on = isSaved(id);
    return '<button type="button" class="dlg-save-btn' + (on ? " on" : "") + '" data-dlg-save="' + esc(id) + '"' +
      ' data-dlg-save-en="' + esc(item.en) + '" data-dlg-save-ko="' + esc(item.ko || "") + '" data-dlg-save-tip="' + esc(item.tip || "") + '"' +
      ' data-dlg-save-tone="' + esc(item.tone || "") + '" data-dlg-save-src="' + esc(item.source || "") + '"' +
      ' aria-pressed="' + (on ? "true" : "false") + '" title="' + (on ? "복습장에서 빼기" : "복습장에 저장") + '" aria-label="' + esc(label || "표현") + ' 복습장">' +
      '📌 ' + (on ? "저장됨" : "저장") + '</button>';
  }
  /* 상대 이름 — 시나리오는 역할이 붙은 이름("Chris (Playing Partner)"), 자유 주제는 AI가 정한 이름 */
  function partnerLabel(sess, scn) {
    if (scn && scn.partner) return scn.partner;
    return sess.partnerName || "AI 파트너";
  }
  /* 교정 배너 — 내 말로 답하기에 대한 피드백 */
  function fixHtml(m) {
    if (m.correction) {
      return '<div class="dlg-fix"><div class="dlg-fix-head">✍️ 더 자연스럽게</div>' +
        '<div class="dlg-fix-en">' + esc(m.correction.rewrite) + '<button type="button" class="speak-btn" data-speak="' + esc(m.correction.rewrite) + '" title="듣기" aria-label="교정 문장 듣기">🔊</button></div>' +
        (m.correction.note ? '<div class="dlg-fix-note">' + esc(m.correction.note) + '</div>' : '') + '</div>';
    }
    return '<div class="dlg-fix ok"><b>👍 이미 자연스러워요!</b></div>';
  }
  /* 지난 대화(접힘) · 방금 고른 내 말 — 작은 말풍선 한 줄 */
  function histMsgHtml(sess, m, skipFix) {
    if (m.role === "partner") {
      var msgSaveId = "msg:" + hashStr(m.en);
      return '<div class="dlg-msg dlg-partner dlg-mini">' +
        '<div class="dlg-who">' + esc(sess.partnerName) + '</div>' +
        '<div class="dlg-bubble">' +
          '<div class="dlg-en">' + esc(m.en) +
            '<button type="button" class="speak-btn" data-speak="' + esc(m.en) + '" title="듣기" aria-label="파트너 대사 듣기">🔊</button>' +
            saveBtnHtml(msgSaveId, { tone: "", en: m.en, ko: m.ko || "", tip: "", source: sess.title }, "상대 대사") +
          '</div>' +
          (S.showKo && m.ko ? '<div class="dlg-ko">' + esc(m.ko) + '</div>' : '') +
        '</div></div>';
    }
    var label = TONE_LABEL[m.tone] || "내 말";
    var cls = TONES.indexOf(m.tone) >= 0 ? m.tone : "free";
    var optSaveId = m.optionId || ("opt:" + hashStr(m.en + "|" + m.tone));
    var h = '<div class="dlg-msg dlg-user dlg-mini">' +
      '<div class="dlg-who">나 · <span class="dlg-tone t-' + esc(cls) + '">' + esc(label) + '</span></div>' +
      '<div class="dlg-bubble">' +
        '<div class="dlg-en">' + esc(m.en) +
          '<button type="button" class="speak-btn" data-speak="' + esc(m.en) + '" title="듣기" aria-label="내 대사 듣기">🔊</button>' +
          (m.tone !== "free" ? saveBtnHtml(optSaveId, { tone: m.tone, en: m.en, ko: m.ko || "", tip: m.tip || "", source: sess.title }, "내 선택지") : "") +
        '</div>' +
        (S.showKo && m.ko ? '<div class="dlg-ko">' + esc(m.ko) + '</div>' : '') +
      '</div>';
    if (m.evaluated && !skipFix) h += fixHtml(m);
    return h + '</div>';
  }
  /* 지금 상대의 대사 — 깊은 포레스트 그린 카드 (듣기 · 뜻 숨기기[기본 표시] · 📌 저장) */
  function heroKoOpen(key) {
    /* 아직 버튼을 누르지 않은 대사는 전역 '한글 해석' 설정을 따른다(기본 켜짐 → 한글 해석 표시). */
    return ui.heroKo[key] === undefined ? !!S.showKo : !!ui.heroKo[key];
  }
  function heroHtml(sess, m, idx, scn) {
    var key = String(idx);
    var koOpen = heroKoOpen(key);
    var koHtml = "";
    if (m.ko && (S.showKo || koOpen)) koHtml = '<div class="dlg-ko dlg-hero-ko"' + (koOpen ? "" : " hidden") + '>' + esc(m.ko) + '</div>';
    var saveId = "msg:" + hashStr(m.en);
    return '<div class="dlg-msg dlg-partner dlg-hero" data-dlg-hero="' + idx + '">' +
      '<div class="dlg-hero-top">' +
        '<span class="dlg-hero-who"><span class="dlg-hero-dot" aria-hidden="true"></span>' + esc(partnerLabel(sess, scn)) + '</span>' +
        '<span class="dlg-hero-scn">' + esc(sess.title || "") + '</span>' +
      '</div>' +
      '<div class="dlg-hero-quote">' + esc(m.en) + '</div>' +
      koHtml +
      '<div class="dlg-hero-actions">' +
        '<button type="button" class="dlg-hero-btn" data-speak="' + esc(m.en) + '" aria-label="파트너 대사 듣기">듣기</button>' +
        (m.ko ? '<button type="button" class="dlg-hero-btn' + (koOpen ? " on" : "") + '" data-dlg-ko-toggle="' + esc(key) + '" aria-expanded="' + (koOpen ? "true" : "false") + '">' + (koOpen ? "뜻 숨기기" : "뜻 보기") + '</button>' : "") +
        saveBtnHtml(saveId, { tone: "", en: m.en, ko: m.ko || "", tip: "", source: sess.title }, "상대 대사") +
      '</div>' +
    '</div>';
  }
  function typingHtml(sess, scn) {
    return '<div class="dlg-msg dlg-partner dlg-hero dlg-hero-typing dlg-typing">' +
      '<div class="dlg-hero-top">' +
        '<span class="dlg-hero-who"><span class="dlg-hero-dot" aria-hidden="true"></span>' + esc(partnerLabel(sess, scn)) + '</span>' +
        '<span class="dlg-hero-scn">' + esc(sess.title || "") + '</span>' +
      '</div>' +
      '<div class="dlg-hero-typing-line"><span class="dlg-dots">●●●</span> 답하는 중…</div>' +
    '</div>';
  }
  function optionHtml(o, i) {
    var tone = TONES.indexOf(o.tone) >= 0 ? o.tone : (TONES[i] || "casual");
    var id = o.id || ("opt:" + hashStr(o.en + "|" + tone));
    var tipKey = "tip:" + id;
    var tipOpen = !!ui.tipOpen[tipKey];
    return '<div class="dlg-opt t-' + tone + '" data-dlg-option="' + i + '" role="button" tabindex="0">' +
      '<div class="dlg-opt-top">' +
        '<span class="dlg-tone t-' + tone + '">' + esc(TONE_LABEL[tone]) + '</span>' +
        '<span class="dlg-opt-tools">' +
          '<button type="button" class="speak-btn" data-speak="' + esc(o.en) + '" title="듣기" aria-label="선택지 듣기">🔊</button>' +
          (o.tip ? '<button type="button" class="dlg-tip-btn' + (tipOpen ? " on" : "") + '" data-dlg-tip="' + esc(tipKey) + '" aria-expanded="' + (tipOpen ? "true" : "false") + '" title="표현 팁 보기" aria-label="표현 팁">💡</button>' : "") +
          saveBtnHtml(id, { tone: tone, en: o.en, ko: o.ko || "", tip: o.tip || "", source: curSession() ? curSession().title : "" }, "선택지") +
        '</span>' +
      '</div>' +
      '<div class="dlg-opt-en">' + esc(o.en) + '</div>' +
      (S.showKo && o.ko ? '<div class="dlg-opt-ko">' + esc(o.ko) + '</div>' : '') +
      (o.tip ? '<div class="dlg-opt-tip"' + (tipOpen ? "" : " hidden") + '>💡 ' + esc(o.tip) + '</div>' : '') +
    '</div>';
  }
  function errorHtml(sess) {
    var e = sess.error || { message: "" };
    var title = e.needsKey ? (mode() === "gemini" ? "Gemini 키가 필요해요" : "AI 연결이 필요해요") : "응답을 받지 못했어요";
    var h = '<div class="card dlg-error"><b>⚠️ ' + title + '</b>' +
      '<div class="dlg-error-msg">' + esc(e.message) + '</div><div class="row" style="margin-top:10px">';
    if (e.needsKey) {
      h += '<button type="button" class="btn primary sm" data-dlg-ai-open>⚙️ AI 설정 열기</button>';
    } else {
      h += '<button type="button" class="btn primary sm" data-dlg-retry' + (ui.busy ? " disabled" : "") + '>다시 시도</button>';
      h += '<button type="button" class="btn sm" data-dlg-ai-toggle>⚙️ AI 설정</button>';
    }
    h += '</div><div class="small muted" style="margin-top:8px">대화 내용은 그대로 남아 있어요.</div></div>';
    return h;
  }
  function endCardHtml(sess, scn) {
    return '<div class="card dlg-end"><h2>🎉 이 시나리오의 ' + (scn && scn.turns ? scn.turns.length : 4) + '턴을 마쳤어요</h2>' +
      '<p class="muted" style="margin-top:0">' + (aiReady() ? "이 대화를 그대로 이어서 AI와 끝없이 계속할 수 있어요." : "⚙️ AI 설정에서 연결 방식 '말다리 서버'(추천 · 키 불필요)를 켜면 이 대화를 그대로 이어서 계속할 수 있어요.") + '</p>' +
      '<div class="row">' +
        '<button type="button" class="btn primary" data-dlg-continue>✨ 이 대화 AI로 이어서 계속</button>' +
        (scn ? '<button type="button" class="btn" data-dlg-restart>🔁 처음부터 다시</button>' : '') +
        '<a class="btn" href="#/dialogue">다른 시나리오</a>' +
      '</div></div>';
  }

  function viewChat(sess) {
    var scn = sess.scenarioId ? scenarioById(sess.scenarioId) : null;
    var engine = sess.aiUsed ? (mode() === "gemini" ? "Gemini 무한 대화" : "말다리 서버 AI 대화") : (aiReady() ? (mode() === "gemini" ? "Gemini 연결됨" : "말다리 서버 연결됨") : "기본 분기 모드");
    var headMeta = '상대: ' + esc(sess.partnerName) + ' · ' +
      (sess.kind === "custom" ? "자유 주제" : "시나리오 대화") + ' · ' + engine + ' · ' + turnCount(sess) + '턴';
    var headActions = '<div class="row dlg-head-actions">' +
        '<button type="button" class="btn sm dlg-mini-btn" data-dlg-toggle-ko aria-pressed="' + (S.showKo ? "true" : "false") + '">' + (S.showKo ? "한글 해석 숨기기" : "한글 해석 보기") + '</button>' +
        '<button type="button" class="btn sm dlg-mini-btn" data-dlg-restart>대화 초기화</button>' +
        '<button type="button" class="btn sm dlg-mini-btn danger" data-dlg-del="' + esc(sess.id) + '">대화 삭제</button>' +
        '<a class="btn sm dlg-mini-btn" href="#/dialogue">대화방 목록</a>' +
      '</div>';

    /* 마지막 상대 대사 = 다크그린 대사 카드, 그 앞 = '지난 대화'(접힘), 그 뒤 = 방금 고른 내 말 */
    var msgs = sess.messages || [];
    var heroIdx = -1, i;
    for (i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === "partner") { heroIdx = i; break; }
    var oldMsgs = heroIdx > 0 ? msgs.slice(0, heroIdx) : [];
    var afterMsgs = heroIdx >= 0 ? msgs.slice(heroIdx + 1) : msgs.slice();
    var evalMsg = (heroIdx > 0 && msgs[heroIdx - 1].role === "user" && msgs[heroIdx - 1].evaluated) ? msgs[heroIdx - 1] : null;

    var h = '<div class="dlg-page dlg-chat-page">';
    h += '<div class="breadcrumb"><a href="#/dialogue">대화 연습</a> › ' + esc(sess.title) + '</div>';
    if (scn && scn.image) {
      /* 상황 일러스트 배너: 대화방 상단에 상황을 한눈에 보여 주고, 제목·상대를 그 위에 얹는다 */
      h += '<div class="dlg-banner" data-dlg-banner>' +
        '<img class="dlg-banner-img" src="' + esc(scn.image) + '" alt="' + esc(sess.title) + ' 상황 일러스트" width="960" height="540" decoding="async">' +
        '<div class="dlg-banner-shade" aria-hidden="true"></div>' +
        '<div class="dlg-banner-text">' +
          '<div class="dlg-banner-title"><span class="dlg-banner-emoji" aria-hidden="true">' + esc(scn.emoji || "💬") + '</span><h1 class="dlg-title">' + esc(sess.title) + '</h1></div>' +
          '<div class="dlg-banner-sub">' + (scn.tag ? esc(scn.tag) + ' · ' : '') + headMeta + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dlg-head dlg-head-banner">' + headActions + '</div>';
    } else {
      h += '<div class="dlg-head"><div><h1 class="dlg-title">' + esc(sess.title) + '</h1><div class="small muted">' + headMeta + '</div></div>' + headActions + '</div>';
    }
    h += '<div class="dlg-chat">';
    if (!(scn && scn.image)) {
      var metaText = scn ? (esc(scn.emoji || "") + " " + esc(scn.desc || "")) : esc(sess.topic || sess.desc || "");
      if (metaText) h += '<div class="dlg-meta small muted">' + metaText + '</div>';
    }
    if (oldMsgs.length) {
      h += '<div class="dlg-hist-bar"><button type="button" class="dlg-hist-toggle" data-dlg-hist-toggle aria-expanded="' + (ui.histOpen ? "true" : "false") + '">' +
        '<span class="dlg-hist-label">지난 대화</span><span class="dlg-hist-count">' + oldMsgs.length + '</span><span class="dlg-hist-caret">' + (ui.histOpen ? "접기 ▴" : "보기 ▾") + '</span></button></div>';
      /* 접힘 상태에서도 이전 대사는 DOM에 남겨 둔다(기록 확인·검색). 화면에는 펼쳤을 때만 보인다. */
      h += '<div class="dlg-history" data-dlg-history' + (ui.histOpen ? '' : ' hidden') + '>';
      oldMsgs.forEach(function (m) { h += histMsgHtml(sess, m, m === evalMsg); });
      h += '</div>';
    }
    if (heroIdx >= 0) h += heroHtml(sess, msgs[heroIdx], heroIdx, scn);
    afterMsgs.forEach(function (m) { h += histMsgHtml(sess, m, false); });
    if (evalMsg) h += '<div class="dlg-eval">' + fixHtml(evalMsg) + '</div>';
    if (sess.switchedFrom && sess.switchedFrom.from && sess.switchedFrom.to) {
      h += '<div class="tip dlg-switch" data-dlg-switch><b>🔄 모델 자동 전환</b> ' + esc(switchReasonText(sess.switchedFrom.reason)) + ' ' + esc(sess.switchedFrom.from) + ' → ' + esc(sess.switchedFrom.to) + '(으)로 답했어요. 다음 턴부터 이 모델로 바로 연결해요.</div>';
    }
    if (sess.offlineFallback) {
      h += '<div class="tip dlg-offline" data-dlg-offline>🔌 말다리 서버에 닿지 않아 잠시 <b>기본 분기 대화</b>로 이어 갔어요. 다음 선택지를 고르면 다시 AI로 이어집니다.</div>';
    }
    if (ui.busy) h += typingHtml(sess, scn);
    if (sess.error) h += errorHtml(sess);
    if (!ui.busy && sess.ended && !sess.error) h += endCardHtml(sess, scn);
    h += '<div id="dlgEnd" aria-hidden="true"></div>';
    h += '</div>';

    if (!sess.ended && !ui.busy && sess.options && sess.options.length) {
      h += '<div class="dlg-options" aria-label="다음 말 고르기"><div class="dlg-options-head">' +
        '<span class="dlg-options-title">말다리 선택지</span> <span class="dlg-options-sub">(원하는 뉘앙스를 골라 보세요)</span></div>';
      sess.options.forEach(function (o, i) { h += optionHtml(o, i); });
      h += '</div>';
    }

    h += '<div class="dlg-inputbar">' +
      '<input id="dlgFree" class="dlg-input dlg-free" type="text" autocomplete="off" placeholder="내 말로 답하기..." value="' + esc(ui.freeDraft[sess.id] || "") + '" aria-label="내 말로 답하기">' +
      '<button type="button" class="btn primary" data-dlg-send' + (ui.busy ? " disabled" : "") + '>보내기</button>' +
      '<a class="btn" href="#/dialogue">➕ 새 대화</a>' +
      '</div>';
    h += aiSettingsHtml();
    h += '</div>';
    return h;
  }

  /* ---------- view entry ---------- */
  function view(parts) {
    /* 화면을 열 때 말다리 서버(Render) 슬립을 미리 깨워 둔다 — 4분에 한 번만 */
    warmServer();
    if (parts && parts[1]) {
      var sess = S.sessions[parts[1]];
      if (!sess) {
        curId = null;
        return '<div class="dlg-page"><div class="card"><h2>대화를 찾을 수 없어요</h2><p>삭제된 대화일 수 있어요. <a href="#/dialogue">대화 연습으로 돌아가기</a></p></div></div>';
      }
      curId = sess.id;
      S.activeId = sess.id;
      var html = viewChat(sess);
      /* 다른 대화방으로 들어오면 대사 카드의 '뜻 보기'·선택지 팁·지난 대화 펼침 상태를 초기화하고 화면 맨 위(배너·대사 카드)부터 보여 준다. */
      if (renderedId !== sess.id) { renderedId = sess.id; ui.heroKo = {}; ui.tipOpen = {}; ui.histOpen = false; }
      return html;
    }
    curId = null;
    renderedId = null;
    return viewHub();
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return false;
    if (!t.closest(".dlg-page")) return false;
    if (t.closest("[data-speak]")) return false;      /* app.js 의 🔊 처리로 넘김 */
    if (t.closest("a[href]")) return false;           /* 링크 이동은 그대로 */

    if (t.closest("[data-dlg-ai-toggle]")) {
      ui.aiOpen = !ui.aiOpen;
      refresh();
      if (ui.aiOpen) revealAiPanel();
      return true;
    }
    if (t.closest("[data-dlg-ai-open]")) { ui.aiOpen = true; refresh(); revealAiPanel(); return true; }
    /* 대사 카드 '뜻 보기/뜻 숨기기' · 지난 대화 접기/보기 · 선택지 팁 — 모두 화면 안 토글이라 선택지 선택으로 새지 않게 먼저 처리한다 */
    var koT = t.closest("[data-dlg-ko-toggle]");
    if (koT) { var hk = koT.getAttribute("data-dlg-ko-toggle") || ""; ui.heroKo[hk] = !heroKoOpen(hk); refresh(); return true; }
    if (t.closest("[data-dlg-hist-toggle]")) { ui.histOpen = !ui.histOpen; refresh(); return true; }
    var tipT = t.closest("[data-dlg-tip]");
    if (tipT) { var tk = tipT.getAttribute("data-dlg-tip") || ""; ui.tipOpen[tk] = !ui.tipOpen[tk]; refresh(); return true; }
    var sv = t.closest("[data-dlg-save]");
    if (sv) { toggleSaveFromEl(sv); refresh(); return true; }
    var un = t.closest("[data-dlg-unsave]");
    if (un) { removeSaved(un.getAttribute("data-dlg-unsave")); refresh(); return true; }
    if (t.closest("[data-dlg-key-clear]")) { setKey(""); ui.testResult = null; toast("저장된 키를 삭제했어요"); refresh(); return true; }
    if (t.closest("[data-dlg-test]")) { runTest(); return true; }
    var scBtn = t.closest("[data-dlg-scenario]");
    if (scBtn) {
      if (ui.busy) { toast("응답을 기다리는 중이에요…"); return true; }
      var s1 = startScenario(scBtn.getAttribute("data-dlg-scenario"));
      if (s1) { go("#/dialogue/" + s1.id); }
      return true;
    }
    var card = t.closest(".dlg-scn");
    if (card && !t.closest("button")) {
      var scnId = card.getAttribute("data-dlg-scn");
      if (scnId) {
        if (ui.busy) { toast("응답을 기다리는 중이에요…"); return true; }
        var s2 = startScenario(scnId);
        if (s2) go("#/dialogue/" + s2.id);
        return true;
      }
    }
    var ex = t.closest("[data-dlg-example]");
    if (ex) { ui.topicDraft = ex.getAttribute("data-dlg-example"); refresh(); focusEl("dlgTopic"); return true; }
    if (t.closest("[data-dlg-start-topic]")) { startTopic(); return true; }
    var st = t.closest("[data-dlg-starter]");
    if (st) { startFromStarter(st.getAttribute("data-dlg-starter")); return true; }
    var del = t.closest("[data-dlg-del]");
    if (del) { handleDelete(del.getAttribute("data-dlg-del")); return true; }
    if (t.closest("[data-dlg-toggle-ko]")) { S.showKo = !S.showKo; saveStore(); refresh(); return true; }
    if (t.closest("[data-dlg-restart]")) { handleRestart(); return true; }
    if (t.closest("[data-dlg-continue]")) { continueWithAi(); return true; }
    if (t.closest("[data-dlg-retry]")) { retryLast(); return true; }
    var op = t.closest("[data-dlg-option]");
    if (op) { pickOption(parseInt(op.getAttribute("data-dlg-option"), 10)); return true; }
    if (t.closest("[data-dlg-send]")) { sendFree(); return true; }
    return false;
  }

  function onInput(e) {
    var t = e.target;
    if (!t) return false;
    if (t.id === "dlgKey") {
      setKey(t.value);
      ui.testResult = null; /* 키가 바뀌는 순간 지난 연결 테스트 결과(빨간 오류 배너)는 바로 지운다 */
      syncAiPanelDom();
      return true;
    }
    if (t.id === "dlgTopic") { ui.topicDraft = t.value; return true; }
    if (t.id === "dlgFree") {
      var sess = curSession();
      if (sess) ui.freeDraft[sess.id] = t.value;
      return true;
    }
    return false;
  }
  function onChange(e) {
    var t = e.target;
    if (!t) return false;
    if (t.id === "dlgMode") {
      var pickedMode = String(t.value || "server") === "gemini" ? "gemini" : "server";
      S.mode = pickedMode;
      ui.testResult = null; /* 연결 방식을 바꾸면 지난 연결 테스트 결과는 더 이상 유효하지 않다 */
      saveStore();
      toast(pickedMode === "server" ? "연결 방식: 말다리 서버 (키 불필요)" : "연결 방식: 내 Gemini 키 직접 연결");
      refresh();
      return true;
    }
    if (t.id === "dlgModel") {
      var picked = String(t.value || "");
      S.model = modelOptions().indexOf(picked) >= 0 ? picked : DEFAULT_MODEL;
      ui.testResult = null; /* 모델을 바꾸면 지난 모델의 테스트 결과는 더 이상 유효하지 않다 */
      saveStore(); toast("모델: " + S.model); refresh();
      return true;
    }
    if (t.id === "dlgKey") {
      /* blur·Enter 커밋: 저장하고 패널만 제자리 갱신(전체 재렌더 없이 → 버튼 클릭이 삼켜지지 않음) */
      var saved = setKey(t.value);
      ui.testResult = null;
      syncAiPanelDom();
      toast(saved ? "키를 이 브라우저에 저장했어요" : "키를 비웠어요");
      return true;
    }
    return false;
  }
  function onKey(e) {
    if (e.key !== "Enter" || !e.target) return false;
    var id = e.target.id;
    if (id === "dlgFree") {
      e.preventDefault();
      sendFree(e.target.value);
      return true;
    }
    if (id === "dlgTopic") { e.preventDefault(); ui.topicDraft = e.target.value; startTopic(e.target.value); return true; }
    if (id === "dlgKey") {
      e.preventDefault();
      var saved = setKey(e.target.value);
      ui.testResult = null;
      syncAiPanelDom();
      toast(saved ? "키를 이 브라우저에 저장했어요" : "키를 비웠어요");
      return true;
    }
    return false;
  }

  function init(bridge) { B = bridge || null; }
  function leave() {}

  root.Dialogue = {
    init: init,
    view: view,
    onClick: onClick,
    onInput: onInput,
    onChange: onChange,
    onKey: onKey,
    leave: leave,
    _state: function () { return { ui: ui, store: S, curId: curId, hasKey: hasKey, getKey: getKey, mode: mode }; },
    _lastPromise: function () { return lastPromise || Promise.resolve(); },
    _normalize: normalizeReply,
    _parse: parseJsonLoose,
    _buildPrompt: buildPrompt,
    _pickModel: pickFlashModel,
    _lastSwitch: function () { return lastSwitch; }
  };
})(window);
