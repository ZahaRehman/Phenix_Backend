import { z } from 'zod';
import { PlaceholderWhereInputObjectSchema } from './objects/PlaceholderWhereInput.schema';
import { PlaceholderOrderByWithAggregationInputObjectSchema } from './objects/PlaceholderOrderByWithAggregationInput.schema';
import { PlaceholderScalarWhereWithAggregatesInputObjectSchema } from './objects/PlaceholderScalarWhereWithAggregatesInput.schema';
import { PlaceholderScalarFieldEnumSchema } from './enums/PlaceholderScalarFieldEnum.schema';

export const PlaceholderGroupBySchema = z.object({
  where: PlaceholderWhereInputObjectSchema.optional(),
  orderBy: z
    .union([
      PlaceholderOrderByWithAggregationInputObjectSchema,
      PlaceholderOrderByWithAggregationInputObjectSchema.array(),
    ])
    .optional(),
  having: PlaceholderScalarWhereWithAggregatesInputObjectSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  by: z.array(PlaceholderScalarFieldEnumSchema),
});
