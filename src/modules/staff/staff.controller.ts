import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import * as staffService from './staff.service';

export const listStaffHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ data: await staffService.listStaff() });
});

export const getStaffHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await staffService.getStaff(req.params.id) });
});

export const createStaffHandler = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json({ data: await staffService.createStaff(req.body) });
});

export const updateStaffHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await staffService.updateStaff(req.params.id, req.body) });
});

export const assignServicesHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await staffService.assignServices(req.params.id, req.body.serviceIds) });
});

export const setWorkingHoursHandler = asyncHandler(async (req: Request, res: Response) => {
  res.json({ data: await staffService.setWorkingHours(req.params.id, req.body) });
});
