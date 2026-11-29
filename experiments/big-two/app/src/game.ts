// The one connection the app has at a time: a table on the phone (practice) or a room on the server.
// Screens read it with useGame(); it outlives screen changes, so leaving a screen never drops a game.
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Table } from "../../engine.js";

// Where the rooms live. Empty means online play isn't switched on yet.
// On the web build, ?server= overrides it for testing against a local worker.
const webServer = Platform.OS === "web" && typeof location !== "undefined" ? new URLSearchParams(location.search).get("server") : null;
export const SERVER: string = webServer || "";

export type Seat = { name: string; bot: boolean; away: boolean; score: number; count: number; passed: boolean } | null;
export type Result = { rule: "last" | "first"; winner: number; order?: number[]; change: number[]; left: number[]; hands: number[][] };
export type View = {
  t: "state"; code: string; mode: "private" | "public"; rule: "last" | "first"; phase: "waiting" | "playing" | "over";
  round: number; you: number; size: number; order: number[]; startsAt: number; nextAt: number; now: number;
  seats: Seat[]; turn: number; deadline: number;
  lead: { seat: number; cards: number[]; name: string } | null;
  firstPlay: boolean; firstCard: number; last: { seat: number; pass?: boolean; cards?: number[] } | null;
  result: Result | null; hand: number[];
};
export type Reaction = { key: number; seat: number; e: string };

type Conn = { send(msg: object): void; close(): void; room: string };

const store = {
  view: null as View | null,
  skew: 0,
  toast: "",
  reactions: [] as Reaction[],
  status: "idle" as "idle" | "connecting" | "open" | "lost",
};
let conn: Conn | null = null;
const listeners = new Set<() => void>();
let snapshot = { ...store };
function emit() { snapshot = { ...store }; listeners.forEach(l => l()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const useGame = () => useSyncExternalStore(subscribe, () => snapshot, () => snapshot);

// ---- who you are ----
export const me = { id: "", name: "" };
export async function loadMe() {
  const [id, name] = await Promise.all([AsyncStorage.getItem("bigtwo:id"), AsyncStorage.getItem("bigtwo:name")]);
  me.id = id || Math.random().toString(36).slice(2) + Date.now().toString(36);
  me.name = name || "";
  if (!id) AsyncStorage.setItem("bigtwo:id", me.id);
}
export function setName(name: string) {
  me.name = name.trim().slice(0, 14);
  AsyncStorage.setItem("bigtwo:name", me.name);
}

// ---- toasts and haptics ----
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string) {
  store.toast = text; emit();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { store.toast = ""; emit(); }, 1800);
}
export const buzz = {
  pick: () => Platform.OS !== "web" && Haptics.selectionAsync().catch(() => {}),
  play: () => Platform.OS !== "web" && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  turn: () => Platform.OS !== "web" && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  win: () => Platform.OS !== "web" && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  nope: () => Platform.OS !== "web" && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};

// ---- messages from the table ----
let reactKey = 0;
function onMessage(msg: any) {
  if (msg.t === "full") {
    // a public table filled first: quietly find the next one; a friend's room really is full
    const room = conn?.room || "";
    leave();
    if (/^P[A-Z0-9]{7}$/.test(room)) quickRoom().then(c => router.replace(`/room/${c}`)).catch(() => { toast("Couldn't reach the lobby"); router.replace("/"); });
    else { toast("That table is full"); router.replace("/"); }
    return;
  }
  if (msg.t === "nope") { buzz.nope(); toast(msg.why); return; }
  if (msg.t === "react") {
    const r = { key: ++reactKey, seat: msg.seat, e: msg.e };
    store.reactions = [...store.reactions, r]; emit();
    setTimeout(() => { store.reactions = store.reactions.filter(x => x.key !== r.key); emit(); }, 1900);
    return;
  }
  if (msg.t !== "state") return;
  const prev = store.view;
  store.skew = msg.now - Date.now();
  store.view = msg;
  store.status = "open";
  if (prev && msg.phase === "playing") {
    if (msg.turn === msg.you && prev.turn !== msg.you) buzz.turn();
    if (msg.last && JSON.stringify(prev.last) !== JSON.stringify(msg.last) && !msg.last.pass && msg.last.seat !== msg.you) buzz.play();
  }
  emit();
}

// ---- connecting ----
export const PRACTICE = "practice";
export function practice(rule: "last" | "first" = "last") {
  leave();
  // engine.js is plain JS shared with the server, so its options aren't typed here
  const table: any = new Table({ code: "", mode: "private", rule, turnSeconds: 600, send: (id: string, msg: object) => { if (id === me.id) onMessage(msg); } } as any);
  table.join(me.id, me.name || "You");
  conn = {
    room: PRACTICE,
    send(msg) { setTimeout(() => table.handle(me.id, msg), 0); },
    close() { table.cancel(); table.send = () => {}; },
  };
  table.start();
}

export function join(room: string) {
  if (conn && conn.room === room) return;
  leave();
  if (!SERVER) { toast("Online rooms aren't switched on yet"); return; }
  let ws: WebSocket, closed = false, tries = 0, ping: ReturnType<typeof setInterval> | undefined;
  const url = SERVER.replace(/^http/, "ws") + `/ws?room=${encodeURIComponent(room)}&id=${encodeURIComponent(me.id)}&name=${encodeURIComponent(me.name || "Player")}`;
  store.status = "connecting"; emit();
  const open = () => {
    ws = new WebSocket(url);
    ws.onopen = () => { tries = 0; ping = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 20000); };
    ws.onmessage = e => { try { onMessage(JSON.parse(String(e.data))); } catch {} };
    // retry on close or on error, once per attempt (a failed reconnect can fire only "error"),
    // for about a minute: long enough to ride out a server update
    let again = false;
    const retry = (code?: number) => {
      if (again) return;
      again = true;
      clearInterval(ping);
      if (closed || code === 4000 || code === 4001) return;
      if (++tries > 20) { store.status = "lost"; toast("Lost the connection"); emit(); return; }
      if (tries === 1 || tries % 5 === 0) toast("Reconnecting…");
      setTimeout(open, Math.min(5000, 300 * tries));
    };
    ws.onerror = () => retry();
    ws.onclose = e => retry(e.code);
  };
  open();
  conn = {
    room,
    send(msg) { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); },
    close() { closed = true; clearInterval(ping); setTimeout(() => { try { ws.close(); } catch {} }, 50); },
  };
}

// Leaving on purpose: in a public game this places you last.
export function leave() {
  if (conn) { conn.send({ t: "leave" }); conn.close(); }
  conn = null;
  store.view = null; store.reactions = []; store.status = "idle";
  emit();
}

// Close this room's game, unless something newer already replaced it (Next game mounts the new room first).
export function leaveRoom(room: string) { if (conn && conn.room === room) leave(); }

export const send = (msg: object) => conn && conn.send(msg);

// a hook for browser tests of the web build
if (Platform.OS === "web" && typeof window !== "undefined") (window as any).__b2 = { get view() { return store.view; }, send };
export const now = () => Date.now() + store.skew;

async function api(path: string) {
  const r = await fetch(SERVER + path, { cache: "no-store" } as RequestInit);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<{ code: string }>;
}
export const newRoom = () => api("/new").then(r => r.code);
export const onlineCount = () => (fetch(SERVER + "/online", { cache: "no-store" } as RequestInit).then(r => r.json()) as Promise<{ online: number }>).then(r => r.online);
export const quickRoom = () => api("/quick").then(r => r.code);
