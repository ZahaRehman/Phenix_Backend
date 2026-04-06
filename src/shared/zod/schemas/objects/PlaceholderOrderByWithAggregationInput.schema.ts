import { z } from 'zod';
import { SortOrderSchema } from '../enums/SortOrder.schema';
import { PlaceholderCountOrderByAggregateInputObjectSchema } from './PlaceholderCountOrderByAggregateInput.schema';
import { PlaceholderAvgOrderByAggregateInputObjectSchema } from './PlaceholderAvgOrderByAggregateInput.schema';
import { PlaceholderMaxOrderByAggregateInputObjectSchema } from './PlaceholderMaxOrderByAggregateInput.schema';
import { PlaceholderMinOrderByAggregateInputObjectSchema } from './PlaceholderMinOrderByAggregateInput.schema';
import { PlaceholderSumOrderByAggregateInputObjectSchema } from './PlaceholderSumOrderByAggregateInput.schema';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderOrderByWithAggregationInput> = z
  .object({
    id: SortOrderSchema.optional(),
    _count: z
      .lazy(() => PlaceholderCountOrderByAggregateInputObjectSchema)
      .optional(),
    _avg: z
      .lazy(() => PlaceholderAvgOrderByAggregateInputObjectSchema)
      .optional(),
    _max: z
      .lazy(() => PlaceholderMaxOrderByAggregateInputObjectSchema)
      .optional(),
    _min: z
      .lazy(() => PlaceholderMinOrderByAggregateInputObjectSchema)
      .optional(),
    _sum: z
      .lazy(() => PlaceholderSumOrderByAggregateInputObjectSchema)
      .optional(),
  })
  .strict();

export const PlaceholderOrderByWithAggregationInputObjectSchema = Schema;
