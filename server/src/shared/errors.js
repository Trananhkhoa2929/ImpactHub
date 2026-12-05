// One error type for expected failures. The error handler in app.js turns it into a JSON response.
export class AppError extends Error {
  constructor(status, message, { code, fields } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const badRequest = (message, fields) => new AppError(400, message, { code: 'VALIDATION', fields });
export const unauthorized = (message = 'Log in to continue.') => new AppError(401, message, { code: 'UNAUTHENTICATED' });
export const forbidden = (message = 'You do not have permission to do this.') => new AppError(403, message, { code: 'FORBIDDEN' });
export const notFound = (message = 'This campaign is not available.') => new AppError(404, message, { code: 'NOT_FOUND' });
export const conflict = (message, code = 'CONFLICT') => new AppError(409, message, { code });
