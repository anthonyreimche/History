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
	if (typeof o != "number" || t(a.key)?.display?.options) return p(s, c) ?? "";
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
var x = "showChanges", S = "previewOnHover", C = {
	title: "History",
	fields: [{
		key: x,
		label: "Show what each step changed",
		hint: "Beside each step: how far a slider moved, or how many settings changed, such as “602 changes”. Hovering a step lists them either way.",
		type: "boolean",
		default: !0
	}, {
		key: S,
		label: "Preview a step on hover",
		hint: "Pointing at a step in the Global tab shows the photo as it was then, and moving off puts the current edit back. Nothing in the photo or its history changes.",
		type: "boolean",
		default: !0
	}]
};
function w() {
	return E(x, !0);
}
function T() {
	return E(S, !0);
}
function E(e, t) {
	return v.useSyncExternalStore((t) => y.settings.onChange((n) => n === e && t()), () => y.settings.get(e, t));
}
//#endregion
//#region src/HistoryPanel.tsx
var D = "history-panel-tabs", O = "history-panel-list", k = "history-panel-empty", A = 60, j = [
	"ArrowUp",
	"ArrowDown",
	"Home",
	"End"
];
function M(e) {
	if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !j.includes(e.key)) return;
	e.preventDefault(), e.stopPropagation();
	let t = [...e.currentTarget.querySelectorAll("li > button")], n = t.indexOf(document.activeElement), r = t.length - 1;
	t[e.key === "Home" ? 0 : e.key === "End" ? r : Math.min(r, Math.max(0, n + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
}
var N = [{
	value: "global",
	label: "Global",
	title: "The photo's whole history: going to a step undoes or redoes every tool"
}, {
	value: "local",
	label: "Local",
	title: "The steps one extension made: going to a step moves only that extension's settings"
}], P = `
:where(.${D}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block: 0 0.5rem; }
:where(.${O}) { max-height: 20rem; overflow-y: auto; }
`, F = "History";
function I() {
	let { Panel: e } = y.components;
	return /* @__PURE__ */ v.createElement(e, { title: F }, /* @__PURE__ */ v.createElement(L, null));
}
function L() {
	let e = y.stores.useDevelopStore, t = e((e) => e.history), n = e((e) => e.editError), r = E("tab", "global"), { SegmentedControl: i } = y.ui;
	return n ? /* @__PURE__ */ v.createElement(G, null, "This photo's history couldn't be read.") : t.length === 0 ? /* @__PURE__ */ v.createElement(G, null, "No photo open") : /* @__PURE__ */ v.createElement(v.Fragment, null, /* @__PURE__ */ v.createElement("div", { className: D }, /* @__PURE__ */ v.createElement(i, {
		size: "sm",
		value: r,
		onChange: (e) => y.settings.set("tab", e),
		options: N
	}), r === "local" && /* @__PURE__ */ v.createElement(B, null)), r === "local" ? /* @__PURE__ */ v.createElement(V, { history: t }) : /* @__PURE__ */ v.createElement(R, { history: t }));
}
function R({ history: e }) {
	let t = y.stores.useDevelopStore((e) => e.historyIndex), n = y.stores.useDevelopStore((e) => e.goToHistory), r = U([e, t]), i = z(e), { List: a } = y.ui;
	return /* @__PURE__ */ v.createElement("div", {
		ref: r,
		className: O,
		"data-own-keys": j.join(" "),
		onKeyDown: M
	}, /* @__PURE__ */ v.createElement(a, { ariaLabel: "Edit history" }, e.map((r, a) => /* @__PURE__ */ v.createElement(K, {
		key: a,
		history: e,
		index: a,
		label: r.label,
		state: a === t ? "current" : a > t ? "redo" : void 0,
		onClick: () => {
			i.clear(), n(a);
		},
		onMouseEnter: (e) => i.enter(a, e),
		onMouseLeave: i.leave,
		onFocus: () => i.show(a),
		onBlur: i.leave
	}))));
}
function z(e) {
	let t = T(), n = v.useRef(!1), r = v.useRef(void 0), i = v.useRef(void 0), a = v.useCallback(() => {
		clearTimeout(r.current), clearTimeout(i.current), n.current && (n.current = !1, y.stores.useDevelopStore.getState().setPreviewParams(null));
	}, []);
	v.useEffect(() => a, [
		e,
		t,
		a
	]);
	let o = (a) => {
		t && (clearTimeout(i.current), clearTimeout(r.current), r.current = setTimeout(() => {
			let t = e[a];
			n.current = !0, y.stores.useDevelopStore.getState().setPreviewParams(t.params, t.paramBag, { exact: !0 });
		}, 90));
	};
	return {
		show: o,
		enter: (e, t) => {
			t.buttons === 0 && o(e);
		},
		leave: () => {
			clearTimeout(r.current), clearTimeout(i.current), n.current && (i.current = setTimeout(a, A));
		},
		clear: a
	};
}
function B() {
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
function V({ history: e }) {
	let t = y.develop.useLocalHistory(y.develop.useChosenHistorySource()), n = y.stores.useDevelopStore((e) => e.goToLocalHistory), r = U([t, t?.cursor]), { List: i } = y.ui;
	if (!t) return /* @__PURE__ */ v.createElement(G, null, "No extension has changed this photo yet");
	let a = (e) => void n(t.source, e);
	return /* @__PURE__ */ v.createElement("div", {
		ref: r,
		className: O,
		"data-own-keys": j.join(" "),
		onKeyDown: M
	}, /* @__PURE__ */ v.createElement(i, { ariaLabel: `${t.name} history` }, /* @__PURE__ */ v.createElement(K, {
		history: e,
		index: 0,
		label: e[0].label,
		title: `${t.name} before its first step`,
		state: t.cursor === -1 ? "current" : void 0,
		onClick: () => a(-1)
	}), t.steps.map((n, r) => /* @__PURE__ */ v.createElement(K, {
		key: n.index,
		history: e,
		index: n.index,
		label: n.label,
		state: H(t, r),
		onClick: () => a(r)
	}))));
}
var H = (e, t) => t === e.cursor ? "current" : t > e.cursor ? "redo" : void 0;
function U(e) {
	let t = v.useRef(null);
	return v.useEffect(() => {
		let e = t.current, n = e?.querySelector("[aria-current=\"step\"]");
		e && n && W(e, n);
	}, e), t;
}
function W(e, t) {
	let n = e.getBoundingClientRect(), r = t.getBoundingClientRect();
	r.top < n.top ? e.scrollTop -= n.top - r.top : r.bottom > n.bottom && (e.scrollTop += r.bottom - n.bottom);
}
function G({ children: e }) {
	let { Text: t } = y.ui;
	return /* @__PURE__ */ v.createElement("div", { className: k }, /* @__PURE__ */ v.createElement(t, {
		tone: "muted",
		size: "sm"
	}, e));
}
function K({ history: e, index: t, label: r, title: i, state: a, onClick: o, onMouseEnter: s, onMouseLeave: c, onFocus: l, onBlur: u }) {
	let { ListRow: d } = y.ui, f = w(), p = (e) => y.params.get(e), m = "format" in y.params ? y.params.format : void 0, h = n(e, t), b = e[t]?.source;
	return /* @__PURE__ */ v.createElement(d, {
		label: r,
		detail: f && !e[t]?.panelSwitch ? g(h, p, b, m) : void 0,
		current: a === "current",
		"aria-current": a === "current" ? "step" : void 0,
		dimmed: a === "redo",
		title: i ?? _(t, h, p, b, m),
		onClick: o,
		onMouseEnter: s,
		onMouseLeave: c,
		onFocus: l,
		onBlur: u
	});
}
//#endregion
//#region src/index.tsx
var q = "history", J = `${q}.panel`, Y = `${q}.styles`;
function X(e) {
	b(e), e.registerStylesheet({
		id: Y,
		css: P
	}), e.registerSettings(C), e.registerPanel({
		id: J,
		title: F,
		component: I,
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
export { q as EXTENSION_ID, J as PANEL_ID, Y as STYLESHEET_ID, X as activate };

//# sourceMappingURL=index.js.map