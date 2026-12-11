import multer from 'multer';
import { ZodError, z } from 'zod';

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const messages = {
  ER_DUP_ENTRY: [409, 'That email, phone number or category name is already in use.'],
  ER_ROW_IS_REFERENCED_2: [409, 'Move or delete the contacts in this category before deleting it.'],
  ER_NO_REFERENCED_ROW_2: [422, 'Choose a category that belongs to your account.'],
  ER_CHECK_CONSTRAINT_VIOLATED: [422, 'A field failed database validation.'],
  ER_SIGNAL_EXCEPTION: [422, 'Birthday cannot be in the future.'],
  ER_BAD_NULL_ERROR: [422, 'A required value is missing.'],
};

export function handleErrors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map(issue => [issue.path.join('.') || 'form', issue.message]));
    return res.status(422).json({ error: { message: error.issues[0].message, fields } });
  }
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'The upload exceeds the file size limit.' : 'Unexpected upload field.';
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 422).json({ error: { message } });
  }
  const [status, message] = messages[error.code] || [error.status || 500, error.message];
  if (status >= 500) console.error(error.code || error.name, 'Request failed');
  res.status(status).json({ error: { message: status >= 500 ? 'The server could not complete this request.' : message, fields: error.fields } });
}

export const id = z.coerce.number().int().min(1).max(4294967295);
export const page = z.coerce.number().int().min(1).max(100000).default(1);
export const pageSize = z.coerce.number().int().min(1).max(100).default(12);
export const upload = limit => multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: limit, fields: 12, fieldSize: 12000, parts: 14 },
});
