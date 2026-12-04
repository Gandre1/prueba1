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

export interface ManagedUserFields {
  nombre: string;
  apellidos: string;
  email: string;
}

export interface ManagedUserCreatePayload extends ManagedUserFields {
  role: UserRole;
  password: string;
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
  const firstPage = await apiFetch<{ users: unknown; pagination: unknown }>(
    '/users?page=1&limit=100'
  );
  if (!Array.isArray(firstPage.users)) {
    throw new Error('El servidor devolvió una lista de usuarios no válida.');
  }
  const users = firstPage.users.map(readManagedUser);
  const pagination = firstPage.pagination;
  if (
    !pagination ||
    typeof pagination !== 'object' ||
    !('totalPages' in pagination) ||
    typeof pagination.totalPages !== 'number' ||
    !Number.isInteger(pagination.totalPages) ||
    pagination.totalPages < 0
  ) {
    throw new Error('El servidor devolvió información de paginación no válida.');
  }

  for (let page = 2; page <= pagination.totalPages; page += 1) {
    const response = await apiFetch<{ users: unknown }>(`/users?page=${page}&limit=100`);
    if (!Array.isArray(response.users)) {
      throw new Error('El servidor devolvió una lista de usuarios no válida.');
    }
    users.push(...response.users.map(readManagedUser));
  }
  return users;
}

export async function createManagedUser(
  payload: ManagedUserCreatePayload
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateManagedUser(
  id: string,
  payload: ManagedUserFields
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>(
    `/users/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export async function updateManagedUserRole(
  id: string,
  role: UserRole
): Promise<void> {
  await apiFetch<{ message: string; user: unknown }>(
    `/users/${encodeURIComponent(id)}/role`,
    {
      method: 'PATCH',
      body: JSON.stringify({ role }),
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
