import { Injectable } from '@nestjs/common';
import { AuditLogRepository, AuditLogData } from './audit-log.repository';

@Injectable()
export class AuditLogService {
  constructor(private readonly repository: AuditLogRepository) {}

  async log(data: AuditLogData): Promise<void> {
    await this.repository.log(data);
  }
}
