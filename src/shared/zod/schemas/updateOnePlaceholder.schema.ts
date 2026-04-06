import { z } from 'zod';
import { PlaceholderUpdateInputObjectSchema } from './objects/PlaceholderUpdateInput.schema';
import { PlaceholderUncheckedUpdateInputObjectSchema } from './objects/PlaceholderUncheckedUpdateInput.schema';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';

export const PlaceholderUpdateOneSchema = z.object({
  data: z.union([
    PlaceholderUpdateInputObjectSchema,
    PlaceholderUncheckedUpdateInputObjectSchema,
  ]),
  where: PlaceholderWhereUniqueInputObjectSchema,
});
