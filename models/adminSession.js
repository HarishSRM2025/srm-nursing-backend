const mongoose = require('mongoose');

const adminSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser', required: true, index: true },
  sessionIdHash: { type: String, required: true, unique: true },
  csrfToken: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

module.exports = mongoose.model('AdminSession', adminSessionSchema);
