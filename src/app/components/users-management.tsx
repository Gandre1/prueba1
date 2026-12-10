import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../lib/i18n';
import { useAuth } from './auth-context';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  createManagedUser,
  getManagedUsers,
  setManagedUserActive,
  updateManagedUser,
  updateManagedUserRole,
} from '../../services/userManagementService';
import type {
  ManagedUser,
  ManagedUserFields,
} from '../../services/userManagementService';
import type { UserRole } from '../../services/authService';
import { getPasswordValidationError } from '../lib/password-validation';

type StatusFilter = 'all' | 'active' | 'inactive';

interface UserForm {
  nombre: string;
  apellidos: string;
  email: string;
  role: UserRole;
  password: string;
}

const EMPTY_FORM: UserForm = {
  nombre: '',
  apellidos: '',
  email: '',
  role: 'author',
  password: '',
};

function isActive(user: ManagedUser): boolean {
  return user.is_active === true || user.is_active === 1;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error
    ? error.message
    : fallback;
}

export function UsersManagement() {
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const ROLE_LABELS: Record<UserRole, string> = {
    admin: text('Administrador', 'Administrator'),
    editor: 'Editor',
    reviewer: text('Revisor', 'Reviewer'),
    author: text('Autor', 'Author'),
  };
  const { user: currentUser, updateUser } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setUsers(await getManagedUsers());
    } catch (error) {
      const message = getErrorMessage(error, text('No fue posible cargar los usuarios.', 'Could not load users.'));
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const activeAdminCount = useMemo(
    () => users.filter((item) => item.role === 'admin' && isActive(item)).length,
    [users]
  );

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return users.filter((item) => {
      const matchesSearch = !query ||
        `${item.nombre} ${item.apellidos || ''} ${item.email}`.toLocaleLowerCase().includes(query);
      const matchesRole = roleFilter === 'all' || item.role === roleFilter;
      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && isActive(item)) ||
        (statusFilter === 'inactive' && !isActive(item));
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const openCreateDialog = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEditDialog = (item: ManagedUser) => {
    setEditingUser(item);
    setForm({
      nombre: item.nombre,
      apellidos: item.apellidos || '',
      email: item.email,
      role: item.role,
    });
    setDialogOpen(true);
  };

  const updateForm = (field: keyof UserForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const payload: ManagedUserFields = {
      nombre: form.nombre.trim(),
      apellidos: form.apellidos.trim(),
      email: form.email.trim(),
    };
    const password = form.password;
    if (!editingUser) {
      const passwordError = getPasswordValidationError(password);
      if (passwordError) {
        toast.error(passwordError);
        return;
      }
    }

    setSaving(true);
    try {
      if (editingUser) {
        await updateManagedUser(editingUser.id, payload);
        if (form.role !== editingUser.role) {
          await updateManagedUserRole(editingUser.id, form.role);
        }
        if (editingUser.id === currentUser?.id) {
          updateUser({
            nombre: payload.nombre,
            apellidos: payload.apellidos,
            email: payload.email,
            nombreUsuario: payload.email.split('@')[0],
          });
        }
        toast.success(text('Los datos del usuario se actualizaron.', 'User details updated.'));
      } else {
        await createManagedUser({ ...payload, role: form.role, password });
        toast.success(text('La cuenta se creó correctamente.', 'Account created successfully.'));
      }
      setDialogOpen(false);
      await loadUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, text('No fue posible guardar el usuario.', 'Could not save the user.')));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (item: ManagedUser) => {
    const nextStatus = !isActive(item);
    if (item.id === currentUser?.id && !nextStatus) {
      toast.warning(text('No puedes desactivar tu propia cuenta mientras tienes una sesión activa.', 'You cannot deactivate your own account while signed in.'));
      return;
    }
    if (!nextStatus && item.role === 'admin' && activeAdminCount <= 1) {
      toast.warning(text('Debe permanecer al menos un administrador activo.', 'At least one administrator must remain active.'));
      return;
    }

    setUpdatingId(item.id);
    try {
      await setManagedUserActive(item.id, nextStatus);
      setUsers((current) => current.map((entry) =>
        entry.id === item.id ? { ...entry, is_active: nextStatus } : entry
      ));
      toast.success(nextStatus ? text('Usuario activado.', 'User activated.') : text('Usuario desactivado.', 'User deactivated.'));
    } catch (error) {
      toast.error(getErrorMessage(error, text('No fue posible cambiar el estado del usuario.', 'Could not change the user status.')));
    } finally {
      setUpdatingId(null);
    }
  };

  const isEditingSelf = editingUser?.id === currentUser?.id;
  const isLastActiveAdmin = Boolean(
    editingUser &&
    editingUser.role === 'admin' &&
    isActive(editingUser) &&
    activeAdminCount <= 1
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[#e30513]">{text('Administración', 'Administration')}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{text('Usuarios y roles', 'Users and roles')}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            {text('Administra las cuentas, asigna permisos y revisa su estado de acceso.', 'Manage accounts, assign permissions, and review access status.')}
          </p>
        </div>
        <Button type="button" onClick={openCreateDialog} disabled={loading}>
          <UserPlus className="h-4 w-4" />
          {text('Crear usuario', 'Create user')}
        </Button>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-sky-50 p-2 text-sky-700"><Users className="h-5 w-5" /></span>
          <div><p className="text-sm text-slate-500">{text('Usuarios', 'Users')}</p><p className="text-xl font-semibold text-slate-900">{users.length}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><Users className="h-5 w-5" /></span>
          <div><p className="text-sm text-slate-500">{text('Activos', 'Active')}</p><p className="text-xl font-semibold text-slate-900">{users.filter(isActive).length}</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-violet-50 p-2 text-violet-700"><ShieldCheck className="h-5 w-5" /></span>
          <div><p className="text-sm text-slate-500">{text('Administradores activos', 'Active administrators')}</p><p className="text-xl font-semibold text-slate-900">{activeAdminCount}</p></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <label className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              type="search"
              placeholder={text('Buscar por nombre o correo', 'Search by name or email')}
              aria-label={text('Buscar usuarios por nombre o correo', 'Search users by name or email')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <select
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
            aria-label={text('Filtrar por rol', 'Filter by role')}
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as 'all' | UserRole)}
          >
            <option value="all">{text('Todos los roles', 'All roles')}</option>
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
              <option key={role} value={role}>{ROLE_LABELS[role]}</option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
            aria-label={text('Filtrar por estado', 'Filter by status')}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
          >
            <option value="all">{text('Todos los estados', 'All statuses')}</option>
            <option value="active">{text('Activos', 'Active')}</option>
            <option value="inactive">{text('Inactivos', 'Inactive')}</option>
          </select>
          <Button type="button" variant="outline" onClick={() => void loadUsers()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {text('Actualizar', 'Refresh')}
          </Button>
        </div>

        {loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-3" role="alert">
            <p className="text-sm text-red-800">{loadError}</p>
            <Button type="button" variant="outline" onClick={() => void loadUsers()} disabled={loading}>
              {text('Reintentar', 'Retry')}
            </Button>
          </div>
        )}

        {loading && users.length === 0 ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> {text('Cargando usuarios...', 'Loading users...')}
          </div>
        ) : visibleUsers.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            {users.length ? text('No hay usuarios que coincidan con los filtros.', 'No users match these filters.') : text('No hay usuarios para mostrar.', 'No users to display.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">{text('Usuario', 'User')}</th>
                  <th className="px-5 py-3 font-semibold">{text('Rol', 'Role')}</th>
                  <th className="px-5 py-3 font-semibold">{text('Estado', 'Status')}</th>
                  <th className="px-5 py-3 text-right font-semibold">{text('Acciones', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleUsers.map((item) => {
                  const active = isActive(item);
                  const self = item.id === currentUser?.id;
                  const protectedAdmin = item.role === 'admin' && active && activeAdminCount <= 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">{item.nombre} {item.apellidos || ''}{self && <span className="ml-2 text-xs font-normal text-slate-500">({text('tú', 'you')})</span>}</p>
                        <p className="mt-0.5 text-slate-500">{item.email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{ROLE_LABELS[item.role]}</span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            aria-label={`${active ? text('Desactivar', 'Deactivate') : text('Activar', 'Activate')} ${text('cuenta de', 'account for')} ${item.email}`}
                            title={self && active ? text('No puedes desactivar tu propia cuenta', 'You cannot deactivate your own account') : protectedAdmin ? text('Debe permanecer al menos un administrador activo', 'At least one administrator must remain active') : undefined}
                            disabled={updatingId === item.id || (self && active) || protectedAdmin}
                            onClick={() => void handleStatusChange(item)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}
                          >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${active ? 'translate-x-4' : 'translate-x-0.5'}`} />
                          </button>
                          <span className={`text-xs font-medium ${active ? 'text-emerald-700' : 'text-slate-500'}`}>{active ? text('Activo', 'Active') : text('Inactivo', 'Inactive')}</span>
                          {updatingId === item.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                        </div>
                        {protectedAdmin && <p className="mt-1 text-xs text-amber-700">{text('Último administrador activo', 'Last active administrator')}</p>}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEditDialog(item)}>
                          <Pencil className="h-3.5 w-3.5" /> {text('Editar', 'Edit')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          {visibleUsers.length} {text('de', 'of')} {users.length} {text('usuarios', 'users')}
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUser ? text('Editar usuario', 'Edit user') : text('Crear usuario', 'Create user')}</DialogTitle>
            <DialogDescription>
              {editingUser
                ? text('Actualiza los datos y el rol de acceso de esta cuenta.', 'Update this account’s details and access role.')
                : text('Registra la cuenta y define una contraseña inicial segura.', 'Create the account and set a secure initial password.')}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              {text('Nombre', 'First name')}
              <Input className="mt-1" required maxLength={100} value={form.nombre} onChange={(event) => updateForm('nombre', event.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {text('Apellidos', 'Last name')}
              <Input className="mt-1" maxLength={150} value={form.apellidos} onChange={(event) => updateForm('apellidos', event.target.value)} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {text('Correo electrónico', 'Email')}
              <Input className="mt-1" type="email" required maxLength={255} value={form.email} onChange={(event) => updateForm('email', event.target.value)} />
            </label>
            {!editingUser && (
              <label className="block text-sm font-medium text-slate-700">
                {text('Contraseña inicial', 'Initial password')}
                <Input
                  className="mt-1"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => updateForm('password', event.target.value)}
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {text('Mínimo 8 caracteres, con mayúscula, minúscula, número y carácter especial.', 'At least 8 characters, including an uppercase letter, lowercase letter, number, and special character.')}
                </span>
              </label>
            )}
            <label className="block text-sm font-medium text-slate-700">
              {text('Rol', 'Role')}
              <select
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100"
                value={form.role}
                disabled={Boolean(isEditingSelf || isLastActiveAdmin)}
                onChange={(event) => updateForm('role', event.target.value)}
              >
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                  <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                ))}
              </select>
              {isEditingSelf && <span className="mt-1 block text-xs text-amber-700">{text('No puedes cambiar tu propio rol desde esta pantalla.', 'You cannot change your own role from this screen.')}</span>}
              {!isEditingSelf && isLastActiveAdmin && <span className="mt-1 block text-xs text-amber-700">{text('No se puede cambiar el rol del único administrador activo.', 'The role of the only active administrator cannot be changed.')}</span>}
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>{text('Cancelar', 'Cancel')}</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? text('Guardando...', 'Saving...') : editingUser ? text('Guardar cambios', 'Save changes') : text('Crear cuenta', 'Create account')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
