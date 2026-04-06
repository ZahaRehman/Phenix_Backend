import { z } from 'zod';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';

export const PlaceholderDeleteOneSchema = z.object({
  where: PlaceholderWhereUniqueInputObjectSchema,
});
