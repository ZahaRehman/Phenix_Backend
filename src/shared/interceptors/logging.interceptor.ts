import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import winston from 'winston';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = winston.createLogger({
    level: 'info',
    format: winston.format.json(),
    transports: [new winston.transports.Console()],
  });

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const correlationId = request.correlationId;
    const now = Date.now();
    return next.handle().pipe(
      tap(() =>
        this.logger.info('http_request', {
          method: request.method,
          url: request.url,
          correlationId,
          tenantId: request.tenant?.id,
          userId: request.user?.sub,
          durationMs: Date.now() - now,
        }),
      ),
    );
  }
}
