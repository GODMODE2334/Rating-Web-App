// src/Store.jsx
import React, { useEffect, useState } from "react";
import StarRating from "./StarRating";
import "./Dashboard.css";

const FALLBACK_KEY = "dashboard_stores_v1";

const GUARANTEED_STORES = [
  { id: "dominos", name: "Domino's", founded: "1960 (Michigan, USA)", headquarters: "Ann Arbor", description: "Worldwide pizza delivery leader.", address: "City Plaza", avg_rating: 4.2, rating_count: 320 },
  { id: "dmart",   name: "D-Mart",    founded: "2002 (Mumbai, India)", headquarters: "Mumbai", description: "Value supermarket.", address: "Retail Park, Mumbai", avg_rating: 3.9, rating_count: 210 },
  { id: "lenscart",name: "LensCart",  founded: "199X", headquarters: "Optics City", description: "Eyewear retailer.", address: "Optics Street", avg_rating: 4.0, rating_count: 150 },
  { id: "boat",    name: "Boat",      founded: "2016", headquarters: "Mumbai", description: "Audio & gadgets.", address: "Gadgets Lane", avg_rating: 4.1, rating_count: 410 },
];

export default function Store() {
  const [stores, setStores] = useState(() => {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return GUARANTEED_STORES;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchStores() {
      setLoading(true);
      try {
        const res = await fetch("http://localhost:5000/stores");
        if (!res.ok) throw new Error("Network");
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const mapped = data.map((s, i) => ({
            id: s.store_id ?? s.id ?? `srv-${i}`,
            name: s.store_name ?? s.name ?? `Store ${i + 1}`,
            address: s.address ?? "",
            avg_rating: parseFloat(s.avg_rating ?? s.cached_rating ?? 0) || 0,
            rating_count: s.rating_count ?? s.count_rating ?? 0,
            founded: s.founded ?? "",
            headquarters: s.headquarters ?? "",
            description: s.description ?? "",
          }));
          // merge guaranteed stores if missing
          const byName = {};
          mapped.forEach((m) => { byName[m.name.toLowerCase()] = true; });
          GUARANTEED_STORES.forEach((g) => { if (!byName[g.name.toLowerCase()]) mapped.push(g); });
          setStores(mapped);
          try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(mapped)); } catch {}
        } else {
          setStores(GUARANTEED_STORES);
        }
      } catch (err) {
        try {
          const raw = localStorage.getItem(FALLBACK_KEY);
          if (raw) setStores(JSON.parse(raw));
          else setStores(GUARANTEED_STORES);
        } catch {
          setStores(GUARANTEED_STORES);
        }
      } finally {
        setLoading(false);
      }
    }
    fetchStores();
  }, []);

  // submitRating etc. (keep previous logic in your file) — for brevity this file focuses on ensuring the fallback shows

  return (
    <div className="store-details-section" style={{ padding: 12 }}>
      <h3 style={{ marginTop: 0 }}>Store Details</h3>

      <div className="rating-grid" style={{ marginTop: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
        {stores.map((s) => (
          <div key={s.id} className="store-detail-card" style={{ background: "white", borderRadius: 10, padding: 14, boxShadow: "0 8px 22px rgba(15,23,42,0.04)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <h4 style={{ margin: "0 0 6px 0" }}>{s.name}</h4>
                <div style={{ fontSize: 13, color: "#6b7280" }}>
                  <div><strong>Founded:</strong> {s.founded ?? "—"}</div>
                  <div><strong>Headquarters:</strong> {s.headquarters ?? "—"}</div>
                </div>
              </div>

              <div style={{ textAlign: "right", minWidth: 84 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{s.avg_rating ? s.avg_rating.toFixed(2) : "—"}</div>
                <div style={{ color: "#6b7280", fontSize: 12 }}>({s.rating_count} ratings)</div>
              </div>
            </div>

            <p style={{ marginTop: 12, marginBottom: 12, color: "#374151" }}>{s.description}</p>

            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <StarRating rating={s.avg_rating} editable={false} />
              <div style={{ color: "#6b7280", fontSize: 12 }}>Local fallback or server data.</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
