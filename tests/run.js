#!/usr/bin/env node
/* node + jsdom tests for study engine and app UI. speechSynthesis is mocked. */
"use strict";
var fs = require("fs");
var path = require("path");
var assert = require("assert");
var Module = require("module");
var extra = [path.join(__dirname, "node_modules"), path.join(__dirname, "../node_modules"), "/tmp/jsdom-test/node_modules"];
process.env.NODE_PATH = extra.concat(process.env.NODE_PATH || "").join(path.delimiter);
Module._initPaths();

var ROOT = path.resolve(__dirname, "..");
var failed = 0, passed = 0;
var pending = [];
function test(name, fn) {
  try {
    var r = fn();
    if (r && typeof r.then === "function") {
      var pr = r.then(function () { passed += 1; console.log("ok  " + name); }).catch(function (e) {
        failed += 1; console.error("FAIL " + name + "\n  " + (e && e.stack || e));
      });
      pending.push(pr);
      return pr;
    }
    passed += 1;
    console.log("ok  " + name);
  } catch (e) {
    failed += 1;
    console.error("FAIL " + name + "\n  " + (e && e.stack || e));
  }
}

function loadStudy() {
  var vm = require("vm");
  var ctx = { console: console, setTimeout: setTimeout, clearTimeout: clearTimeout };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/study.js"), "utf8"), ctx, { filename: "study.js" });
  return ctx.Study;
}

/* ---------------- engine ---------------- */
var Study = loadStudy();

test("intervals are 1,3,7,21,60", function () {
  assert.strictEqual(JSON.stringify(Study.INTERVALS), JSON.stringify([1, 3, 7, 21, 60]));
});

test("good grades follow the interval ladder", function () {
  Study.setNow(new Date(2026, 10, 1, 12, 0, 0));
  var mem = Study.emptyMem();
  Study.enroll(mem, "chunk:a", { immediate: true });
  var days = [];
  ["good", "good", "good", "good", "good"].forEach(function (q) {
    var c = Study.grade(mem, "chunk:a", q);
    days.push(c.interval);
    Study.setNow(new Date(c.due + "T12:00:00"));
  });
  assert.deepStrictEqual(days, [1, 3, 7, 21, 60]);
  Study.setNow(null);
});

test("easy lengthens the interval; hard resets to 1 day", function () {
  Study.setNow(new Date(2026, 10, 1, 12, 0, 0));
  var mem = Study.emptyMem();
  Study.enroll(mem, "chunk:a", { immediate: true });
  var easy = Study.grade(mem, "chunk:a", "easy");
  assert.strictEqual(easy.interval, 3); /* skip first ladder step */
  var hard = Study.grade(mem, "chunk:a", "hard");
  assert.strictEqual(hard.interval, 1);
  assert.ok(hard.ease < 2.5);
  assert.ok(mem.misses["chunk:a"]);
  Study.grade(mem, "chunk:a", "good");
  assert.ok(!mem.misses["chunk:a"]);
  Study.setNow(null);
});

test("lenient answer matching", function () {
  assert.strictEqual(Study.matchAnswer("make a decision", "make a decision").closeness, "exact");
  assert.strictEqual(Study.matchAnswer("Make a Decision!", "make a decision").ok, true);
  assert.strictEqual(Study.matchAnswer("a make a decision", "make a decision").ok, true);
  assert.strictEqual(Study.matchAnswer("make a decison", "make a decision").ok, true); /* typo */
  assert.strictEqual(Study.matchAnswer("make a decision", "make a decision / take a decision").ok, true);
  assert.strictEqual(Study.matchAnswer("I\u2019m aware of", "I'm aware of").ok, true);
  assert.strictEqual(Study.matchAnswer("", "hello").closeness, "empty");
  assert.strictEqual(Study.matchAnswer("totally wrong phrase", "make a decision").ok, false);
});

test("cloze blanks the chunk in the example", function () {
  var cz = Study.clozeOf("The board will make a decision next week.", "make a decision");
  assert.strictEqual(cz.found, true);
  assert.ok(cz.before.indexOf("The board will") === 0);
  assert.ok(cz.after.indexOf("next week") !== -1);
  assert.ok(/make a decision/i.test(cz.answer));
});

test("v2 export migrates and enrolls already-done items", function () {
  var incoming = Study.migrateExport({
    version: 2,
    items: { "chunk:col-make-a-decision": "2026-11-01T00:00:00.000Z" },
    notes: { "chunk:col-make-a-decision": "I will make a decision today." }
  });
  assert.strictEqual(incoming.notes["chunk:col-make-a-decision"], "I will make a decision today.");
  assert.deepStrictEqual(incoming.settings.newGoal, 5);
  Study.setNow(new Date(2026, 10, 22, 12, 0, 0));
  var added = Study.migrateDone(incoming, [
    { key: "chunk:col-make-a-decision", iso: incoming.items["chunk:col-make-a-decision"] }
  ]);
  assert.strictEqual(added, 1);
  var card = incoming.srs["chunk:col-make-a-decision"];
  assert.ok(card);
  assert.strictEqual(card.due, "2026-11-22"); /* past due clamped to today */
  Study.setNow(null);
});

test("streak counts consecutive days and allows an empty today", function () {
  Study.setNow(new Date(2026, 10, 22, 12, 0, 0));
  var mem = Study.emptyMem();
  mem.activity["2026-11-21"] = { n: 2 };
  mem.activity["2026-11-20"] = { n: 1 };
  assert.strictEqual(Study.streak(mem), 2);
  Study.markActivity(mem, "review");
  assert.strictEqual(Study.streak(mem), 3);
  mem.activity["2026-11-19"] = { n: 1 };
  /* already have 20-22; adding 19 after the fact — streak walks backward from today */
  assert.strictEqual(Study.streak(mem), 4);
  delete mem.activity["2026-11-21"];
  assert.strictEqual(Study.streak(mem), 1); /* only today */
  Study.setNow(null);
});

test("calendar has 30 days ending today", function () {
  Study.setNow(new Date(2026, 10, 22, 12, 0, 0));
  var mem = Study.emptyMem();
  mem.activity["2026-11-22"] = { n: 3 };
  var cal = Study.calendar(mem, 30);
  assert.strictEqual(cal.length, 30);
  assert.strictEqual(cal[29].day, "2026-11-22");
  assert.strictEqual(cal[29].n, 3);
  assert.strictEqual(cal[0].day, "2026-10-24");
  Study.setNow(null);
});

test("speechSynthesis mock speaks; missing API degrades", function () {
  var spoken = [];
  function Utterance(text) { this.text = text; this.lang = ""; this.rate = 1; this.onend = null; this.onerror = null; }
  var synth = {
    speak: function (u) { spoken.push(u); if (u.onend) u.onend(); },
    cancel: function () {},
    getVoices: function () { return [{ lang: "en-US", name: "Google US English" }]; }
  };
  var ctxStudy = (function () {
    var vm = require("vm");
    var ctx = {
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: synth,
      console: console
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/study.js"), "utf8"), ctx, { filename: "study.js" });
    return ctx.Study;
  })();
  assert.strictEqual(ctxStudy.speechSupported(synth), true);
  var ok = ctxStudy.speakText(synth, "Hello there", 0.8, null);
  assert.strictEqual(ok, true);
  assert.strictEqual(spoken.length, 1);
  assert.strictEqual(spoken[0].lang, "en-US");
  assert.strictEqual(spoken[0].rate, 0.8);
  assert.strictEqual(ctxStudy.speechSupported(null), false);
  assert.strictEqual(ctxStudy.speakText(null, "hi", 1, null), false);
  assert.strictEqual(ctxStudy.micSupported({ mediaDevices: null }, undefined), false);
});

test("article corpus finds real and inflected chunk hits, highlight wraps links", function () {
  var vm = require("vm");
  var ctx = { window: {}, console: console };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/chunks.js"), "utf8"), ctx, { filename: "chunks.js" });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/articles.js"), "utf8"), ctx, { filename: "articles.js" });
  var corpus = Study.scanCorpus(ctx.ARTICLES, ctx.CHUNKS);
  var total = Object.keys(corpus.byChunk).reduce(function (n, k) { return n + corpus.byChunk[k].length; }, 0);
  assert.ok(total >= 3, "expected some real article hits, got " + total);
  var pats = Study.searchPatterns({ chunk: "make a decision" });
  assert.ok(pats.some(function (p) { return /made a decision/i.test(p); }));
  var hits = Study.findMatches("The cabinet made a decision and came into effect yesterday, playing a key role.", corpus.patterns);
  var phrases = hits.map(function (h) { return h.pattern.toLowerCase(); }).join(" | ");
  assert.ok(/made a decision/.test(phrases), phrases);
  assert.ok(/came into effect|come into effect/.test(phrases), phrases);
  assert.ok(/play(ed|ing)? a key role/.test(phrases), phrases);
  var hl = Study.highlight("They have difficulty accessing the site.", corpus.patterns, function (t, id) {
    return "#/chunks/" + t + "/" + id;
  });
  assert.ok(hl && hl.html.indexOf("chunk-hit") !== -1);
  assert.ok(hl.html.indexOf("#/chunks/") !== -1);
});

/* ---------------- jsdom app ---------------- */
function loadApp(opts) {
  opts = opts || {};
  var jsdom = require("jsdom");
  var JSDOM = jsdom.JSDOM;
  var spoken = [];
  function Utterance(text) { this.text = text; this.lang = ""; this.rate = 1; this.voice = null; this.onend = null; this.onerror = null; }
  var html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  html = html.replace(/<script src="[^"]+"><\/script>/g, "");
  var dom = new JSDOM(html, {
    url: "https://hounsapo.github.io/English-study/",
    pretendToBeVisual: true,
    runScripts: "outside-only"
  });
  var w = dom.window;
  w.alert = function () {};
  w.confirm = function () { return opts.confirm !== false; };
  w.scrollTo = function () {};
  w.HTMLElement.prototype.scrollIntoView = function () {};
  if (opts.speech !== false) {
    w.SpeechSynthesisUtterance = Utterance;
    w.speechSynthesis = {
      speak: function (u) { spoken.push(u); if (u.onend) setTimeout(function () { u.onend(); }, 0); },
      cancel: function () {},
      getVoices: function () { return [{ lang: "en-US", name: "Google US English" }]; },
      addEventListener: function () {}
    };
  }
  /* no MediaRecorder / getUserMedia by default */
  delete w.MediaRecorder;
  if (!w.navigator) w.navigator = {};
  if (w.navigator.mediaDevices) delete w.navigator.mediaDevices;
  if (opts.store) {
    w.localStorage.setItem("englishStudy.progress.v1", JSON.stringify(opts.store));
  }
  if (opts.ls) {
    Object.keys(opts.ls).forEach(function (k) { w.localStorage.setItem(k, opts.ls[k]); });
  }
  ["data/articles.js", "data/grammar.js", "data/chunks.js", "data/dialogue.js", "js/study.js", "js/train.js", "js/dialogue.js", "js/app.js"].forEach(function (rel) {
    w.eval(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  });
  return { dom: dom, window: w, document: w.document, spoken: spoken };
}

function go(ctx, hash) {
  ctx.window.location.hash = hash;
  ctx.window.dispatchEvent(new ctx.window.Event("hashchange"));
}

test("existing localStorage keys and notes are preserved; checking enrolls SRS", function () {
  var store = {
    items: { "chunk:col-make-a-decision": "2026-11-10T00:00:00.000Z" },
    notes: { "chunk:col-make-a-decision": "Keep this sentence." }
  };
  var ctx = loadApp({ store: store });
  var mem = ctx.window.__ES.getMem();
  assert.strictEqual(mem.notes["chunk:col-make-a-decision"], "Keep this sentence.");
  assert.ok(mem.items["chunk:col-make-a-decision"]);
  assert.ok(mem.srs["chunk:col-make-a-decision"], "already-done chunk should be enrolled");
  go(ctx, "#/chunks/collocations/col-make-a-decision");
  var ta = ctx.document.querySelector("textarea[data-note='chunk:col-make-a-decision']");
  assert.ok(ta, "note textarea should be present; html starts " + ctx.document.getElementById("app").innerHTML.slice(0, 200));
  assert.strictEqual(ta.value, "Keep this sentence.");
  go(ctx, "#/chunks/collocations");
  var box = Array.prototype.find.call(ctx.document.querySelectorAll("input[data-key^='chunk:']"), function (el) {
    return el.getAttribute("data-key") !== "chunk:col-make-a-decision" && !el.checked;
  });
  assert.ok(box, "expected an unchecked chunk checkbox, got " + ctx.document.querySelectorAll("input[data-key]").length);
  var key = box.getAttribute("data-key");
  box.checked = true;
  box.dispatchEvent(new ctx.window.Event("change", { bubbles: true }));
  mem = ctx.window.__ES.getMem();
  assert.ok(mem.items[key], key);
  assert.ok(mem.srs[key], key);
  ctx.dom.window.close();
});

test("review routes render Korean UI", function () {
  var ctx = loadApp();
  go(ctx, "#/");
  var home = ctx.document.getElementById("app").innerHTML;
  assert.ok(home.indexOf("오늘의 복습") !== -1);
  assert.ok(ctx.document.querySelector(".cal"));
  go(ctx, "#/review");
  assert.ok(ctx.document.getElementById("app").textContent.indexOf("떠올리기") !== -1);
  assert.ok(ctx.document.getElementById("newGoal"));
  go(ctx, "#/review/recall");
  assert.ok(/떠올리기/.test(ctx.document.title + ctx.document.getElementById("app").textContent));
  go(ctx, "#/review/cloze");
  assert.ok(/빈칸 채우기/.test(ctx.document.title + ctx.document.getElementById("app").textContent));
  go(ctx, "#/review/shadow");
  assert.ok(/듣고 따라 말하기/.test(ctx.document.title + ctx.document.getElementById("app").textContent));
  assert.ok(ctx.document.getElementById("btnShadowStart"));
  go(ctx, "#/review/misses");
  assert.ok(/오답 노트/.test(ctx.document.title + ctx.document.getElementById("app").textContent));
  go(ctx, "#/progress");
  assert.ok(ctx.document.querySelector(".cal"));
  ctx.dom.window.close();
});

test("article pages highlight chunk links; chunk cards link back", function () {
  var ctx = loadApp();
  var corpus = ctx.window.__ES.getCorpus();
  var chunkId = Object.keys(corpus.byChunk)[0];
  assert.ok(chunkId, "need at least one corpus hit");
  var hit = corpus.byChunk[chunkId][0];
  go(ctx, "#/articles/" + hit.articleId);
  var links = ctx.document.querySelectorAll("a.chunk-hit");
  assert.ok(links.length >= 1, "article should highlight chunks");
  var href = links[0].getAttribute("href");
  assert.ok(/^#\/chunks\//.test(href), href);
  var typeId = corpus.byChunk[chunkId][0].typeId;
  go(ctx, "#/chunks/" + typeId + "/" + chunkId);
  var back = ctx.document.querySelector(".article-hits");
  assert.ok(back, "chunk card should show article sentences");
  assert.ok(back.textContent.indexOf("기사에서 만난 문장") !== -1);
  assert.ok(back.querySelector("a[href='#/articles/" + hit.articleId + "']"));
  ctx.dom.window.close();
});

test("speaker buttons call mocked speechSynthesis; degrade without it", function () {
  var ctx = loadApp();
  go(ctx, "#/chunks/collocations");
  var btn = ctx.document.querySelector("[data-speak]");
  assert.ok(btn, "chunk page should have speaker buttons");
  btn.click();
  assert.ok(ctx.spoken.length >= 1, "click should speak");
  assert.strictEqual(ctx.spoken[0].lang, "en-US");
  ctx.dom.window.close();

  var quiet = loadApp({ speech: false });
  go(quiet, "#/review/shadow");
  var page = quiet.document.getElementById("app").textContent;
  assert.ok(/지원하지 않/.test(page) || quiet.document.getElementById("btnShadowStart"), "shadow page still usable");
  /* mic should be mentioned as unsupported or hidden */
  assert.ok(/마이크/.test(page) || !quiet.document.getElementById("btnShadowRec") || /지원하지/.test(page));
  quiet.dom.window.close();
});

test("recall grades update SRS and export is version 3", function () {
  var ctx = loadApp();
  /* enroll one due card */
  var mem = ctx.window.__ES.getMem();
  Study.setNow(null);
  ctx.window.Study.enroll(mem, "chunk:col-make-a-decision", { immediate: true });
  ctx.window.__ES.setMem(mem);
  go(ctx, "#/review/recall");
  var app = ctx.document.getElementById("app");
  assert.ok(app.textContent.indexOf("떠올리기") !== -1);
  var input = ctx.document.getElementById("recallInput");
  if (input) {
    input.value = "make a decision";
    ctx.document.getElementById("btnCheckAnswer").click();
    assert.ok(/정답/.test(ctx.document.getElementById("app").textContent));
    var easy = ctx.document.querySelector("[data-grade='easy']");
    assert.ok(easy);
    easy.click();
    var after = ctx.window.__ES.getMem();
    assert.ok(after.srs["chunk:col-make-a-decision"].interval >= 1);
    assert.ok(after.items["chunk:col-make-a-decision"]);
  }
  /* export */
  var created = [];
  ctx.window.URL.createObjectURL = function (b) { created.push(b); return "blob:test"; };
  ctx.window.URL.revokeObjectURL = function () {};
  var orig = ctx.window.Blob;
  var captured = null;
  ctx.window.Blob = function (parts, opts) { captured = parts[0]; return new orig(parts, opts); };
  go(ctx, "#/progress");
  ctx.document.getElementById("btnExport").click();
  assert.ok(captured, "export should produce JSON");
  var data = JSON.parse(captured);
  assert.strictEqual(data.version, 3);
  assert.ok(data.srs);
  assert.ok(data.settings);
  assert.ok(data.activity);
  ctx.dom.window.close();
});

test("importing a v2 file migrates into v3 memory", function () {
  var ctx = loadApp();
  var v2 = {
    app: "english-study-site",
    version: 2,
    items: { "chunk:col-make-a-decision": "2026-11-01T00:00:00.000Z", "article:d20261112": "2026-11-12T00:00:00.000Z" },
    notes: { "chunk:col-make-a-decision": "imported note" }
  };
  var imported = ctx.window.Study.migrateExport(v2);
  ctx.window.__ES.setMem(imported);
  ctx.window.__ES.load();
  var mem = ctx.window.__ES.getMem();
  /* load() already ran migrateExisting once at boot; after setMem we need migrate via load */
  /* __ES.load re-reads localStorage — setMem already saved */
  ctx.window.__ES.load();
  mem = ctx.window.__ES.getMem();
  assert.strictEqual(mem.notes["chunk:col-make-a-decision"], "imported note");
  assert.ok(mem.srs["chunk:col-make-a-decision"], "chunk from v2 should be enrolled");
  /* article expressions enrolled */
  var exprKeys = Object.keys(mem.srs).filter(function (k) { return k.indexOf("expr:d20261112:") === 0; });
  assert.ok(exprKeys.length >= 1, "article completion should enroll expressions");
  ctx.dom.window.close();
});

/* ---------------- 출력 훈련 ---------------- */
function latest(w) { return w.ARTICLES.slice().sort(function (x, y) { return x.date < y.date ? 1 : -1; })[0]; }
function answerFor(w, it) { return String(it.en).split("/")[0].replace(/\(.*?\)/g, " ").replace(/\s+/g, " ").trim(); }
function solveCurrent(ctx, right) {
  var d = ctx.document, w = ctx.window, st = w.Train._state, it = st.queue[st.i];
  if (right) { d.getElementById("trExpr").value = answerFor(w, it); d.querySelector('[data-trcheck="meaning"]').click(); }
  else d.querySelector('[data-trskip="meaning"]').click();
  if (d.getElementById("trCloze")) {
    var c = w.Train._cloze(it);
    if (right) { d.getElementById("trCloze").value = c.answer; d.querySelector('[data-trcheck="cloze"]').click(); }
    else d.querySelector('[data-trskip="cloze"]').click();
  }
  d.querySelector("[data-trnext]").click();
  return it;
}
test("train: meaning → cloze → note, grades into SRS, answer hidden first", function () {
  var ctx = loadApp(); var d = ctx.document, w = ctx.window;
  go(ctx, "#/train");
  var a = latest(w), st = w.Train._state;
  assert.ok(!d.querySelector("[data-trtab]"), "only expression practice");
  assert.strictEqual(st.queue.length, a.expressions.length, "fresh user: no past mix");
  assert.ok(d.getElementById("trBody").textContent.indexOf(a.expressions[0][2]) < 0, "answer hidden before check");
  var it = st.queue[0];
  d.getElementById("trExpr").value = answerFor(w, it);
  d.querySelector('[data-trcheck="meaning"]').click();
  if (w.Train._cloze(it)) {
    assert.ok(d.getElementById("trCloze"), "cloze step after correct meaning");
    d.getElementById("trCloze").value = w.Train._cloze(it).answer;
    d.querySelector('[data-trcheck="cloze"]').click();
  }
  assert.ok(d.querySelector(".tr-score.ok"), "correct");
  assert.ok(d.querySelector('textarea[data-note="' + it.key + '"]'), "my sentence box");
  var mem = w.__ES.getMem();
  assert.ok(mem.srs[it.key] && mem.srs[it.key].reps === 1, "graded good into SRS");
  ctx.dom.window.close();
});
test("train: wrong items repeat until all correct; misses go to review", function () {
  var ctx = loadApp(); var d = ctx.document, w = ctx.window;
  go(ctx, "#/train");
  var st = w.Train._state, n = st.queue.length, wrong = [];
  for (var i = 0; i < n; i++) { var it = solveCurrent(ctx, i >= 2); if (i < 2) wrong.push(it.key); }
  assert.ok(d.querySelector("[data-trretry]"), "retry button");
  d.querySelector("[data-trretry]").click();
  assert.strictEqual(st.queue.length, 2, "only wrong items");
  solveCurrent(ctx, true); solveCurrent(ctx, true);
  assert.ok(/완료/.test(d.getElementById("trBody").textContent), "done after all correct");
  var mem = w.__ES.getMem();
  wrong.forEach(function (k) { assert.ok(mem.misses[k], "miss noted"); assert.strictEqual(mem.srs[k].reps, 0, "graded hard once"); });
  ctx.dom.window.close();
});
test("train: mixes up to 5 past-article misses", function () {
  var ctx0 = loadApp(); var w0 = ctx0.window;
  var arts = w0.ARTICLES.slice().sort(function (x, y) { return x.date < y.date ? 1 : -1; });
  var old = arts[1], misses = {}, srs = {};
  for (var i = 1; i <= 7; i++) { misses["expr:" + old.id + ":" + i] = { count: 1, last: "2026-11-20T00:00:00.000Z", reason: "hard" }; }
  ctx0.dom.window.close();
  var ctx = loadApp({ store: { items: {}, notes: {}, srs: srs, misses: misses } }); var w = ctx.window;
  go(ctx, "#/train");
  var past = w.Train._state.queue.filter(function (x) { return x.past; });
  assert.strictEqual(past.length, 5, "5 past items mixed in");
  assert.ok(/지난 기사 복습/.test(ctx.document.body.textContent));
  ctx.dom.window.close();
});
test("home and article pages link to output training", function () {
  var ctx = loadApp(); var d = ctx.document;
  go(ctx, "#/");
  assert.ok(d.querySelector('a.tr-cta[href^="#/train/"]'));
  go(ctx, "#/articles");
  var first = d.querySelector('a.item').getAttribute("href");
  go(ctx, first);
  assert.ok(d.querySelector('a[href^="#/train/"]'));
  ctx.dom.window.close();
});

/* ---------------- 대화 연습 (#/dialogue) ---------------- */
function tick(ms) { return new Promise(function (r) { setTimeout(r, ms == null ? 15 : ms); }); }
function gemReply(en, extra) {
  var r = {
    partnerName: "Emily (colleague)",
    partner: { en: en, ko: "해석: " + en },
    options: [
      { tone: "casual", en: "AI casual option for " + en.slice(0, 14), ko: "AI 캐주얼 해석", tip: "AI 캐주얼 팁" },
      { tone: "native", en: "AI native option for " + en.slice(0, 14), ko: "AI 원어민 해석", tip: "AI 원어민 팁" },
      { tone: "formal", en: "AI formal option for " + en.slice(0, 14), ko: "AI 포멀 해석", tip: "AI 포멀 팁" }
    ],
    correction: null
  };
  if (extra && extra.correction) r.correction = extra.correction;
  return r;
}
function gemBody(reply) {
  return JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof reply === "string" ? reply : JSON.stringify(reply) }] } }] });
}
function mockGemini(ctx, responder) {
  var calls = [];
  ctx.window.fetch = function (url, opts) {
    if (String(url).indexOf("/api/english-chat/health") !== -1) {
      /* 말다리 서버 예열(GET health) — Gemini 직접 연결 테스트에서는 횟수에 넣지 않는다 */
      return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve('{"ok":true}'); } });
    }
    var call = { url: url, opts: opts || {}, headers: (opts && opts.headers) || {}, body: {}, prompt: "", system: "" };
    try { call.body = JSON.parse(opts.body); } catch (e) {}
    var parts = call.body.contents && call.body.contents[0] && call.body.contents[0].parts;
    call.prompt = parts && parts[0] ? String(parts[0].text || "") : "";
    call.system = call.body.systemInstruction && call.body.systemInstruction.parts && call.body.systemInstruction.parts[0] ? call.body.systemInstruction.parts[0].text : "";
    calls.push(call);
    var r = responder(call, calls.length - 1);
    if (r && typeof r.then === "function") return r;
    if (r && r.status !== undefined) {
      return Promise.resolve({ ok: r.status >= 200 && r.status < 300, status: r.status, text: function () { return Promise.resolve(r.text || ""); } });
    }
    return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(gemBody(r)); } });
  };
  return calls;
}

/* 말다리 서버(/api/english-chat) 목 — 기본 연결 모드(키 불필요) 테스트용.
 * health(GET 예열) 요청은 health 카운터로 따로 세고, POST 요청만 calls 에 남긴다. */
function mockMaldari(ctx, responder) {
  var calls = [];
  var st = { health: 0 };
  ctx.window.fetch = function (url, opts) {
    url = String(url);
    opts = opts || {};
    if (url.indexOf("/api/english-chat/health") !== -1) {
      st.health += 1;
      return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(JSON.stringify({ ok: true, endpoint: "english-chat", providers: ["groq", "gemini"] })); } });
    }
    var call = { url: url, opts: opts, headers: opts.headers || {}, body: {}, prompt: "" };
    try { call.body = JSON.parse(opts.body); } catch (e) {}
    call.prompt = String(call.body.prompt || "");
    calls.push(call);
    var r = responder ? responder(call, calls.length - 1) : { reply: gemReply("Maldari server reply") };
    if (r && typeof r.then === "function") return r;
    if (r && r.status !== undefined) {
      var jerr = { ok: false, error: r.error || "서버 오류", code: r.code };
      return Promise.resolve({ ok: r.status >= 200 && r.status < 300, status: r.status, text: function () { return Promise.resolve(JSON.stringify(jerr)); } });
    }
    if (r && r.network) return Promise.reject(new Error("network down"));
    var reply = r && r.reply ? r.reply : r;
    return Promise.resolve({
      ok: true, status: 200,
      text: function () { return Promise.resolve(JSON.stringify({ ok: true, reply: reply, text: JSON.stringify(reply), provider: "groq", model: "qwen/qwen3.8-27b", ms: 120 })); }
    });
  };
  return { calls: calls, st: st };
}

test("dialogue data: 4 branching scenario packs are well-formed (tone branching at every turn)", function () {
  var vm = require("vm");
  var ctx = { window: {}, console: console };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/dialogue.js"), "utf8"), ctx, { filename: "dialogue.js" });
  var scns = ctx.DIALOGUE_SCENARIOS;
  assert.ok(Array.isArray(scns) && scns.length === 4, "4 scenarios");
  var ids = {}, toneSet = ["casual", "native", "formal"];
  scns.forEach(function (sc) {
    assert.ok(sc.id && !ids[sc.id], "unique scenario id " + sc.id); ids[sc.id] = 1;
    assert.ok(sc.title && sc.desc && sc.partner && sc.partnerShort && sc.emoji, sc.id + " meta");
    assert.ok(sc.opening && sc.opening.en && sc.opening.ko, sc.id + " opening");
    assert.ok(Array.isArray(sc.turns) && sc.turns.length >= 4, sc.id + " >= 4 turns: " + (sc.turns && sc.turns.length));
    assert.ok(Array.isArray(sc.replies) && sc.replies.length === sc.turns.length, sc.id + " replies per turn");
    sc.turns.forEach(function (t, i) {
      assert.strictEqual(t.options.length, 3, sc.id + " turn " + (i + 1) + " has 3 options");
      var tones = t.options.map(function (o) { return o.tone; }).sort().join(",");
      assert.strictEqual(tones, "casual,formal,native", sc.id + " turn " + (i + 1) + " has one option per tone");
      t.options.forEach(function (o) {
        ["en", "ko", "tip"].forEach(function (k) {
          assert.ok(o[k] && String(o[k]).trim().length > 3, sc.id + " t" + (i + 1) + " " + o.tone + " " + k);
        });
      });
      var r = sc.replies[i];
      assert.ok(r, sc.id + " replies[" + i + "]");
      toneSet.forEach(function (tn) { assert.ok(r[tn] && r[tn].en && r[tn].ko, sc.id + " replies[" + i + "]." + tn); });
      assert.ok(r.casual.en !== r.native.en && r.native.en !== r.formal.en && r.casual.en !== r.formal.en, sc.id + " turn " + (i + 1) + " branches into 3 distinct replies");
    });
  });
  var titles = scns.map(function (s) { return s.title; }).join("|");
  assert.ok(/부동산/.test(titles) && /골프/.test(titles) && /여행/.test(titles) && /데이트/.test(titles), titles);
});

test("dialogue module: JSON parsing, AI reply normalization and error guards", function () {
  var vm = require("vm");
  var ctx = { window: {}, console: console, setTimeout: setTimeout, clearTimeout: clearTimeout };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/dialogue.js"), "utf8"), ctx, { filename: "dialogue.js" });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/dialogue.js"), "utf8"), ctx, { filename: "dialogue.js" });
  var D = ctx.Dialogue;
  var fenced = D._normalize('```json\n{"partner":{"en":"Hi","ko":"안녕"},"options":[{"tone":"formal","en":"F","ko":"에프","tip":"팁"},{"en":"C","ko":"씨","tip":"팁"},{"tone":"native","en":"N","ko":"엔","tip":"팁"}],"correction":null}\n```');
  assert.strictEqual(fenced.options.map(function (o) { return o.tone; }).join(","), "casual,native,formal");
  assert.strictEqual(fenced.options[0].en, "C", "missing tone filled in order");
  assert.strictEqual(fenced.correction, null);
  assert.ok(fenced.options.every(function (o) { return /^ai-/.test(o.id); }), "ai option ids");
  var r = D._normalize('{"partner":{"en":"Hello there","ko":"안녕하세요"},"options":[{"tone":"formal","en":"Formal one"},{"tone":"casual","en":"Casual one"},{"tone":"native","en":"Native one"}],"correction":{"rewrite":"Better line","note":"설명"}}');
  assert.strictEqual(r.correction.rewrite, "Better line");
  assert.strictEqual(r.correction.note, "설명");
  assert.throws(function () { D._normalize("not json at all"); }, /해석/);
  assert.throws(function () { D._normalize('{"partner":{"en":""},"options":[]}'); }, /상대 대사/);
  assert.throws(function () { D._normalize('{"partner":{"en":"Hi"},"options":[{"tone":"casual","en":"Only one"}]}'); }, /선택지 3개/);
  assert.throws(function () { D._normalize([]); }, /형식/);
  assert.strictEqual(D._parse('{"a":1,}').a, 1, "trailing comma tolerated");
});

test("dialogue: nav, home entry and index.html wiring", function () {
  var html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(/<a href="#\/dialogue" data-nav="dialogue">대화 연습<\/a>/.test(html), "nav link in index.html");
  var dataIdx = html.indexOf('<script src="data/dialogue.js"></script>');
  var jsIdx = html.indexOf('<script src="js/dialogue.js"></script>');
  var appIdx = html.indexOf('<script src="js/app.js"></script>');
  assert.ok(dataIdx > 0 && jsIdx > dataIdx && appIdx > jsIdx, "dialogue scripts loaded before app.js");
  var ctx = loadApp();
  var d = ctx.document;
  assert.ok(d.querySelector('nav a[data-nav="dialogue"][href="#/dialogue"]'), "nav element");
  go(ctx, "#/");
  assert.ok(d.querySelector('#app a[href="#/dialogue"]'), "home entry link");
  go(ctx, "#/dialogue");
  assert.strictEqual(d.title, "대화 연습 · 영어 공부방");
  assert.ok(d.querySelector('nav a[data-nav="dialogue"]').classList.contains("active"));
  ctx.dom.window.close();
});

test("dialogue offline: no-key hub, tone branching, 4 turns to end, save, Korean toggle, restart", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  var bar = d.querySelector(".dlg-ai-bar").textContent;
  assert.ok(/🔗 말다리 서버 연결됨 · 무한 대화/.test(bar), bar);
  assert.ok(/AI 설정/.test(bar));
  assert.strictEqual(d.querySelectorAll("[data-dlg-scenario]").length, 4);
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector('[data-dlg-scenario="' + golf.id + '"]').click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), w.location.hash);
    var text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(golf.opening.en) !== -1, "opening shown");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    var labels = Array.prototype.map.call(d.querySelectorAll(".dlg-opt .dlg-tone"), function (e) { return e.textContent; }).join(",");
    assert.strictEqual(labels, "캐주얼,원어민,포멀");
    assert.ok(d.querySelector(".dlg-opt-tip"), "expression tip shown");
    /* 🔊 on an option speaks it without choosing it */
    var optSpeak = d.querySelector(".dlg-opt .speak-btn");
    optSpeak.click();
    assert.ok(ctx.spoken.some(function (u) { return u.text === golf.turns[0].options[0].en; }), "option speak button speaks the option text");
    assert.strictEqual(d.querySelectorAll(".dlg-msg").length, 1, "speak button did not pick the option");
    /* pick native on turn 1 → native branch reply appears, other branches do not */
    d.querySelector('[data-dlg-option="1"]').click();
    text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(golf.replies[0].native.en) !== -1, "partner reply acknowledges native choice");
    assert.ok(text.indexOf(golf.replies[0].casual.en) === -1, "casual branch not shown");
    assert.ok(text.indexOf(golf.replies[0].formal.en) === -1, "formal branch not shown");
    /* save an expression to the review list */
    var saveBtn = d.querySelector(".dlg-opt [data-dlg-save]");
    saveBtn.click();
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    assert.strictEqual(st.saved.length, 1);
    assert.strictEqual(st.saved[0].en, golf.turns[1].options[0].en);
    /* Korean translation toggle */
    assert.ok(d.querySelectorAll(".dlg-ko").length > 0);
    d.querySelector("[data-dlg-toggle-ko]").click();
    assert.strictEqual(d.querySelectorAll(".dlg-ko").length, 0);
    assert.strictEqual(d.querySelectorAll(".dlg-opt-ko").length, 0);
    assert.ok(/한글 해석 보기/.test(d.querySelector("[data-dlg-toggle-ko]").textContent));
    d.querySelector("[data-dlg-toggle-ko]").click();
    assert.ok(d.querySelectorAll(".dlg-ko").length > 0);
    /* restart resets to opening, then casual pick takes the casual branch */
    d.querySelector("[data-dlg-restart]").click();
    assert.strictEqual(d.querySelectorAll(".dlg-msg").length, 1);
    d.querySelector('[data-dlg-option="0"]').click();
    assert.ok(d.getElementById("app").textContent.indexOf(golf.replies[0].casual.en) !== -1, "casual branch differs from native branch");
    /* finish the remaining 3 turns on native */
    for (var i = 0; i < 3; i++) d.querySelector('[data-dlg-option="1"]').click();
    assert.ok(d.querySelector(".dlg-end"), "end card after 4 turns");
    assert.ok(d.querySelector("[data-dlg-continue]"), "AI continue button on end card");
    var st2 = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var sess = st2.sessions[w.location.hash.split("/")[2]];
    assert.strictEqual(sess.ended, true);
    assert.strictEqual(sess.messages.filter(function (m) { return m.role === "user"; }).length, 4);
    assert.strictEqual(sess.messages.filter(function (m) { return m.role === "partner"; }).length, 5);
    assert.strictEqual(sess.messages[sess.messages.length - 1].en, golf.replies[3].native.en, "last partner line is the native closing reply");
    assert.strictEqual(w.localStorage.getItem("englishStudy.progress.v1"), null, "existing progress key untouched");
    ctx.dom.window.close();
  });
});

test("dialogue AI: key stored only in localStorage; choice → Gemini → reply + fresh options; free text correction", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, topicRotation: { golf: { last: null, queue: ["classic"] } } }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function (call, i) {
    if (i === 2) return gemReply("Nice try — here is a cleaner version.", { correction: { rewrite: "I'm going to the beach tomorrow.", note: "be 동사 뒤에는 going을 써요." } });
    return gemReply("AI reply number " + (i + 1) + " — reacting to your line.");
  });
  go(ctx, "#/dialogue");
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector("[data-dlg-ai-toggle]").click();
  /* 기본은 말다리 서버 모드 — 키 입력칸이 없고, 고급(내 Gemini 키)을 고르면 나타난다 */
  var modeSel = d.getElementById("dlgMode");
  assert.ok(modeSel, "connection mode selector in AI settings");
  assert.strictEqual(modeSel.value, "server", "default connection mode is the maldari server (key not needed)");
  assert.strictEqual(d.getElementById("dlgKey"), null, "no Gemini key field in server mode");
  modeSel.value = "gemini";
  modeSel.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.strictEqual(w.Dialogue._state().store.mode, "gemini", "mode switch saved");
  assert.ok(d.querySelector(".dlg-ai-body"), "AI settings panel stays open after switching mode");
  var keyInput = d.getElementById("dlgKey");
  assert.ok(keyInput, "Gemini key field appears in the advanced mode");
  assert.strictEqual(keyInput.getAttribute("type"), "password");
  keyInput.value = "AIzaTEST-KEY-123";
  keyInput.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), "AIzaTEST-KEY-123", "key in localStorage only");
  assert.ok(d.querySelector('a[href="https://aistudio.google.com/apikey"]'), "AI Studio link");
  var modelSel = d.getElementById("dlgModel");
  assert.strictEqual(modelSel.value, "gemini-3.8-flash");
  assert.ok(/gemini-3\.6-flash/.test(modelSel.textContent), "fallback model option");
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash));
    assert.ok(/Gemini 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent), "connected status");
    d.querySelector('[data-dlg-option="0"]').click();
    assert.ok(d.querySelector(".dlg-typing"), "typing indicator while waiting");
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    var c = calls[0];
    assert.ok(c.url.indexOf("gemini-3.8-flash:generateContent") !== -1, c.url);
    assert.strictEqual(c.headers["x-goog-api-key"], "AIzaTEST-KEY-123");
    assert.strictEqual(c.body.generationConfig.responseMimeType, "application/json");
    assert.strictEqual(c.body.generationConfig.thinkingConfig.thinkingLevel, "LOW", "Gemini 3 thinking level");
    assert.ok(!("thinkingBudget" in c.body.generationConfig.thinkingConfig), "no thinkingBudget on Gemini 3 (400 error)");
    assert.ok(!("temperature" in c.body.generationConfig), "no temperature on Gemini 3 (ignored)");
    assert.ok(c.prompt.indexOf(golf.turns[0].options[0].en) !== -1, "prompt carries the chosen line");
    assert.ok(c.prompt.indexOf("ACTION: choose") !== -1);
    assert.ok(c.prompt.indexOf("casual") !== -1);
    assert.ok(c.prompt.indexOf(golf.opening.en) !== -1, "prompt carries the opening line");
    assert.ok(c.system.indexOf('"options"') !== -1 && c.system.indexOf("JSON") !== -1, "system prompt asks for JSON");
    assert.ok(/QUESTION RULE:[\s\S]*directly ANSWER that question/.test(c.system), "system prompt makes options answer the partner's question instead of bouncing it back");
    assert.ok(d.getElementById("app").textContent.indexOf("AI reply number 1") !== -1, "AI partner reply rendered");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    assert.ok(d.getElementById("app").textContent.indexOf("AI casual option") !== -1, "fresh AI options rendered");
    assert.ok(!d.querySelector(".dlg-typing"), "typing indicator cleared");
    /* switch model → request goes to the selected model */
    var sel = d.getElementById("dlgModel");
    sel.value = "gemini-3.5-flash-lite";
    sel.dispatchEvent(new w.Event("change", { bubbles: true }));
    assert.strictEqual(d.getElementById("dlgModel").value, "gemini-3.5-flash-lite");
    d.querySelector('[data-dlg-option="1"]').click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 2);
    assert.ok(calls[1].url.indexOf("gemini-3.5-flash-lite:generateContent") !== -1, calls[1].url);
    assert.strictEqual(calls[1].body.generationConfig.thinkingConfig.thinkingLevel, "LOW");
    assert.ok(calls[1].prompt.indexOf(golf.turns[0].options[0].en) !== -1, "history includes first learner line");
    assert.ok(calls[1].prompt.indexOf("AI reply number 1") !== -1, "history includes previous partner line");
    assert.ok(calls[1].prompt.indexOf("AI native option") !== -1, "history includes second chosen line");
    assert.ok(d.getElementById("app").textContent.indexOf("AI reply number 2") !== -1);
    var free = d.getElementById("dlgFree");
    free.value = "I am go to beach tomorrow";
    free.dispatchEvent(new w.Event("input", { bubbles: true }));
    d.querySelector("[data-dlg-send]").click();
    assert.ok(d.querySelector(".dlg-typing"), "typing indicator for free text");
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 3);
    assert.ok(calls[2].prompt.indexOf("ACTION: say") !== -1);
    assert.ok(calls[2].prompt.indexOf("I am go to beach tomorrow") !== -1);
    var fix = d.querySelector(".dlg-fix");
    assert.ok(fix, "correction box shown");
    assert.ok(fix.textContent.indexOf("I'm going to the beach tomorrow.") !== -1, fix.textContent);
    assert.ok(fix.textContent.indexOf("be 동사") !== -1);
    assert.ok(d.getElementById("app").textContent.indexOf("Nice try — here is a cleaner version.") !== -1, "partner reacts to the typed line");
    assert.strictEqual(w.localStorage.getItem("englishStudy.progress.v1"), null, "existing progress key untouched");
    /* delete the key → status returns to offline mode */
    d.querySelector("[data-dlg-key-clear]").click();
    assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), null);
    assert.ok(/미연결 · 기본 분기 모드/.test(d.querySelector(".dlg-ai-bar").textContent));
    ctx.dom.window.close();
  });
});

test("dialogue AI: 429 / bad JSON / network / invalid key errors keep history and retry works", function () {
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaFAKEKEY", english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini", topicRotation: { realestate: { last: null, queue: ["classic"] } } }) } });
  var d = ctx.document, w = ctx.window;
  var mode = "429";
  var calls = mockGemini(ctx, function () {
    if (mode === "429") return { status: 429, text: JSON.stringify({ error: { message: "Resource has been exhausted (quota)." } }) };
    if (mode === "badjson") return { status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: "this is not json {{{" }] } }] }) };
    if (mode === "network") return Promise.reject(new Error("offline"));
    if (mode === "badkey") return { status: 400, text: JSON.stringify({ error: { message: "API key not valid. Please pass a valid API key." } }) };
    return gemReply("Recovered reply — good to go.");
  });
  go(ctx, "#/dialogue");
  var re = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + re.id + "']").click();
  return tick(30).then(function () {
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    var err = d.querySelector(".dlg-error");
    assert.ok(err && /무료 사용 한도/.test(err.textContent), err && err.textContent);
    assert.ok(d.getElementById("app").textContent.indexOf(re.turns[0].options[0].en) !== -1, "user line kept after error");
    assert.ok(!d.querySelector("[data-dlg-option]"), "no options while waiting to retry");
    assert.ok(d.querySelector("[data-dlg-retry]"), "retry button");
    mode = "badjson";
    d.querySelector("[data-dlg-retry]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(/해석하지 못했어요/.test(d.querySelector(".dlg-error").textContent));
    mode = "network";
    d.querySelector("[data-dlg-retry]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(/네트워크 오류/.test(d.querySelector(".dlg-error").textContent));
    mode = "badkey";
    d.querySelector("[data-dlg-retry]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(/API 키가 올바르지 않아요/.test(d.querySelector(".dlg-error").textContent));
    mode = "ok";
    d.querySelector("[data-dlg-retry]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(!d.querySelector(".dlg-error"), "error card gone after retry");
    assert.ok(d.getElementById("app").textContent.indexOf("Recovered reply") !== -1);
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    assert.ok(d.getElementById("app").textContent.indexOf(re.turns[0].options[0].en) !== -1, "earlier history retained");
    /* 429는 사전 정의 대체 후보 2개(3.6·3.5-lite)까지 즉시 재시도한 뒤 마지막 에러를 보여 준다: 3 + 1 + 1 + 1 + 1 = 7 */
    assert.strictEqual(calls.length, 7, "429 falls back through the 2 alternative models, then bad JSON / network / bad key each take 1 call");
    ctx.dom.window.close();
  });
});

test("dialogue without key (advanced Gemini mode): free text / custom topics / AI-continue ask for the key and never call fetch", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function () { return gemReply("should not be called"); });
  go(ctx, "#/dialogue");
  var topic = d.getElementById("dlgTopic");
  topic.value = "미국 친구와 주말 브런치 약속";
  topic.dispatchEvent(new w.Event("input", { bubbles: true }));
  d.querySelector("[data-dlg-start-topic]").click();
  assert.ok(d.querySelector(".dlg-notice"), "notice shown for no-key topic start");
  assert.ok(d.getElementById("dlgKey"), "AI settings auto-opened");
  assert.strictEqual(calls.length, 0);
  var re = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + re.id + "']").click();
  return tick(30).then(function () {
    var free = d.getElementById("dlgFree");
    free.value = "Hello there";
    free.dispatchEvent(new w.Event("input", { bubbles: true }));
    free.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    var err = d.querySelector(".dlg-error");
    assert.ok(err && /Gemini 키/.test(err.textContent), err && err.textContent);
    assert.strictEqual(calls.length, 0);
    assert.ok(d.querySelector("[data-dlg-ai-open]"), "open AI settings button");
    assert.strictEqual(d.querySelectorAll(".dlg-msg").length, 1, "typed line not appended without a key");
    for (var i = 0; i < 4; i++) d.querySelector('[data-dlg-option="0"]').click();
    assert.ok(d.querySelector(".dlg-end"), "offline branch still finishes");
    d.querySelector("[data-dlg-continue]").click();
    err = d.querySelector(".dlg-error");
    assert.ok(err && /Gemini 키/.test(err.textContent), "AI-continue without key asks for key");
    assert.strictEqual(calls.length, 0);
    ctx.dom.window.close();
  });
});

test("dialogue AI: free topic, today's article and chunk starters send the topic to Gemini", function () {
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaKEY", english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function (call, i) { return gemReply("Starter reply " + (i + 1)); });
  go(ctx, "#/dialogue");
  var topic = d.getElementById("dlgTopic");
  topic.value = "미국 친구와 주말 브런치 약속";
  topic.dispatchEvent(new w.Event("input", { bubbles: true }));
  d.querySelector("[data-dlg-start-topic]").click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash));
    return w.Dialogue._lastPromise();
  }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    assert.ok(calls[0].prompt.indexOf("미국 친구와 주말 브런치 약속") !== -1);
    assert.ok(calls[0].prompt.indexOf("ACTION: start") !== -1);
    assert.ok(d.getElementById("app").textContent.indexOf("Starter reply 1") !== -1);
    assert.ok(/Emily \(colleague\)/.test(d.getElementById("app").textContent), "partner name from AI");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var s = st.sessions[w.location.hash.split("/")[2]];
    assert.strictEqual(s.kind, "custom");
    assert.strictEqual(s.title, "미국 친구와 주말 브런치 약속");
    go(ctx, "#/dialogue");
    d.querySelector('[data-dlg-starter="article"]').click();
    return tick(30);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    var latestArt = w.ARTICLES.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    assert.strictEqual(calls.length, 2);
    assert.ok(calls[1].prompt.indexOf(latestArt.title) !== -1, "prompt carries today's article title");
    assert.ok(calls[1].prompt.indexOf("ACTION: start") !== -1);
    go(ctx, "#/dialogue");
    d.querySelector('[data-dlg-starter="chunks"]').click();
    return tick(30);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 3);
    assert.ok(calls[2].prompt.indexOf("표현 덩어리") !== -1);
    var phrases = [];
    w.CHUNKS.forEach(function (t) { (t.items || []).forEach(function (it) { if (it.chunk) phrases.push(it.chunk); }); });
    assert.ok(phrases.some(function (p) { return calls[2].prompt.indexOf(p) !== -1; }), "prompt includes real chunk phrase(s)");
    ctx.dom.window.close();
  });
});

test("dialogue: finished offline branch can continue with AI using the same history", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function () { return gemReply("Continuing with AI — tell me about tomorrow!"); });
  go(ctx, "#/dialogue");
  var tr = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "여행 & 바"; })[0];
  d.querySelector("[data-dlg-scenario='" + tr.id + "']").click();
  return tick(30).then(function () {
    for (var i = 0; i < 4; i++) d.querySelector('[data-dlg-option="1"]').click();
    assert.ok(d.querySelector(".dlg-end"));
    d.querySelector("[data-dlg-ai-toggle]").click();
    var k = d.getElementById("dlgKey");
    k.value = "AIzaKEY";
    k.dispatchEvent(new w.Event("input", { bubbles: true }));
    d.querySelector("[data-dlg-continue]").click();
    assert.ok(d.querySelector(".dlg-typing"), "typing indicator while AI continues");
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    assert.ok(calls[0].prompt.indexOf("ACTION: continue") !== -1);
    assert.ok(calls[0].prompt.indexOf(tr.opening.en) !== -1, "offline opening included in AI history");
    assert.ok(calls[0].prompt.indexOf(tr.turns[3].options[1].en) !== -1, "offline last chosen line included");
    assert.ok(calls[0].prompt.indexOf(tr.replies[0].native.en) !== -1, "offline branch reply included");
    assert.ok(d.getElementById("app").textContent.indexOf("Continuing with AI") !== -1);
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    assert.ok(!d.querySelector(".dlg-end"), "end card gone after AI continues");
    ctx.dom.window.close();
  });
});

test("dialogue: 데이트 · 연인 일상 pack is on the hub and plays offline with tone branching to a 4-turn ending", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  var date = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.id === "date"; })[0];
  assert.ok(date, "date scenario exists");
  assert.strictEqual(date.title, "데이트 · 연인 일상");
  assert.strictEqual(date.partner, "Emma (My Girlfriend)");
  assert.strictEqual(date.partnerShort, "Emma");
  assert.strictEqual(date.turns.length, 4);
  var card = d.querySelector('.dlg-scn[data-dlg-scn="date"]');
  assert.ok(card, "hub card for the dating pack");
  assert.ok(card.textContent.indexOf("데이트 · 연인 일상") !== -1, card.textContent);
  assert.ok(card.textContent.indexOf("Emma (My Girlfriend)") !== -1, card.textContent);
  assert.ok(card.textContent.indexOf("4턴") !== -1, card.textContent);
  d.querySelector('[data-dlg-scenario="date"]').click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), w.location.hash);
    assert.ok(d.getElementById("app").textContent.indexOf(date.opening.en) !== -1, "opening shown");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    /* turn 1 casual */
    d.querySelector('[data-dlg-option="0"]').click();
    var text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(date.replies[0].casual.en) !== -1, "casual reply on turn 1");
    assert.ok(text.indexOf(date.replies[0].native.en) === -1, "native branch not shown");
    /* turn 2 native */
    d.querySelector('[data-dlg-option="1"]').click();
    text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(date.replies[1].native.en) !== -1, "native reply on turn 2");
    assert.ok(text.indexOf(date.replies[1].formal.en) === -1, "formal branch not shown");
    /* turn 3 formal */
    d.querySelector('[data-dlg-option="2"]').click();
    text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(date.replies[2].formal.en) !== -1, "formal reply on turn 3");
    /* turn 4 casual → ending */
    d.querySelector('[data-dlg-option="0"]').click();
    text = d.getElementById("app").textContent;
    assert.ok(text.indexOf(date.replies[3].casual.en) !== -1, "closing reply on turn 4");
    assert.ok(d.querySelector(".dlg-end"), "end card after 4 turns");
    assert.ok(text.indexOf("이 시나리오의 4턴을 마쳤어요") !== -1, "end card counts 4 turns");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var sess = st.sessions[w.location.hash.split("/")[2]];
    assert.strictEqual(sess.scenarioId, "date");
    assert.strictEqual(sess.partnerName, "Emma");
    assert.strictEqual(sess.ended, true);
    assert.strictEqual(sess.messages.filter(function (m) { return m.role === "user"; }).length, 4);
    assert.strictEqual(sess.messages.filter(function (m) { return m.role === "partner"; }).length, 5);
    assert.strictEqual(sess.messages[sess.messages.length - 1].en, date.replies[3].casual.en, "last partner line is the casual closing reply");
    assert.strictEqual(w.localStorage.getItem("englishStudy.progress.v1"), null, "existing progress key untouched");
    ctx.dom.window.close();
  });
});

test("dialogue: session list, persistence across reload, and delete", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  var re = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + re.id + "']").click();
  return tick(30).then(function () {
    var sid = w.location.hash.split("/")[2];
    d.querySelector('[data-dlg-option="2"]').click();
    assert.ok(d.getElementById("app").textContent.indexOf(re.replies[0].formal.en) !== -1, "formal branch reply");
    d.querySelector(".dlg-opt [data-dlg-save]").click();
    var raw = w.localStorage.getItem("english_study_dialogue_v1");
    assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), null, "no key stored when not entered");
    ctx.dom.window.close();
    var ctx2 = loadApp({ ls: { english_study_dialogue_v1: raw } });
    var d2 = ctx2.document, w2 = ctx2.window;
    go(ctx2, "#/dialogue/" + sid);
    assert.ok(d2.getElementById("app").textContent.indexOf(re.replies[0].formal.en) !== -1, "messages persisted");
    assert.ok(d2.getElementById("app").textContent.indexOf(re.opening.en) !== -1, "opening persisted");
    go(ctx2, "#/dialogue");
    assert.strictEqual(d2.querySelectorAll(".dlg-sess-item").length, 1);
    assert.ok(d2.querySelector('.dlg-scn a[href="#/dialogue/' + sid + '"]'), "이어하기 link on scenario card");
    assert.strictEqual(d2.querySelectorAll(".dlg-saved").length, 1, "saved expression persisted on hub");
    assert.ok(d2.querySelector(".dlg-saved .dlg-saved-en").textContent.indexOf(re.turns[1].options[0].en) !== -1);
    d2.querySelector('[data-dlg-del="' + sid + '"]').click();
    assert.strictEqual(d2.querySelectorAll(".dlg-sess-item").length, 0, "session deleted");
    assert.strictEqual(JSON.parse(w2.localStorage.getItem("english_study_dialogue_v1")).sessions[sid], undefined);
    assert.strictEqual(d2.querySelectorAll(".dlg-saved").length, 1, "saved expressions are kept after deleting a session");
    ctx2.dom.window.close();
  });
});

test("dialogue AI: 연결 테스트 button pings Gemini and reports success/failure", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function (call, i) {
    if (i === 1) return { status: 400, text: JSON.stringify({ error: { message: "API key not valid. Please pass a valid API key." } }) };
    return { ok: true, status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }) };
  });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  var k = d.getElementById("dlgKey");
  k.value = "AIzaPINGKEY";
  k.dispatchEvent(new w.Event("input", { bubbles: true }));
  d.querySelector("[data-dlg-test]").click();
  return tick(5).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    assert.ok(calls[0].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[0].url);
    var res = d.querySelector(".dlg-test");
    assert.ok(res && res.classList.contains("ok") && /연결 성공/.test(res.textContent), res && res.textContent);
    assert.ok(/Gemini 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent));
    var k2 = d.getElementById("dlgKey");
    k2.value = "AIzaBADKEY";
    k2.dispatchEvent(new w.Event("input", { bubbles: true }));
    d.querySelector("[data-dlg-test]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 2);
    var res2 = d.querySelector(".dlg-test");
    assert.ok(res2 && res2.classList.contains("no") && /API 키가 올바르지 않아요/.test(res2.textContent), res2 && res2.textContent);
    d.querySelector("[data-dlg-key-clear]").click();
    d.querySelector("[data-dlg-test]").click();
    var res3 = d.querySelector(".dlg-test");
    assert.ok(/먼저 Gemini API 키를 입력/.test(res3.textContent), res3.textContent);
    assert.strictEqual(calls.length, 2);
    ctx.dom.window.close();
  });
});

test("dialogue AI settings regression: stale key error banner clears on key save; empty field tests with the stored key", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function () {
    return { ok: true, status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }) };
  });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  /* ① 빈 칸으로 연결 테스트 → 오류 배너 표시, 네트워크 호출 없음 */
  assert.strictEqual(d.getElementById("dlgKey").value, "");
  d.querySelector("[data-dlg-test]").click();
  var res = d.querySelector(".dlg-test");
  assert.ok(res && res.classList.contains("no") && /먼저 Gemini API 키를 입력해 주세요\./.test(res.textContent), res && res.textContent);
  assert.ok(/미연결 · 기본 분기 모드/.test(d.querySelector(".dlg-ai-bar").textContent));
  assert.strictEqual(calls.length, 0, "no fetch without a key");
  /* ② 키 입력 → 즉시 저장(공백 제거) + 오류 배너 즉시 사라짐 + Gemini 연결됨 배지 (전체 재렌더 없이 제자리 갱신) */
  var k = d.getElementById("dlgKey");
  k.value = "  AIzaNEW-KEY-123\n";
  k.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), "AIzaNEW-KEY-123", "trimmed key stored in localStorage");
  assert.strictEqual(d.querySelector(".dlg-test"), null, "error banner gone immediately after key input");
  assert.strictEqual(d.getElementById("dlgKey"), k, "input element kept (focus/caret not lost while typing)");
  assert.ok(/Gemini 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent), "badge flips to connected");
  assert.ok(d.querySelector(".dlg-ai").classList.contains("connected"), "card connected style");
  assert.ok(/저장된 키 사용 중/.test(d.getElementById("dlgKey").getAttribute("placeholder")));
  assert.strictEqual(w.Dialogue._state().ui.testResult, null);
  /* blur(change) 커밋도 배너를 되살리지 않는다 */
  k.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.strictEqual(d.querySelector(".dlg-test"), null, "change commit keeps the banner cleared");
  assert.strictEqual(d.getElementById("dlgKey"), k, "change commit does not re-render (mobile tap on 연결 테스트 not swallowed)");
  /* ③ 저장된 키만 있고 입력칸이 빈 상태에서 연결 테스트 → 저장된 키로 ping, '먼저 … 입력' 미노출 */
  go(ctx, "#/dialogue");
  var empty = d.getElementById("dlgKey");
  assert.ok(empty, "AI settings stays open");
  assert.strictEqual(empty.value, "", "field renders empty once the key is stored");
  assert.ok(/저장된 키 사용 중/.test(empty.getAttribute("placeholder")));
  d.querySelector("[data-dlg-test]").click();
  return tick(5).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1, "ping sent with the stored key");
    assert.ok(calls[0].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[0].url);
    assert.strictEqual(calls[0].headers["x-goog-api-key"], "AIzaNEW-KEY-123");
    var okRes = d.querySelector(".dlg-test");
    assert.ok(okRes && okRes.classList.contains("ok") && /연결 성공/.test(okRes.textContent), okRes && okRes.textContent);
    assert.ok(d.getElementById("app").textContent.indexOf("먼저 Gemini API 키를 입력") === -1, "no '먼저 … 입력' banner");
    /* 모델을 바꾸면 지난 테스트 결과 배너는 지워진다 */
    var sel = d.getElementById("dlgModel");
    sel.value = "gemini-3.6-flash";
    sel.dispatchEvent(new w.Event("change", { bubbles: true }));
    assert.strictEqual(d.querySelector(".dlg-test"), null, "model change clears the old test result");
    assert.strictEqual(w.Dialogue._state().ui.testResult, null);
    /* 연결 테스트를 누를 때 이미 입력칸에 있는 새 키도 먼저 저장한 뒤 그 키로 테스트 */
    var k3 = d.getElementById("dlgKey");
    k3.value = "AIzaUNSAVED-777";
    d.querySelector("[data-dlg-test]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[1].headers["x-goog-api-key"], "AIzaUNSAVED-777");
    assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), "AIzaUNSAVED-777", "key typed into the field is saved before testing");
    assert.ok(/Gemini 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent));
    ctx.dom.window.close();
  });
});

test("dialogue AI settings: stored key with stray whitespace is cleaned on read; localStorage write failure keeps the key in memory", function () {
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: " AIzaPADDED-KEY \n", english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function () {
    return { ok: true, status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }) };
  });
  go(ctx, "#/dialogue");
  assert.ok(/Gemini 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent), "padded stored key still counts as connected");
  assert.strictEqual(w.Dialogue._state().getKey(), "AIzaPADDED-KEY", "whitespace stripped on read");
  d.querySelector("[data-dlg-ai-toggle]").click();
  d.querySelector("[data-dlg-test]").click();
  return tick(5).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].headers["x-goog-api-key"], "AIzaPADDED-KEY");
    ctx.dom.window.close();
    /* localStorage 쓰기가 막힌 환경(프라이빗 모드·용량 초과)에서도 방금 넣은 키로 테스트가 된다 */
    var ctx2 = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
    var d2 = ctx2.document, w2 = ctx2.window;
    var calls2 = mockGemini(ctx2, function () {
      return { ok: true, status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }) };
    });
    var origSet = w2.Storage.prototype.setItem;
    w2.Storage.prototype.setItem = function () { throw new Error("QuotaExceededError"); };
    go(ctx2, "#/dialogue");
    d2.querySelector("[data-dlg-ai-toggle]").click();
    var k = d2.getElementById("dlgKey");
    k.value = "AIzaMEM-KEY-55";
    k.dispatchEvent(new w2.Event("input", { bubbles: true }));
    assert.ok(/Gemini 연결됨 · 무한 대화/.test(d2.querySelector(".dlg-ai-bar").textContent), "memory fallback keeps connected state");
    d2.querySelector("[data-dlg-test]").click();
    return tick(5).then(function () { return w2.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
      w2.Storage.prototype.setItem = origSet;
      assert.strictEqual(calls2.length, 1, "ping still sent when localStorage write fails");
      assert.strictEqual(calls2[0].headers["x-goog-api-key"], "AIzaMEM-KEY-55");
      var res = d2.querySelector(".dlg-test");
      assert.ok(res && res.classList.contains("ok") && !/먼저 Gemini API 키를 입력/.test(res.textContent), res && res.textContent);
      ctx2.dom.window.close();
    });
  });
});

test("dialogue AI: retired model list — picker prefers the newest stable Flash and skips non-chat or failed models", function () {
  var ctx = loadApp();
  var w = ctx.window;
  var pick = w.Dialogue._pickModel;
  assert.strictEqual(typeof pick, "function");
  var models = [
    { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash-tts", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash-image", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash-lite-tts", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] },
    { name: "models/gemini-3.6-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.5-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3-flash-preview", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-flash-latest", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-omni-1.2-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-embedding-001", supportedGenerationMethods: ["embedContent"] },
    { name: "models/gemma-4-27b", supportedGenerationMethods: ["generateContent"] }
  ];
  assert.strictEqual(pick({ models: models }, "gemini-2.5-flash"), "gemini-3.8-flash", "newest stable Flash wins");
  assert.strictEqual(pick({ models: models }, "gemini-3.8-flash"), "gemini-3.6-flash", "the model that just 404'd is skipped");
  assert.strictEqual(pick({ models: [{ name: "models/gemini-flash-latest", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-3.5-flash-lite", supportedGenerationMethods: ["generateContent"] }] }, "gemini-2.5-flash"), "gemini-flash-latest", "alias ahead of lite");
  assert.strictEqual(pick({ models: [{ name: "models/gemini-3-flash-preview", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-3.1-flash-tts-preview", supportedGenerationMethods: ["generateContent"] }] }, "gemini-2.5-flash"), "gemini-3-flash-preview", "preview only as a last resort");
  assert.strictEqual(pick({ models: [{ name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] }, { name: "models/gemini-3.8-flash-tts", supportedGenerationMethods: ["generateContent"] }] }, "gemini-2.5-flash"), null, "no usable Flash model → null");
  assert.strictEqual(pick({}, "gemini-2.5-flash"), null);
  ctx.dom.window.close();
});

test("dialogue AI: model 404 → GET /v1beta/models with the key → auto-retry once with an available Flash model → saved for the next turn", function () {
  var store = { v: 1, mode: "gemini", model: "gemini-3.1-flash", sessions: {}, order: [], saved: [] };
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaDEADMODELKEY", english_study_dialogue_v1: JSON.stringify(store) } });
  var d = ctx.document, w = ctx.window;
  var listJson = JSON.stringify({ models: [
    { name: "models/gemini-3.1-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash-tts", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] },
    { name: "models/gemini-3-flash-preview", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.5-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.6-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] }
  ] });
  var calls = mockGemini(ctx, function (call, i) {
    if (!call.body || !call.body.contents) return { status: 200, text: listJson };
    if (call.url.indexOf("gemini-3.1-flash:generateContent") !== -1) {
      return { status: 404, text: JSON.stringify({ error: { code: 404, status: "NOT_FOUND", message: "This model models/gemini-3.1-flash is no longer available. Please update your code." } }) };
    }
    return gemReply("Recovered reply " + (i + 1));
  });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  assert.strictEqual(d.getElementById("dlgModel").value, "gemini-3.1-flash", "stored model kept in the dropdown");
  var golf = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(10);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 3, "404 → model list → retry");
    assert.ok(calls[0].url.indexOf("gemini-3.1-flash:generateContent") !== -1, calls[0].url);
    assert.strictEqual(calls[1].opts.method, "GET");
    assert.ok(/\/v1beta\/models\?/.test(calls[1].url) && /key=AIzaDEADMODELKEY/.test(calls[1].url), calls[1].url);
    assert.strictEqual(calls[1].headers["x-goog-api-key"], undefined, "key passed in the query only");
    assert.ok(calls[2].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[2].url);
    assert.strictEqual(calls[2].headers["x-goog-api-key"], "AIzaDEADMODELKEY");
    assert.strictEqual(calls[2].body.generationConfig.thinkingConfig.thinkingLevel, "LOW");
    assert.ok(d.getElementById("app").textContent.indexOf("Recovered reply") !== -1, "reply shown after the auto retry");
    assert.ok(!d.querySelector(".dlg-error"), "no error card left behind");
    assert.strictEqual(w.Dialogue._state().store.model, "gemini-3.8-flash", "switched model saved in memory");
    var saved = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    assert.strictEqual(saved.model, "gemini-3.8-flash", "switched model persisted");
    /* 다음 턴은 목록 조회 없이 곧바로 전환된 모델로 */
    d.querySelector('[data-dlg-option="1"]').click();
    return tick(10);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 4, "next turn goes straight to the new model");
    assert.ok(calls[3].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[3].url);
    assert.ok(d.getElementById("app").textContent.indexOf("Recovered reply") !== -1);
    assert.strictEqual(JSON.parse(w.localStorage.getItem("english_study_dialogue_v1")).model, "gemini-3.8-flash");
    ctx.dom.window.close();
  });
});

test("dialogue AI: 503 → instant fallback through the predefined order without a model list call → model saved and switch notice shown", function () {
  var store = { v: 1, mode: "gemini", model: "gemini-3.8-flash", sessions: {}, order: [], saved: [] };
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIza503KEY", english_study_dialogue_v1: JSON.stringify(store) } });
  var d = ctx.document, w = ctx.window;
  var overloaded = JSON.stringify({ error: { code: 503, status: "UNAVAILABLE", message: "The model is overloaded. Please try again later." } });
  var calls = mockGemini(ctx, function (call, i) {
    if (call.url.indexOf("gemini-3.8-flash:generateContent") !== -1) return { status: 503, text: overloaded };
    if (call.url.indexOf("gemini-3.6-flash:generateContent") !== -1) return { status: 503, text: overloaded };
    return gemReply("Fallback reply " + (i + 1));
  });
  go(ctx, "#/dialogue");
  var golf = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(10);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 3, "503 → 3.8-flash, 3.6-flash (both 503) → 3.5-flash-lite succeeds; no model-list GET");
    assert.ok(calls[0].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[0].url);
    assert.ok(calls[1].url.indexOf("gemini-3.6-flash:generateContent") !== -1, calls[1].url);
    assert.ok(calls[2].url.indexOf("gemini-3.5-flash-lite:generateContent") !== -1, calls[2].url);
    calls.forEach(function (c) { assert.strictEqual(c.opts.method, "POST", "no extra model-list lookup"); });
    assert.ok(d.getElementById("app").textContent.indexOf("Fallback reply") !== -1, "reply shown after the instant fallback");
    assert.ok(!d.querySelector(".dlg-error"), "no error card left behind");
    assert.strictEqual(w.Dialogue._state().store.model, "gemini-3.5-flash-lite", "fallback model saved in memory");
    assert.strictEqual(JSON.parse(w.localStorage.getItem("english_study_dialogue_v1")).model, "gemini-3.5-flash-lite", "fallback model persisted for the next turn");
    var notice = d.querySelector("[data-dlg-switch]");
    assert.ok(notice && /자동 전환/.test(notice.textContent) && /gemini-3\.8-flash/.test(notice.textContent) && /gemini-3\.5-flash-lite/.test(notice.textContent), notice && notice.textContent);
    var sw = w.Dialogue._lastSwitch();
    assert.ok(sw && sw.from === "gemini-3.8-flash" && sw.to === "gemini-3.5-flash-lite" && sw.reason === "server", JSON.stringify(sw));
    /* 다음 턴은 대체 모델을 곧바로 호출하고, 전환 안내는 지난 턴 안내라 사라진다 */
    d.querySelector('[data-dlg-option="1"]').click();
    return tick(10);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 4, "next turn goes straight to the fallback model");
    assert.ok(calls[3].url.indexOf("gemini-3.5-flash-lite:generateContent") !== -1, calls[3].url);
    assert.ok(!d.querySelector("[data-dlg-switch]"), "notice cleared on the next turn");
    ctx.dom.window.close();
  });
});

test("dialogue AI settings: 연결 테스트 → model 404 → lists models, switches, reports the actual model and keeps it in the dropdown", function () {
  var store = { v: 1, mode: "gemini", model: "gemini-3.1-flash", sessions: {}, order: [], saved: [] };
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaPING404", english_study_dialogue_v1: JSON.stringify(store) } });
  var d = ctx.document, w = ctx.window;
  var listJson = JSON.stringify({ models: [
    { name: "models/gemini-3.1-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.5-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-3.8-flash", supportedGenerationMethods: ["generateContent"] }
  ] });
  var calls = mockGemini(ctx, function (call) {
    if (!call.body || !call.body.contents) return { status: 200, text: listJson };
    if (call.url.indexOf("gemini-3.1-flash:generateContent") !== -1) {
      return { status: 404, text: JSON.stringify({ error: { code: 404, status: "NOT_FOUND", message: "models/gemini-3.1-flash is not found" } }) };
    }
    return { status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }) };
  });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  d.querySelector("[data-dlg-test]").click();
  return tick(10).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 3);
    assert.strictEqual(calls[1].opts.method, "GET");
    assert.ok(calls[2].url.indexOf("gemini-3.8-flash:generateContent") !== -1, calls[2].url);
    var res = d.querySelector(".dlg-test");
    assert.ok(res && res.classList.contains("ok"), res && res.textContent);
    assert.ok(/연결 성공! gemini-3\.8-flash 모델로 대화할 수 있어요/.test(res.textContent), res.textContent);
    assert.ok(/자동 전환/.test(res.textContent), res.textContent);
    assert.strictEqual(d.getElementById("dlgModel").value, "gemini-3.8-flash", "dropdown shows the verified model");
    assert.strictEqual(JSON.parse(w.localStorage.getItem("english_study_dialogue_v1")).model, "gemini-3.8-flash");
    ctx.dom.window.close();
  });
});

test("dialogue AI: model 404 with no usable Flash model in the list surfaces a clear message and no retry loop", function () {
  var store = { v: 1, mode: "gemini", model: "gemini-3.1-flash", sessions: {}, order: [], saved: [] };
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaNOTHINGLEFT", english_study_dialogue_v1: JSON.stringify(store) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function (call) {
    if (!call.body || !call.body.contents) return { status: 200, text: JSON.stringify({ models: [{ name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] }] }) };
    return { status: 404, text: JSON.stringify({ error: { code: 404, message: "models/gemini-3.1-flash is not found" } }) };
  });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  d.querySelector("[data-dlg-test]").click();
  return tick(10).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(calls.length, 2, "one list call, no blind retry loop");
    var res = d.querySelector(".dlg-test");
    assert.ok(res && res.classList.contains("no") && /다른 Gemini Flash 모델도 찾지 못했어요/.test(res.textContent), res && res.textContent);
    assert.strictEqual(JSON.parse(w.localStorage.getItem("english_study_dialogue_v1")).model, "gemini-3.1-flash", "model left untouched");
    ctx.dom.window.close();
  });
});

test("dialogue AI settings: a browser that still has the retired gemini-2.5-flash saved starts on the current default model", function () {
  var store = { v: 1, mode: "gemini", model: "gemini-2.5-flash", sessions: {}, order: [], saved: [] };
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify(store) } });
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  assert.strictEqual(d.getElementById("dlgModel").value, "gemini-3.8-flash");
  assert.ok(/gemini-3\.8-flash \(권장\)/.test(d.getElementById("dlgModel").textContent));
  assert.ok(!/gemini-2\.[05]-flash/.test(d.getElementById("dlgModel").textContent), "retired models are not offered");
  w.Dialogue.onChange({ target: { id: "dlgModel", value: "gemini-2.5-flash" } });
  assert.strictEqual(w.Dialogue._state().store.model, "gemini-3.8-flash", "unknown/retired model choice falls back to default");
  ctx.dom.window.close();
});

test("dialogue scenes: every scenario ships a lightweight illustration on disk, on its hub card and in the chat header banner", function () {
  var vm = require("vm");
  var dataCtx = { window: {}, console: console };
  dataCtx.window = dataCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/dialogue.js"), "utf8"), dataCtx, { filename: "dialogue.js" });
  var scns = dataCtx.DIALOGUE_SCENARIOS;
  assert.strictEqual(scns.length, 4, "4 scenarios");
  scns.forEach(function (sc) {
    assert.ok(typeof sc.image === "string" && /^assets\/scenes\/[a-z0-9_-]+\.jpg$/.test(sc.image), sc.id + " image path: " + sc.image);
    assert.ok(sc.image.indexOf(sc.id) !== -1, sc.id + " image matches its scenario id: " + sc.image);
    var file = path.join(ROOT, sc.image);
    assert.ok(fs.existsSync(file), sc.id + " illustration exists on disk: " + sc.image);
    var buf = fs.readFileSync(file);
    assert.ok(buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF, sc.id + " illustration is a JPEG");
    assert.ok(buf.length > 20 * 1024 && buf.length < 200 * 1024, sc.id + " illustration stays lightweight (20-200KB): " + buf.length);
  });
  var css = fs.readFileSync(path.join(ROOT, "css/style.css"), "utf8");
  assert.ok(/\.dlg-scn-thumb\{[^}]*aspect-ratio:16\/9/.test(css), "hub card image is a 16:9 banner");
  assert.ok(/\.dlg-scn-thumb img\{[^}]*object-fit:cover/.test(css), "hub card image covers its frame");
  assert.ok(/\.dlg-banner\{[^}]*min-height:130px/.test(css), "chat header banner is a compact strip");
  assert.ok(/\.dlg-banner-img\{[^}]*object-fit:cover/.test(css), "chat banner image covers its frame");

  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  assert.strictEqual(d.querySelectorAll(".dlg-scn-card").length, 4, "four hub scenario cards");
  scns.forEach(function (sc) {
    var card = d.querySelector('.dlg-scn-card[data-dlg-scn="' + sc.id + '"]');
    assert.ok(card, "hub card for " + sc.id);
    var img = card.querySelector(".dlg-scn-thumb img");
    assert.ok(img, "hub card illustration for " + sc.id);
    assert.strictEqual(img.getAttribute("src"), sc.image, "hub card img src for " + sc.id);
    assert.ok(/상황 일러스트$/.test(img.getAttribute("alt") || ""), "hub card img alt for " + sc.id);
    assert.strictEqual(img.getAttribute("width"), "960", "hub card img width hint");
    assert.strictEqual(img.getAttribute("height"), "540", "hub card img height hint");
    assert.ok(card.querySelector(".dlg-scn-thumb .dlg-scn-emoji"), sc.id + " emoji badge over the banner");
    assert.ok(card.querySelector(".dlg-scn-thumb .dlg-scn-tag"), sc.id + " tag pill over the banner");
    assert.ok(card.querySelector(".dlg-scn-body .t"), sc.id + " title in card body");
  });
  /* the image itself is clickable (inside the card) and starts that scenario */
  d.querySelector('.dlg-scn-card[data-dlg-scn="golf"] .dlg-scn-thumb img').click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), w.location.hash);
    var banner = d.querySelector(".dlg-banner[data-dlg-banner]");
    assert.ok(banner, "chat header banner rendered for the scenario room");
    var bimg = banner.querySelector("img.dlg-banner-img");
    assert.ok(bimg && bimg.getAttribute("src") === "assets/scenes/golf.jpg", "chat banner shows the golf illustration");
    assert.ok(banner.querySelector(".dlg-banner-shade"), "banner gradient overlay");
    assert.ok(banner.querySelector(".dlg-title").textContent.indexOf("골프 라운딩") !== -1, "scenario title sits on the banner");
    assert.ok(banner.textContent.indexOf("상대: Chris") !== -1, banner.textContent);
    assert.ok(d.querySelector(".dlg-head-banner .dlg-head-actions [data-dlg-toggle-ko]"), "header actions stay below the banner");
    assert.ok(d.querySelector(".dlg-head-banner [data-dlg-del]"), "delete action stays below the banner");
    assert.ok(!d.querySelector(".dlg-head .dlg-title"), "plain header title is replaced by the banner");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3, "reply options still shown under the banner");
    assert.ok(d.getElementById("app").textContent.indexOf(w.DIALOGUE_SCENARIOS[1].opening.en) !== -1, "opening line still shown");
    /* a custom (free-topic) room keeps the plain header and has no banner */
    var raw = w.localStorage.getItem("english_study_dialogue_v1");
    var st = JSON.parse(raw);
    var sid = w.location.hash.split("/")[2];
    st.sessions[sid].scenarioId = null;
    st.sessions[sid].kind = "custom";
    ctx.dom.window.close();
    var ctx2 = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify(st) } });
    go(ctx2, "#/dialogue/" + sid);
    assert.ok(!ctx2.document.querySelector(".dlg-banner"), "custom room has no scene banner");
    assert.ok(ctx2.document.querySelector(".dlg-head .dlg-title"), "custom room keeps the plain header title");
    assert.ok(ctx2.document.querySelector(".dlg-head-actions [data-dlg-toggle-ko]"), "custom room keeps header actions");
    ctx2.dom.window.close();
  });
});

test("dialogue AI settings: opening the panel scrolls it into view, needsKey error shows one AI button, short free-input placeholder", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var scrolled = [];
  w.HTMLElement.prototype.scrollIntoView = function () { scrolled.push(this); };
  go(ctx, "#/dialogue");
  var toggle = d.querySelector("[data-dlg-ai-toggle]");
  toggle.click();
  assert.ok(d.querySelector(".dlg-ai-body") && d.getElementById("dlgMode"), "AI settings panel opens on toggle");
  return tick(15).then(function () {
    var last = scrolled[scrolled.length - 1];
    assert.ok(last && last.classList.contains("dlg-ai"), "panel scrolled into view on open");
    var before = scrolled.length;
    d.querySelector("[data-dlg-ai-toggle]").click();
    return tick(15).then(function () {
      assert.ok(!d.querySelector(".dlg-ai-body"), "panel closes on second toggle");
      assert.strictEqual(scrolled.length, before, "closing does not scroll");
      var re = w.DIALOGUE_SCENARIOS[0];
      d.querySelector("[data-dlg-scenario='" + re.id + "']").click();
      return tick(30);
    }).then(function () {
      var free = d.getElementById("dlgFree");
      assert.strictEqual(free.getAttribute("placeholder"), "내 말로 답하기...", "short placeholder");
      free.value = "Hello there";
      free.dispatchEvent(new w.Event("input", { bubbles: true }));
      free.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      var err = d.querySelector(".dlg-error");
      assert.ok(err, "needsKey error card shown");
      assert.strictEqual(err.querySelectorAll("[data-dlg-ai-open]").length, 1, "single primary AI settings button");
      assert.strictEqual(err.querySelectorAll("[data-dlg-ai-toggle]").length, 0, "no duplicate AI settings button for needsKey");
      var count = scrolled.length;
      err.querySelector("[data-dlg-ai-open]").click();
      assert.ok(d.querySelector(".dlg-ai-body") && d.getElementById("dlgMode"), "AI settings opens from the error card");
      return tick(15).then(function () {
        var el = scrolled[scrolled.length - 1];
        assert.ok(scrolled.length > count && el && el.classList.contains("dlg-ai"), "error-card button scrolls panel into view");
        ctx.dom.window.close();
      });
    });
  });
});

/* ---------------- 말다리 서버 기본 연결 (키 불필요) ---------------- */
test("dialogue maldari server (default): no key needed; scenario pick → POST /api/english-chat → reply + 3 options and the conversation never ends", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, topicRotation: { golf: { last: null, queue: ["classic"] } } }) } });
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function (call, i) { return { reply: gemReply("Server AI reply number " + (i + 1) + ".") }; });
  go(ctx, "#/dialogue");
  assert.ok(/🔗 말다리 서버 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent), "server connected badge");
  assert.ok(srv.st.health >= 1, "warm-up health ping sent when the page opens");
  assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), null, "no key stored or needed");
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), w.location.hash);
    assert.strictEqual(srv.calls.length, 0, "opening a scenario does not call the server");
    d.querySelector('[data-dlg-option="0"]').click();
    assert.ok(d.querySelector(".dlg-typing"), "typing indicator while waiting");
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 1);
    var c = srv.calls[0];
    assert.strictEqual(c.url, "https://maldari.onrender.com/api/english-chat");
    assert.strictEqual(c.opts.method, "POST");
    assert.strictEqual(c.headers["Content-Type"], "application/json");
    assert.strictEqual(c.body.maxTokens, 2048);
    assert.ok(c.prompt.indexOf(golf.turns[0].options[0].en) !== -1, "prompt carries the chosen line");
    assert.ok(c.prompt.indexOf("ACTION: choose") !== -1);
    assert.ok(c.prompt.indexOf(golf.opening.en) !== -1, "prompt carries the opening line");
    assert.ok(d.getElementById("app").textContent.indexOf("Server AI reply number 1.") !== -1, "server reply rendered");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3, "fresh options from the server");
    assert.ok(d.getElementById("app").textContent.indexOf("AI casual option") !== -1);
    assert.ok(!d.querySelector(".dlg-typing"), "typing indicator cleared");
    /* 4개 턴을 넘겨도 끝나지 않는 무한 대화 — 매 선택이 서버로 */
    var chain = Promise.resolve();
    for (var k = 0; k < 4; k++) {
      chain = chain.then(function () { d.querySelector('[data-dlg-option="1"]').click(); return tick(5); })
        .then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); });
    }
    return chain;
  }).then(function () {
    assert.strictEqual(srv.calls.length, 5, "every pick goes to the server");
    assert.ok(!d.querySelector(".dlg-end"), "no end card — infinite AI conversation");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    assert.ok(d.getElementById("app").textContent.indexOf("Server AI reply number 5.") !== -1);
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var sess = st.sessions[w.location.hash.split("/")[2]];
    assert.strictEqual(sess.aiUsed, true);
    assert.strictEqual(sess.ended, false);
    assert.strictEqual(st.mode, "server", "server mode is the stored default");
    ctx.dom.window.close();
  });
});

test("dialogue maldari server: free text (내 말로 답하기) with correction and free-topic start work with no key", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function (call, i) {
    if (i === 1) return { reply: gemReply("Nice try — here is a cleaner version.", { correction: { rewrite: "I'm going to the beach tomorrow.", note: "be 동사 뒤에는 going을 써요." } }) };
    return { reply: gemReply("Great topic — let's talk about brunch.") };
  });
  go(ctx, "#/dialogue");
  var topic = d.getElementById("dlgTopic");
  topic.value = "미국 친구와 주말 브런치 약속";
  topic.dispatchEvent(new w.Event("input", { bubbles: true }));
  d.querySelector("[data-dlg-start-topic]").click();
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), "custom session opened without a key");
    return w.Dialogue._lastPromise();
  }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 1);
    assert.ok(srv.calls[0].prompt.indexOf("미국 친구와 주말 브런치 약속") !== -1);
    assert.ok(srv.calls[0].prompt.indexOf("ACTION: start") !== -1);
    assert.ok(d.getElementById("app").textContent.indexOf("Great topic") !== -1);
    assert.ok(/Emily \(colleague\)/.test(d.getElementById("app").textContent), "partner name from the server reply");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    assert.strictEqual(st.sessions[w.location.hash.split("/")[2]].kind, "custom");
    var free = d.getElementById("dlgFree");
    free.value = "I am go to beach tomorrow";
    free.dispatchEvent(new w.Event("input", { bubbles: true }));
    d.querySelector("[data-dlg-send]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 2);
    assert.ok(srv.calls[1].prompt.indexOf("ACTION: say") !== -1);
    assert.ok(srv.calls[1].prompt.indexOf("I am go to beach tomorrow") !== -1);
    var fix = d.querySelector(".dlg-fix");
    assert.ok(fix && fix.textContent.indexOf("I'm going to the beach tomorrow.") !== -1, fix && fix.textContent);
    assert.ok(fix.textContent.indexOf("be 동사") !== -1);
    assert.ok(d.getElementById("app").textContent.indexOf("Nice try") !== -1);
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    ctx.dom.window.close();
  });
});

test("dialogue maldari server: one automatic retry after a 502 hiccup; 429 is not retried and the retry button works", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var mode2 = "flaky";
  var pickedEn = "";
  var srv = mockMaldari(ctx, function (call, i) {
    if (mode2 === "flaky" && i === 0) return { status: 502, error: "AI 응답을 받지 못했어요. 잠시 후 다시 시도해 주세요.", code: "upstream" };
    if (mode2 === "limit") return { status: 429, error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." };
    return { reply: gemReply("Recovered from server hiccup.") };
  });
  go(ctx, "#/dialogue");
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(600); /* 재시도는 400ms 뒤 */
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 2, "502 → automatic retry once");
    assert.ok(d.getElementById("app").textContent.indexOf("Recovered from server hiccup.") !== -1);
    assert.ok(!d.querySelector(".dlg-error"));
    mode2 = "limit";
    pickedEn = d.querySelector('[data-dlg-option="1"] .dlg-opt-en').textContent;
    d.querySelector('[data-dlg-option="1"]').click();
    return tick(20);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(500); }).then(function () {
    assert.strictEqual(srv.calls.length, 3, "429 is not retried");
    var err = d.querySelector(".dlg-error");
    assert.ok(err && /요청이 너무 많아/.test(err.textContent), err && err.textContent);
    assert.ok(pickedEn && d.getElementById("app").textContent.indexOf(pickedEn) !== -1, "user line kept after error");
    assert.ok(d.querySelector("[data-dlg-retry]"), "retry button");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    assert.strictEqual(st.sessions[w.location.hash.split("/")[2]].lastAction, "choose", "lastAction kept for retry");
    mode2 = "ok";
    d.querySelector("[data-dlg-retry]").click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(!d.querySelector(".dlg-error"));
    assert.ok(d.getElementById("app").textContent.indexOf("Recovered from server hiccup.") !== -1);
    assert.strictEqual(srv.calls.length, 4);
    ctx.dom.window.close();
  });
});

test("dialogue maldari server offline fallback: network failure on a scenario pick continues with the branching reply; next turn resumes AI", function () {
  var ctx = loadApp({ ls: { english_study_dialogue_v1: JSON.stringify({ v: 1, topicRotation: { golf: { last: null, queue: ["classic"] } } }) } });
  var d = ctx.document, w = ctx.window;
  var down = true;
  var srv = mockMaldari(ctx, function () { return down ? { network: true } : { reply: gemReply("Back online — AI reply.") }; });
  go(ctx, "#/dialogue");
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () {
    d.querySelector('[data-dlg-option="1"]').click();
    return tick(10);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 2, "one retry before giving up");
    assert.ok(d.getElementById("app").textContent.indexOf(golf.replies[0].native.en) !== -1, "offline branch reply shown");
    assert.ok(d.querySelector("[data-dlg-offline]"), "offline fallback notice");
    assert.ok(!d.querySelector(".dlg-error"), "no error card when the offline branch took over");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var sess = st.sessions[w.location.hash.split("/")[2]];
    assert.strictEqual(sess.turn, 1);
    assert.strictEqual(sess.ended, false);
    assert.strictEqual(sess.offlineFallback, true);
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    down = false;
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.ok(d.getElementById("app").textContent.indexOf("Back online — AI reply.") !== -1, "AI resumes on the next pick");
    assert.ok(!d.querySelector("[data-dlg-offline]"), "notice cleared after the AI reply");
    assert.strictEqual(srv.calls.length, 3);
    ctx.dom.window.close();
  });
});

test("dialogue AI settings: server-mode connection test pings /api/english-chat/health and reports success; mode switch persists", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function () { return { reply: gemReply("no chat call expected") }; });
  go(ctx, "#/dialogue");
  d.querySelector("[data-dlg-ai-toggle]").click();
  d.querySelector("[data-dlg-test]").click();
  return tick(5).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 0, "no chat call for the connection test");
    var res = d.querySelector(".dlg-test");
    assert.ok(res && res.classList.contains("ok") && /연결 성공! 말다리 서버/.test(res.textContent), res && res.textContent);
    assert.ok(/Groq 우선/.test(res.textContent), res.textContent);
    assert.ok(/🔗 말다리 서버 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent));
    var sel = d.getElementById("dlgMode");
    sel.value = "gemini";
    sel.dispatchEvent(new w.Event("change", { bubbles: true }));
    assert.strictEqual(w.Dialogue._state().store.mode, "gemini");
    assert.ok(d.getElementById("dlgKey"), "key field visible in the advanced Gemini mode");
    assert.ok(/미연결 · 기본 분기 모드/.test(d.querySelector(".dlg-ai-bar").textContent), "no key → unconnected badge in Gemini mode");
    var sel2 = d.getElementById("dlgMode");
    sel2.value = "server";
    sel2.dispatchEvent(new w.Event("change", { bubbles: true }));
    assert.strictEqual(w.Dialogue._state().store.mode, "server");
    assert.strictEqual(d.getElementById("dlgKey"), null, "key field hidden again in server mode");
    assert.ok(/🔗 말다리 서버 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent));
    var saved = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    assert.strictEqual(saved.mode, "server");
    ctx.dom.window.close();
  });
});

test("dialogue: a browser that already has a Gemini key saved still defaults to the maldari server (no key needed)", function () {
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaOLDKEY" } });
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function () { return { reply: gemReply("Server default reply.") }; });
  go(ctx, "#/dialogue");
  assert.strictEqual(w.Dialogue._state().store.mode, "server", "a legacy saved key alone does not force Gemini mode");
  assert.ok(/🔗 말다리 서버 연결됨 · 무한 대화/.test(d.querySelector(".dlg-ai-bar").textContent));
  var golf = w.DIALOGUE_SCENARIOS[0];
  d.querySelector("[data-dlg-scenario='" + golf.id + "']").click();
  return tick(30).then(function () { d.querySelector('[data-dlg-option="0"]').click(); return tick(5); })
    .then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
      assert.strictEqual(srv.calls.length, 1, "request went to the maldari server, not Gemini");
      assert.ok(srv.calls[0].url.indexOf("maldari.onrender.com/api/english-chat") !== -1);
      assert.ok(d.getElementById("app").textContent.indexOf("Server default reply.") !== -1);
      assert.strictEqual(w.localStorage.getItem("english_study_gemini_key_v1"), "AIzaOLDKEY", "saved key left untouched");
      ctx.dom.window.close();
    });
});

/* ---------------- 대화방 다크그린 카드 리디자인 ---------------- */
test("dialogue redesign: dark-green hero card (뜻 숨기기 shown by default), collapsed history, tip toggle, question-answering option rule", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  go(ctx, "#/dialogue");
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.title === "골프 라운딩"; })[0];
  d.querySelector('[data-dlg-scenario="' + golf.id + '"]').click();
  return tick(30).then(function () {
    var hero = d.querySelector(".dlg-hero[data-dlg-hero]");
    assert.ok(hero, "hero card for the partner's latest line");
    assert.ok(d.querySelector(".dlg-chat-page"), "chat room uses the redesigned page");
    assert.ok(hero.querySelector(".dlg-hero-who").textContent.indexOf("Chris (Playing Partner)") !== -1, "partner name with role on the card");
    assert.strictEqual(hero.querySelector(".dlg-hero-scn").textContent, "골프 라운딩", "scenario name on the card");
    assert.ok(hero.querySelector(".dlg-hero-quote").textContent.indexOf(golf.opening.en) !== -1, "opening line in the card");
    var ko = hero.querySelector(".dlg-hero-ko");
    assert.ok(ko && ko.hidden === false, "Korean meaning is shown by default");
    assert.strictEqual(hero.querySelector("[data-dlg-ko-toggle]").textContent, "뜻 숨기기");
    assert.ok(hero.querySelector(".dlg-hero-btn[data-speak]"), "듣기 button speaks the line");
    hero.querySelector("[data-dlg-ko-toggle]").click();
    assert.strictEqual(d.querySelector(".dlg-hero-ko").hidden, true, "뜻 숨기기 hides the Korean meaning");
    assert.strictEqual(d.querySelector("[data-dlg-ko-toggle]").textContent, "뜻 보기");
    assert.strictEqual(d.querySelectorAll(".dlg-msg").length, 1, "뜻 숨기기 did not pick an option");
    /* 선택지 진행: 톤 배지 순서·카드 구조 */
    var opts = d.querySelectorAll(".dlg-opt");
    assert.strictEqual(opts.length, 3);
    assert.ok(/말다리 선택지/.test(d.querySelector(".dlg-options-head").textContent), "options heading text");
    assert.ok(opts[1].classList.contains("t-native"), "native option card carries its tone class");
    var tip = d.querySelector(".dlg-opt-tip");
    assert.ok(tip && tip.hidden === true, "tip starts collapsed so cards stay clean");
    d.querySelector("[data-dlg-tip]").click();
    assert.strictEqual(d.querySelector(".dlg-opt-tip").hidden, false, "💡 opens the tip");
    assert.strictEqual(d.querySelectorAll(".dlg-msg").length, 1, "tip button did not pick an option");
    /* 선택 → 히어로 카드가 새 상대 대사로 바뀌고, 이전 줄은 '지난 대화'로 접힘 */
    d.querySelector('[data-dlg-option="0"]').click();
    var toggle = d.querySelector("[data-dlg-hist-toggle]");
    assert.ok(toggle && /지난 대화/.test(toggle.textContent), "history toggle appears after a turn");
    var hist = d.querySelector("[data-dlg-history]");
    assert.ok(hist && hist.hidden === true, "history collapsed by default");
    assert.strictEqual(hist.querySelectorAll(".dlg-msg").length, 2, "opening + my line kept in history");
    toggle.click();
    assert.strictEqual(d.querySelector("[data-dlg-history]").hidden, false, "history expands on tap");
    assert.ok(d.querySelector(".dlg-hero-quote").textContent.indexOf(golf.replies[0].casual.en) !== -1, "new partner reply lands in the hero card");
    assert.strictEqual(d.querySelector(".dlg-hero-ko").hidden, false, "each new partner line starts with its meaning shown");
    /* 진행 중인 서버·Gemini 프롬프트에도 '질문엔 답하기' 규칙이 실린다 */
    var sess = w.Dialogue._state().store.sessions[w.location.hash.split("/")[2]];
    var prompt = w.Dialogue._buildPrompt(sess, "choose");
    assert.ok(/OPTION RULE:[\s\S]*directly answering that question/.test(prompt), "prompt forbids bouncing the partner's question back");
    ctx.dom.window.close();
  });
});

/* ---------------- 시나리오 세부 주제 순환 · 내 자료 대화 ---------------- */
test("dialogue sub-topics data: every scenario ships 7 distinct sub-topics (8 rotating angles incl. classic) with opening + 3 tone options", function () {
  var vm = require("vm");
  var ctx = { window: {}, console: console };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/dialogue.js"), "utf8"), ctx, { filename: "dialogue.js" });
  var scns = ctx.DIALOGUE_SCENARIOS;
  scns.forEach(function (sc) {
    assert.ok(sc.classicLabel && String(sc.classicLabel).trim().length > 1, sc.id + " classicLabel");
    assert.ok(Array.isArray(sc.subTopics) && sc.subTopics.length >= 6, sc.id + " has 6+ sub-topics: " + (sc.subTopics && sc.subTopics.length));
    var keys = { classic: 1 };
    sc.subTopics.forEach(function (t) {
      assert.ok(t.key && /^[a-z0-9_]+$/.test(t.key) && !keys[t.key], sc.id + " unique ascii key: " + t.key);
      keys[t.key] = 1;
      assert.ok(t.label && String(t.label).trim().length > 1, sc.id + " " + t.key + " label");
      assert.ok(t.situation && String(t.situation).trim().length > 20, sc.id + " " + t.key + " situation");
      assert.ok(t.opening && t.opening.en && t.opening.ko && t.opening.en.length > 20 && t.opening.ko.length > 10, sc.id + " " + t.key + " opening en/ko");
      assert.ok(Array.isArray(t.options) && t.options.length === 3, sc.id + " " + t.key + " 3 options");
      var tones = t.options.map(function (o) { return o.tone; }).sort().join(",");
      assert.strictEqual(tones, "casual,formal,native", sc.id + " " + t.key + " one option per tone");
      t.options.forEach(function (o) {
        ["en", "ko", "tip"].forEach(function (k) { assert.ok(o[k] && String(o[k]).trim().length > 3, sc.id + " " + t.key + " " + o.tone + " " + k); });
      });
      var ens = t.options.map(function (o) { return o.en; });
      assert.ok(new Set(ens).size === 3, sc.id + " " + t.key + " distinct options");
      var openings = sc.subTopics.map(function (x) { return x.opening.en; });
      assert.ok(openings.indexOf(t.opening.en) === openings.lastIndexOf(t.opening.en), sc.id + " opening lines are unique");
    });
  });
});

test("dialogue sub-topic rotation: each new start picks a fresh sub-topic (no immediate repeat) and covers all 8 before repeating", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  mockMaldari(ctx, function () { return { reply: gemReply("ok") }; });
  var golf = w.DIALOGUE_SCENARIOS.filter(function (s) { return s.id === "golf"; })[0];
  var keys = ["classic"].concat(golf.subTopics.map(function (t) { return t.key; }));
  assert.strictEqual(keys.length, 8);
  var seen = [];
  for (var i = 0; i < 8; i++) {
    go(ctx, "#/dialogue");
    d.querySelector('[data-dlg-scenario="golf"]').click();
    var sid = w.location.hash.split("/")[2];
    var sess = w.Dialogue._state().store.sessions[sid];
    assert.ok(keys.indexOf(sess.topicKey) !== -1, "known topicKey: " + sess.topicKey);
    if (seen.length) assert.notStrictEqual(sess.topicKey, seen[seen.length - 1], "no immediate repeat at start " + (i + 1));
    assert.ok(seen.indexOf(sess.topicKey) === -1, "all 8 topics appear once before any repeat (start " + (i + 1) + " reused " + sess.topicKey + ")");
    seen.push(sess.topicKey);
    assert.ok(sess.topicLabel && sess.topicLabel.length > 1, "topicLabel stored");
    var topic = w.Dialogue._topicList("golf").filter(function (t) { return t.key === sess.topicKey; })[0];
    assert.strictEqual(sess.messages[0].en, topic.opening.en, "opening line belongs to the chosen sub-topic");
    assert.strictEqual(sess.messages[0].ko, topic.opening.ko);
    assert.strictEqual(sess.options.length, 3);
    assert.strictEqual(sess.options[0].en, topic.options[0].en, "first-turn options belong to the chosen sub-topic");
    if (sess.topicKey !== "classic") assert.ok(sess.options.every(function (o) { return o.id.indexOf("golf-" + sess.topicKey + "-t1-") === 0; }), "sub-topic option ids stay unique: " + sess.options[0].id);
  }
  /* 9th start differs from the 8th and the rotation state persisted */
  go(ctx, "#/dialogue");
  d.querySelector('[data-dlg-scenario="golf"]').click();
  var sess9 = w.Dialogue._state().store.sessions[w.location.hash.split("/")[2]];
  assert.notStrictEqual(sess9.topicKey, seen[7], "9th start does not repeat the 8th");
  var saved = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
  assert.strictEqual(saved.topicRotation.golf.last, sess9.topicKey, "rotation state persisted");
  ctx.dom.window.close();
});

test("dialogue sub-topic: prompt carries the sub-topic; header shows the topic pill and 🔀 다른 주제로 시작 swaps in one tap", function () {
  var seed = JSON.stringify({ v: 1, topicRotation: { golf: { last: null, queue: ["work_smalltalk", "hazard_rule"] } } });
  var ctx = loadApp({ ls: { english_study_dialogue_v1: seed } });
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function () { return { reply: gemReply("Sub-topic reply.") }; });
  go(ctx, "#/dialogue");
  d.querySelector('[data-dlg-scenario="golf"]').click();
  return tick(30).then(function () {
    var sid = w.location.hash.split("/")[2];
    var sess = w.Dialogue._state().store.sessions[sid];
    assert.strictEqual(sess.topicKey, "work_smalltalk", "next queued sub-topic is picked");
    var topic = w.Dialogue._topicList("golf").filter(function (t) { return t.key === "work_smalltalk"; })[0];
    var pill = d.querySelector("[data-dlg-topic-pill]");
    assert.ok(pill && pill.textContent.indexOf(topic.label) !== -1, pill && pill.textContent);
    assert.ok(d.querySelector(".dlg-banner-sub").textContent.indexOf(topic.label) !== -1, "banner meta carries the topic label");
    var nt = d.querySelector("[data-dlg-new-topic]");
    assert.ok(nt && /다른 주제로 시작/.test(nt.textContent), "swap-topic button on the session header");
    nt.click();
    var sid2;
    return tick(30).then(function () {
      sid2 = w.location.hash.split("/")[2];
      var sess2 = w.Dialogue._state().store.sessions[sid2];
      assert.notStrictEqual(sid2, sid, "a new session opened");
      assert.strictEqual(sess2.scenarioId, "golf");
      assert.strictEqual(sess2.topicKey, "hazard_rule", "swap picks a different sub-topic");
      assert.ok(d.querySelector("[data-dlg-topic-pill]").textContent.indexOf(sess2.topicLabel) !== -1);
      assert.strictEqual(Object.keys(w.Dialogue._state().store.sessions).length, 2, "the previous session stays in the list");
      d.querySelector('[data-dlg-option="0"]').click();
      return tick(5);
    }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
      assert.strictEqual(srv.calls.length, 1);
      var p = srv.calls[0].prompt;
      var t2 = w.Dialogue._topicList("golf").filter(function (t) { return t.key === "hazard_rule"; })[0];
      assert.ok(p.indexOf("SUB-TOPIC: " + t2.label) !== -1, "prompt carries the sub-topic label");
      assert.ok(p.indexOf(t2.situation) !== -1, "prompt carries the sub-topic situation");
      assert.ok(p.indexOf("TOPIC FOCUS:") !== -1, "prompt keeps the model on the sub-topic");
      assert.ok(p.indexOf(t2.opening.en) !== -1, "history includes the sub-topic opening line");
      assert.ok(p.indexOf("OPTION RULE:") !== -1);
      /* 대화 초기화는 같은 세부 주제를 처음부터 다시 */
      d.querySelector("[data-dlg-restart]").click();
      var cur = w.Dialogue._state().store.sessions[sid2];
      assert.strictEqual(cur.topicKey, "hazard_rule", "restart keeps the same sub-topic");
      assert.strictEqual(cur.messages.length, 1);
      assert.strictEqual(cur.messages[0].en, t2.opening.en);
      ctx.dom.window.close();
    });
  });
});

test("dialogue material: sanitize strips control chars, collapses blank runs and clips at 6,000 chars / 8,500 UTF-8 bytes", function () {
  var vm = require("vm");
  var ctx = { window: {}, console: console, setTimeout: setTimeout, clearTimeout: clearTimeout };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/dialogue.js"), "utf8"), ctx, { filename: "data/dialogue.js" });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/dialogue.js"), "utf8"), ctx, { filename: "js/dialogue.js" });
  var D = ctx.Dialogue;
  var s = D._sanitizeMaterial("  Hello\u0000\u0007 world\r\n\r\n\r\n\r\nLine   two \t\t here  \n");
  assert.strictEqual(s.text, "Hello world\n\nLine two here");
  assert.strictEqual(s.truncated, false);
  assert.strictEqual(D._utf8Bytes("가"), 3);
  assert.strictEqual(D._utf8Bytes("a"), 1);
  var longEn = D._sanitizeMaterial("word ".repeat(3000));
  assert.ok(longEn.truncated && longEn.chars <= 6000 && longEn.bytes <= 8500, JSON.stringify({ c: longEn.chars, b: longEn.bytes }));
  assert.ok(longEn.text.length <= 6000);
  var manyKo = D._sanitizeMaterial("부동산금융 자료 ".repeat(1000));
  assert.ok(manyKo.truncated && manyKo.bytes <= 8500 && manyKo.chars <= 6000, JSON.stringify({ c: manyKo.chars, b: manyKo.bytes }));
  assert.ok(manyKo.chars < 3500, "Korean is clipped by bytes earlier than 6,000 chars: " + manyKo.chars);
  var tiny = D._sanitizeMaterial("  \n\t ");
  assert.strictEqual(tiny.text, "");
  /* 서버 요청 본문 예산: 큰 한글 자료도 JSON 본문이 16KB 안에 머문다 */
  var bodyStr = D._buildServerBody("x".repeat(1500), { material: manyKo.text, materialTitle: "심사 메모" });
  assert.ok(D._utf8Bytes(bodyStr) <= 15600, "body bytes: " + D._utf8Bytes(bodyStr));
  var parsed = JSON.parse(bodyStr);
  assert.ok(parsed.material.length > 100 && parsed.material.length <= manyKo.text.length);
  assert.ok(parsed.materialChars === undefined || typeof parsed.materialChars === "number");
});

test("dialogue material: pasted text + purpose → POST /api/english-chat carries material & materialTitle inside 16KB → badge shows what the AI is reading", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function (call, i) { return { reply: gemReply("Great memo — I see NOI grew 4% in Q3. What drove the margin?" + i) }; });
  go(ctx, "#/dialogue");
  assert.ok(d.querySelector(".dlg-mat-card"), "material card on the hub");
  assert.ok(d.querySelector('input#dlgMatFile[type="file"]'), "file input for txt/md/pdf");
  assert.ok(d.querySelector("textarea#dlgMatText"), "paste textarea");
  assert.strictEqual(d.querySelectorAll("#dlgMatPurpose option").length, 3, "purpose selector has 3 choices");
  var memo = "Q3 Portfolio Memo\nNOI grew 4% year on year to KRW 12.4bn. Occupancy reached 96.8% in the CBD tower. Refinancing is due in March 2027.";
  var ta = d.getElementById("dlgMatText");
  ta.value = memo;
  ta.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.ok(/\d[\d,]*자/.test(d.getElementById("dlgMatCount").textContent), "live char count: " + d.getElementById("dlgMatCount").textContent);
  var titleInput = d.getElementById("dlgMatTitle");
  titleInput.value = "Q3 포트폴리오 메모";
  titleInput.dispatchEvent(new w.Event("input", { bubbles: true }));
  var pur = d.getElementById("dlgMatPurpose");
  pur.value = "meeting";
  pur.dispatchEvent(new w.Event("change", { bubbles: true }));
  d.querySelector("[data-dlg-mat-start]").click();
  assert.strictEqual(w.Dialogue._state().ui.busy, true, "busy while waiting for the server");
  return tick(30).then(function () {
    assert.ok(/^#\/dialogue\/s_/.test(w.location.hash), w.location.hash);
    return w.Dialogue._lastPromise();
  }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 1);
    var body = srv.calls[0].body;
    assert.strictEqual(body.material, memo, "material text sent as its own field");
    assert.strictEqual(body.materialTitle, "Q3 포트폴리오 메모");
    assert.strictEqual(body.maxTokens, 2048);
    var p = srv.calls[0].prompt;
    assert.ok(p.indexOf("MATERIAL TITLE: Q3 포트폴리오 메모") !== -1);
    assert.ok(p.indexOf("CONVERSATION PURPOSE:") !== -1 && /business meeting \/ Q&A/.test(p), "purpose prompt");
    assert.ok(p.indexOf("MATERIAL RULE:") !== -1, "grounding rule in the prompt");
    assert.ok(p.indexOf("MATERIAL: the document text") !== -1, "server appends the material text");
    assert.ok(p.indexOf("NOI grew 4%") === -1, "server mode does not duplicate the document inside prompt");
    assert.ok(p.indexOf("ACTION: start") !== -1);
    assert.ok(w.Dialogue._utf8Bytes(JSON.stringify(body)) <= 16384, "request body stays inside the 16KB limit");
    var st = JSON.parse(w.localStorage.getItem("english_study_dialogue_v1"));
    var sid = w.location.hash.split("/")[2];
    var sess = st.sessions[sid];
    assert.strictEqual(sess.kind, "material");
    assert.strictEqual(sess.title, "Q3 포트폴리오 메모");
    assert.strictEqual(sess.purpose, "meeting");
    assert.strictEqual(sess.material.chars, memo.length);
    assert.strictEqual(sess.material.text, memo);
    var badge = d.querySelector("[data-dlg-mat-badge]");
    assert.ok(badge && badge.textContent.indexOf("Q3 포트폴리오 메모") !== -1, badge && badge.textContent);
    assert.ok(/자료 \d+자 사용/.test(badge.textContent), badge.textContent);
    assert.ok(/미팅 · 질의응답/.test(badge.textContent), badge.textContent);
    assert.ok(/AI가 읽음/.test(badge.textContent));
    assert.ok(d.getElementById("app").textContent.indexOf("Great memo — I see NOI grew 4%") !== -1, "server reply rendered");
    assert.strictEqual(d.querySelectorAll("[data-dlg-option]").length, 3);
    d.querySelector('[data-dlg-option="0"]').click();
    return tick(5);
  }).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(srv.calls.length, 2);
    assert.strictEqual(srv.calls[1].body.material, memo, "material kept on follow-up turns");
    assert.ok(/ACTION: choose/.test(srv.calls[1].prompt));
    assert.ok(d.getElementById("app").textContent.indexOf("What drove the margin?1") !== -1);
    ctx.dom.window.close();
  });
});

test("dialogue material: .txt/.md upload fills the textarea + title; PDF text extraction via pdf.js; scanned PDF gives a clear message", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  mockMaldari(ctx, function () { return { reply: gemReply("ok") }; });
  go(ctx, "#/dialogue");
  function fireFile(input, file) {
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    input.dispatchEvent(new w.Event("change", { bubbles: true }));
  }
  var txt = new w.File(["Quarterly investor letter\nNOI up 4% on stronger rents."], "Q3_Investor_Letter.md", { type: "text/markdown" });
  fireFile(d.getElementById("dlgMatFile"), txt);
  return tick(40).then(function () {
    assert.ok(d.getElementById("dlgMatText").value.indexOf("NOI up 4%") !== -1, "textarea filled from the file");
    assert.strictEqual(d.getElementById("dlgMatTitle").value, "Q3 Investor Letter", "title from the filename");
    assert.ok(/불러왔어요/.test(d.getElementById("dlgMatStatus").textContent), d.getElementById("dlgMatStatus").textContent);
    /* PDF path: a tiny pdfjsLib stub stands in for the CDN build (lazy-loaded in the browser) */
    w.pdfjsLib = {
      GlobalWorkerOptions: {},
      getDocument: function () {
        return { promise: Promise.resolve({
          numPages: 2,
          getPage: function (n) { return Promise.resolve({ getTextContent: function () { return Promise.resolve({ items: [{ str: n === 1 ? "Memo: EXIT CAP 5.25%" : "DSCR stays above 1.30x." }] }); } }); }
        }) };
      }
    };
    var pdf = new w.File([new Uint8Array([37, 80, 68, 70])], "IM_Summary.pdf", { type: "application/pdf" });
    fireFile(d.getElementById("dlgMatFile"), pdf);
    return tick(40);
  }).then(function () {
    var ta = d.getElementById("dlgMatText");
    assert.ok(ta.value.indexOf("EXIT CAP 5.25%") !== -1 && ta.value.indexOf("DSCR stays above 1.30x.") !== -1, "PDF text extracted: " + ta.value);
    assert.strictEqual(d.getElementById("dlgMatTitle").value, "IM Summary", "auto title follows the new file");
    /* scanned image PDF → no text layer: clear message, textarea untouched */
    w.pdfjsLib = {
      GlobalWorkerOptions: {},
      getDocument: function () {
        return { promise: Promise.resolve({
          numPages: 1,
          getPage: function () { return Promise.resolve({ getTextContent: function () { return Promise.resolve({ items: [] }); } }); }
        }) };
      }
    };
    var scan = new w.File([new Uint8Array([37, 80, 68, 70])], "scan.pdf", { type: "application/pdf" });
    fireFile(d.getElementById("dlgMatFile"), scan);
    return tick(40);
  }).then(function () {
    var st = d.getElementById("dlgMatStatus");
    assert.ok(/스캔한 이미지 PDF|추출할 글자가 거의 없/.test(st.textContent), st.textContent);
    assert.ok(d.getElementById("dlgMatText").value.indexOf("EXIT CAP 5.25%") !== -1, "previous text kept after a failed scan PDF");
    ctx.dom.window.close();
  });
});

test("dialogue material: a huge Korean paste is clipped by UTF-8 bytes (not just chars) so the 16KB request body limit holds", function () {
  var ctx = loadApp();
  var d = ctx.document, w = ctx.window;
  var srv = mockMaldari(ctx, function () { return { reply: gemReply("Big memo reply.") }; });
  go(ctx, "#/dialogue");
  var big = "부동산금융 투자심사 메모 ".repeat(700);
  var ta = d.getElementById("dlgMatText");
  ta.value = big;
  ta.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.ok(/앞부분만/.test(d.getElementById("dlgMatCount").textContent), d.getElementById("dlgMatCount").textContent);
  d.querySelector("[data-dlg-mat-start]").click();
  return tick(30).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(10); }).then(function () {
    assert.strictEqual(srv.calls.length, 1);
    var body = srv.calls[0].body;
    assert.ok(body.material.length > 500 && body.material.length < big.length, "material clipped: " + body.material.length);
    assert.ok(w.Dialogue._utf8Bytes(body.material) <= 8500, "material bytes " + w.Dialogue._utf8Bytes(body.material));
    var raw = JSON.stringify(body);
    assert.ok(w.Dialogue._utf8Bytes(raw) <= 16384, "full JSON body " + w.Dialogue._utf8Bytes(raw) + " bytes");
    assert.ok(d.getElementById("app").textContent.indexOf("Big memo reply.") !== -1);
    assert.ok(/앞부분만/.test(d.querySelector("[data-dlg-mat-badge]").textContent), "badge notes the excerpt: " + d.querySelector("[data-dlg-mat-badge]").textContent);
    ctx.dom.window.close();
  });
});

test("dialogue material: in advanced Gemini direct mode the material text is inlined into the prompt", function () {
  var ctx = loadApp({ ls: { english_study_gemini_key_v1: "AIzaKEY", english_study_dialogue_v1: JSON.stringify({ v: 1, mode: "gemini" }) } });
  var d = ctx.document, w = ctx.window;
  var calls = mockGemini(ctx, function () { return gemReply("Inline material reply"); });
  go(ctx, "#/dialogue");
  var ta = d.getElementById("dlgMatText");
  ta.value = "Board deck: LTV 62%, exit cap 5.0%, hold 5 years.";
  ta.dispatchEvent(new w.Event("input", { bubbles: true }));
  var pur = d.getElementById("dlgMatPurpose");
  pur.value = "presentation";
  pur.dispatchEvent(new w.Event("change", { bubbles: true }));
  d.querySelector("[data-dlg-mat-start]").click();
  return tick(30).then(function () { return w.Dialogue._lastPromise(); }).then(function () { return tick(5); }).then(function () {
    assert.strictEqual(calls.length, 1);
    var p = calls[0].prompt;
    assert.ok(p.indexOf("MATERIAL (verbatim excerpt") !== -1, "material block inlined");
    assert.ok(p.indexOf("Board deck: LTV 62%, exit cap 5.0%, hold 5 years.") !== -1, "material text inlined for Gemini");
    assert.ok(/rehearsing a presentation/.test(p), "presentation purpose prompt");
    assert.ok(p.indexOf("ACTION: start") !== -1);
    assert.ok(p.indexOf("MATERIAL RULE:") !== -1);
    ctx.dom.window.close();
  });
});

/* ---------------- misc ---------------- */
test("dialogue files: no hardcoded API keys or personal data", function () {
  ["data/dialogue.js", "js/dialogue.js"].forEach(function (rel) {
    var src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(!/AIza[0-9A-Za-z_\-]{20,}/.test(src), rel + " has no hardcoded API key");
    assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(src), rel + " has no email address");
    assert.ok(!/01[0-9][-\s]?\d{3,4}[-\s]?\d{4}/.test(src), rel + " has no phone number");
  });
});

Promise.all(pending).then(function () {
  if (failed) {
    console.error("\n" + failed + " failed, " + passed + " passed");
    process.exitCode = 1;
  } else {
    console.log("\n" + passed + " passed");
    process.exitCode = 0;
  }
});
