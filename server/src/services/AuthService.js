import { unauthorized } from '../shared/errors.js';

// PA3 AuthService. Only login is implemented here; register (UC-01) belongs to the Account module.
export class AuthService {
  constructor({ userRepository, passwordHasher, tokenService }) {
    Object.assign(this, { userRepository, passwordHasher, tokenService });
  }

  /** Checks the password and returns a JWT and the roles for the Web App. */
  async login(email, password) {
    const message = 'The email or password is incorrect.';
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      throw unauthorized(message);
    }
    const user = await this.userRepository.findByEmail(email.trim());
    if (!user || !user.passwordHash || !(await this.passwordHasher.matches(password, user.passwordHash))) throw unauthorized(message);
    const roles = await this.userRepository.findRoles(user.id);
    return {
      token: await this.tokenService.issue(user),
      user: { id: user.id, email: user.email, fullName: user.fullName, roles },
    };
  }
}
