import { z } from 'zod';
import { PlaceholderWhereInputObjectSchema } from './PlaceholderWhereInput.schema';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderWhereUniqueInput> = z
  .object({
    id: z.number(),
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
  })
  .strict();

export const PlaceholderWhereUniqueInputObjectSchema = Schema;
