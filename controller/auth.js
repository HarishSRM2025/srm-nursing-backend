const crypto = require('crypto');
const AdminUser = require('../models/adminUser');
const AdminSession = require('../models/adminSession');
const bcrypt = require('bcryptjs');
const { allowedOrigins, cookieOptions, sessionDurationMs } = require('../config/security');
const { SESSION_COOKIE, hashSessionId } = require('../middleware/requireAdmin');

const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

const requireTrustedOrigin = (req, res) => {
  const origin = req.get('Origin');
  if (origin && !allowedOrigins.has(origin)) {
    res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
    return false;
  }
  return true;
};

const startSession = async (user, res) => {
  const rawSessionId = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + sessionDurationMs);
  await AdminSession.create({ user: user._id, sessionIdHash: hashSessionId(rawSessionId), csrfToken, expiresAt });
  res.cookie(SESSION_COOKIE, rawSessionId, { ...cookieOptions, expires: expiresAt });
  return csrfToken;
};

exports.signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    if (String(password).length < 12) return res.status(400).json({ success: false, message: 'Password must be at least 12 characters long.' });
    const normalizedEmail = String(email).toLowerCase().trim();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    if (await AdminUser.exists({ email: normalizedEmail })) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    const user = await AdminUser.create({ name: String(name).trim(), email: normalizedEmail, password: await bcrypt.hash(password, 12), role: 'admin' });
    return res.status(201).json({ success: true, message: 'Admin account created.', user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Registration failed.' });
  }
};

exports.signin = async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password are required.' });
    const user = await AdminUser.findOne({ email: String(email).toLowerCase().trim() });
    if (!user || user.role !== 'admin' || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    const csrfToken = await startSession(user, res);
    return res.status(200).json({ success: true, message: 'Login successful.', csrfToken, user: publicUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Login failed.' });
  }
};

exports.getMe = async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const cookie = req.headers.cookie?.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
  try {
    const sessionId = decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1));
    const session = await AdminSession.findOne({ sessionIdHash: hashSessionId(sessionId), expiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
    const user = await AdminUser.findById(session.user).select('name email role');
    if (!user || user.role !== 'admin') return res.status(403).json({ success: false, message: 'Administrator access required.' });
    return res.json({ success: true, user: publicUser(user), csrfToken: session.csrfToken });
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid session.' });
  }
};

exports.logout = async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const cookie = req.headers.cookie?.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${SESSION_COOKIE}=`));
  const csrfToken = req.get('X-CSRF-Token');
  try {
    if (cookie) {
      const sessionId = decodeURIComponent(cookie.slice(SESSION_COOKIE.length + 1));
      const session = await AdminSession.findOne({ sessionIdHash: hashSessionId(sessionId) });
      if (session && (!csrfToken || csrfToken !== session.csrfToken)) return res.status(403).json({ success: false, message: 'Request verification failed.' });
      if (session) await AdminSession.deleteOne({ _id: session._id });
    }
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    return res.json({ success: true, message: 'Logged out.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Unable to end session.' });
  }
};
