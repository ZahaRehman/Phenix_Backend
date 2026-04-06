import { z } from 'zod';
import { IntFilterObjectSchema } from './IntFilter.schema';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderWhereInput> = z
  .object({
    AND: z
      .union([
        z.lazy(() => PlaceholderWhereInputObjectSchema),
        z.lazy(() => PlaceholderWhereInputObjectSchema).array(),
      ])
      .optional(),
    OR: z
      .lazy(() => PlaceholderWhereInputObjectSchema)
      .array()
      .optional(),
    NOT: z
      .union([
        z.lazy(() => PlaceholderWhereInputObjectSchema),
        z.lazy(() => PlaceholderWhereInputObjectSchema).array(),
      ])
      .optional(),
    id: z.union([z.lazy(() => IntFilterObjectSchema), z.number()]).optional(),
  })
  .strict();

export const PlaceholderWhereInputObjectSchema = Schema;
