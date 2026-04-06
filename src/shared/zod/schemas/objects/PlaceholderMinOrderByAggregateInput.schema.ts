import { z } from 'zod';
import { SortOrderSchema } from '../enums/SortOrder.schema';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderMinOrderByAggregateInput> = z
  .object({
    id: SortOrderSchema.optional(),
  })
  .strict();

export const PlaceholderMinOrderByAggregateInputObjectSchema = Schema;
