// src/components/StoreList.jsx
import React, { useEffect, useState } from "react";
import StarRating from "./StarRating";

export default function StoreList() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("http://localhost:5000/stores");
    const data = await res.json();
    setStores(data);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function submitRating(storeId, rating) {
    // get user_id from localStorage (set on login/signup). For production, send JWT instead.
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const user_id = user?.id || null;

    const res = await fetch("http://localhost:5000/rate-store", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: storeId, rating, user_id })
    });
    const json = await res.json();
    if (json.success) {
      // refresh
      await load();
    } else {
      alert("Error submitting rating: " + (json.error || json.details || "unknown"));
    }
  }

  if (loading) return <div>Loading stores…</div>;
  return (
    <div>
      {stores.map(store => (
        <div key={store.store_id} style={{ padding:12, marginBottom:12, background:"#0f172a", borderRadius:8 }}>
          <h3 style={{ color:"#facc15" }}>{store.store_name}</h3>
          <p>{store.category} · {store.address}</p>
          <p>Owner: {store.owner_name || "Unassigned"}</p>
          <p>Avg: {store.avg_rating} ({store.rating_count} ratings)</p>

          <div style={{ display:"flex", gap:12, alignItems:"center" }}>
            <StarRating value={0} onChange={(val) => submitRating(store.store_id, val)} />
            <small style={{ color:"#9CA3AF" }}>Click a star to submit</small>
          </div>
        </div>
      ))}
    </div>
  );
}
