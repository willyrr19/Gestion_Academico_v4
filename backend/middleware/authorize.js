module.exports = function authorize(allowed = []) {
  const set = new Set((allowed || []).map(r => String(r).toLowerCase()));
  return function (req, res, next) {
    const roles = Array.isArray(req.user?.roles) ? req.user.roles.map(r => String(r).toLowerCase()) : [];
    if (set.size === 0) return next();
    const ok = roles.some(r => set.has(r));
    if (!ok) return res.status(403).json({ success: false, error: 'Permisos insuficientes' });
    next();
  };
}
