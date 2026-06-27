import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function hash(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10);
}

async function main(): Promise<void> {
  // Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@salon.test' },
    update: {},
    create: {
      email: 'admin@salon.test',
      password: await hash('Admin123!'),
      name: 'Salon Admin',
      role: Role.ADMIN,
    },
  });

  // Customer
  await prisma.user.upsert({
    where: { email: 'customer@salon.test' },
    update: {},
    create: {
      email: 'customer@salon.test',
      password: await hash('Customer123!'),
      name: 'Jane Customer',
      phone: '+1 555 0100',
      role: Role.CUSTOMER,
    },
  });

  // Services
  const services = await Promise.all(
    [
      { name: 'Haircut', description: 'Classic haircut and style', durationMinutes: 30, priceCents: 3500 },
      { name: 'Hair Coloring', description: 'Full hair coloring', durationMinutes: 90, priceCents: 12000 },
      { name: 'Manicure', description: 'Classic manicure', durationMinutes: 45, priceCents: 4000 },
      { name: 'Shave', description: 'Hot towel shave', durationMinutes: 20, priceCents: 2500 },
    ].map((s) =>
      prisma.service.upsert({ where: { name: s.name }, update: s, create: s }),
    ),
  );

  // Staff member (stylist)
  const stylistUser = await prisma.user.upsert({
    where: { email: 'stylist@salon.test' },
    update: {},
    create: {
      email: 'stylist@salon.test',
      password: await hash('Stylist123!'),
      name: 'Alex Stylist',
      role: Role.STAFF,
    },
  });

  const staff = await prisma.staffProfile.upsert({
    where: { userId: stylistUser.id },
    update: {},
    create: {
      userId: stylistUser.id,
      title: 'Senior Stylist',
      bio: 'Ten years of experience in cuts and coloring.',
    },
  });

  // Assign all services to the stylist.
  await prisma.staffService.createMany({
    data: services.map((svc) => ({ staffId: staff.id, serviceId: svc.id })),
    skipDuplicates: true,
  });

  // Working hours: Mon-Fri (1-5), 09:00-17:00 (540-1020 minutes).
  await prisma.workingHour.deleteMany({ where: { staffId: staff.id } });
  await prisma.workingHour.createMany({
    data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      staffId: staff.id,
      dayOfWeek,
      startMinutes: 540,
      endMinutes: 1020,
    })),
  });

  // eslint-disable-next-line no-console
  console.log('Seed complete:', {
    admin: admin.email,
    services: services.length,
    staff: staff.id,
  });
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
