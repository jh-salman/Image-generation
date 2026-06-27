import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import * as serviceService from './service.service';

export const listServicesHandler = asyncHandler(async (req: Request, res: Response) => {
  const active = req.query.active as unknown as boolean | undefined;
  const services = await serviceService.listServices(active);
  res.json({ data: services });
});

export const getServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const service = await serviceService.getService(req.params.id);
  res.json({ data: service });
});

export const createServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const service = await serviceService.createService(req.body);
  res.status(201).json({ data: service });
});

export const updateServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const service = await serviceService.updateService(req.params.id, req.body);
  res.json({ data: service });
});

export const deleteServiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const service = await serviceService.deleteService(req.params.id);
  res.json({ data: service });
});
