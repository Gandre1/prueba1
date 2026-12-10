import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Archive, BookOpen, CalendarClock, Eye, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  createIssue,
  deleteIssue,
  getIssues,
  Issue,
  CreateIssuePayload,
  updateIssue,
  uploadIssueCover,
} from '../../services/issueService';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { getApiOrigin } from '../lib/api';
import { i18n } from '../lib/i18n';

const initialForm: CreateIssuePayload = {
  volume: 1,
  number: 1,
  year: new Date().getFullYear(),
  title: '',
  description: '',
  status: 'draft',
  published_at: null,
};

const toDateTimeLocal = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value.includes(' ') ? value.replace(' ', 'T') : value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
};

const statusLabels: Record<Issue['status'], string> = {
  draft: 'status.draft',
  scheduled: 'issues.scheduled',
  published: 'status.published',
};

const statusClasses: Record<Issue['status'], string> = {
  draft: 'bg-gray-100 text-gray-600',
  scheduled: 'bg-blue-100 text-blue-700',
  published: 'bg-green-100 text-green-700',
};

const getCoverUrl = (coverUrl?: string | null) => {
  if (!coverUrl) return null;
  return coverUrl.startsWith('http') ? coverUrl : `${getApiOrigin()}${coverUrl}`;
};

const getPublicationTime = (publishedAt?: string | null) => {
  if (!publishedAt) return null;
  const timestamp = new Date(publishedAt.includes(' ') ? publishedAt.replace(' ', 'T') : publishedAt).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
};

export function IssuesManagement() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CreateIssuePayload>(initialForm);
  const [editingIssueId, setEditingIssueId] = useState<number | null>(null);
  const [deletingIssueId, setDeletingIssueId] = useState<number | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const upcomingIssues = issues
    .filter((issue) => issue.status !== 'published')
    .sort((a, b) => {
      const aPublicationTime = a.status === 'scheduled' ? getPublicationTime(a.published_at) : null;
      const bPublicationTime = b.status === 'scheduled' ? getPublicationTime(b.published_at) : null;
      const aSortTime = aPublicationTime ?? Number.POSITIVE_INFINITY;
      const bSortTime = bPublicationTime ?? Number.POSITIVE_INFINITY;
      if (aSortTime !== bSortTime) return aSortTime - bSortTime;
      return b.year - a.year || b.volume - a.volume || b.number - a.number;
    });
  const previousIssues = issues
    .filter((issue) => issue.status === 'published')
    .sort((a, b) => {
      const aPublicationTime = getPublicationTime(a.published_at) ?? 0;
      const bPublicationTime = getPublicationTime(b.published_at) ?? 0;
      return bPublicationTime - aPublicationTime ||
        b.year - a.year || b.volume - a.volume || b.number - a.number;
    });

  const loadIssues = async () => {
    setLoading(true);
    setError(null);
    try {
      setIssues(await getIssues());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : i18n.t('issues.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadIssues();
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload: CreateIssuePayload = {
        ...form,
        published_at: form.status === 'draft'
          ? null
          : form.published_at
            ? new Date(form.published_at).toISOString()
            : null,
      };
      if (editingIssueId) {
        const updated = await updateIssue(editingIssueId, payload);
        if (coverFile) {
          updated.cover_url = await uploadIssueCover(editingIssueId, coverFile);
        } else {
          const existing = issues.find((issue) => issue.id === editingIssueId);
          updated.cover_url = existing?.cover_url || null;
        }
        setIssues((current) => current.map((issue) => issue.id === editingIssueId ? updated : issue));
        toast.success(i18n.t('issues.updated'));
      } else {
        const created = await createIssue(payload);
        if (coverFile) created.cover_url = await uploadIssueCover(created.id, coverFile);
        setIssues((current) => [created, ...current].sort((a, b) =>
          b.year - a.year || b.volume - a.volume || b.number - a.number
        ));
        toast.success(i18n.t('issues.created'));
      }
      setForm(initialForm);
      setEditingIssueId(null);
      setCoverFile(null);
      setCoverPreview(null);
      setDialogOpen(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : i18n.t('issues.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const openCreateDialog = () => {
    setEditingIssueId(null);
    setForm(initialForm);
    setCoverFile(null);
    setCoverPreview(null);
    setDialogOpen(true);
  };

  const openEditDialog = (issue: Issue) => {
    setEditingIssueId(issue.id);
    setForm({
      volume: issue.volume,
      number: issue.number,
      year: issue.year,
      title: issue.title || '',
      description: issue.description || '',
      status: issue.status,
      published_at: toDateTimeLocal(issue.published_at),
    });
    setCoverFile(null);
    setCoverPreview(getCoverUrl(issue.cover_url));
    setDialogOpen(true);
  };

  const handleDelete = async (issue: Issue) => {
    if (!window.confirm(i18n.tWith('issues.confirmDelete', {
      volume: String(issue.volume),
      number: String(issue.number),
      year: String(issue.year),
    }))) return;
    setDeletingIssueId(issue.id);
    try {
      await deleteIssue(issue.id);
      setIssues((current) => current.filter((item) => item.id !== issue.id));
      toast.success(i18n.t('issues.deleted'));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : i18n.t('issues.deleteError'));
    } finally {
      setDeletingIssueId(null);
    }
  };

  const renderIssueCard = (issue: Issue) => (
    <article key={issue.id} className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          {getCoverUrl(issue.cover_url) ? (
            <img src={getCoverUrl(issue.cover_url)!} alt={`${i18n.t('issues.cover')} ${issue.title || `${i18n.t('issues.volume')} ${issue.volume}`}`} className="h-20 w-14 shrink-0 rounded-md border object-cover" />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50"><BookOpen className="text-red-600" /></div>
          )}
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900">{issue.title || `${i18n.t('issues.volume')} ${issue.volume}`}</h3>
            <p className="text-sm text-gray-500">{i18n.tWith('issues.volumeNumber', { volume: String(issue.volume), number: String(issue.number), year: String(issue.year) })}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`text-xs rounded-full px-2 py-1 ${statusClasses[issue.status] || statusClasses.draft}`}>
            {i18n.t(statusLabels[issue.status] || 'status.draft')}
          </span>
          {issue.status === 'published' && (
            <Link
              to={`/public/issues/${issue.id}`}
              className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              title={i18n.t('issues.viewPublished')}
            >
              <Eye className="h-4 w-4" />
              <span className="hidden sm:inline">{i18n.t('issues.view')}</span>
            </Link>
          )}
          <Button type="button" variant="outline" size="icon" title={i18n.t('issues.edit')} onClick={() => openEditDialog(issue)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="icon" title={i18n.t('issues.delete')} disabled={deletingIssueId === issue.id} onClick={() => void handleDelete(issue)}>
            {deletingIssueId === issue.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-red-700" />}
          </Button>
        </div>
      </div>
      {issue.description && <p className="mt-4 text-sm text-gray-600">{issue.description}</p>}
      {issue.published_at && (
        <p className="mt-3 text-xs text-gray-500">
          {issue.status === 'scheduled' ? i18n.t('issues.scheduledFor') : i18n.t('issues.publicationDate')}
          {new Date(issue.published_at.includes(' ') ? issue.published_at.replace(' ', 'T') : issue.published_at)
            .toLocaleString(i18n.getCurrentLanguage() === 'es' ? 'es-CO' : 'en-US')}
        </p>
      )}
    </article>
  );

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{i18n.t('issues.title')}</h1>
          <p className="text-sm text-gray-500 mt-1">{i18n.t('issues.description')}</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}><Plus /> {i18n.t('issues.new')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{i18n.t(editingIssueId ? 'issues.editTitle' : 'issues.createTitle')}</DialogTitle>
              <DialogDescription>
                {i18n.t(editingIssueId ? 'issues.editDescription' : 'issues.createDescription')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <label className="text-sm">{i18n.t('issues.volume')}
                  <Input type="number" min="1" required value={form.volume}
                    onChange={(e) => setForm({ ...form, volume: Number(e.target.value) })} />
                </label>
                <label className="text-sm">{i18n.t('issues.number')}
                  <Input type="number" min="1" required value={form.number}
                    onChange={(e) => setForm({ ...form, number: Number(e.target.value) })} />
                </label>
                <label className="text-sm">{i18n.t('issues.year')}
                  <Input type="number" min="1" required value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
                </label>
              </div>
              <label className="text-sm block">{i18n.t('issues.titleField')}
                <Input required value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className="text-sm block">{i18n.t('issues.descriptionField')}
                <Textarea value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              <label className="text-sm block">{i18n.t('issues.coverField')}
                <Input
                  className="mt-1"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setCoverFile(file);
                    setCoverPreview(file ? URL.createObjectURL(file) : null);
                  }}
                />
              </label>
              {coverPreview && (
                <img src={coverPreview} alt={i18n.t('issues.coverPreview')} className="h-44 w-32 rounded-md object-cover border" />
              )}
              <label className="text-sm block">{i18n.t('issues.status')}
                <select className="mt-1 h-9 w-full rounded-md border px-3 bg-white" value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as CreateIssuePayload['status'] })}>
                  <option value="draft">{i18n.t('status.draft')}</option>
                  <option value="scheduled">{i18n.t('issues.scheduled')}</option>
                  <option value="published">{i18n.t('status.published')}</option>
                </select>
              </label>
              {form.status !== 'draft' && (
                <label className="text-sm block">{i18n.t('issues.publicationDateTime')}
                  <Input
                    type="datetime-local"
                    required
                    value={form.published_at || ''}
                    onChange={(e) => setForm({ ...form, published_at: e.target.value })}
                  />
                </label>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>{i18n.t('issues.cancel')}</Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="animate-spin" />} {i18n.t(editingIssueId ? 'issues.saveChanges' : 'issues.create')}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading && <div className="flex items-center gap-2 text-gray-500"><Loader2 className="animate-spin" /> {i18n.t('issues.loading')}</div>}
      {error && <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 p-4">{error}</div>}
      {!loading && !error && (
        <div className="space-y-8">
          <section aria-labelledby="upcoming-issues-heading">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <CalendarClock className="h-5 w-5" />
              </span>
              <div>
                <h2 id="upcoming-issues-heading" className="text-lg font-semibold text-gray-900">{i18n.t('issues.upcoming')}</h2>
                <p className="text-sm text-gray-500">{i18n.tWith('issues.upcomingDescription', { count: String(upcomingIssues.length) })}</p>
              </div>
            </div>
            {upcomingIssues.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">{upcomingIssues.map(renderIssueCard)}</div>
            ) : (
              <p className="rounded-lg border border-dashed bg-white p-5 text-sm text-gray-500">{i18n.t('issues.noUpcoming')}</p>
            )}
          </section>

          <section aria-labelledby="previous-issues-heading">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-700">
                <Archive className="h-5 w-5" />
              </span>
              <div>
                <h2 id="previous-issues-heading" className="text-lg font-semibold text-gray-900">{i18n.t('issues.previous')}</h2>
                <p className="text-sm text-gray-500">{i18n.tWith('issues.previousDescription', { count: String(previousIssues.length) })}</p>
              </div>
            </div>
            {previousIssues.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">{previousIssues.map(renderIssueCard)}</div>
            ) : (
              <p className="rounded-lg border border-dashed bg-white p-5 text-sm text-gray-500">{i18n.t('issues.noPrevious')}</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
