import { z } from 'zod';
import { PlaceholderUpdateManyMutationInputObjectSchema } from './objects/PlaceholderUpdateManyMutationInput.schema';
import { PlaceholderWhereInputObjectSchema } from './objects/PlaceholderWhereInput.schema';

export const PlaceholderUpdateManySchema = z.object({
  data: PlaceholderUpdateManyMutationInputObjectSchema,
  where: PlaceholderWhereInputObjectSchema.optional(),
});
