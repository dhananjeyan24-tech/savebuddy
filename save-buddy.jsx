import React, { useState, useEffect, useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import {
  Wallet, Calendar, CalendarDays, Plus, Trash2, Pencil, X,
  UtensilsCrossed, Bus, ShoppingBag, Send, ChevronDown, ChevronUp,
  CheckCircle2, Leaf, Moon, Sun, Download, LogOut, TrendingDown, TrendingUp, Minus, Lock, User
} from "lucide-react";

const CATEGORIES = {
  Food: { color: "#2FA35C", light: "#E7F6ED", icon: UtensilsCrossed, subblocks: ["Breakfast", "Lunch", "Dinner"] },
  Transport: { color: "#3A8DDE", light: "#E9F2FD", icon: Bus, subblocks: ["Bus", "Auto", "Petrol", "Other"] },
  Extras: { color: "#F0B429", light: "#FDF4E2", icon: ShoppingBag, subblocks: ["Snacks", "Shopping", "Recharge", "Other"] },
  GPay: { color: "#6C5CE7", light: "#EFEBFD", icon: Send, subblocks: ["Sent to Friend", "Bill Payment", "Other"] },
};

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function fmtDate(str) {
  const d = new Date(str + "T00:00:00");
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function nextDateStr(str) {
  const d = new Date(str + "T00:00:00");
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
function startOfWeek(str) {
  const d = new Date(str + "T00:00:00");
  const day = d.getDay();
  d.setDate(d.getDate() + ((day === 0 ? -6 : 1) - day));
  return d;
}
function monthKey(str) { return str.slice(0, 7); }
function yearKey(str) { return str.slice(0, 4); }
function monthLabel(mk) {
  const [y, m] = mk.split("-");
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

export default function SaveBuddy() {
  const [authChecked, setAuthChecked] = useState(false);
  const [account, setAccount] = useState(null); // {username, password}
  const [loggedIn, setLoggedIn] = useState(false);

  const [days, setDays] = useState(null); // { [date]: { note, entries: [] } }
  const [activeDate, setActiveDate] = useState(null);
  const [dark, setDark] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarTab, setCalendarTab] = useState("months");
  const [openMonth, setOpenMonth] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [form, setForm] = useState({ category: "Food", subblock: "Breakfast", amount: "", note: "" });
  const [editingId, setEditingId] = useState(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");

  // ---- Load auth ----
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("savebuddy-auth", false);
        if (res && res.value) setAccount(JSON.parse(res.value));
      } catch (e) {
        // no account yet
      }
      setAuthChecked(true);
    })();
  }, []);

  // ---- Load app data (only after login) ----
  useEffect(() => {
    if (!loggedIn) return;
    (async () => {
      try {
        const res = await window.storage.get("savebuddy-data", false);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setDays(parsed.days || {});
          setActiveDate(parsed.activeDate || todayStr());
        } else {
          setDays({});
          setActiveDate(todayStr());
        }
      } catch (e) {
        setDays({});
        setActiveDate(todayStr());
      }
      setLoading(false);
    })();
  }, [loggedIn]);

  useEffect(() => {
    if (!loggedIn || loading || !days || !activeDate) return;
    (async () => {
      try {
        const result = await window.storage.set("savebuddy-data", JSON.stringify({ days, activeDate }), false);
        setSaveError(!result);
      } catch (e) {
        setSaveError(true);
      }
    })();
  }, [days, activeDate, loading, loggedIn]);

  useEffect(() => {
    if (days && activeDate) setNoteDraft(days[activeDate]?.note || "");
  }, [activeDate]); // eslint-disable-line

  const activeDay = (days && activeDate && days[activeDate]) || { note: "", entries: [] };
  const activeEntries = activeDay.entries || [];

  const allEntries = useMemo(() => {
    if (!days) return [];
    return Object.entries(days).flatMap(([date, day]) => (day.entries || []).map((e) => ({ ...e, date })));
  }, [days]);

  const spentToday = useMemo(() => activeEntries.reduce((s, e) => s + Number(e.amount), 0), [activeEntries]);

  const spentWeek = useMemo(() => {
    if (!activeDate) return 0;
    const weekStart = startOfWeek(activeDate);
    return allEntries.filter((e) => {
      const d = new Date(e.date + "T00:00:00");
      return d >= weekStart && d <= new Date(activeDate + "T00:00:00");
    }).reduce((s, e) => s + Number(e.amount), 0);
  }, [allEntries, activeDate]);

  const spentMonth = useMemo(() => {
    if (!activeDate) return 0;
    const mk = monthKey(activeDate);
    return allEntries.filter((e) => monthKey(e.date) === mk).reduce((s, e) => s + Number(e.amount), 0);
  }, [allEntries, activeDate]);

  const monthEntries = useMemo(() => {
    if (!activeDate) return [];
    const mk = monthKey(activeDate);
    return allEntries.filter((e) => monthKey(e.date) === mk);
  }, [allEntries, activeDate]);

  const categoryTotals = useMemo(() => {
    const totals = { Food: 0, Transport: 0, Extras: 0, GPay: 0 };
    monthEntries.forEach((e) => { totals[e.category] = (totals[e.category] || 0) + Number(e.amount); });
    return totals;
  }, [monthEntries]);

  const subblockTotals = useMemo(() => {
    const totals = {};
    Object.keys(CATEGORIES).forEach((cat) => {
      totals[cat] = {};
      CATEGORIES[cat].subblocks.forEach((sb) => (totals[cat][sb] = 0));
    });
    monthEntries.forEach((e) => {
      if (totals[e.category]) totals[e.category][e.subblock] = (totals[e.category][e.subblock] || 0) + Number(e.amount);
    });
    return totals;
  }, [monthEntries]);

  const pieData = Object.entries(categoryTotals).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value, color: CATEGORIES[name].color }));
  const totalMonth = pieData.reduce((s, d) => s + d.value, 0);

  // ---- Monthly / yearly history ----
  const monthlyTotals = useMemo(() => {
    const map = {};
    allEntries.forEach((e) => { const mk = monthKey(e.date); map[mk] = (map[mk] || 0) + Number(e.amount); });
    return Object.entries(map).sort(([a], [b]) => (a < b ? -1 : 1));
  }, [allEntries]);

  const yearlyTotals = useMemo(() => {
    const map = {};
    allEntries.forEach((e) => { const yk = yearKey(e.date); map[yk] = (map[yk] || 0) + Number(e.amount); });
    return Object.entries(map).sort(([a], [b]) => (a < b ? -1 : 1));
  }, [allEntries]);

  const daysInMonth = (mk) => {
    const map = {};
    allEntries.filter((e) => monthKey(e.date) === mk).forEach((e) => { map[e.date] = (map[e.date] || 0) + Number(e.amount); });
    return Object.entries(map).sort(([a], [b]) => (a < b ? -1 : 1));
  };

  function comparisonNote(curr, prev, currLabel, prevLabel) {
    if (prev === undefined) return null;
    if (curr === prev) return { text: `Same as ${prevLabel}`, dir: "same" };
    const diff = Math.abs(curr - prev);
    return curr < prev
      ? { text: `₹${diff} less than ${prevLabel}`, dir: "down" }
      : { text: `₹${diff} more than ${prevLabel}`, dir: "up" };
  }

  function openAddModal() {
    setEditingId(null);
    setForm({ category: "Food", subblock: "Breakfast", amount: "", note: "" });
    setModalOpen(true);
  }
  function openEditModal(entry) {
    setEditingId(entry.id);
    setForm({ category: entry.category, subblock: entry.subblock, amount: String(entry.amount), note: entry.note });
    setModalOpen(true);
  }
  function saveExpense() {
    if (!form.amount || Number(form.amount) <= 0 || !form.note.trim()) return;
    setDays((prev) => {
      const day = prev[activeDate] || { note: "", entries: [] };
      let list = [...(day.entries || [])];
      if (editingId) {
        const idx = list.findIndex((e) => e.id === editingId);
        if (idx !== -1) list[idx] = { ...list[idx], ...form, amount: Number(form.amount) };
      } else {
        list.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), category: form.category, subblock: form.subblock, amount: Number(form.amount), note: form.note.trim() });
      }
      return { ...prev, [activeDate]: { ...day, entries: list } };
    });
    setModalOpen(false);
  }
  function deleteEntry(id) {
    setDays((prev) => {
      const day = prev[activeDate] || { note: "", entries: [] };
      return { ...prev, [activeDate]: { ...day, entries: (day.entries || []).filter((e) => e.id !== id) } };
    });
  }
  function completeDay() {
    const next = nextDateStr(activeDate);
    setDays((prev) => (prev[next] ? prev : { ...prev, [next]: { note: "", entries: [] } }));
    setActiveDate(next);
    setConfirmComplete(false);
  }
  function saveNote() {
    setDays((prev) => {
      const day = prev[activeDate] || { note: "", entries: [] };
      return { ...prev, [activeDate]: { ...day, note: noteDraft } };
    });
  }
  function downloadData() {
    const rows = [["Date", "Category", "Sub-block", "Amount", "Note"]];
    Object.entries(days).sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([date, day]) => {
      (day.entries || []).forEach((e) => rows.push([date, e.category, e.subblock, String(e.amount), e.note || ""]));
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "save-buddy-data.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const theme = dark
    ? { bg: "#0F1512", card: "#17201B", cardBorder: "#25302A", text: "#EAF3EC", subtext: "#9CB3A6", input: "#1C2620" }
    : { bg: "#F4FAF6", card: "#FFFFFF", cardBorder: "#E5EFE8", text: "#17241C", subtext: "#6B7C72", input: "#F7FAF8" };

  // ---- Auth screens ----
  if (!authChecked) {
    return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400, color: "#6B7280", fontFamily: "system-ui" }}>Loading…</div>;
  }
  if (!loggedIn) {
    return <LoginScreen theme={theme} account={account} setAccount={setAccount} setLoggedIn={setLoggedIn} />;
  }
  if (loading || !days) {
    return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400, color: "#6B7280", fontFamily: "system-ui" }}>Loading Save Buddy…</div>;
  }

  return (
    <div style={{ fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif", background: theme.bg, color: theme.text, minHeight: "100%", paddingBottom: 32, transition: "background 0.3s, color 0.3s" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #2FA35C 0%, #1E7A45 100%)", padding: "20px 20px 28px", borderRadius: "0 0 24px 24px", color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ background: "rgba(255,255,255,0.18)", padding: 8, borderRadius: 12 }}>
              <Leaf size={22} />
            </div>
            <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: -0.3 }}>Save Buddy</span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setCalendarOpen(true)} style={headerIconBtn}>
              <Calendar size={16} />
            </button>
            <button onClick={() => setDark((d) => !d)} style={headerIconBtn}>
              {dark ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button onClick={() => setLoggedIn(false)} style={headerIconBtn}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
        <div style={{ marginTop: 14, fontSize: 13, opacity: 0.9 }}>{fmtDate(activeDate)}</div>
      </div>

      <div style={{ padding: "0 16px", marginTop: -18 }}>
        {/* Summary cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
          <SummaryCard theme={theme} icon={<Wallet size={18} color="white" />} label="Spent Today" value={spentToday} />
          <SummaryCard theme={theme} icon={<Calendar size={18} color="white" />} label="Spent This Week" value={spentWeek} />
          <SummaryCard theme={theme} icon={<CalendarDays size={18} color="white" />} label="Spent This Month" value={spentMonth} />
        </div>

        {/* Pie chart + Add expense */}
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 12, marginTop: 14 }}>
          <div style={cardStyle(theme)}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Spending Breakdown (This Month)</div>
            {pieData.length === 0 ? (
              <div style={{ color: theme.subtext, fontSize: 13, padding: "30px 0", textAlign: "center" }}>No expenses yet this month.</div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                <div style={{ width: 140, height: 140, flexShrink: 0 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={pieData} dataKey="value" innerRadius={0} outerRadius={68} startAngle={90} endAngle={-270}>
                        {pieData.map((entry, i) => <Cell key={i} fill={entry.color} stroke="none" />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {pieData.map((d) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: d.color, display: "inline-block" }} />
                      <span style={{ minWidth: 68 }}>{d.name}</span>
                      <span style={{ fontWeight: 600 }}>₹{d.value}</span>
                      <span style={{ color: theme.subtext }}>({totalMonth ? Math.round((d.value / totalMonth) * 100) : 0}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={cardStyle(theme)}>
            <div style={{ fontWeight: 600, marginBottom: 10 }}>Add Expense</div>
            <button onClick={openAddModal} style={primaryBtnStyle}>
              <Plus size={16} /> Add Expense
            </button>
            <button onClick={() => setConfirmComplete(true)} style={outlineBtnStyle}>
              <CheckCircle2 size={16} /> Complete Day
            </button>
          </div>
        </div>

        {/* Recent transactions */}
        <div style={{ ...cardStyle(theme), marginTop: 14 }}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>
            Today's Transactions <span style={{ color: theme.subtext, fontWeight: 400 }}>({fmtDate(activeDate)})</span>
          </div>
          {activeEntries.length === 0 ? (
            <div style={{ color: theme.subtext, fontSize: 13, padding: "16px 0", textAlign: "center" }}>No expenses logged today yet.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {activeEntries.map((e) => {
                const Icon = CATEGORIES[e.category].icon;
                return (
                  <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ background: CATEGORIES[e.category].color, borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Icon size={16} color="white" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{e.subblock}</div>
                      <div style={{ fontSize: 12, color: theme.subtext, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.note}</div>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>₹{e.amount}</div>
                    <button onClick={() => openEditModal(e)} style={iconBtnStyle(theme)}><Pencil size={14} /></button>
                    <button onClick={() => deleteEntry(e.id)} style={{ ...iconBtnStyle(theme), color: "#E14B4B" }}><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Daily note */}
        <div style={{ ...cardStyle(theme), marginTop: 14 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Note ( {fmtDate(activeDate)} )</div>
          <textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onBlur={saveNote}
            placeholder="Write anything about today — what you plan to spend on, or how the day went…"
            style={{ ...inputStyle(theme), minHeight: 70, resize: "vertical", fontFamily: "inherit" }}
          />
          <button onClick={downloadData} style={{ ...outlineBtnStyle, marginTop: 10 }}>
            <Download size={16} /> Download My Data
          </button>
        </div>

        {/* Categories */}
        <div style={{ ...cardStyle(theme), marginTop: 14 }}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>Categories (This Month)</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {Object.entries(CATEGORIES).map(([cat, cfg]) => {
              const Icon = cfg.icon;
              const isOpen = expanded[cat];
              return (
                <div key={cat} style={{ border: `1px solid ${theme.cardBorder}`, borderRadius: 10, overflow: "hidden" }}>
                  <button onClick={() => setExpanded((p) => ({ ...p, [cat]: !p[cat] }))} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: cfg.light, border: "none", padding: "10px 12px", cursor: "pointer" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, color: cfg.color, fontWeight: 700, fontSize: 13 }}>
                      <Icon size={16} /> {cat.toUpperCase()}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, color: cfg.color, fontWeight: 600, fontSize: 13 }}>
                      Total: ₹{categoryTotals[cat] || 0}
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </button>
                  {isOpen && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 8, padding: 12, background: theme.card }}>
                      {cfg.subblocks.map((sb) => (
                        <div key={sb} style={{ textAlign: "center" }}>
                          <div style={{ fontSize: 12, color: cfg.color, fontWeight: 600 }}>{sb}</div>
                          <div style={{ fontSize: 12, color: theme.subtext }}>₹{subblockTotals[cat]?.[sb] || 0}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {saveError && <div style={{ marginTop: 12, fontSize: 12, color: "#E14B4B", textAlign: "center" }}>Couldn't save your data — please try again.</div>}
      </div>

      {/* Add/Edit modal */}
      {modalOpen && (
        <div style={overlayStyle} onClick={() => setModalOpen(false)}>
          <div style={{ ...cardStyle(theme), width: "100%", maxWidth: 420, borderRadius: "20px 20px 0 0", padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{editingId ? "Edit Expense" : "Add Expense"}</div>
              <button onClick={() => setModalOpen(false)} style={iconBtnStyle(theme)}><X size={18} /></button>
            </div>

            <label style={labelStyle(theme)}>Category</label>
            <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              {Object.entries(CATEGORIES).map(([cat, cfg]) => {
                const Icon = cfg.icon;
                const active = form.category === cat;
                return (
                  <button key={cat} onClick={() => setForm((f) => ({ ...f, category: cat, subblock: cfg.subblocks[0] }))}
                    style={{ flex: "1 1 45%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px 6px", borderRadius: 10, border: active ? `2px solid ${cfg.color}` : `1px solid ${theme.cardBorder}`, background: active ? cfg.light : theme.input, color: active ? cfg.color : theme.text, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                    <Icon size={14} /> {cat}
                  </button>
                );
              })}
            </div>

            <label style={labelStyle(theme)}>Sub-block</label>
            <select value={form.subblock} onChange={(e) => setForm((f) => ({ ...f, subblock: e.target.value }))} style={inputStyle(theme)}>
              {CATEGORIES[form.category].subblocks.map((sb) => <option key={sb} value={sb}>{sb}</option>)}
            </select>

            <label style={labelStyle(theme)}>Amount (₹)</label>
            <input type="number" min="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} placeholder="0" style={inputStyle(theme)} />

            <label style={labelStyle(theme)}>Note</label>
            <input type="text" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="What was it for?" style={inputStyle(theme)} />

            <button onClick={saveExpense} disabled={!form.amount || Number(form.amount) <= 0 || !form.note.trim()}
              style={{ width: "100%", marginTop: 14, background: "#2FA35C", color: "white", border: "none", borderRadius: 10, padding: "12px 0", fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: !form.amount || Number(form.amount) <= 0 || !form.note.trim() ? 0.5 : 1 }}>
              Save Expense
            </button>
          </div>
        </div>
      )}

      {/* Complete day confirm */}
      {confirmComplete && (
        <div style={{ ...overlayStyle, alignItems: "center" }} onClick={() => setConfirmComplete(false)}>
          <div style={{ ...cardStyle(theme), maxWidth: 340, textAlign: "center", margin: 20 }} onClick={(e) => e.stopPropagation()}>
            <CheckCircle2 size={32} color="#2FA35C" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Complete {fmtDate(activeDate)}?</div>
            <div style={{ fontSize: 13, color: theme.subtext, marginBottom: 16 }}>You spent ₹{spentToday} today. This locks the day and starts {fmtDate(nextDateStr(activeDate))}.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setConfirmComplete(false)} style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: `1px solid ${theme.cardBorder}`, background: "transparent", color: theme.text, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
              <button onClick={completeDay} style={{ flex: 1, padding: "10px 0", borderRadius: 10, border: "none", background: "#2FA35C", color: "white", fontWeight: 700, cursor: "pointer" }}>Complete</button>
            </div>
          </div>
        </div>
      )}

      {/* Calendar / History modal */}
      {calendarOpen && (
        <div style={overlayStyle} onClick={() => { setCalendarOpen(false); setOpenMonth(null); }}>
          <div style={{ ...cardStyle(theme), width: "100%", maxWidth: 460, maxHeight: "80vh", overflowY: "auto", borderRadius: "20px 20px 0 0", padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>History & Comparison</div>
              <button onClick={() => { setCalendarOpen(false); setOpenMonth(null); }} style={iconBtnStyle(theme)}><X size={18} /></button>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button onClick={() => setCalendarTab("months")} style={tabBtnStyle(theme, calendarTab === "months")}>Months</button>
              <button onClick={() => setCalendarTab("years")} style={tabBtnStyle(theme, calendarTab === "years")}>Years</button>
            </div>

            {calendarTab === "months" && (
              monthlyTotals.length === 0 ? (
                <div style={{ color: theme.subtext, fontSize: 13, textAlign: "center", padding: "20px 0" }}>No data yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {monthlyTotals.map(([mk, total], i) => {
                    const prev = i > 0 ? monthlyTotals[i - 1] : null;
                    const cmp = prev ? comparisonNote(total, prev[1], monthLabel(mk), monthLabel(prev[0])) : null;
                    const isOpen = openMonth === mk;
                    return (
                      <div key={mk} style={{ border: `1px solid ${theme.cardBorder}`, borderRadius: 10, overflow: "hidden" }}>
                        <button onClick={() => setOpenMonth(isOpen ? null : mk)} style={{ width: "100%", background: theme.input, border: "none", padding: "10px 12px", cursor: "pointer", textAlign: "left" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontWeight: 600, fontSize: 13 }}>{monthLabel(mk)}</span>
                            <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 13 }}>
                              ₹{total} {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </span>
                          </div>
                          {cmp && (
                            <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, marginTop: 4, color: cmp.dir === "down" ? "#2FA35C" : cmp.dir === "up" ? "#E14B4B" : theme.subtext }}>
                              {cmp.dir === "down" ? <TrendingDown size={12} /> : cmp.dir === "up" ? <TrendingUp size={12} /> : <Minus size={12} />}
                              {cmp.text}
                            </div>
                          )}
                        </button>
                        {isOpen && (
                          <div style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                            {daysInMonth(mk).map(([date, amt]) => (
                              <div key={date} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: theme.subtext }}>
                                <span>{fmtDate(date)}</span>
                                <span style={{ fontWeight: 600, color: theme.text }}>₹{amt}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {calendarTab === "years" && (
              yearlyTotals.length === 0 ? (
                <div style={{ color: theme.subtext, fontSize: 13, textAlign: "center", padding: "20px 0" }}>No data yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {yearlyTotals.map(([yk, total], i) => {
                    const prev = i > 0 ? yearlyTotals[i - 1] : null;
                    const cmp = prev ? comparisonNote(total, prev[1], yk, prev[0]) : null;
                    return (
                      <div key={yk} style={{ border: `1px solid ${theme.cardBorder}`, borderRadius: 10, padding: "10px 12px", background: theme.input }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{yk}</span>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>₹{total}</span>
                        </div>
                        {cmp && (
                          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, marginTop: 4, color: cmp.dir === "down" ? "#2FA35C" : cmp.dir === "up" ? "#E14B4B" : theme.subtext }}>
                            {cmp.dir === "down" ? <TrendingDown size={12} /> : cmp.dir === "up" ? <TrendingUp size={12} /> : <Minus size={12} />}
                            {cmp.text}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LoginScreen({ theme, account, setAccount, setLoggedIn }) {
  const isSignup = !account;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!username.trim() || !password) { setError("Enter a username and password."); return; }
    if (isSignup) {
      if (password !== confirm) { setError("Passwords don't match."); return; }
      const newAccount = { username: username.trim(), password };
      try {
        const result = await window.storage.set("savebuddy-auth", JSON.stringify(newAccount), false);
        if (!result) { setError("Couldn't save your login — try again."); return; }
        setAccount(newAccount);
        setLoggedIn(true);
      } catch (e) {
        setError("Couldn't save your login — try again.");
      }
    } else {
      if (username.trim() === account.username && password === account.password) {
        setLoggedIn(true);
      } else {
        setError("Incorrect username or password.");
      }
    }
  }

  return (
    <div style={{ fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif", background: "linear-gradient(135deg, #2FA35C 0%, #1E7A45 100%)", minHeight: 480, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: theme.card, borderRadius: 20, padding: 28, width: "100%", maxWidth: 360, boxShadow: "0 10px 30px rgba(0,0,0,0.2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginBottom: 6 }}>
          <div style={{ background: "#E7F6ED", padding: 10, borderRadius: 14 }}>
            <Leaf size={26} color="#2FA35C" />
          </div>
        </div>
        <div style={{ textAlign: "center", fontWeight: 700, fontSize: 20, color: theme.text }}>Save Buddy</div>
        <div style={{ textAlign: "center", fontSize: 13, color: theme.subtext, marginBottom: 20 }}>
          {isSignup ? "Create your login to get started" : "Log in to your account"}
        </div>

        <label style={labelStyle(theme)}>Username</label>
        <div style={{ position: "relative" }}>
          <User size={15} style={{ position: "absolute", left: 10, top: 12, color: theme.subtext }} />
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your name" style={{ ...inputStyle(theme), paddingLeft: 32 }} />
        </div>

        <label style={labelStyle(theme)}>Password</label>
        <div style={{ position: "relative" }}>
          <Lock size={15} style={{ position: "absolute", left: 10, top: 12, color: theme.subtext }} />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" style={{ ...inputStyle(theme), paddingLeft: 32 }} />
        </div>

        {isSignup && (
          <>
            <label style={labelStyle(theme)}>Confirm Password</label>
            <div style={{ position: "relative" }}>
              <Lock size={15} style={{ position: "absolute", left: 10, top: 12, color: theme.subtext }} />
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••" style={{ ...inputStyle(theme), paddingLeft: 32 }} />
            </div>
          </>
        )}

        {error && <div style={{ color: "#E14B4B", fontSize: 12, marginTop: 8 }}>{error}</div>}

        <button onClick={handleSubmit} style={{ width: "100%", marginTop: 18, background: "#2FA35C", color: "white", border: "none", borderRadius: 10, padding: "12px 0", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {isSignup ? "Create Account" : "Log In"}
        </button>
      </div>
    </div>
  );
}

function SummaryCard({ theme, icon, label, value }) {
  return (
    <div style={cardStyle(theme)}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ background: "#2FA35C", borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</div>
        <div>
          <div style={{ fontSize: 12, color: theme.subtext }}>{label}</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>₹{value}</div>
        </div>
      </div>
    </div>
  );
}

const headerIconBtn = { display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.18)", border: "none", borderRadius: "50%", width: 32, height: 32, color: "white", cursor: "pointer" };
const overlayStyle = { position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 };
const primaryBtnStyle = { width: "100%", background: "#2FA35C", color: "white", border: "none", borderRadius: 10, padding: "12px 0", fontWeight: 600, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer" };
const outlineBtnStyle = { width: "100%", marginTop: 10, background: "transparent", color: "#2FA35C", border: "1.5px solid #2FA35C", borderRadius: 10, padding: "10px 0", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer" };

function cardStyle(theme) { return { background: theme.card, border: `1px solid ${theme.cardBorder}`, borderRadius: 14, padding: 14 }; }
function iconBtnStyle(theme) { return { background: "transparent", border: `1px solid ${theme.cardBorder}`, borderRadius: 8, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: theme.text, flexShrink: 0 }; }
function labelStyle(theme) { return { fontSize: 12, color: theme.subtext, marginBottom: 4, display: "block", marginTop: 10 }; }
function inputStyle(theme) { return { width: "100%", padding: "10px 12px", borderRadius: 10, border: `1px solid ${theme.cardBorder}`, background: theme.input, color: theme.text, fontSize: 14, boxSizing: "border-box" }; }
function tabBtnStyle(theme, active) { return { flex: 1, padding: "8px 0", borderRadius: 8, border: active ? "none" : `1px solid ${theme.cardBorder}`, background: active ? "#2FA35C" : "transparent", color: active ? "white" : theme.text, fontWeight: 600, fontSize: 13, cursor: "pointer" }; }
