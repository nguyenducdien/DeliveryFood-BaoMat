/**
 * Security Gateway Middlewares (Zero-dependency, tương thích Express 5)
 * Bao gồm:
 * 1. Security Headers (ẩn X-Powered-By, chống Clickjacking, Sniffing, HSTS)
 * 2. NoSQL Injection Sanitization (loại bỏ toán tử $, . trong req.body/query/params)
 * 3. Rate Limiting (chống Brute-force đăng nhập & Application DoS)
 */

export function securityHeaders(req, res, next) {
  res.removeHeader("X-Powered-By");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
}

function stripUnsafeKeys(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripUnsafeKeys);
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    // Chặn các toán tử NoSQL ($ne, $gt, $where, ...) và dấu chấm (.)
    if (key.startsWith("$") || key.includes(".")) {
      continue;
    }
    clean[key] = stripUnsafeKeys(value);
  }
  return clean;
}

export function sanitizeNoSql(req, res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = stripUnsafeKeys(req.body);
  }
  if (req.params && typeof req.params === "object") {
    req.params = stripUnsafeKeys(req.params);
  }
  if (req.query && typeof req.query === "object") {
    const sanitizedQuery = stripUnsafeKeys(req.query);
    for (const key of Object.keys(req.query)) {
      if (!(key in sanitizedQuery)) {
        delete req.query[key];
      }
    }
  }
  next();
}

function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const clientIp = req.ip || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown";
    const key = `${clientIp}:${req.baseUrl || ""}${req.path || ""}`;

    // Dọn định kỳ các bản ghi hết hạn
    if (hits.size > 5000) {
      for (const [k, v] of hits.entries()) {
        if (now > v.resetAt) hits.delete(k);
      }
    }

    let record = hits.get(key);
    if (!record || now > record.resetAt) {
      record = { count: 1, resetAt: now + windowMs };
      hits.set(key, record);
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      const retryAfterSec = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        message: message || `Quá nhiều yêu cầu. Vui lòng thử lại sau ${retryAfterSec} giây.`
      });
    }

    return next();
  };
}

// Giới hạn Brute-force tại endpoint đăng nhập: Tối đa 5 lần / 15 phút cho mỗi IP
export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút!"
});

// Giới hạn toàn cục chống Application DoS: 150 requests / phút
export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 150,
  message: "Hệ thống đang nhận quá nhiều yêu cầu từ địa chỉ của bạn. Vui lòng thử lại sau ít phút."
});
