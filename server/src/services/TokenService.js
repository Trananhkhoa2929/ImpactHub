import jwt from 'jsonwebtoken';

// PA3 TokenService (ADR-003): a JWT with the user id, valid 2 hours. Roles are not trusted from the token;
// AuthMiddleware.requireRole reads them from the database on every protected request.
export class TokenService {
  constructor({ secret, expiresIn }) {
    this.secret = secret;
    this.expiresIn = expiresIn;
  }

  issue(user) {
    return jwt.sign({ sub: user.id }, this.secret, { expiresIn: this.expiresIn });
  }

  /** Returns { userId } or throws if the token is missing, invalid or expired. */
  verify(token) {
    const claims = jwt.verify(token, this.secret);
    return { userId: claims.sub };
  }
}
