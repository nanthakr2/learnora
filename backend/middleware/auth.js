const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
};

const requireRole = (roles) => (req, res, next) => {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return allowed.includes(req.auth?.role) ? next() : res.status(403).json({ message: 'Forbidden' });
};

module.exports = { authenticate, requireRole };
