import { z } from 'zod';

import type { Prisma } from '@prisma/client';

const Schema: z.ZodType<Prisma.PlaceholderCreateInput> = z.object({}).strict();

export const PlaceholderCreateInputObjectSchema = Schema;
