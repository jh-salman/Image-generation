import { z } from 'zod';

export const createStaffSchema = z.object({
  userId: z.string().min(1),
  title: z.string().max(120).optional(),
  bio: z.string().max(2000).optional(),
  serviceIds: z.array(z.string().min(1)).optional(),
});

export const updateStaffSchema = z.object({
  title: z.string().max(120).optional(),
  bio: z.string().max(2000).optional(),
  isActive: z.boolean().optional(),
});

export const assignServicesSchema = z.object({
  serviceIds: z.array(z.string().min(1)).min(1),
});

const workingHourSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startMinutes: z.number().int().min(0).max(1440),
    endMinutes: z.number().int().min(0).max(1440),
  })
  .refine((v) => v.endMinutes > v.startMinutes, {
    message: 'endMinutes must be greater than startMinutes',
  });

export const setWorkingHoursSchema = z.object({
  workingHours: z.array(workingHourSchema).max(50),
});

export const staffIdParam = z.object({ id: z.string().min(1) });

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;
export type SetWorkingHoursInput = z.infer<typeof setWorkingHoursSchema>;
