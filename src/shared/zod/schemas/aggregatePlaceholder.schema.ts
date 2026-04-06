import { z } from 'zod';
import { PlaceholderOrderByWithRelationInputObjectSchema } from './objects/PlaceholderOrderByWithRelationInput.schema';
import { PlaceholderWhereInputObjectSchema } from './objects/PlaceholderWhereInput.schema';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';
import { PlaceholderCountAggregateInputObjectSchema } from './objects/PlaceholderCountAggregateInput.schema';
import { PlaceholderMinAggregateInputObjectSchema } from './objects/PlaceholderMinAggregateInput.schema';
import { PlaceholderMaxAggregateInputObjectSchema } from './objects/PlaceholderMaxAggregateInput.schema';
import { PlaceholderAvgAggregateInputObjectSchema } from './objects/PlaceholderAvgAggregateInput.schema';
import { PlaceholderSumAggregateInputObjectSchema } from './objects/PlaceholderSumAggregateInput.schema';

export const PlaceholderAggregateSchema = z.object({
  orderBy: z
    .union([
      PlaceholderOrderByWithRelationInputObjectSchema,
      PlaceholderOrderByWithRelationInputObjectSchema.array(),
    ])
    .optional(),
  where: PlaceholderWhereInputObjectSchema.optional(),
  cursor: PlaceholderWhereUniqueInputObjectSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  _count: z
    .union([z.literal(true), PlaceholderCountAggregateInputObjectSchema])
    .optional(),
  _min: PlaceholderMinAggregateInputObjectSchema.optional(),
  _max: PlaceholderMaxAggregateInputObjectSchema.optional(),
  _avg: PlaceholderAvgAggregateInputObjectSchema.optional(),
  _sum: PlaceholderSumAggregateInputObjectSchema.optional(),
});
