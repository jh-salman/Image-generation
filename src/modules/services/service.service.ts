import { prisma } from '../../lib/prisma';
import { cacheAside, invalidateCache } from '../../lib/redis';
import { env } from '../../config/env';
import { NotFoundError } from '../../utils/errors';
import type { CreateServiceInput, UpdateServiceInput } from './service.schema';

const LIST_CACHE_KEY = 'services:active';

export async function listServices(active?: boolean) {
  // Only the "active services" list is cached because it's the hot, public path.
  if (active === true) {
    return cacheAside(LIST_CACHE_KEY, env.CACHE_TTL_SECONDS, () =>
      prisma.service.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
    );
  }
  return prisma.service.findMany({
    where: active === undefined ? {} : { isActive: active },
    orderBy: { name: 'asc' },
  });
}

export async function getService(id: string) {
  const service = await prisma.service.findUnique({ where: { id } });
  if (!service) throw new NotFoundError('Service not found');
  return service;
}

export async function createService(input: CreateServiceInput) {
  const service = await prisma.service.create({ data: input });
  await invalidateCache(LIST_CACHE_KEY);
  return service;
}

export async function updateService(id: string, input: UpdateServiceInput) {
  const service = await prisma.service.update({ where: { id }, data: input });
  await invalidateCache(LIST_CACHE_KEY);
  return service;
}

export async function deleteService(id: string) {
  // Soft-delete to preserve historical bookings.
  const service = await prisma.service.update({
    where: { id },
    data: { isActive: false },
  });
  await invalidateCache(LIST_CACHE_KEY);
  return service;
}
