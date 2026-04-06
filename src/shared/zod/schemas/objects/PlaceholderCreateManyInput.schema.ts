import { z } from 'zod';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderCreateManyInput> = z
  .object({
    id: z.number().optional(),
  })
  .strict();

export const PlaceholderCreateManyInputObjectSchema = Schema;
