import { z } from 'zod';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderUncheckedCreateInput> = z
  .object({
    id: z.number().optional(),
  })
  .strict();

export const PlaceholderUncheckedCreateInputObjectSchema = Schema;
