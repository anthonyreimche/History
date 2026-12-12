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
var o = (e, t) => e.replace(/\{(\w+)\}/g, (e, n) => t?.[n] === void 0 ? e : String(t[n])), s = 12, c = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]);
function l(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => c.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function u(e, t) {
	if (e.kind === "param") return l(e.key);
	let n = t(e.key);
	if (!n) return l(e.key.slice(e.key.lastIndexOf(".") + 1));
	let r = n.label ?? l(n.localKey);
	return r.startsWith(n.stageName) ? r : `${n.stageName} › ${r}`;
}
function d(e, t) {
	if (e.kind === "param") return [e.before, e.after];
	let n = t(e.key)?.default;
	return [e.before ?? n, e.after ?? n];
}
function f(e, t) {
	return e.kind !== "bag" || !t(e.key)?.computed && !a(...d(e, t));
}
function p(e, t, n) {
	let r = e.filter((e) => f(e, t));
	if (!n) return r;
	let i = (e) => e.kind === "bag" && t(e.key)?.extensionId === n;
	return [...r.filter(i), ...r.filter((e) => !i(e))];
}
function m(e, t, n = o) {
	return e == null ? "—" : typeof e == "number" ? t ? t(e) : String(Math.round(e * 100) / 100) : typeof e == "boolean" ? n(e ? "On" : "Off") : typeof e == "string" && e.length <= 24 ? e : null;
}
function h(e, t, n) {
	if (n && e.kind === "bag" && t(e.key)) return (t, r) => n(e.key, t, r);
}
var g = {
	added: {
		named: "Mask “{name}” added",
		unnamed: "Mask added"
	},
	removed: {
		named: "Mask “{name}” removed",
		unnamed: "Mask removed"
	},
	edited: {
		named: "Mask “{name}” edited",
		unnamed: "Mask edited"
	}
};
function _(e, t, n, r = o) {
	if (e.kind === "mask") {
		let t = g[e.change];
		return e.name ? r(t.named, { name: e.name }) : r(t.unnamed);
	}
	let i = u(e, t), a = h(e, t, n), [s, c] = d(e, t).map((e) => m(e, a, r));
	return s === null || c === null ? r("{name} edited", { name: i }) : r("{name}: {before} → {after}", {
		name: i,
		before: s,
		after: c
	});
}
function v(e, t, n, r, i = o) {
	let a = p(e, t, n);
	if (a.length > 1) return i("{count} changes", { count: a.length });
	let [s] = a;
	if (!s || s.kind === "mask") return "";
	let [c, l] = d(s, t);
	if (typeof l != "number") return "";
	let u = h(s, t, r);
	if (typeof c != "number" || t(s.key)?.display?.options) return m(l, u, i) ?? "";
	if (u) return u(l - c, { change: !0 });
	let f = Math.round((l - c) * 100) / 100;
	return f > 0 ? `+${f}` : String(f);
}
function y(e, t, n, r, i, a = o) {
	if (e === 0) return a("The photo as opened");
	let c = p(t, n, r);
	if (c.length === 0) return a("No settings changed");
	let l = c.slice(0, s).map((e) => _(e, n, i, a));
	return c.length > s && l.push(a("and {count} more", { count: c.length - s })), l.join("\n");
}
//#endregion
//#region src/rt.ts
var b, x;
function S(e) {
	x = e, b = e.react;
}
//#endregion
//#region src/settings.ts
var C = "showChanges", w = "previewOnHover", T = {
	title: "History",
	fields: [{
		key: C,
		label: "Show what each step changed",
		hint: "Beside each step: how far a slider moved, or how many settings changed, such as “602 changes”. Hovering a step lists them either way.",
		type: "boolean",
		default: !0
	}, {
		key: w,
		label: "Preview a step on hover",
		hint: "Pointing at a step in the Global tab shows the photo as it was then, and moving off puts the current edit back. Nothing in the photo or its history changes.",
		type: "boolean",
		default: !0
	}]
};
function E() {
	return O(C, !0);
}
function D() {
	return O(w, !0);
}
function O(e, t) {
	return b.useSyncExternalStore((t) => x.settings.onChange((n) => n === e && t()), () => x.settings.get(e, t));
}
//#endregion
//#region src/HistoryPanel.tsx
var k = "history-panel-tabs", A = "history-panel-list", j = "history-panel-empty", M = 60, N = [{
	value: "global",
	label: "Global",
	title: "The photo's whole history: going to a step undoes or redoes every tool"
}, {
	value: "local",
	label: "Local",
	title: "The steps one extension made: going to a step moves only that extension's settings"
}], P = `
:where(.${k}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block: 0 0.5rem; }
:where(.${A}) { max-height: 20rem; overflow-y: auto; }
`, F = "History";
function I() {
	let { Panel: e } = x.components, t = x.i18n.useT();
	return /* @__PURE__ */ b.createElement(e, {
		id: F,
		title: t(F)
	}, /* @__PURE__ */ b.createElement(L, null));
}
function L() {
	let e = x.stores.useDevelopStore, t = e((e) => e.history), n = e((e) => e.editError), r = O("tab", "global"), { SegmentedControl: i } = x.ui, a = x.i18n.useT();
	return n ? /* @__PURE__ */ b.createElement(G, null, a("This photo's history couldn't be read.")) : t.length === 0 ? /* @__PURE__ */ b.createElement(G, null, a("No photo open")) : /* @__PURE__ */ b.createElement(b.Fragment, null, /* @__PURE__ */ b.createElement("div", { className: k }, /* @__PURE__ */ b.createElement(i, {
		size: "sm",
		value: r,
		onChange: (e) => x.settings.set("tab", e),
		options: N.map((e) => ({
			...e,
			label: a(e.label),
			title: a(e.title)
		}))
	}), r === "local" && /* @__PURE__ */ b.createElement(B, null)), r === "local" ? /* @__PURE__ */ b.createElement(V, { history: t }) : /* @__PURE__ */ b.createElement(R, { history: t }));
}
function R({ history: e }) {
	let t = x.stores.useDevelopStore((e) => e.historyIndex), n = x.stores.useDevelopStore((e) => e.goToHistory), r = U([e, t]), i = z(e), { List: a } = x.ui, o = x.i18n.useT();
	return /* @__PURE__ */ b.createElement("div", {
		ref: r,
		className: A
	}, /* @__PURE__ */ b.createElement(a, { ariaLabel: o("Edit history") }, e.map((r, a) => /* @__PURE__ */ b.createElement(K, {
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
	let t = D(), n = b.useRef(!1), r = b.useRef(void 0), i = b.useRef(void 0), a = b.useCallback(() => {
		clearTimeout(r.current), clearTimeout(i.current), n.current && (n.current = !1, x.stores.useDevelopStore.getState().setPreviewParams(null));
	}, []);
	b.useEffect(() => a, [
		e,
		t,
		a
	]);
	let o = (a) => {
		t && (clearTimeout(i.current), clearTimeout(r.current), r.current = setTimeout(() => {
			let t = e[a];
			n.current = !0, x.stores.useDevelopStore.getState().setPreviewParams(t.params, t.paramBag, { exact: !0 });
		}, 90));
	};
	return {
		show: o,
		enter: (e, t) => {
			t.buttons === 0 && o(e);
		},
		leave: () => {
			clearTimeout(r.current), clearTimeout(i.current), n.current && (i.current = setTimeout(a, M));
		},
		clear: a
	};
}
function B() {
	let { Select: e } = x.ui, t = x.develop.useHistorySources(), n = x.develop.useLocalHistory(x.develop.useChosenHistorySource()), r = x.i18n.useT();
	if (!n) return null;
	let i = t.some((e) => e.id === n.source) ? t : [{
		id: n.source,
		name: n.name
	}, ...t];
	return /* @__PURE__ */ b.createElement(e, {
		ariaLabel: r("Extension"),
		title: r("Whose steps to show: the extension edited last, until you pick another"),
		value: n.source,
		onChange: (e) => x.develop.chooseHistorySource(e),
		options: i.map((e) => ({
			value: e.id,
			label: e.name
		}))
	});
}
function V({ history: e }) {
	let t = x.develop.useLocalHistory(x.develop.useChosenHistorySource()), n = x.stores.useDevelopStore((e) => e.goToLocalHistory), r = U([t, t?.cursor]), { List: i } = x.ui, a = x.i18n.useT();
	if (!t) return /* @__PURE__ */ b.createElement(G, null, a("No extension has changed this photo yet"));
	let o = (e) => void n(t.source, e);
	return /* @__PURE__ */ b.createElement("div", {
		ref: r,
		className: A
	}, /* @__PURE__ */ b.createElement(i, { ariaLabel: a("{name} history", { name: t.name }) }, /* @__PURE__ */ b.createElement(K, {
		history: e,
		index: 0,
		label: e[0].label,
		title: a("{name} before its first step", { name: t.name }),
		state: t.cursor === -1 ? "current" : void 0,
		onClick: () => o(-1)
	}), t.steps.map((n, r) => /* @__PURE__ */ b.createElement(K, {
		key: n.index,
		history: e,
		index: n.index,
		label: n.label,
		state: H(t, r),
		onClick: () => o(r)
	}))));
}
var H = (e, t) => t === e.cursor ? "current" : t > e.cursor ? "redo" : void 0;
function U(e) {
	let t = b.useRef(null);
	return b.useEffect(() => {
		let e = t.current, n = e?.querySelector("[aria-current=\"step\"]");
		e && n && W(e, n);
	}, e), t;
}
function W(e, t) {
	let n = e.getBoundingClientRect(), r = t.getBoundingClientRect();
	r.top < n.top ? e.scrollTop -= n.top - r.top : r.bottom > n.bottom && (e.scrollTop += r.bottom - n.bottom);
}
function G({ children: e }) {
	let { Text: t } = x.ui;
	return /* @__PURE__ */ b.createElement("div", { className: j }, /* @__PURE__ */ b.createElement(t, {
		tone: "muted",
		size: "sm"
	}, e));
}
function K({ history: e, index: t, label: r, title: i, state: a, onClick: o, onMouseEnter: s, onMouseLeave: c, onFocus: l, onBlur: u }) {
	let { ListRow: d } = x.ui, f = x.i18n.useT(), p = E(), m = (e) => x.params.get(e), h = "format" in x.params ? x.params.format : void 0, g = n(e, t), _ = e[t], S = _?.source, C = _?.detail ?? v(g, m, S, h, f);
	return /* @__PURE__ */ b.createElement(d, {
		label: r,
		detail: p && !_?.panelSwitch ? C : void 0,
		current: a === "current",
		"aria-current": a === "current" ? "step" : void 0,
		dimmed: a === "redo",
		title: i ?? y(t, g, m, S, h, f),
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
	S(e), e.registerStylesheet({
		id: Y,
		css: P
	}), e.registerSettings(T), e.registerPanel({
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