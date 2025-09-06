// src/Dashboard.jsx
import React, { useEffect, useState } from "react";
import StarRating from "./StarRating";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import "./Dashboard.css";

const FALLBACK_KEY = "dashboard_stores_v1";
const COLORS = ["#4F46E5", "#F59E0B", "#10B981", "#EF4444"];

// The guaranteed 4 stores you asked for
const GUARANTEED_STORES = [
  { id: "dominos", name: "Domino's", address: "City Plaza", avg_rating: 4.2, rating_count: 320, description: "Worldwide pizza delivery leader." },
  { id: "dmart",   name: "D-Mart",    address: "Retail Park, Mumbai", avg_rating: 3.9, rating_count: 210, description: "Value-focused supermarket chain." },
  { id: "lenscart",name: "LensCart",  address: "Optics Street", avg_rating: 4.0, rating_count: 150, description: "Eyewear & optical retail chain." },
  { id: "boat",    name: "Boat",      address: "Gadgets Lane", avg_rating: 4.1, rating_count: 410, description: "Consumer electronics & audio brand." },
];

function normalizeServerStore(s, idx) {
  return {
    id: s.store_id ?? s.id ?? `srv-${idx}`,
    name: s.store_name ?? s.name ?? `Store ${idx + 1}`,
    address: s.address ?? s.location ?? "",
    avg_rating: parseFloat(s.avg_rating ?? s.cached_rating ?? 0) || 0,
    rating_count: s.rating_count ?? s.count_rating ?? 0,
    description: s.description ?? "",
  };
}

export default function Dashboard() {
  const [stores, setStores] = useState(() => {
    // try persisted fallback first
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    // default to guaranteed set initially
    return GUARANTEED_STORES;
  });

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const token = localStorage.getItem("token");

  // helper to ensure the 4 guaranteed stores exist in the list (merge by name)
  function ensureGuaranteed(list) {
    // map existing by lowercase name for matching
    const existingByName = {};
    list.forEach((s) => {
      if (s.name) existingByName[s.name.toString().toLowerCase()] = s;
    });

    // start with existing list
    const merged = [...list];

    // for each guaranteed store, if missing, push it
    GUARANTEED_STORES.forEach((g) => {
      if (!existingByName[g.name.toLowerCase()]) {
        // if server gave some stores but missing this one, add guaranteed item
        merged.push({ ...g });
      }
    });

    // optional: sort guaranteed ones to top in the exact order requested
    const order = GUARANTEED_STORES.map((g) => g.name.toLowerCase());
    const guaranteedPresent = merged.filter((m) => order.includes(m.name.toLowerCase()));
    const others = merged.filter((m) => !order.includes(m.name.toLowerCase()));
    // keep guaranteed ones in requested order, then the rest
    const sortedGuaranteed = order.map((name) => guaranteedPresent.find((g) => g.name.toLowerCase() === name)).filter(Boolean);
    return [...sortedGuaranteed, ...others];
  }

  async function fetchStores() {
    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/stores", { headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      if (!res.ok) throw new Error("non-200");
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        // server returned nothing — fallback to guaranteed stores
        const fallback = GUARANTEED_STORES;
        setStores(fallback);
        try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(fallback)); } catch {}
        return;
      }
      // normalize server items
      const mapped = data.map(normalizeServerStore);
      // ensure guaranteed stores presence and merge
      const merged = ensureGuaranteed(mapped);
      setStores(merged);
      try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(merged)); } catch {}
    } catch (err) {
      // fetch failed — use persisted fallback if present, else guaranteed set
      try {
        const raw = localStorage.getItem(FALLBACK_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = ensureGuaranteed(parsed);
          setStores(merged);
        } else {
          setStores(GUARANTEED_STORES);
        }
      } catch (e) {
        setStores(GUARANTEED_STORES);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchStores(); /* eslint-disable-next-line */ }, []);

  // rating update (keeps previous optimistic behaviour)
  async function handleRatingChange(storeId, newRating) {
    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        const prevCount = s.rating_count || 0;
        const prevAvg = s.avg_rating || 0;
        const newCount = prevCount + 1;
        const newAvg = (prevAvg * prevCount + newRating) / newCount;
        return { ...s, avg_rating: parseFloat(newAvg.toFixed(2)), rating_count: newCount };
      })
    );

    try {
      const payload = { store_id: storeId, rating: newRating };
      const res = await fetch("http://localhost:5000/rate-store", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await fetchStores();
      } else {
        // keep optimistic local state
      }
    } catch (err) {
      // keep optimistic local state
    }
  }

  // derived chart data
  const barData = stores.map((s) => ({ name: s.name, rating: s.avg_rating }));
  const ratedCount = stores.filter((s) => s.avg_rating > 0).length;
  const pieData = [{ name: "Rated Stores", value: ratedCount }, { name: "Unrated Stores", value: Math.max(0, stores.length - ratedCount) }];
  const totalStores = stores.length;
  const avgRating = totalStores > 0 ? (stores.reduce((acc, s) => acc + (s.avg_rating || 0), 0) / totalStores).toFixed(1) : "0.0";

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <h2 className="logo">StoreRatings</h2>
        <ul className="menu">
          <li className={activeTab === "dashboard" ? "active" : ""} onClick={() => setActiveTab("dashboard")}>Dashboard</li>
          <li className={activeTab === "stores" ? "active" : ""} onClick={() => setActiveTab("stores")}>Stores</li>
          <li>Reports</li>
          <li onClick={() => { localStorage.removeItem(FALLBACK_KEY); fetchStores(); }}>Reset Data</li>
        </ul>
      </aside>

      <div className="main-content">
        <div className="main-inner">
          <header className="topbar">
            <input className="search" placeholder="Search..." />
            <div className="profile">👤</div>
          </header>

          {loading && <div style={{ padding: 12 }}>Loading stores…</div>}

          {activeTab === "dashboard" && (
            <>
              <div className="rating-section">
                <h3>Rate the Stores</h3>
                <div className="rating-grid">
                  {stores.map((store) => (
                    <div key={store.id} className="rating-card">
                      <div className="store-meta">
                        <div className="store-title">{store.name}</div>
                        <div className="store-sub">{store.address}</div>
                      </div>

                      <div className="rating-controls">
                        <StarRating rating={store.avg_rating} onChange={(val) => handleRatingChange(store.id, val)} />
                        <div className="rating-info">
                          <span className="avg">{store.avg_rating ? store.avg_rating.toFixed(2) : "—"}</span>
                          <span className="count">({store.rating_count} ratings)</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="cards">
                <div className="card blue"><h3>Total Stores</h3><p>{totalStores}</p></div>
                <div className="card orange"><h3>Rated Stores</h3><p>{ratedCount}</p></div>
                <div className="card yellow"><h3>Average Rating</h3><p>{avgRating}</p></div>
              </div>

              <div className="charts">
                <div className="chart-box">
                  <h3>Store Ratings Overview</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={barData}>
                      <XAxis dataKey="name" interval={0} tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 5]} />
                      <Tooltip />
                      <Bar dataKey="rating" fill="#4F46E5" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="chart-box">
                  <h3>Rated vs Unrated</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={80} label>
                        {pieData.map((entry, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                      </Pie>
                      <Legend verticalAlign="bottom" height={36} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {activeTab === "stores" && (
            <div style={{ padding: 8 }}>
              <h3>All stores</h3>
              <div className="rating-grid" style={{ marginTop: 12 }}>
                {stores.map((s) => (
                  <div key={s.id} className="rating-card">
                    <div className="store-meta">
                      <div className="store-title">{s.name}</div>
                      <div className="store-sub">{s.address}</div>
                    </div>
                    <div className="rating-controls">
                      <StarRating rating={s.avg_rating} editable={false} />
                      <div className="rating-info">
                        <span className="avg">{s.avg_rating ? s.avg_rating.toFixed(2) : "—"}</span>
                        <span className="count">({s.rating_count} ratings)</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
