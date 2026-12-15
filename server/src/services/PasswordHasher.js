import bcrypt from 'bcryptjs';

// PA3 PasswordHasher: bcrypt, work factor 12 (NFR-02).
export class PasswordHasher {
  constructor(workFactor = 12) {
    this.workFactor = workFactor;
  }

  hash(plain) {
    return bcrypt.hash(plain, this.workFactor);
  }

  matches(plain, hash) {
    return bcrypt.compare(plain, hash);
  }
}
