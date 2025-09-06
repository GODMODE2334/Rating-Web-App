// src/signUp.jsx
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./signUp.css";

export default function SignUp() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // error object: { message, details, status }
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !email.trim() || !password) {
      setError({ message: "Please fill name, email and password." });
      return;
    }

    setSubmitting(true);

    try {
      // 1) Call /signup
      const signRes = await fetch("http://localhost:5000/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), email: email.trim(), password }),
      });

      // Try to parse JSON body safely
      let signData = null;
      try { signData = await signRes.json(); } catch (e) { signData = null; }

      if (!signRes.ok) {
        // Provide detailed message to user and console
        const msg = signData?.error || signData?.message || `HTTP ${signRes.status}`;
        setError({ message: "Signup failed", details: msg, status: signRes.status });
        setSubmitting(false);
        return;
      }

      // Successful signup; now try to login automatically
      const loginRes = await fetch("http://localhost:5000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      let loginData = null;
      try { loginData = await loginRes.json(); } catch (e) { loginData = null; }

      if (!loginRes.ok) {
        // Signup worked, login failed: show message and navigate to login
        const msg = loginData?.error || loginData?.message || `HTTP ${loginRes.status}`;
        setError({ message: "Account created — login failed", details: msg, status: loginRes.status });
        setSubmitting(false);
        // navigate to login so user can manually sign in
        navigate("/login");
        return;
      }

      // Save token and optional user
      if (loginData?.token) localStorage.setItem("token", loginData.token);
      if (loginData?.user) localStorage.setItem("user", JSON.stringify(loginData.user));

      // All good — navigate to dashboard
      setSubmitting(false);
      navigate("/dashboard");
    } catch (err) {
      // This is the network / CORS / fetch exception path
      // err.message usually contains useful hint (e.g. "Failed to fetch" or CORS)
      setError({ message: "Network error — please try again.", details: String(err.message) });
      console.error("Signup/network error:", err);
      setSubmitting(false);
    }
  }

  return (
    <div className="signup-page" style={{ maxWidth: 480, margin: "40px auto", padding: 20 }}>
      <h2 style={{ textAlign: "center" }}>Create an account</h2>

      {error && (
        <div style={{ background: "#fde68a", color: "#92400e", padding: 10, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ fontWeight: 700 }}>{error.message}</div>
          {error.status && <div>HTTP: {error.status}</div>}
          {error.details && <div style={{ marginTop: 6, fontSize: 13, color: "#5b4636" }}>{error.details}</div>}
        </div>
      )}

      <form onSubmit={handleSubmit} className="signup-form" style={{ display: "grid", gap: 12 }}>
        <label>
          <div style={{ fontSize: 14, marginBottom: 6 }}>Name</div>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your name" required disabled={submitting}
            style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid rgba(0,0,0,0.08)" }} />
        </label>

        <label>
          <div style={{ fontSize: 14, marginBottom: 6 }}>Email</div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" type="email" required disabled={submitting}
            style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid rgba(0,0,0,0.08)" }} />
        </label>

        <label>
          <div style={{ fontSize: 14, marginBottom: 6 }}>Password</div>
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a secure password" type="password" required minLength={6} disabled={submitting}
            style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid rgba(0,0,0,0.08)" }} />
        </label>

        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <button type="submit" disabled={submitting}
            style={{ flex: 1, padding: "10px 12px", borderRadius: 8, border: 0, background: "#4f46e5", color: "white", cursor: "pointer" }}>
            {submitting ? "Creating account…" : "Create account"}
          </button>

          <Link to="/login" style={{ alignSelf: "center", color: "#4f46e5", textDecoration: "none" }}>
            Already have an account?
          </Link>
        </div>
      </form>
    </div>
  );
}

// inside src/signUp.jsx - simplified signup -> use token if returned
async function handleSubmit(e) {
  e.preventDefault();
  setError(null);
  if (!username.trim() || !email.trim() || !password) {
    setError({ message: "Please fill name, email and password." });
    return;
  }
  setSubmitting(true);

  try {
    const signRes = await fetch("http://localhost:5000/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.trim(), email: email.trim(), password }),
    });

    const signData = await signRes.json().catch(() => null);

    if (!signRes.ok) {
      setError({ message: "Signup failed", details: signData?.error || signData?.message || `HTTP ${signRes.status}` });
      setSubmitting(false);
      return;
    }

    // If server returned token, store it
    if (signData?.token) {
      localStorage.setItem("token", signData.token);
    }
    if (signData?.user) {
      localStorage.setItem("user", JSON.stringify(signData.user));
    } else {
      // optional: fetch user from /login flow if server didn't return user
    }

    setSubmitting(false);
    navigate("/dashboard");
  } catch (err) {
    setError({ message: "Network error — please try again.", details: String(err.message) });
    setSubmitting(false);
  }
}
