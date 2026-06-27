import { prisma } from '../../lib/prisma';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import type { CreateStaffInput, SetWorkingHoursInput, UpdateStaffInput } from './staff.schema';

const staffInclude = {
  user: { select: { id: true, name: true, email: true, phone: true, role: true } },
  staffServices: { include: { service: true } },
  workingHours: { orderBy: [{ dayOfWeek: 'asc' as const }, { startMinutes: 'asc' as const }] },
};

export async function listStaff() {
  return prisma.staffProfile.findMany({
    where: { isActive: true },
    include: staffInclude,
    orderBy: { createdAt: 'asc' },
  });
}

export async function getStaff(id: string) {
  const staff = await prisma.staffProfile.findUnique({ where: { id }, include: staffInclude });
  if (!staff) throw new NotFoundError('Staff member not found');
  return staff;
}

export async function createStaff(input: CreateStaffInput) {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) throw new BadRequestError('User does not exist');

  const existing = await prisma.staffProfile.findUnique({ where: { userId: input.userId } });
  if (existing) throw new ConflictError('User already has a staff profile');

  if (input.serviceIds?.length) {
    await assertServicesExist(input.serviceIds);
  }

  return prisma.$transaction(async (tx) => {
    const staff = await tx.staffProfile.create({
      data: { userId: input.userId, title: input.title, bio: input.bio },
    });
    // Promote the user to STAFF role unless they are already an ADMIN.
    if (user.role === 'CUSTOMER') {
      await tx.user.update({ where: { id: user.id }, data: { role: 'STAFF' } });
    }
    if (input.serviceIds?.length) {
      await tx.staffService.createMany({
        data: input.serviceIds.map((serviceId) => ({ staffId: staff.id, serviceId })),
        skipDuplicates: true,
      });
    }
    return tx.staffProfile.findUniqueOrThrow({ where: { id: staff.id }, include: staffInclude });
  });
}

export async function updateStaff(id: string, input: UpdateStaffInput) {
  await getStaff(id);
  return prisma.staffProfile.update({ where: { id }, data: input, include: staffInclude });
}

export async function assignServices(id: string, serviceIds: string[]) {
  await getStaff(id);
  await assertServicesExist(serviceIds);
  await prisma.staffService.createMany({
    data: serviceIds.map((serviceId) => ({ staffId: id, serviceId })),
    skipDuplicates: true,
  });
  return getStaff(id);
}

export async function setWorkingHours(id: string, input: SetWorkingHoursInput) {
  await getStaff(id);
  return prisma.$transaction(async (tx) => {
    await tx.workingHour.deleteMany({ where: { staffId: id } });
    if (input.workingHours.length > 0) {
      await tx.workingHour.createMany({
        data: input.workingHours.map((wh) => ({ staffId: id, ...wh })),
      });
    }
    return tx.staffProfile.findUniqueOrThrow({ where: { id }, include: staffInclude });
  });
}

async function assertServicesExist(serviceIds: string[]): Promise<void> {
  const count = await prisma.service.count({ where: { id: { in: serviceIds } } });
  if (count !== new Set(serviceIds).size) {
    throw new BadRequestError('One or more services do not exist');
  }
}
