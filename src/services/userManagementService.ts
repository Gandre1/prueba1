import { apiFetch } from '../app/lib/api';
import type { UserRole } from './authService';

export interface ManagedUser {
  id: string;
  nombre: string;
  apellidos: string | null;
  email: string;
  role: UserRole;
  is_active: boolean | 0 | 1;
  created_at?: string;
}

export interface ManagedUserPayload {
  nombre: string;
  apellidos: string;
  email: string;
  role: UserRole;
}

function isManagedUser(value: unknown): value is ManagedUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Partial<ManagedUser>;
  return Boolean(
    user.id !== undefined &&
    typeof user.nombre === 'string' &&
    typeof user.email === 'string' &&
    ['admin', 'editor', 'reviewer', 'author'].includes(String(user.role)) &&
    [true, false, 0, 1].includes(user.is_active as boolean | 0 | 1)
  );
}

function readManagedUser(value: unknown): ManagedUser {
  if (!isManagedUser(value)) {
    throw new Error('El servidor devolvió datos de usuario con un formato no válido.');
  }
  return value;
}

export async function getManagedUsers(): Promise<ManagedUser[]> {
  const response = await apiFetch<{ users: unknown }>('/users');
  if (!Array.isArray(response.users)) {
    throw new Error('El servidor devolvió una lista de usuarios no válida.');
  }
  return response.users.map(readManagedUser);
}

export async function createManagedUser(
  payload: ManagedUserPayload
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateManagedUser(
  id: string,
  payload: ManagedUserPayload
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>(
    `/users/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export async function setManagedUserActive(
  id: string,
  isActive: boolean
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>(
    `/users/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    }
  );
}
