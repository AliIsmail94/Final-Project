// Every error that reaches the client has the shape { error: "<machine code>", message: "<safe text>" }.
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
const badRequest = (code, message, details) => new AppError(400, code, message, details);
const unauthorized = (message = 'Authentication is required.', code = 'unauthorized') => new AppError(401, code, message);
const forbidden = (message = 'You are not allowed to do this.') => new AppError(403, 'forbidden', message);
const notFound = (message = 'Not found.') => new AppError(404, 'not_found', message);
const conflict = (code, message) => new AppError(409, code, message);
const unprocessable = (code, message) => new AppError(422, code, message);

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, unprocessable };
