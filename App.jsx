import React from "react";
import { Routes, Route, Link } from "react-router-dom";
import Login from "./login.jsx";
import SignUp from "./signUp.jsx";
import Dashboard from "./Dashboard.jsx";
import Store from "./Store.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import "./App.css";
// inside your <Routes> ... </Routes>
<Route path="/signup" element={<SignUp />} />


export default function App() {
  return (
    <div className="app">
      <nav className="topnav">
        <Link to="/">Home</Link>
        <Link to="/stores">Stores</Link>
        <Link to="/dashboard">Dashboard</Link>
      </nav>

      <main>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/stores" element={<Store />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
