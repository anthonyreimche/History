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
function p(e) {
	return e == null ? "—" : typeof e == "number" ? String(Math.round(e * 100) / 100) : typeof e == "boolean" ? e ? "On" : "Off" : typeof e == "string" && e.length <= 24 ? e : null;
}
function m(e, t) {
	if (e.kind === "mask") return `${e.name ? `Mask “${e.name}”` : "Mask"} ${e.change}`;
	let n = l(e, t), [r, i] = u(e, t).map(p);
	return r === null || i === null ? `${n} edited` : `${n}: ${r} → ${i}`;
}
function h(e, t, n) {
	let r = f(e, t, n);
	if (r.length > 1) return `${r.length} changes`;
	let [i] = r;
	if (!i || i.kind === "mask") return "";
	let [a, o] = u(i, t);
	if (typeof o != "number") return "";
	if (typeof a != "number") return p(o) ?? "";
	let s = Math.round((o - a) * 100) / 100;
	return s > 0 ? `+${s}` : String(s);
}
function g(e, t, n, r) {
	if (e === 0) return "The photo as opened";
	let i = f(t, n, r);
	if (i.length === 0) return "No settings changed";
	let a = i.slice(0, o).map((e) => m(e, n));
	return i.length > o && a.push(`and ${i.length - o} more`), a.join("\n");
}
//#endregion
//#region src/rt.ts
var _, v;
function y(e) {
	v = e, _ = e.react;
}
//#endregion
//#region src/settings.ts
var b = "showChanges", x = {
	title: "History",
	fields: [{
		key: b,
		label: "Show what each step changed",
		hint: "Beside each step: how far a slider moved, or how many settings changed, such as “602 changes”. Hovering a step lists them either way.",
		type: "boolean",
		default: !0
	}]
};
function S() {
	return C(b, !0);
}
function C(e, t) {
	return _.useSyncExternalStore((t) => v.settings.onChange((n) => n === e && t()), () => v.settings.get(e, t));
}
//#endregion
//#region src/HistoryPanel.tsx
var w = "history-panel-tabs", T = "history-panel-list", E = "history-panel-empty", D = [{
	value: "global",
	label: "Global",
	title: "The photo's whole history: going to a step undoes or redoes every tool"
}, {
	value: "local",
	label: "Local",
	title: "The steps one extension made: going to a step moves only that extension's settings"
}], O = `
:where(.${w}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block: 0 0.5rem; }
:where(.${T}) { max-height: 20rem; overflow-y: auto; }
`, k = "History";
function A() {
	let { Panel: e } = v.components;
	return /* @__PURE__ */ _.createElement(e, { title: k }, /* @__PURE__ */ _.createElement(j, null));
}
function j() {
	let e = v.stores.useDevelopStore, t = e((e) => e.history), n = e((e) => e.editError), r = C("tab", "global"), { SegmentedControl: i } = v.ui;
	return n ? /* @__PURE__ */ _.createElement(L, null, "This photo's history couldn't be read.") : t.length === 0 ? /* @__PURE__ */ _.createElement(L, null, "No photo open") : /* @__PURE__ */ _.createElement(_.Fragment, null, /* @__PURE__ */ _.createElement("div", { className: w }, /* @__PURE__ */ _.createElement(i, {
		size: "sm",
		value: r,
		onChange: (e) => v.settings.set("tab", e),
		options: D
	}), r === "local" && /* @__PURE__ */ _.createElement(N, null)), r === "local" ? /* @__PURE__ */ _.createElement(P, { history: t }) : /* @__PURE__ */ _.createElement(M, { history: t }));
}
function M({ history: e }) {
	let t = v.stores.useDevelopStore((e) => e.historyIndex), n = v.stores.useDevelopStore((e) => e.goToHistory), r = I([e, t]), { List: i } = v.ui;
	return /* @__PURE__ */ _.createElement("div", {
		ref: r,
		className: T
	}, /* @__PURE__ */ _.createElement(i, { ariaLabel: "Edit history" }, e.map((r, i) => /* @__PURE__ */ _.createElement(R, {
		key: i,
		history: e,
		index: i,
		label: r.label,
		state: i === t ? "current" : i > t ? "redo" : void 0,
		onClick: () => n(i)
	}))));
}
function N() {
	let { Select: e } = v.ui, t = v.develop.useHistorySources(), n = v.develop.useLocalHistory(v.develop.useChosenHistorySource());
	if (!n) return null;
	let r = t.some((e) => e.id === n.source) ? t : [{
		id: n.source,
		name: n.name
	}, ...t];
	return /* @__PURE__ */ _.createElement(e, {
		ariaLabel: "Extension",
		title: "Whose steps to show: the extension edited last, until you pick another",
		value: n.source,
		onChange: (e) => v.develop.chooseHistorySource(e),
		options: r.map((e) => ({
			value: e.id,
			label: e.name
		}))
	});
}
function P({ history: e }) {
	let t = v.develop.useLocalHistory(v.develop.useChosenHistorySource()), n = v.stores.useDevelopStore((e) => e.goToLocalHistory), r = I([t, t?.cursor]), { List: i } = v.ui;
	if (!t) return /* @__PURE__ */ _.createElement(L, null, "No extension has changed this photo yet");
	let a = (e) => void n(t.source, e);
	return /* @__PURE__ */ _.createElement("div", {
		ref: r,
		className: T
	}, /* @__PURE__ */ _.createElement(i, { ariaLabel: `${t.name} history` }, /* @__PURE__ */ _.createElement(R, {
		history: e,
		index: 0,
		label: e[0].label,
		title: `${t.name} before its first step`,
		state: t.cursor === -1 ? "current" : void 0,
		onClick: () => a(-1)
	}), t.steps.map((n, r) => /* @__PURE__ */ _.createElement(R, {
		key: n.index,
		history: e,
		index: n.index,
		label: n.label,
		state: F(t, r),
		onClick: () => a(r)
	}))));
}
var F = (e, t) => t === e.cursor ? "current" : t > e.cursor ? "redo" : void 0;
function I(e) {
	let t = _.useRef(null);
	return _.useEffect(() => {
		t.current?.querySelector("[aria-current=\"step\"]")?.scrollIntoView({ block: "nearest" });
	}, e), t;
}
function L({ children: e }) {
	let { Text: t } = v.ui;
	return /* @__PURE__ */ _.createElement("div", { className: E }, /* @__PURE__ */ _.createElement(t, {
		tone: "muted",
		size: "sm"
	}, e));
}
function R({ history: e, index: t, label: r, title: i, state: a, onClick: o }) {
	let { ListRow: s } = v.ui, c = S(), l = (e) => v.params.get(e), u = n(e, t), d = e[t]?.source;
	return /* @__PURE__ */ _.createElement(s, {
		label: r,
		detail: c ? h(u, l, d) : void 0,
		current: a === "current",
		"aria-current": a === "current" ? "step" : void 0,
		dimmed: a === "redo",
		title: i ?? g(t, u, l, d),
		onClick: o
	});
}
//#endregion
//#region src/index.tsx
var z = "history", B = `${z}.panel`, V = `${z}.styles`;
function H(e) {
	y(e), e.registerStylesheet({
		id: V,
		css: O
	}), e.registerSettings(x), e.registerPanel({
		id: B,
		title: k,
		component: A,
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
export { z as EXTENSION_ID, B as PANEL_ID, V as STYLESHEET_ID, H as activate };

//# sourceMappingURL=index.js.map