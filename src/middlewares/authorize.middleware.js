// Autorización: recibe los roles permitidos y compara contra req.user.role.
// Se usa siempre después de auth. Hay sesión pero no hay permiso → 403.
export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ status: 'error', message: 'No autenticado: iniciá sesión' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res
      .status(403)
      .json({ status: 'error', message: 'No tenés permisos para realizar esta acción' });
  }
  return next();
};
