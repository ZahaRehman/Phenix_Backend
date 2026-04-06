import { z } from 'zod';
import { PlaceholderOrderByWithRelationInputObjectSchema } from './objects/PlaceholderOrderByWithRelationInput.schema';
import { PlaceholderWhereInputObjectSchema } from './objects/PlaceholderWhereInput.schema';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';
import { PlaceholderScalarFieldEnumSchema } from './enums/PlaceholderScalarFieldEnum.schema';

export const PlaceholderFindFirstSchema = z.object({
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
  distinct: z.array(PlaceholderScalarFieldEnumSchema).optional(),
});
