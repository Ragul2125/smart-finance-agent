/**
 * Global Error Handler Middleware
 * Catches all unhandled errors and returns clean JSON responses
 */

export function errorHandler(err, req, res, next) {
  console.error("❌ Error:", err.message);

  // Multer file size error
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "File too large. Maximum size is 10MB." });
  }

  // Multer file type error
  if (err.message === "Only CSV files are allowed") {
    return res.status(400).json({ error: "Only CSV files are allowed." });
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join(", ") });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({ error: "Duplicate entry. This record already exists." });
  }

  // Default server error
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
}
