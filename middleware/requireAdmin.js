const crypto = require('crypto');
const AdminSession = require('../models/adminSession');
const AdminUser = require('../models/adminUser');
const { allowedOrigins } = require('../config/security');

const SESSION_COOKIE = 'srm_admin_session';
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

module.exports = async (req, res, next) => {
  const sessionId = req.headers.cookie
    ?.split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);

  if (!sessionId) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });

  try {
    const session = await AdminSession.findOne({ sessionIdHash: hash(decodeURIComponent(sessionId)), expiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });

    const user = await AdminUser.findById(session.user).select('name email role');
    if (!user || user.role !== 'admin') return res.status(403).json({ success: false, message: 'Administrator access required.' });

    req.adminUser = user;
    req.adminSession = session;

    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const isSeedRead = req.method === 'GET' && /(?:^|\/)seed\/?$/i.test(req.path);
    if (isWrite || isSeedRead) {
      const origin = req.get('Origin');
      if (!origin || !allowedOrigins.has(origin)) return res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
      const csrfToken = req.get('X-CSRF-Token');
      if (!csrfToken || csrfToken !== session.csrfToken) return res.status(403).json({ success: false, message: 'Request verification failed. Refresh your admin session.' });
    }

    return next();
  } catch (error) {
    if (error instanceof URIError) return res.status(401).json({ success: false, message: 'Invalid session.' });
    return res.status(503).json({ success: false, message: 'Unable to verify administrator access.' });
  }
};

module.exports.SESSION_COOKIE = SESSION_COOKIE;
module.exports.hashSessionId = hash;
