require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const api = require('./routes/api');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    try {
      const url = new URL(origin);
      const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
      const renderHostname = process.env.RENDER_EXTERNAL_HOSTNAME;
      const allowed = url.hostname === 'localhost'
        || url.hostname.endsWith('.localhost')
        || url.hostname === '127.0.0.1'
        || /^192\.168\./.test(url.hostname)
        || /^10\./.test(url.hostname)
        || /^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)
        || (renderHostname && url.hostname === renderHostname)
        || url.hostname.endsWith('.onrender.com')
        || configuredOrigins.some((configured) => {
          try { return new URL(configured).origin === url.origin; } catch { return false; }
        });
      callback(allowed ? null : new Error('Origin not allowed'), allowed);
    } catch {
      callback(new Error('Origin not allowed'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', api);

const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Unexpected server error' });
});

const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => console.log(`Study Material Portal API running on http://0.0.0.0:${port}`));
