import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { JWT_SECRET } from '../src/config/env';
import { AuthRequest, authenticate } from '../src/middleware/auth';

function runAuthentication(authorization?: string) {
  const req = {
    headers: authorization ? { authorization } : {},
  } as AuthRequest;
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  const next = vi.fn() as NextFunction;

  authenticate(req, response as unknown as Response, next);

  return { req, response, next };
}

describe('authenticate', () => {
  it('accepts a valid HS256 token', () => {
    const token = jwt.sign(
      { userId: 42, email: 'user@example.com' },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );
    const { req, response, next } = runAuthentication(`Bearer ${token}`);

    expect(response.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledOnce();
    expect(req.userId).toBe(42);
    expect(req.userEmail).toBe('user@example.com');
  });

  it('rejects a token signed with the known fallback secret', () => {
    const token = jwt.sign(
      { userId: 42, email: 'attacker@example.com' },
      'fallback-secret',
      { algorithm: 'HS256', expiresIn: '1h' }
    );
    const { response, next } = runAuthentication(`Bearer ${token}`);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith({
      error: 'Invalid or expired token',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a token using another algorithm', () => {
    const token = jwt.sign(
      { userId: 42, email: 'user@example.com' },
      JWT_SECRET,
      { algorithm: 'HS384', expiresIn: '1h' }
    );
    const { response, next } = runAuthentication(`Bearer ${token}`);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a payload with an invalid userId', () => {
    const token = jwt.sign(
      { userId: '42', email: 'user@example.com' },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' }
    );
    const { response, next } = runAuthentication(`Bearer ${token}`);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects an expired token', () => {
    const token = jwt.sign(
      { userId: 42, email: 'user@example.com' },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -1 }
    );
    const { response, next } = runAuthentication(`Bearer ${token}`);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a missing authorization header', () => {
    const { response, next } = runAuthentication();

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith({ error: 'No token provided' });
    expect(next).not.toHaveBeenCalled();
  });
});
