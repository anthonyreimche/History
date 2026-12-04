//#region src/diff.ts
function e(e, t) {
	let { masks: n = [], ...a } = e.params, { masks: o = [], ...s } = t.params;
	return [
		...r("param", a, s),
		...i(n, o),
		...r("bag", e.paramBag ?? {}, t.paramBag ?? {})
	];
}
var t = /* @__PURE__ */ new WeakMap();
function n(n, r) {
	if (r <= 0) return [];
	let i = n[r - 1], a = n[r], o = t.get(a);
	if (o?.prev === i) return o.changes;
	let s = e(i, a);
	return t.set(a, {
		prev: i,
		changes: s
	}), s;
}
function r(e, t, n) {
	return [.../* @__PURE__ */ new Set([...Object.keys(n), ...Object.keys(t)])].filter((e) => !a(t[e], n[e])).map((r) => ({
		kind: e,
		key: r,
		before: t[r],
		after: n[r]
	}));
}
function i(e, t) {
	let n = new Map(e.map((e) => [e.id, e])), r = new Set(t.map((e) => e.id)), i = [];
	for (let e of t) {
		let t = n.get(e.id);
		t ? a(t, e) || i.push({
			kind: "mask",
			id: e.id,
			name: e.name,
			change: "edited"
		}) : i.push({
			kind: "mask",
			id: e.id,
			name: e.name,
			change: "added"
		});
	}
	for (let t of e) r.has(t.id) || i.push({
		kind: "mask",
		id: t.id,
		name: t.name,
		change: "removed"
	});
	return i;
}
function a(e, t) {
	if (e === t || Number.isNaN(e) && Number.isNaN(t)) return !0;
	if (typeof e != "object" || typeof t != "object" || e === null || t === null || Array.isArray(e) !== Array.isArray(t)) return !1;
	let n = Object.entries(e), r = new Map(Object.entries(t));
	return n.length === r.size && n.every(([e, t]) => r.has(e) && a(t, r.get(e)));
}
//#endregion
//#region src/format.ts
var o = 12, s = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]);
function c(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => s.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function l(e, t) {
	if (e.kind === "param") return c(e.key);
	let n = t(e.key);
	if (!n) return c(e.key.slice(e.key.lastIndexOf(".") + 1));
	let r = n.label ?? c(n.localKey);
	return r.startsWith(n.stageName) ? r : `${n.stageName} › ${r}`;
}
function u(e, t) {
	if (e.kind === "param") return [e.before, e.after];
	let n = t(e.key)?.default;
	return [e.before ?? n, e.after ?? n];
}
function d(e, t) {
	return e.kind !== "bag" || !t(e.key)?.computed && !a(...u(e, t));
}
function f(e, t, n) {
	let r = e.filter((e) => d(e, t));
	if (!n) return r;
	let i = (e) => e.kind === "bag" && t(e.key)?.extensionId === n;
	return [...r.filter(i), ...r.filter((e) => !i(e))];
}
function p(e, t) {
	return e == null ? "—" : typeof e == "number" ? t ? t(e) : String(Math.round(e * 100) / 100) : typeof e == "boolean" ? e ? "On" : "Off" : typeof e == "string" && e.length <= 24 ? e : null;
}
function m(e, t, n) {
	if (n && e.kind === "bag" && t(e.key)) return (t, r) => n(e.key, t, r);
}
function h(e, t, n) {
	if (e.kind === "mask") return `${e.name ? `Mask “${e.name}”` : "Mask"} ${e.change}`;
	let r = l(e, t), i = m(e, t, n), [a, o] = u(e, t).map((e) => p(e, i));
	return a === null || o === null ? `${r} edited` : `${r}: ${a} → ${o}`;
}
function g(e, t, n, r) {
	let i = f(e, t, n);
	if (i.length > 1) return `${i.length} changes`;
	let [a] = i;
	if (!a || a.kind === "mask") return "";
	let [o, s] = u(a, t);
	if (typeof s != "number") return "";
	let c = m(a, t, r);
	if (typeof o != "number") return p(s, c) ?? "";
	if (c) return c(s - o, { change: !0 });
	let l = Math.round((s - o) * 100) / 100;
	return l > 0 ? `+${l}` : String(l);
}
function _(e, t, n, r, i) {
	if (e === 0) return "The photo as opened";
	let a = f(t, n, r);
	if (a.length === 0) return "No settings changed";
	let s = a.slice(0, o).map((e) => h(e, n, i));
	return a.length > o && s.push(`and ${a.length - o} more`), s.join("\n");
}
//#endregion
//#region src/rt.ts
var v, y;
function b(e) {
	y = e, v = e.react;
}
//#endregion
//#region src/settings.ts
var x = "showChanges", S = {
	title: "History",
	fields: [{
		key: x,
		label: "Show what each step changed",
		hint: "Beside each step: how far a slider moved, or how many settings changed, such as “602 changes”. Hovering a step lists them either way.",
		type: "boolean",
		default: !0
	}]
};
function C() {
	return w(x, !0);
}
function w(e, t) {
	return v.useSyncExternalStore((t) => y.settings.onChange((n) => n === e && t()), () => y.settings.get(e, t));
}
//#endregion
//#region src/HistoryPanel.tsx
var T = "history-panel-tabs", E = "history-panel-list", D = "history-panel-empty", O = [{
	value: "global",
	label: "Global",
	title: "The photo's whole history: going to a step undoes or redoes every tool"
}, {
	value: "local",
	label: "Local",
	title: "The steps one extension made: going to a step moves only that extension's settings"
}], k = `
:where(.${T}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block: 0 0.5rem; }
:where(.${E}) { max-height: 20rem; overflow-y: auto; }
`, A = "History";
function j() {
	let { Panel: e } = y.components;
	return /* @__PURE__ */ v.createElement(e, { title: A }, /* @__PURE__ */ v.createElement(M, null));
}
function M() {
	let e = y.stores.useDevelopStore, t = e((e) => e.history), n = e((e) => e.editError), r = w("tab", "global"), { SegmentedControl: i } = y.ui;
	return n ? /* @__PURE__ */ v.createElement(R, null, "This photo's history couldn't be read.") : t.length === 0 ? /* @__PURE__ */ v.createElement(R, null, "No photo open") : /* @__PURE__ */ v.createElement(v.Fragment, null, /* @__PURE__ */ v.createElement("div", { className: T }, /* @__PURE__ */ v.createElement(i, {
		size: "sm",
		value: r,
		onChange: (e) => y.settings.set("tab", e),
		options: O
	}), r === "local" && /* @__PURE__ */ v.createElement(P, null)), r === "local" ? /* @__PURE__ */ v.createElement(F, { history: t }) : /* @__PURE__ */ v.createElement(N, { history: t }));
}
function N({ history: e }) {
	let t = y.stores.useDevelopStore((e) => e.historyIndex), n = y.stores.useDevelopStore((e) => e.goToHistory), r = L([e, t]), { List: i } = y.ui;
	return /* @__PURE__ */ v.createElement("div", {
		ref: r,
		className: E
	}, /* @__PURE__ */ v.createElement(i, { ariaLabel: "Edit history" }, e.map((r, i) => /* @__PURE__ */ v.createElement(z, {
		key: i,
		history: e,
		index: i,
		label: r.label,
		state: i === t ? "current" : i > t ? "redo" : void 0,
		onClick: () => n(i)
	}))));
}
function P() {
	let { Select: e } = y.ui, t = y.develop.useHistorySources(), n = y.develop.useLocalHistory(y.develop.useChosenHistorySource());
	if (!n) return null;
	let r = t.some((e) => e.id === n.source) ? t : [{
		id: n.source,
		name: n.name
	}, ...t];
	return /* @__PURE__ */ v.createElement(e, {
		ariaLabel: "Extension",
		title: "Whose steps to show: the extension edited last, until you pick another",
		value: n.source,
		onChange: (e) => y.develop.chooseHistorySource(e),
		options: r.map((e) => ({
			value: e.id,
			label: e.name
		}))
	});
}
function F({ history: e }) {
	let t = y.develop.useLocalHistory(y.develop.useChosenHistorySource()), n = y.stores.useDevelopStore((e) => e.goToLocalHistory), r = L([t, t?.cursor]), { List: i } = y.ui;
	if (!t) return /* @__PURE__ */ v.createElement(R, null, "No extension has changed this photo yet");
	let a = (e) => void n(t.source, e);
	return /* @__PURE__ */ v.createElement("div", {
		ref: r,
		className: E
	}, /* @__PURE__ */ v.createElement(i, { ariaLabel: `${t.name} history` }, /* @__PURE__ */ v.createElement(z, {
		history: e,
		index: 0,
		label: e[0].label,
		title: `${t.name} before its first step`,
		state: t.cursor === -1 ? "current" : void 0,
		onClick: () => a(-1)
	}), t.steps.map((n, r) => /* @__PURE__ */ v.createElement(z, {
		key: n.index,
		history: e,
		index: n.index,
		label: n.label,
		state: I(t, r),
		onClick: () => a(r)
	}))));
}
var I = (e, t) => t === e.cursor ? "current" : t > e.cursor ? "redo" : void 0;
function L(e) {
	let t = v.useRef(null);
	return v.useEffect(() => {
		t.current?.querySelector("[aria-current=\"step\"]")?.scrollIntoView({ block: "nearest" });
	}, e), t;
}
function R({ children: e }) {
	let { Text: t } = y.ui;
	return /* @__PURE__ */ v.createElement("div", { className: D }, /* @__PURE__ */ v.createElement(t, {
		tone: "muted",
		size: "sm"
	}, e));
}
function z({ history: e, index: t, label: r, title: i, state: a, onClick: o }) {
	let { ListRow: s } = y.ui, c = C(), l = (e) => y.params.get(e), u = "format" in y.params ? y.params.format : void 0, d = n(e, t), f = e[t]?.source;
	return /* @__PURE__ */ v.createElement(s, {
		label: r,
		detail: c ? g(d, l, f, u) : void 0,
		current: a === "current",
		"aria-current": a === "current" ? "step" : void 0,
		dimmed: a === "redo",
		title: i ?? _(t, d, l, f, u),
		onClick: o
	});
}
//#endregion
//#region src/index.tsx
var B = "history", V = `${B}.panel`, H = `${B}.styles`;
function U(e) {
	b(e), e.registerStylesheet({
		id: H,
		css: k
	}), e.registerSettings(S), e.registerPanel({
		id: V,
		title: A,
		component: j,
		defaultDock: {
			module: "develop",
			direction: "left",
			order: 3,
			width: 240,
			height: 220
		},
		modules: ["develop"]
	});
}
//#endregion
export { B as EXTENSION_ID, V as PANEL_ID, H as STYLESHEET_ID, U as activate };

//# sourceMappingURL=index.js.map