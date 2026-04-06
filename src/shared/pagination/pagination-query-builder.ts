import { PrismaClient } from '@prisma/client';
import { PaginationUtil } from './pagination.util';

export type FilterOperator =
  | '='
  | '!='
  | 'LIKE'
  | 'ILIKE'
  | '>'
  | '<'
  | '>='
  | '<='
  | 'IN'
  | 'IS NULL'
  | 'IS NOT NULL';

export interface FilterCondition {
  field: string;
  operator: FilterOperator;
  value: any;
  caseSensitive?: boolean;
}

export interface SortConfig {
  field: string;
  order: 'asc' | 'desc';
  columnMap?: Record<string, string>;
}

export interface PaginationQueryConfig {
  tableName: string;
  selectFields: string[];
  filters?: FilterCondition[];
  sort?: SortConfig;
  page?: number;
  limit?: number;
  defaultSort?: SortConfig;
}

export interface PaginationQueryResult<T> {
  data: T[];
  total: number;
}

export class PaginationQueryBuilder {
  private conditions: string[] = [];
  private params: any[] = [];
  private paramIndex = 1;

  private addCondition(condition: FilterCondition): void {
    const { field, operator, value, caseSensitive } = condition;

    switch (operator) {
      case '=':
      case '!=':
      case '>':
      case '<':
      case '>=':
      case '<=':
        this.conditions.push(`${field} ${operator} $${this.paramIndex}`);
        this.params.push(value);
        this.paramIndex++;
        break;

      case 'LIKE':
        this.conditions.push(`${field} LIKE $${this.paramIndex}`);
        this.params.push(caseSensitive ? `%${value}%` : `%${value}%`);
        this.paramIndex++;
        break;

      case 'ILIKE':
        this.conditions.push(`${field} ILIKE $${this.paramIndex}`);
        this.params.push(`%${value}%`);
        this.paramIndex++;
        break;

      case 'IN':
        if (Array.isArray(value) && value.length > 0) {
          const placeholders = value.map((_, i) => `$${this.paramIndex + i}`).join(', ');
          this.conditions.push(`${field} IN (${placeholders})`);
          this.params.push(...value);
          this.paramIndex += value.length;
        }
        break;

      case 'IS NULL':
        this.conditions.push(`${field} IS NULL`);
        break;

      case 'IS NOT NULL':
        this.conditions.push(`${field} IS NOT NULL`);
        break;
    }
  }

  private buildWhereClause(filters?: FilterCondition[]): string {
    this.conditions = [];
    this.params = [];
    this.paramIndex = 1;

    if (filters && filters.length > 0) {
      filters.forEach((filter) => this.addCondition(filter));
    }

    return this.conditions.length > 0 ? `WHERE ${this.conditions.join(' AND ')}` : '';
  }

  private buildOrderByClause(sort?: SortConfig, defaultSort?: SortConfig): string {
    const sortConfig = sort || defaultSort;
    if (!sortConfig) {
      return '';
    }

    const { field, order, columnMap } = sortConfig;
    const column = columnMap?.[field] || field;
    return `ORDER BY ${column} ${order.toUpperCase()}`;
  }

  async execute<T>(
    tx: PrismaClient,
    config: PaginationQueryConfig,
  ): Promise<PaginationQueryResult<T>> {
    const { tableName, selectFields, filters, sort, page = 1, limit = 20, defaultSort } = config;

    const { page: normalizedPage, limit: normalizedLimit } = PaginationUtil.normalizeOptions({
      page,
      limit,
    });
    const offset = PaginationUtil.calculateOffset(normalizedPage, normalizedLimit);

    const whereClause = this.buildWhereClause(filters);
    const orderByClause = this.buildOrderByClause(sort, defaultSort);

    const countQuery = `SELECT COUNT(*) as total FROM ${tableName} ${whereClause}`;
    const countRows = (await tx.$queryRawUnsafe(countQuery, ...this.params)) as any[];
    const total = Number(countRows[0]?.total ?? 0);

    const dataQuery = `
      SELECT ${selectFields.join(', ')}
      FROM ${tableName}
      ${whereClause}
      ${orderByClause}
      LIMIT $${this.paramIndex} OFFSET $${this.paramIndex + 1}
    `;

    this.params.push(normalizedLimit, offset);
    const rows = (await tx.$queryRawUnsafe(dataQuery, ...this.params)) as any[];

    return {
      data: rows as T[],
      total,
    };
  }
}
