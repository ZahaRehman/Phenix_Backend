import { z } from 'zod';
import { PlaceholderCreateManyInputObjectSchema } from './objects/PlaceholderCreateManyInput.schema';

export const PlaceholderCreateManySchema = z.object({
  data: z.union([
    PlaceholderCreateManyInputObjectSchema,
    z.array(PlaceholderCreateManyInputObjectSchema),
  ]),
  skipDuplicates: z.boolean().optional(),
});
