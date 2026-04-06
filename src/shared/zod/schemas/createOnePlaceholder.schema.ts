import { z } from 'zod';
import { PlaceholderCreateInputObjectSchema } from './objects/PlaceholderCreateInput.schema';
import { PlaceholderUncheckedCreateInputObjectSchema } from './objects/PlaceholderUncheckedCreateInput.schema';

export const PlaceholderCreateOneSchema = z.object({
  data: z.union([
    PlaceholderCreateInputObjectSchema,
    PlaceholderUncheckedCreateInputObjectSchema,
  ]),
});
