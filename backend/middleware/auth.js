const jwt = require('jsonwebtoken');

module.exports = function auth(req, res, next) {
  const header = req.headers['authorization'] || '';
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ success: false, error: 'No autorizado' });
  }
  try {
    const payload = jwt.verify(parts[1], process.env.JWT_SECRET || 'dev_secret');
    req.user = payload;
    next();
  } catch (_) {
    return res.status(401).json({ success: false, error: 'Token inválido' });
  }
}
