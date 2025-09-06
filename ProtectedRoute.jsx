// src/ProtectedRoute.jsx
import React from "react";
import { Navigate } from "react-router-dom";
import { isAuthenticated } from "./auth";

/**
 * Usage:
 * <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
 *
 * If not authenticated, redirects to "/"
 */
export default function ProtectedRoute({ children }) {
  if (!isAuthenticated()) {
    // not logged in -> send to login
    return <Navigate to="/" replace />;
  }
  // logged in -> render children
  return children;
}

// import React from 'react';
// import { Navigate } from 'react-router-dom';
// import { auth } from './auth.js';


// export default function ProtectedRoute({ children }) {
// if (!auth.isAuthenticated()) {
// return <Navigate to="/login" replace />;
// }
// return children;
// }