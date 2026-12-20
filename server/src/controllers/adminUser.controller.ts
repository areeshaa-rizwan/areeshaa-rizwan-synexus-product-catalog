import type { NextFunction, Request, Response } from 'express';
import { inviteStaffUser, listUsers, updateStaffUser } from '../services/user.service.js';
import { toPublicUserDTO } from '../utils/projections.js';

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await listUsers();
    res.json({ success: true, data: users.map(toPublicUserDTO) });
  } catch (err) {
    next(err);
  }
}

export async function invite(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await inviteStaffUser(req.body, req.auth!.user, req.ip);
    res.status(201).json({
      success: true,
      data: {
        user: toPublicUserDTO(result.user),
        expiresAt: result.expiresAt,
        ...('inviteUrl' in result ? { inviteUrl: result.inviteUrl } : {})
      },
      message: 'Invitation created.'
    });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await updateStaffUser(String(req.params.id), req.body, req.auth!.user, req.ip);
    res.json({ success: true, data: toPublicUserDTO(user), message: 'User updated.' });
  } catch (err) {
    next(err);
  }
}
