import { forbidden, unauthorized } from '../shared/errors.js';

// PA3 AuthMiddleware (CP-AUTHMW): authenticate verifies the Bearer JWT (401); requireRole reads the user's current
// roles from the database and answers 403 if the role is missing (BR-01, FR-01.4, NFR-02).
export class AuthMiddleware {
  constructor({ tokenService, userRepository }) {
    Object.assign(this, { tokenService, userRepository });
  }

  // Central sessionMiddleware validates cookie or revocable bearer before native routes.
  authenticate = (req, _res, next) => {
    if(!req.user?.id)return next(unauthorized('Your session has ended. Log in again.'));
    return next();
  };
  optional = (_req, _res, next) => next();

  requireRole = (role) => async (req, _res, next) => {
    const roles = await this.userRepository.findRoles(req.user.id);
    if (!roles.includes(role)) {
      return next(forbidden(role === 'ADMIN' ? 'Only administrators can do this.' : 'Your account does not have the role for this action.'));
    }
    req.user.roles = roles;
    return next();
  };
}
