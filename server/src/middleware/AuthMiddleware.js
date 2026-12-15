import { forbidden, unauthorized } from '../shared/errors.js';

// PA3 AuthMiddleware (CP-AUTHMW): authenticate verifies the Bearer JWT (401); requireRole reads the user's current
// roles from the database and answers 403 if the role is missing (BR-01, FR-01.4, NFR-02).
export class AuthMiddleware {
  constructor({ tokenService, userRepository }) {
    Object.assign(this, { tokenService, userRepository });
  }

  #userId(req) {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    try {
      return this.tokenService.verify(token).userId;
    } catch {
      return undefined; // present but invalid or expired
    }
  }

  authenticate = (req, _res, next) => {
    const userId = req.user?.id || this.#userId(req);
    if (!userId) return next(unauthorized('Your session has ended. Log in again.'));
    req.user = { id: userId };
    return next();
  };

  /** For public routes that show more to a logged-in owner; an invalid token is treated as a guest. */
  optional = (req, _res, next) => {
    const userId = req.user?.id || this.#userId(req);
    if (userId) req.user = { id: userId };
    next();
  };

  requireRole = (role) => async (req, _res, next) => {
    const roles = await this.userRepository.findRoles(req.user.id);
    if (!roles.includes(role)) {
      return next(forbidden(role === 'ADMIN' ? 'Only administrators can do this.' : 'Your account does not have the role for this action.'));
    }
    req.user.roles = roles;
    return next();
  };
}
