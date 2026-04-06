import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    // Extract correlation ID from headers or generate new one
    const correlationId =
      request.headers['x-correlation-id'] || request.headers['X-Correlation-Id'] || uuidv4();

    // Attach to request for use in controllers/services
    request.correlationId = correlationId;

    // Set response header so clients can track requests
    const response = context.switchToHttp().getResponse();
    response.setHeader('X-Correlation-Id', correlationId);

    return next.handle();
  }
}
