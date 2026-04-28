/**
 * Auth Middleware
 * Verifies JWT token on protected routes
 */

import jwt from "jsonwebtoken";

export function authenticate(req, res, next) {
  // Accept token from Authorization header OR query param (needed for EventSource/SSE)
  const authHeader = req.headers.authorization;
  const queryToken = req.query.token;

  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : queryToken || null;

  if (!token) {
    return res.status(401).json({ error: "No token provided. Please log in." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token. Please log in again." });
  }
}
