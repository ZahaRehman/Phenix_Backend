import { z } from 'zod';
import { PlaceholderWhereUniqueInputObjectSchema } from './objects/PlaceholderWhereUniqueInput.schema';
import { PlaceholderCreateInputObjectSchema } from './objects/PlaceholderCreateInput.schema';
import { PlaceholderUncheckedCreateInputObjectSchema } from './objects/PlaceholderUncheckedCreateInput.schema';
import { PlaceholderUpdateInputObjectSchema } from './objects/PlaceholderUpdateInput.schema';
import { PlaceholderUncheckedUpdateInputObjectSchema } from './objects/PlaceholderUncheckedUpdateInput.schema';

export const PlaceholderUpsertSchema = z.object({
  where: PlaceholderWhereUniqueInputObjectSchema,
  create: z.union([
    PlaceholderCreateInputObjectSchema,
    PlaceholderUncheckedCreateInputObjectSchema,
  ]),
  update: z.union([
    PlaceholderUpdateInputObjectSchema,
    PlaceholderUncheckedUpdateInputObjectSchema,
  ]),
});
