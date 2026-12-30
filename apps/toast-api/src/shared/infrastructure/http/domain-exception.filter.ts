import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

import { DomainError } from '../../domain/domain-error';

/** Same body as Nest's BadRequestException, plus the stable `code`. */
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  catch(error: DomainError, host: ArgumentsHost): void {
    const statusCode = HttpStatus.BAD_REQUEST;
    host.switchToHttp().getResponse<Response>().status(statusCode).json({
      message: error.message,
      error: 'Bad Request',
      statusCode,
      code: error.code,
    });
  }
}
