// 메모챱 핸드폰 페이지. 데스크톱 앱(src-tauri/src/cloud.rs)과 같은 쪽지 서버 함수만 부른다 (supabase/schema.sql).
// 화면: 로그인 → 메모장(+ 맨 위 → 메모 → 쪽지 기록) → 메모 보기·고치기 / 쪽지 기록 보기·쓰기.
// 메모는 계정의 "메모 동기화"가 켜져 있으면 서버(user_data 'memo:<id>')와, 꺼져 있으면 이 핸드폰에만.

const URL = "https://atgashuyapmcixclokst.supabase.co";
/** 공개(publishable) 키 — 페이지에 들어가도 되는 키. 권한은 RLS 와 함수가 막는다 */
const KEY = "sb_publishable_Q1ijHjE1Y5HdBpnOZcvXdw_rKNZzo_j";
const KEEP_DAYS = 15;          // 서버가 쪽지를 들고 있는 날 수 (cloud.rs 와 같게)
const POLL_MS = 5000;
const FULL_MS = 30000;         // 방 목록 · 제목 · 읽음 · 메모는 30초마다
const GAP = 30 * 60 * 1000;    // 같은 사람이라도 30분 넘게 비면 점을 다시 (notelog.js 와 같게)
const HERE = location.origin + location.pathname;
const KO = !/^en/i.test(new URLSearchParams(location.search).get("lang") || navigator.language || "ko");   // ?lang=en 으로 바꿔 볼 수 있다

// ── 문구 (데스크톱 i18n.js 와 같은 말) ──
const S = KO ? {
  app: "메모장", google: "구글로 계속하기", email: "이메일로 로그인", emailPh: "이메일", pwPh: "비밀번호", pwNew: "비밀번호 (6자 이상)",
  login: "로그인", signup: "회원가입", isNew: "처음이에요? ", haveAcc: "이미 계정이 있어요? ", back: "뒤로", done: "완료",
  checkMail: "메일함에서 확인 링크를 누른 뒤 로그인해 주세요",
  agree: ["계속하면 ", "이용약관", "과 ", "개인정보처리방침", "에 동의하게 돼요. 만 14세 이상만 가입할 수 있어요."],
  err: { BAD_LOGIN: "이메일이나 비밀번호가 맞지 않아요", NOT_CONFIRMED: "메일함에서 확인 링크를 먼저 눌러 주세요",
    TAKEN: "이미 가입한 이메일이에요. 로그인해 주세요", WEAK: "비밀번호는 6자 이상이어야 해요", BAD_EMAIL: "이메일 주소를 확인해 주세요",
    NO_MAIL: "지금은 확인 메일을 보낼 수 없어요. 구글로 로그인해 주세요", NET: "서버에 연결하지 못했어요", OTHER: "로그인하지 못했어요. 다시 시도해 주세요" },
  unread: "안 읽은 쪽지", newMemo: "새 메모", memoPh: "메모", today: "오늘", writeTo: (n) => `여기에 쓰면 ${n}에게 가요`, fail: "못 보냈어요. 다시 보내기를 눌러 주세요",
  group: "그룹 만들기", groupPh: "그룹 이름", make: "만들기", cancel: "취소", noFriends: "먼저 컴퓨터 앱에서 친구를 추가해 주세요",
  needName: "그룹 이름을 써 주세요", needPick: "친구를 한 명 이상 골라 주세요", tooMany: "나까지 8명까지 들어갈 수 있어요", made: "그룹을 만들었어요",
  account: "계정", logout: "로그아웃", close: "닫기", net: "서버에 연결하지 못했어요", syncOff: "메모 동기화가 꺼져 있어 메모는 이 핸드폰에만 저장돼요",
  titles: ["장보기", "오늘 할 일", "살 것", "충전기 챙기기", "빨래 돌리기", "우유 사기", "택배 확인", "분리수거",
    "화분 물 주기", "이번 주 일정", "주말에 할 일", "냉장고 정리", "약 챙기기", "우산 챙기기", "세탁소 들르기",
    "저녁 메뉴", "읽을 책", "다이소 살 것", "방 청소", "영수증 정리", "생일 선물 고민", "운동 루틴", "은행 들르기", "편의점"],
} : {
  app: "Memo", google: "Continue with Google", email: "Sign in with email", emailPh: "Email", pwPh: "Password", pwNew: "Password (6+ characters)",
  login: "Sign in", signup: "Sign up", isNew: "New here? ", haveAcc: "Already have an account? ", back: "Back", done: "Done",
  checkMail: "Check your inbox, tap the link, then sign in",
  agree: ["By continuing you agree to the ", "Terms", " and ", "Privacy Policy", ". You must be 14 or older."],
  err: { BAD_LOGIN: "Wrong email or password", NOT_CONFIRMED: "Tap the link in your inbox first",
    TAKEN: "That email already has an account. Sign in instead", WEAK: "Password needs 6+ characters", BAD_EMAIL: "Check the email address",
    NO_MAIL: "Can't send the email right now. Try Google sign-in", NET: "Couldn't reach the server", OTHER: "Sign-in didn't finish. Try again" },
  unread: "Unread note", newMemo: "New memo", memoPh: "Memo", today: "Today", writeTo: (n) => `Type here to send to ${n}`, fail: "Couldn't send. Tap send to retry",
  group: "New group", groupPh: "Group name", make: "Create", cancel: "Cancel", noFriends: "Add a friend in the desktop app first",
  needName: "Give the group a name", needPick: "Pick at least one friend", tooMany: "Up to 8 people, including you", made: "Group created",
  account: "Account", logout: "Sign out", close: "Close", net: "Couldn't reach the server", syncOff: "Memo sync is off, so memos stay on this phone",
  titles: ["Groceries", "To do today", "Things to buy", "Pack the charger", "Laundry", "Buy milk", "Check the parcel",
    "Recycling", "Water the plants", "This week", "Weekend plans", "Clean the fridge", "Take vitamins",
    "Bring an umbrella", "Dinner ideas", "Books to read", "Clean my room", "Birthday gift ideas", "Workout"],
};

// ── 저장 (이 핸드폰) ──
const store = {
  get(k, d) { try { const v = localStorage.getItem("mc." + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem("mc." + k) : localStorage.setItem("mc." + k, JSON.stringify(v)); } catch { /* 사생활 보호 모드 */ } },
};

// ── 상태 ──
let session = store.get("session", null);       // { access_token, refresh_token, expires_at(초) }
let me = store.get("me", null);                 // { nickname, email, data_sync }
let rooms = store.get("rooms", []);             // [{ room_id, name, last_at }]
let titles = store.get("titles", {});           // 방 id → 바꾼 제목
let reads = store.get("reads", {});             // 방 id → 여기까지 읽음 (ms)
let clears = store.get("clears", {});           // 방 id → 여기까지 지움 (ms)
let memos = store.get("memos", {});             // id → { id, text, created_at, updated_at }
let dataSince = store.get("dataSince", "");
const lines = new Map();                        // 쪽지 id → { id, room, me, text, at }
for (const l of store.get("lines", [])) lines.set(l.id, l);
let inSince = "", sentSince = "";
for (const l of lines.values()) { const iso = new Date(l.at).toISOString(); if (l.me) sentSince = sentSince > iso ? sentSince : iso; else inSince = inSince > iso ? inSince : iso; }

const DEMO = new URLSearchParams(location.search).has("demo");   // 시안 확인용 가짜 자료 (?demo)
// 헤드리스 크롬 찍기용: 창이 실제보다 넓게 잡혀 오른쪽이 잘리므로 폭 고정 (?w=390)
if (new URLSearchParams(location.search).get("w")) document.documentElement.style.width = new URLSearchParams(location.search).get("w") + "px";

// ── 서버 ──
class Fail extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

async function call(path, body, token) {
  let r;
  try {
    r = await fetch(URL + path, { method: "POST", body: JSON.stringify(body ?? {}),
      headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) } });
  } catch { throw new Fail("NET", 0); }
  const text = await r.text();
  let j = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* 빈 응답 */ }
  if (!r.ok) throw new Fail(String(j?.error_code || j?.code || j?.error || j?.msg || j?.message || r.status), r.status);
  return j;
}

/** Supabase Auth 오류 → 문구 코드 (cloud.rs auth_code 와 같게) */
function authCode(e) {
  const m = String(e?.message || "");
  if (e?.code === "NET") return "NET";
  if (m.includes("email_not_confirmed")) return "NOT_CONFIRMED";
  if (m.includes("invalid_credentials") || m.includes("invalid_grant")) return "BAD_LOGIN";
  if (m.includes("user_already_exists") || m.includes("email_exists")) return "TAKEN";
  if (m.includes("weak_password")) return "WEAK";
  if (m.includes("email_address_invalid") || m.includes("validation_failed")) return "BAD_EMAIL";
  if (m.includes("email_address_not_authorized") || m.includes("rate_limit") || e?.status === 429) return "NO_MAIL";
  return "OTHER";
}

function adopt(j) {
  if (!j?.access_token) throw new Fail("OTHER", 0);
  session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600) };
  store.set("session", session);
}

let refreshing = null;
async function token() {
  if (!session) throw new Fail("SIGNED_OUT", 401);
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  refreshing ||= call("/auth/v1/token?grant_type=refresh_token", { refresh_token: session.refresh_token })
    .then(adopt)
    .catch((e) => { if (e.status === 400 || e.status === 401) signOut(false); throw e; })
    .finally(() => { refreshing = null; });
  await refreshing;
  return session.access_token;
}

async function rpc(name, args = {}) {
  try {
    return await call("/rest/v1/rpc/" + name, args, await token());
  } catch (e) {
    if (e.status === 401 && session) {      // 토큰이 막 끝났으면 한 번만 새로 받아 다시
      session.expires_at = 0;
      return call("/rest/v1/rpc/" + name, args, await token());
    }
    throw e;
  }
}

// ── 로그인 ──
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function googleLogin() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  store.set("pkce", verifier);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  location.href = `${URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(HERE)}&code_challenge=${challenge}&code_challenge_method=s256`;
}

/** 구글에서 돌아왔으면(?code=) 토큰으로 바꾼다 */
async function finishGoogle() {
  const q = new URLSearchParams(location.search);
  const code = q.get("code");
  if (!code && !q.get("error")) return;
  history.replaceState(null, "", HERE + location.hash);
  if (!code) return toast(S.err.OTHER);
  try {
    adopt(await call("/auth/v1/token?grant_type=pkce", { auth_code: code, code_verifier: store.get("pkce", "") }));
  } catch (e) {
    toast(S.err[authCode(e)]);
  }
  store.set("pkce", null);
}

function signOut(tell = true) {
  if (tell && session) call("/auth/v1/logout", {}, session.access_token).catch(() => {});
  session = me = null;
  rooms = []; titles = {}; reads = {}; clears = {}; memos = {}; dataSince = ""; inSince = sentSince = "";
  lines.clear();
  for (const k of ["session", "me", "rooms", "titles", "reads", "clears", "memos", "dataSince", "lines", "localMemos"]) store.set(k, null);
  location.hash = "";
  render();
}

// ── 받아 오기 ──
const overlap = (iso) => new Date(new Date(iso).getTime() - 2 * 60 * 1000).toISOString();   // 늦게 저장된 쪽지도 받게 조금 앞당김
const keepFrom = () => new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();

/** 200개씩 끝까지 */
async function pages(name, since, onRow) {
  let from = since ? overlap(since) : keepFrom(), last = since;
  for (let i = 0; i < 20; i++) {
    const rows = (await rpc(name, { p_since: from })) || [];
    for (const r of rows) { onRow(r); if (!last || r.created_at > last) last = r.created_at; }
    if (rows.length < 200) break;
    from = rows[rows.length - 1].created_at;
  }
  return last;
}

async function pullNotes() {
  let changed = false;
  const add = (r, mine) => {
    if (lines.has(r.id)) return;
    lines.set(r.id, { id: r.id, room: r.room_id, me: mine, text: r.body, at: Date.parse(r.created_at), from: mine ? "" : r.sender || "", fromId: mine ? "" : r.sender_id || "" });
    changed = true;
  };
  inSince = await pages("inbox", inSince, (r) => add(r, false)) || inSince;
  sentSince = await pages("my_sent", sentSince, (r) => add(r, true)) || sentSince;
  if (changed) saveLines();
  return changed;
}

function saveLines() {
  const from = Date.now() - KEEP_DAYS * 86400000;
  for (const [id, l] of lines) if (l.at < from) lines.delete(id);
  store.set("lines", [...lines.values()]);
}

async function pullRooms() {
  const [mine, rs, ts, rd, cl] = await Promise.all([rpc("me"), rpc("my_rooms"), rpc("my_room_titles"), rpc("my_room_reads"), rpc("my_room_clears")]);
  const p = (Array.isArray(mine) ? mine[0] : mine) || {};
  me = { nickname: p.nickname || "", data_sync: !!p.data_sync, email: emailOf(session?.access_token) };
  rooms = (rs || []).map((r) => ({ room_id: r.room_id, name: r.name, last_at: Date.parse(r.last_at) || 0, group: !!r.is_group }));
  // 그룹방은 사람들도 (이름 첫 글자 · 점 색)
  await Promise.all(rooms.filter((r) => r.group).map(async (r) => {
    try { r.members = (await rpc("group_members", { p_room: r.room_id }) || []).map((m) => ({ id: m.user_id, name: m.nickname, avatar: m.avatar || "" })); } catch { r.members = []; }
  }));
  titles = Object.fromEntries((ts || []).map((r) => [r.room_key, r.title]));
  reads = Object.fromEntries((rd || []).map((r) => [r.room_key, Number(r.read_ms)]));
  clears = Object.fromEntries((cl || []).map((r) => [r.room_key, Number(r.cleared_ms)]));
  for (const [k, v] of [["me", me], ["rooms", rooms], ["titles", titles], ["reads", reads], ["clears", clears]]) store.set(k, v);
}

/** 계정 메모 (메모 동기화가 켜져 있을 때만 서버에 있다). 다른 기록(할 일·설정…)은 건너뛴다 */
async function pullMemos() {
  if (!me?.data_sync) return;
  let from = dataSince || "1970-01-01T00:00:00Z";
  for (let i = 0; i < 50; i++) {
    const rows = (await rpc("pull_data", { p_since: from })) || [];
    for (const r of rows) {
      if (r.key.startsWith("memo:")) {
        const id = r.key.slice(5);
        if (r.body && typeof r.body.text === "string") memos[id] = r.body;
        else delete memos[id];
      }
      from = r.updated_at;
    }
    if (rows.length < 500) break;
  }
  dataSince = from;
  store.set("memos", memos);
  store.set("dataSince", dataSince);
}

const emailOf = (tk) => { try { return JSON.parse(atob(tk.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; } catch { return ""; } };

let lastFull = 0, busy = false;
async function sync(full) {
  if (!session || busy || DEMO) return;
  busy = true;
  try {
    if (full || Date.now() - lastFull > FULL_MS) { await pullRooms(); await pullMemos(); lastFull = Date.now(); full = true; }
    const changed = await pullNotes();
    if (changed || full) refresh();
    markRead();
  } catch (e) {
    if (e.code === "NET") toast(S.net, true);
    else console.warn(e);
  } finally { busy = false; }
}

// ── 보내기 · 읽음 · 메모 고치기 ──
async function send(room, text) {
  const rows = await rpc("send_note", { p_room: room, p_body: text });
  const r = Array.isArray(rows) ? rows[0] : rows;
  if (r?.id) { lines.set(r.id, { id: r.id, room, me: true, text: text.trim().slice(0, 300), at: Date.parse(r.created_at) || Date.now() }); saveLines(); }
}

/** 열어 둔 쪽지 기록의 친구 쪽지를 읽음으로 (다른 컴퓨터의 햄스터도 다시 안 물어 온다) */
function markRead() {
  const v = view();
  if (v.name !== "room" || document.hidden || DEMO) return;
  const upto = Math.max(0, ...roomLines(v.id).filter((l) => !l.me).map((l) => l.at));
  if (upto > (reads[v.id] || 0)) {
    reads[v.id] = upto;
    store.set("reads", reads);
    rpc("set_room_read", { p_room: v.id, p_upto: upto }).catch(console.warn);
  }
}

const localMemos = () => store.get("localMemos", {});
const allMemos = () => (me?.data_sync || !session ? memos : localMemos());

async function saveMemo(m, gone) {
  const now = Date.now();
  if (!me?.data_sync) {
    const all = localMemos();
    if (gone) delete all[m.id]; else all[m.id] = m;
    store.set("localMemos", all);
    return;
  }
  if (gone) delete memos[m.id]; else memos[m.id] = m;
  store.set("memos", memos);
  if (DEMO) return;
  await rpc("push_data", { p_rows: [{ key: "memo:" + m.id, body: gone ? null : m, changed_ms: now }] }).catch((e) => { console.warn(e); toast(S.net, true); });
}

// ── 화면 도우미 ──
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const svg = (d, label) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "2.2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
  if (!label) s.setAttribute("aria-hidden", "true");
  s.innerHTML = d;
  return s;
};
const ICON = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
};

const md = (ms) => { const d = new Date(ms); return KO ? `${d.getMonth() + 1}.${d.getDate()}` : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
const listDate = (ms) => (new Date(ms).toDateString() === new Date().toDateString() ? S.today : md(ms));
function logTitle(id) {
  if (titles[id]) return titles[id];
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return S.titles[n % S.titles.length];
}
const RULE = /^-{3,}$/, BULLET = /^-\s*(.*)$/;
const titleOf = (text) => {
  const first = (text || "").split("\n").map((l) => l.trim()).find((l) => l && !RULE.test(l));
  return first ? first.replace(BULLET, "$1") || first : S.newMemo;
};
const roomLines = (id) => [...lines.values()].filter((l) => l.room === id && l.at > (clears[id] || 0)).sort((a, b) => b.at - a.at);
const unread = (id) => roomLines(id).some((l) => !l.me && l.at > (reads[id] || 0));

let toastT = 0;
function toast(msg, quiet) {
  if (quiet && document.querySelector(".toast")) return;
  document.querySelector(".toast")?.remove();
  const el = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(el);
  clearTimeout(toastT);
  toastT = setTimeout(() => el.remove(), 2600);
}

// ── 화면 ──
const app = document.getElementById("app");
/** #memo/<id> · #new · #room/<id> — 주소에 두어 아이폰 뒤로 밀기가 된다 */
function view() {
  const [name, id] = location.hash.slice(1).split("/");
  return { name: name || "list", id: id ? decodeURIComponent(id) : "" };
}
const go = (hash) => { location.hash = hash; };
const goBack = () => (history.length > 1 && location.hash ? history.back() : go(""));

let editing = null;   // 고치는 중이면 다시 그리지 않는다 (쓰던 글이 날아가지 않게)
function refresh() { if (!editing) render(); }

function render() {
  app.replaceChildren();
  if (!session && !DEMO) return app.append(loginView());
  const v = view();
  if (v.name === "memo" || v.name === "new") return app.append(...memoView(v));
  if (v.name === "room") return app.append(...roomView(v.id));
  app.append(...listView());
}

function loginView() {
  let mode = "start", msg = "", err = false, wait = false;
  const root = h("section", { class: "login" });
  const draw = () => {
    const top = h("div", { class: "top" }, h("img", { src: "icon-512.png", alt: "" }), h("h1", null, "메모챱"));
    let btns;
    if (mode === "start") {
      btns = h("div", { class: "btns" },
        h("button", { class: "b white", onClick: googleLogin }, googleMark(), S.google),
        h("button", { class: "b pink", onClick: () => { mode = "login"; draw(); } }, S.email));
    } else {
      const signup = mode === "signup";
      const email = h("input", { class: "field", type: "email", autocomplete: "email", inputmode: "email", placeholder: S.emailPh, "aria-label": S.emailPh, required: true });
      const pw = h("input", { class: "field", type: "password", autocomplete: signup ? "new-password" : "current-password", placeholder: signup ? S.pwNew : S.pwPh, "aria-label": S.pwPh, required: true, minlength: signup ? 6 : null });
      const go = h("button", { class: "b pink", type: "submit", disabled: wait }, signup ? S.signup : S.login);
      btns = h("form", { class: "btns", onSubmit: async (e) => {
        e.preventDefault();
        wait = true; go.disabled = true;
        try {
          const j = await call(signup ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password", { email: email.value.trim(), password: pw.value });
          if (j?.access_token) { adopt(j); render(); start(); return; }
          msg = S.checkMail; err = false; mode = "login";
        } catch (e2) { msg = S.err[authCode(e2)]; err = true; }
        wait = false; draw();
      } },
        email, pw, h("p", { class: "msg" + (err ? " err" : ""), role: "status" }, msg), go,
        h("button", { class: "link", type: "button", onClick: () => { mode = signup ? "login" : "signup"; msg = ""; draw(); } },
          signup ? S.haveAcc : S.isNew, h("b", null, signup ? S.login : S.signup)),
        signup ? h("p", { class: "fine" }, S.agree[0], h("a", { href: "https://chapchapi-app.vercel.app/terms", target: "_blank" }, S.agree[1]),
          S.agree[2], h("a", { href: "https://chapchapi-app.vercel.app/privacy", target: "_blank" }, S.agree[3]), S.agree[4]) : null);
    }
    root.replaceChildren(top, btns);
  };
  draw();
  return root;
}

function googleMark() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 48 48"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/>';
  return s;
}

function listView() {
  const ms = Object.values(allMemos()).sort((a, b) => b.created_at - a.created_at);
  // 방은 지우지 않은 한 늘 남는다 (데스크톱 메모장과 같게). 최근 쪽지가 있는 방부터
  const last = (r) => roomLines(r.room_id)[0]?.at || r.last_at;
  const rs = rooms.filter((r) => last(r) > (clears[r.room_id] || 0)).sort((a, b) => last(b) - last(a));
  return [
    h("header", { class: "head" }, h("h1", { class: "big" }, S.app),
      h("button", { class: "round", "aria-label": S.account, onClick: accountSheet }, svg(ICON.more))),
    h("div", { class: "list" },
      // ⚠ + 는 무조건 맨 위 (사용자 고정 규칙, docs/design-system.md 6.1)
      h("button", { class: "tile row new", "aria-label": S.newMemo, onClick: () => go("new") }, svg(ICON.plus)),
      ms.map((m) => h("button", { class: "tile row", onClick: () => go("memo/" + encodeURIComponent(m.id)) },
        h("span", { class: "t" }, titleOf(m.text)), h("span", { class: "d" }, md(m.created_at)))),
      rs.map((r) => h("button", { class: "tile row", onClick: () => go("room/" + encodeURIComponent(r.room_id)) },
        h("span", { class: "t" }, logTitle(r.room_id)),
        unread(r.room_id) ? h("span", { class: "dot", role: "img", "aria-label": S.unread }) : null,
        h("span", { class: "d" }, listDate(last(r)))))),
  ];
}

/** 메모 한 장: 처음엔 보기만, 글을 누르면 고치기. 완료·뒤로 = 저장, 다 지우면 메모도 지움 */
function memoView(v) {
  const isNew = v.name === "new";
  const all = allMemos();
  const m = isNew ? null : all[v.id];
  if (!isNew && !m) { setTimeout(() => go(""), 0); return []; }
  const card = h("article", { class: "tile memo" });
  const done = h("button", { class: "pill", hidden: true }, S.done);
  const nav = h("nav", { class: "nav" }, h("button", { class: "round", "aria-label": S.back, onClick: () => { finish(); goBack(); } }, svg(ICON.back)), done);
  let ta = null;
  const finish = () => {
    if (!ta) return;
    const text = ta.value.replace(/\s+$/, "");
    ta = null; editing = null;
    const now = Date.now();
    if (isNew) {
      if (!text.trim()) return;
      const id = "m" + now.toString(36) + Math.random().toString(36).slice(2, 7);
      saveMemo({ id, text, created_at: now, updated_at: now });
      history.replaceState(null, "", "#memo/" + encodeURIComponent(id));
    } else if (text !== m.text) {
      if (!text.trim()) { saveMemo(m, true); return; }
      saveMemo({ ...m, text, updated_at: now });
    }
  };
  const edit = () => {
    ta = h("textarea", { class: "body", rows: 1, placeholder: S.memoPh, "aria-label": S.memoPh, spellcheck: "false" });
    ta.value = m?.text || "";
    const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };
    ta.addEventListener("input", fit);
    card.replaceChildren(h("div", { class: "date" }, md(m?.created_at || Date.now())), ta);
    done.hidden = false;
    editing = "memo";
    fit();
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  };
  done.addEventListener("click", () => { finish(); render(); });
  if (isNew) setTimeout(edit, 0);
  else {
    const body = h("div", { class: "body", role: "button", tabindex: "0", onClick: edit, onKeydown: (e) => { if (e.key === "Enter") edit(); } });
    let first = true;
    for (const line of m.text.split("\n")) {
      const tr = line.trim();
      if (RULE.test(tr)) { body.append(h("div", { class: "hr", role: "separator" })); continue; }
      const b = tr.startsWith("-") && tr.match(BULLET);
      if (first && tr) { body.append(h("div", { class: "first" }, b ? b[1] : line)); first = false; continue; }
      body.append(b ? h("div", { class: "li" }, b[1]) : h("div", null, line || " "));
    }
    card.append(h("div", { class: "date" }, md(m.created_at)), body);
  }
  window.onpagehide = finish;
  if (!me?.data_sync && session && !DEMO && !store.get("syncOffSeen", false)) { store.set("syncOffSeen", true); setTimeout(() => toast(S.syncOff), 400); }
  return [nav, card];
}

/** 쪽지 기록: 맨 위 빈 줄(내 줄 모양)에 쓰고 키보드의 보내기(Enter) = 그 친구에게 */
function roomView(id) {
  const room = rooms.find((r) => r.room_id === id);
  if (!room) { setTimeout(() => go(""), 0); return []; }
  const done = h("button", { class: "pill", hidden: true }, S.done);
  const nav = h("nav", { class: "nav" }, h("button", { class: "round", "aria-label": S.back, onClick: goBack }, svg(ICON.back)), done);
  const name = room.name || logTitle(id);
  const hint = !store.get("writeHintSeen", false);
  const ta = h("textarea", { rows: 1, enterkeyhint: "send", maxlength: 300, "aria-label": S.writeTo(name), placeholder: hint ? S.writeTo(name) : "", spellcheck: "false" });
  const write = h("div", { class: "ln me write" }, h("b"), ta);
  const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; };
  let sending = false, sendAfterCompose = false;
  const doSend = async () => {
    const text = ta.value.trim();
    if (!text || sending) return;
    sending = true; write.classList.add("sending"); write.classList.remove("fail");
    try {
      if (!DEMO) await send(id, text);
      else lines.set("d" + Date.now(), { id: "d" + Date.now(), room: id, me: true, text, at: Date.now() });
      ta.value = ""; ta.placeholder = ""; fit();
      store.set("writeHintSeen", true);
      drawLines();
    } catch (e) {
      console.warn(e);
      write.classList.add("fail");
      toast(S.fail);
    }
    sending = false; write.classList.remove("sending");
  };
  ta.addEventListener("input", () => { write.classList.remove("fail"); fit(); });
  ta.addEventListener("focus", () => { editing = "room"; done.hidden = false; });
  ta.addEventListener("blur", () => { editing = null; done.hidden = true; });
  ta.addEventListener("compositionend", () => { if (sendAfterCompose) { sendAfterCompose = false; setTimeout(doSend, 0); } });
  ta.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey) { sendAfterCompose = false; return; }
    e.preventDefault();
    if (e.isComposing || e.keyCode === 229) { sendAfterCompose = true; return; }
    doSend();
  });
  done.addEventListener("click", () => ta.blur());

  // 쓰는 칸은 그대로 두고 그 아래 줄만 다시 그린다 (쓰는 중에 새 쪽지가 와도 키보드가 닫히지 않게)
  const rest = h("div", { class: "lines", style: "padding: 0" });
  const box = h("div", { class: "lines" }, write, rest);
  const drawLines = () => {
    const ls = roomLines(id);
    const kids = [];
    ls.forEach((l, i) => {
      const p = ls[i - 1];
      const newDay = !p || md(p.at) !== md(l.at);
      const turn = newDay || p.me !== l.me || p.at - l.at > GAP || (!l.me && (p.fromId || p.from) !== (l.fromId || l.from));
      // 오늘 쪽지는 날짜 줄 없이, 지난 날은 '11.11 ───'
      if (newDay && new Date(l.at).toDateString() !== new Date().toDateString()) kids.push(h("div", { class: "day" }, md(l.at)));
      // 그룹방: 친구 줄 앞에 이름 첫 글자, 점은 그 사람 색 (컴퓨터 메모장과 같게)
      const m = room.group && !l.me ? (room.members || []).find((x) => x.id === l.fromId) : null;
      const who = room.group && !l.me ? (m?.name || l.from) : "";
      kids.push(h("p", { class: "ln" + (l.me ? " me" : "") + (turn ? "" : " cont") },
        h("b", who ? { style: `background:${personColor(l.fromId || who, m?.avatar, drawLines)}` } : null),
        who ? h("i", { class: "who" }, initial(who)) : null,
        h("span", null, l.text)));
    });
    rest.replaceChildren(...kids);
  };
  drawLines();
  setTimeout(markRead, 0);
  roomRedraw = drawLines;
  return [nav, h("h1", { class: "title" }, logTitle(id)), box];
}
let roomRedraw = null;

function accountSheet() {
  const close = () => dim.remove();
  const dim = h("div", { class: "dim", onClick: (e) => { if (e.target === dim) close(); } },
    h("section", { class: "sheet", role: "dialog", "aria-label": S.account },
      h("div", { class: "who" }, h("b", null, me?.nickname || ""), h("span", null, me?.email || "")),
      h("button", { class: "b white", onClick: () => { close(); groupSheet(); } }, S.group),
      h("button", { class: "b white out", onClick: () => { close(); signOut(); } }, S.logout),
      h("button", { class: "b white", onClick: close }, S.close)));
  document.body.append(dim);
}

// ── 그룹 만들기: 이름 + 친구 고르기 (나까지 8명, 컴퓨터 앱 설정과 같은 일) ──
async function groupSheet() {
  const close = () => dim.remove();
  const name = h("input", { class: "field", maxlength: 20, placeholder: S.groupPh, "aria-label": S.groupPh });
  const list = h("div", { class: "picks" });
  const picked = new Set();
  let busy = false;
  const make = async () => {
    if (busy) return;
    if (!name.value.trim()) { toast(S.needName); return name.focus(); }
    if (!picked.size) return toast(S.needPick);
    busy = true;
    try {
      if (!DEMO) { await rpc("create_group", { p_name: name.value.trim(), p_members: [...picked] }); await pullRooms(); }
      close(); toast(S.made); render();
    } catch (e) { console.warn(e); toast(String(e?.message || e).includes("TOO_MANY") ? S.tooMany : S.net); }
    busy = false;
  };
  const dim = h("div", { class: "dim", onClick: (e) => { if (e.target === dim) close(); } },
    h("section", { class: "sheet", role: "dialog", "aria-label": S.group },
      h("h2", { class: "sheet-t" }, S.group), name, list,
      h("div", { class: "two" }, h("button", { class: "b white", onClick: close }, S.cancel), h("button", { class: "b pink", onClick: make }, S.make))));
  document.body.append(dim);
  let friends = [];
  try { friends = DEMO ? [{ user_id: "u1", nickname: "민지" }, { user_id: "u2", nickname: "하준" }, { user_id: "u3", nickname: "서연" }] : await rpc("my_friends") || []; }
  catch (e) { console.warn(e); toast(S.net); }
  const draw = () => list.replaceChildren(...(friends.length ? friends.map((f) => {
    const on = picked.has(f.user_id);
    return h("button", { class: "pick", role: "checkbox", "aria-checked": String(on), onClick: () => {
      if (on) picked.delete(f.user_id); else if (picked.size >= 7) return toast(S.tooMany); else picked.add(f.user_id);
      draw();
    } },
      h("span", { class: "av", style: `--c:${personColor(f.user_id, f.avatar, draw)}` }, f.avatar ? h("img", { src: f.avatar, alt: "" }) : initial(f.nickname)),
      h("span", { class: "nm" }, f.nickname), h("span", { class: "ck" }));
  }) : [h("p", { class: "none" }, S.noFriends)]));
  draw();
}

// ── 사람마다 색 (컴퓨터 앱 shared/people.js 와 같은 규칙): 사진이 있으면 사진의 대표 색을 옅게, 없으면 12색 중 id로 하나 ──
const PALETTE = ["#F28B82", "#F6AE6B", "#F2D16B", "#B5D86A", "#7CCBA2", "#6EC6D9", "#7FA7E8", "#A98CE0", "#E59AC8", "#C9A27E", "#9AA5B1", "#D46A6A"];
const colorCache = new Map(), colorBusy = new Set();
function paletteColor(id) { let n = 0; for (const ch of String(id || "")) n = (n * 31 + ch.codePointAt(0)) >>> 0; return PALETTE[n % 12]; }
function personColor(id, avatar, onReady) {
  if (!avatar) return paletteColor(id);
  if (colorCache.has(avatar)) return colorCache.get(avatar) || paletteColor(id);
  if (!colorBusy.has(avatar)) {
    colorBusy.add(avatar);
    const img = new Image();
    img.onload = () => { colorCache.set(avatar, photoColor(img)); colorBusy.delete(avatar); onReady?.(); };
    img.onerror = () => { colorCache.set(avatar, null); colorBusy.delete(avatar); };
    img.src = avatar;
  }
  return paletteColor(id);
}
function photoColor(img) {
  try {
    const c = document.createElement("canvas"); c.width = c.height = 16;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0, w = 0;
    for (let i = 0; i < d.length; i += 4) {
      const k = 0.15 + (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255;
      r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
    }
    r /= w * 255; g /= w * 255; b /= w * 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn, l = (mx + mn) / 2;
    if (!dd) return null;
    const s = dd / (1 - Math.abs(2 * l - 1));
    const hh = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    return `hsl(${Math.round((hh * 60 + 360) % 360)} ${Math.round(Math.min(70, Math.max(35, s * 100)))}% 68%)`;
  } catch { return null; }
}
const initial = (name) => [...String(name || "").trim()][0] || "·";

// ── 시안 확인용 가짜 자료 (?demo) ──
if (DEMO) {
  const day = 86400000, now = Date.now();
  me = { nickname: "이레", email: "me@example.com", data_sync: true };
  memos = {
    a: { id: "a", text: "수학 숙제 p.42", created_at: now - day, updated_at: now - day },
    b: { id: "b", text: "장보기 목록\n- 우유 1L\n- 계란 한 판\n- 햄스터 해바라기씨\n---\n다이소에서 지퍼백도", created_at: now - 2 * day, updated_at: now - 2 * day },
  };
  rooms = [{ room_id: "room-minji", name: "민지", last_at: now }];
  titles = { "room-minji": KO ? "세탁소 들르기" : "Laundry" };
  const L = (i, mine, text, ago) => lines.set("l" + i, { id: "l" + i, room: "room-minji", me: mine, text, at: now - ago });
  L(1, true, "내일 봐", day + 3600000); L(2, false, "오늘 도서관 갈래?", 600000); L(3, true, "좋아 3시에", 480000);
  L(4, false, "숙제 다 했어?", 300000); L(5, false, "나 아직 반 남음 ㅠ", 240000);
  if (new URLSearchParams(location.search).has("group")) {
    rooms.unshift({ room_id: "g-study", name: "스터디", group: true, last_at: now,
      members: [{ id: "u1", name: "민지" }, { id: "u2", name: "하준" }, { id: "u3", name: "서연" }] });
    titles["g-study"] = KO ? "충전기 챙기기" : "Pack the charger";
    const G = (i, id, from, text, ago) => lines.set("g" + i, { id: "g" + i, room: "g-study", me: !id, text, at: now - ago, from, fromId: id });
    G(1, "u1", "민지", "오늘 도서관 몇 시에 가?", 3000000); G(2, "u2", "하준", "나 3시쯤", 2700000); G(3, "u2", "하준", "2층 창가 자리 맡아 둘게", 2600000);
    G(4, "", "", "고마워!", 2400000); G(5, "u3", "서연", "나도 4시쯤 갈 수 있어", 1800000); G(6, "u1", "민지", "끝나고 떡볶이?", 600000);
  }
}

// ── 시작 ──
window.addEventListener("hashchange", () => { editing = null; roomRedraw = null; render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(true); });
await finishGoogle();
render();
let timer = 0;
function start() {
  sync(true);
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden && session) sync(false).then(() => { if (editing === "room" && roomRedraw) roomRedraw(); }); }, POLL_MS);
}
if (session) start();
