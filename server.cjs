// backend/server.cjs
const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;
const SECRET_KEY = process.env.SECRET_KEY || "supersecretkey"; // change in production!

app.use(cors());
app.use(express.json());

// PostgreSQL connection
const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "ratings_db1",
  password: "root",
  port: 5432,
});

/* -------------------------
   Helper: get user from JWT
   ------------------------- */
function getUserFromReq(req) {
  const auth = req.headers?.authorization;
  if (!auth) return null;
  const parts = auth.split(" ");
  if (parts.length !== 2) return null;
  const scheme = parts[0];
  const token = parts[1];
  if (!/^Bearer$/i.test(scheme)) return null;
  try {
    const payload = jwt.verify(token, SECRET_KEY);
    return payload; // should contain { id, role, ... } from sign
  } catch (err) {
    return null;
  }
}

/* =======================
   Basic root & health
   ======================= */
app.get("/", (req, res) => {
  res.send("Hello from Express + PostgreSQL 🚀");
});

/* =======================
   USERS + AUTH
   ======================= */

// Signup
// inside backend/server.cjs - updated signup route
app.post("/signup", async (req, res) => {
  const { username, email, password, role_id } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: "username, email and password required" });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password, role_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role_id`,
      [username, email, hashedPassword, role_id || 2]
    );

    const user = result.rows[0];

    // Immediately sign a JWT for the new user
    const token = jwt.sign({ id: user.id, role: user.role_id, name: user.name }, SECRET_KEY, {
      expiresIn: "7d",
    });

    return res.status(201).json({ message: "User created", user, token });
  } catch (err) {
    console.error("Signup error:", err);
    // detect unique-constraint on email (Postgres error code 23505)
    if (err.code === "23505") {
      return res.status(409).json({ error: "Email already registered" });
    }
    return res.status(500).json({ error: "Error creating user", details: err.message });
  }
});


// Login
app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "email and password required" });

  try {
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);

    if (result.rows.length === 0) {
      return res.status(400).json({ message: "User not found" });
    }

    const user = result.rows[0];
    const isValid = await bcrypt.compare(password, user.password);

    if (!isValid) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user.id, role: user.role_id, name: user.name }, SECRET_KEY, {
      expiresIn: "1h",
    });

    res.json({ message: "Login successful", token });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Error logging in", details: err.message });
  }
});

/* =======================
   STORES (single GET)
   ======================= */

// GET /stores
// Returns list of stores with average rating and rating count (mapped to frontend expectations)
app.get("/stores", async (req, res) => {
  try {
    const q = `
      SELECT s.id AS store_id,
             s.store_name,
             s.category,
             s.address,
             s.contact_email,
             COALESCE(r_stats.avg_rating, 0)::numeric(3,2) AS avg_rating,
             COALESCE(r_stats.count_rating, 0) AS rating_count,
             u.id AS owner_id,
             u.name AS owner_name,
             u.email AS owner_email
      FROM store_listings s
      LEFT JOIN (
         SELECT store_id, AVG(rating)::numeric(3,2) AS avg_rating, COUNT(*) AS count_rating
         FROM ratings
         GROUP BY store_id
      ) r_stats ON r_stats.store_id = s.id
      LEFT JOIN users u ON s.owner_id = u.id
      ORDER BY s.id;
    `;
    const result = await pool.query(q);
    return res.json(result.rows);
  } catch (err) {
    console.error("Error GET /stores:", err);
    return res.status(500).json({ error: "Server error", details: err.message });
  }
});

/* =======================
   RATINGS endpoints
   ======================= */

/**
 * POST /rate-store
 * Body: { store_id, rating, comment? }
 * Auth: optional JWT in Authorization header; if missing, frontend may send user_id in body (fallback).
 */
app.post("/rate-store", async (req, res) => {
  const { store_id, rating, comment, user_id: bodyUserId } = req.body;

  if (!store_id || typeof rating === "undefined") {
    return res.status(400).json({ success: false, error: "store_id and rating required" });
  }
  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ success: false, error: "rating must be an integer between 1 and 5" });
  }

  const tokenUser = getUserFromReq(req);
  const userId = tokenUser?.id ?? bodyUserId ?? null;

  try {
    // Insert into ratings (allows null user_id if unauthenticated)
    const insertQ = `
      INSERT INTO ratings (store_id, user_id, rating, comment)
      VALUES ($1, $2, $3, $4)
      RETURNING id, store_id, user_id, rating, comment, created_at
    `;
    const insertRes = await pool.query(insertQ, [store_id, userId, numericRating, comment ?? null]);

    // Update cached rating in store_listings (optional but helpful)
    const updateQ = `
      UPDATE store_listings
      SET rating = sub.avg
      FROM (
        SELECT store_id, AVG(rating)::numeric(3,2) AS avg
        FROM ratings
        WHERE store_id = $1
        GROUP BY store_id
      ) AS sub
      WHERE store_listings.id = $1
      RETURNING store_listings.id, store_listings.store_name, store_listings.rating
    `;
    const updateRes = await pool.query(updateQ, [store_id]);

    // Return success + inserted rating + updated store stats (try to be helpful)
    return res.json({
      success: true,
      rating: insertRes.rows[0],
      store: updateRes.rows[0] || null,
    });
  } catch (err) {
    console.error("Error POST /rate-store:", err);
    return res.status(500).json({ success: false, error: "Server error", details: err.message });
  }
});

/* =======================
   Reviews endpoints
   - Uses a separate reviews table. If it doesn't exist, create it on demand.
   ======================= */

async function ensureReviewsTableExists() {
  const createSql = `
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      store_id INT NOT NULL REFERENCES store_listings(id) ON DELETE CASCADE,
      user_id INT NULL REFERENCES users(id) ON DELETE SET NULL,
      name TEXT,
      review TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;
  try {
    await pool.query(createSql);
  } catch (err) {
    console.error("Error ensuring reviews table exists:", err);
    throw err;
  }
}

// POST /add-review
app.post("/add-review", async (req, res) => {
  const { store_id, user_id: bodyUserId, review, name } = req.body;
  if (!store_id || !review) return res.status(400).json({ success: false, error: "store_id and review required" });

  const tokenUser = getUserFromReq(req);
  const userId = tokenUser?.id ?? bodyUserId ?? null;
  const reviewerName = name ?? tokenUser?.name ?? "Guest";

  try {
    await ensureReviewsTableExists();

    const insertQ = `
      INSERT INTO reviews (store_id, user_id, name, review)
      VALUES ($1, $2, $3, $4)
      RETURNING id, store_id, user_id, name, review, created_at
    `;
    const r = await pool.query(insertQ, [store_id, userId, reviewerName, review]);

    return res.json({ success: true, review: r.rows[0] });
  } catch (err) {
    console.error("Error POST /add-review:", err);
    return res.status(500).json({ success: false, error: "Server error", details: err.message });
  }
});

// GET /stores/:id/reviews
app.get("/stores/:id/reviews", async (req, res) => {
  const storeId = req.params.id;
  try {
    await ensureReviewsTableExists();
    const q = `
      SELECT id, store_id, user_id, name, review, created_at
      FROM reviews
      WHERE store_id = $1
      ORDER BY created_at DESC
    `;
    const r = await pool.query(q, [storeId]);
    return res.json(r.rows);
  } catch (err) {
    console.error("Error GET /stores/:id/reviews:", err);
    return res.status(500).json({ error: "Server error", details: err.message });
  }
});

/* =======================
   Existing legacy endpoints kept but fixed
   - GET ratings for a store (returns user name using u.name)
   - If you prefer a different path, feel free to remove/rename.
   ======================= */

app.get("/ratings/:storeId", async (req, res) => {
  const { storeId } = req.params;
  try {
    const result = await pool.query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.id AS user_id, u.name AS user_name
       FROM ratings r
       LEFT JOIN users u ON r.user_id = u.id
       WHERE r.store_id = $1
       ORDER BY r.created_at DESC
      `,
      [storeId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching ratings:", err);
    res.status(500).json({ error: "Error fetching ratings", details: err.message });
  }
});

/* =======================
   Start server
   ======================= */
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
