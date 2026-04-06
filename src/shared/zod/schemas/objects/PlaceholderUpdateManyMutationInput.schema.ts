import { z } from 'zod';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderUpdateManyMutationInput> = z
  .object({})
  .strict();

export const PlaceholderUpdateManyMutationInputObjectSchema = Schema;
