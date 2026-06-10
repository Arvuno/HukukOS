/**
 * HukukOSError
 *
 * Base class for all expected, typed errors in the HukukOS domain.
 * Unexpected errors (programming bugs, library failures) should remain raw
 * Error instances; HukukOSError is for failure modes the system anticipates
 * and handles (validation, not-found, permission, external-source failure).
 */
export abstract class HukukOSError extends Error {
  public abstract readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 500, details?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.details = details;
    // Restore prototype chain after super() for transpiled targets.
    Object.setPrototypeOf(this, new.target.prototype);
  }

  public toJSON(): Record<string, unknown> {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
    };
  }
}

export class ValidationError extends HukukOSError {
  public readonly code = 'VALIDATION_ERROR';
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 400, details);
  }
}

export class NotFoundError extends HukukOSError {
  public readonly code = 'NOT_FOUND';
  constructor(resource: string, id?: string) {
    super(`${resource}${id ? ` (id=${id})` : ''} not found`, 404, { resource, id });
  }
}

export class PermissionError extends HukukOSError {
  public readonly code = 'PERMISSION_DENIED';
  constructor(message = 'Permission denied') {
    super(message, 403);
  }
}

export class AuthError extends HukukOSError {
  public readonly code = 'UNAUTHENTICATED';
  constructor(message = 'Authentication required') {
    super(message, 401);
  }
}

export class ConflictError extends HukukOSError {
  public readonly code = 'CONFLICT';
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 409, details);
  }
}

export class SourceUnavailableError extends HukukOSError {
  public readonly code = 'SOURCE_UNAVAILABLE';
  constructor(source: string, reason: string) {
    super(`Legal source "${source}" is unavailable: ${reason}`, 502, { source, reason });
  }
}

export class DraftRequiredError extends HukukOSError {
  public readonly code = 'DRAFT_REQUIRED';
  constructor(message = 'This output is a draft and must be reviewed by a lawyer.') {
    super(message, 422);
  }
}

export class MalwareDetectedError extends HukukOSError {
  public readonly code = 'MALWARE_DETECTED';
  public override readonly details: { filename: string; reason: string };
  constructor(filename: string, reason: string) {
    super(`File "${filename}" failed malware scan: ${reason}`, 422, { filename, reason });
    this.details = { filename, reason };
  }
}
