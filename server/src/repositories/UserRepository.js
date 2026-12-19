// PA3 UserRepository: only the operations that login and the role check need.
// Registration, profile and role management (UC-01, UC-03, UC-15) add their operations here.
export class UserRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findByEmail(email) {
    const { rows } = await this.pool.query(
      'SELECT id, email, password_hash, full_name FROM user_account WHERE lower(email) = lower($1)',
      [email],
    );
    const row = rows[0];
    return row ? { id: row.id, email: row.email, passwordHash: row.password_hash, fullName: row.full_name } : null;
  }

  /** Primary-key lookup in user_role on every protected request (ADR-003). */
  async findRoles(userId) {
    const { rows } = await this.pool.query(
      'SELECT r.name FROM user_role ur JOIN role r ON r.id = ur.role_id WHERE ur.user_id = $1 ORDER BY r.id',
      [userId],
    );
    return rows.map((row) => row.name);
  }
}
