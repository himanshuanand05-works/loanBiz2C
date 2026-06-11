import { HttpException, HttpStatus } from '@nestjs/common';

export class AiGuardrailException extends HttpException {
  constructor(message: string, public readonly fallbackUsed = true) {
    super(
      {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message,
        fallbackUsed,
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}
