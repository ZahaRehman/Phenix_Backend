import { z } from 'zod';
import { PlaceholderWhereInputObjectSchema } from './objects/PlaceholderWhereInput.schema';

export const PlaceholderDeleteManySchema = z.object({
  where: PlaceholderWhereInputObjectSchema.optional(),
});
