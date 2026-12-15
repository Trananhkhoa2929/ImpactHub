// PA3 TransactionManager: BEGIN on a pooled connection, COMMIT or ROLLBACK.
export class TransactionManager {
  constructor(pool) {
    this.pool = pool;
  }

  /** Runs work(tx) in one transaction; any error rolls back everything and is rethrown. */
  async run(work) {
    if (this.pool.transaction) return this.pool.transaction(work);
    const tx = await this.pool.connect();
    try {
      await tx.query('BEGIN');
      const result = await work(tx);
      await tx.query('COMMIT');
      return result;
    } catch (error) {
      await tx.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      tx.release();
    }
  }
}
