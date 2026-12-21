const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const api = require('./routes/api');

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    try {
      const url = new URL(origin);
      const allowed = url.hostname === 'localhost'
        || url.hostname.endsWith('.localhost')
        || url.hostname === '127.0.0.1'
        || /^192\.168\./.test(url.hostname)
        || /^10\./.test(url.hostname)
        || /^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname);
      callback(allowed ? null : new Error('Origin not allowed'), allowed);
    } catch {
      callback(new Error('Origin not allowed'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use('/api', api);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Unexpected server error' });
});

const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => console.log(`Study Material Portal API running on http://0.0.0.0:${port}`));
