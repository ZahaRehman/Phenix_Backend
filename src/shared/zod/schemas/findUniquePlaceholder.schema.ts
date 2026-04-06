import { z } from 'zod';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';

export const PlaceholderFindUniqueSchema = z.object({
  where: PlaceholderWhereUniqueInputObjectSchema,
});
