import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ClipboardList,
  ClipboardCheck,
  Clock3,
  Download,
  Eye,
  ExternalLink,
  FileText,
  History,
  Loader2,
  Maximize,
  Minimize,
  Paperclip,
  Scale,
  Send,
  CalendarClock,
  CheckCircle,
  MessageSquareText,
  ThumbsDown,
  Trash2,
  UserRound,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../lib/i18n';
import { useAuth } from './auth-context';
import { isPublicGalleyUrl, resolveApiUrl } from '../lib/api';
import {
  getSubmissionScieloXmlUrl,
  downloadSubmissionScieloXml,
  ReviewerSummary,
  ReviewerRecommendation,
  StructuredReviewerComments,
  openReviewerReviewAttachment,
  submissionService,
  SubmissionAuditLog,
  SubmissionDetail as Submission,
} from '../../services/submissionService';
import {
  getSubmissionStatusBadgeClass,
  getSubmissionStatusEmailDescription,
  getSubmissionStatusLabel,
  normalizeSubmissionStatus,
} from '../lib/submission-status';
import { assignSubmissionToIssue, getIssues, Issue } from '../../services/issueService';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { Textarea } from './ui/textarea';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';

const EDITORIAL_DECISIONS = [
  { status: 'en_revision', label: 'Aprobar para evaluación', Icon: ClipboardCheck, color: '#1d4ed8' },
  { status: 'revisiones_requeridas', label: 'Solicitar correcciones', Icon: MessageSquareText, color: '#c2410c' },
  { status: 'publicado', label: 'Publicar artículo', Icon: CheckCircle, color: '#15803d' },
  { status: 'rechazado', label: 'Rechazar artículo', Icon: ThumbsDown, color: '#b91c1c' },
] as const;

const EDITORIAL_STAGES = [
  { label: 'Enviado', description: 'El artículo fue recibido por la revista.', Icon: Send },
  { label: 'En revisión', description: 'El equipo editorial coordina la evaluación del artículo.', Icon: ClipboardCheck },
  { label: 'Decisión editorial', description: 'La decisión editorial se comunica al autor.', Icon: Scale },
  { label: 'Publicado', description: 'El artículo está disponible en la revista.', Icon: Check },
];

const REVIEWER_RECOMMENDATIONS: { value: ReviewerRecommendation; label: string }[] = [
  { value: 'aceptar', label: 'Aceptar' },
  { value: 'revisiones_menores', label: 'Aceptar con revisiones menores' },
  { value: 'revisiones_mayores', label: 'Solicitar revisiones mayores' },
  { value: 'rechazar', label: 'Rechazar' },
];

const emptyReviewerComments = (): StructuredReviewerComments => ({
  fortalezas: '',
  debilidades: '',
  metodologia: '',
  comentario_confidencial: '',
});

function getDecisionLabel(status: string, language: 'es' | 'en'): string {
  if (language === 'es') return EDITORIAL_DECISIONS.find((item) => item.status === status)?.label || status;
  const labels: Record<string, string> = {
    en_revision: 'Approve for review',
    revisiones_requeridas: 'Request revisions',
    publicado: 'Publish article',
    rechazado: 'Reject article',
  };
  return labels[status] || status;
}

function getStageLabel(index: number, language: 'es' | 'en'): string {
  if (language === 'es') return EDITORIAL_STAGES[index]?.label || '';
  return ['Submitted', 'Under review', 'Editorial decision', 'Published'][index] || '';
}

function getStageDescription(index: number, language: 'es' | 'en'): string {
  if (language === 'es') return EDITORIAL_STAGES[index]?.description || '';
  return [
    'The journal has received the article.',
    'The editorial team is coordinating the article evaluation.',
    'The editorial decision is communicated to the author.',
    'The article is available in the journal.',
  ][index] || '';
}

function getRecommendationLabel(value: ReviewerRecommendation, language: 'es' | 'en'): string {
  if (language === 'es') return REVIEWER_RECOMMENDATIONS.find((item) => item.value === value)?.label || value;
  const labels: Record<ReviewerRecommendation, string> = {
    aceptar: 'Accept',
    revisiones_menores: 'Accept with minor revisions',
    revisiones_mayores: 'Request major revisions',
    rechazar: 'Reject',
  };
  return labels[value];
}

function getReviewCommentLabel(field: keyof StructuredReviewerComments, language: 'es' | 'en'): string {
  if (language === 'es') {
    return {
      fortalezas: 'Fortalezas y aportes',
      debilidades: 'Debilidades y aspectos por mejorar',
      metodologia: 'Observaciones sobre metodología',
      comentario_confidencial: 'Recomendación confidencial al editor',
    }[field];
  }
  return {
    fortalezas: 'Strengths and contributions',
    debilidades: 'Weaknesses and areas for improvement',
    metodologia: 'Methodology comments',
    comentario_confidencial: 'Confidential recommendation to the editor',
  }[field];
}

function parseReviewerComments(value: string | StructuredReviewerComments | null | undefined): StructuredReviewerComments {
  let candidate: unknown = value;
  if (typeof value === 'string') {
    try {
      candidate = JSON.parse(value);
    } catch {
      return { ...emptyReviewerComments(), comentario_confidencial: value };
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return emptyReviewerComments();
  }

  const record = candidate as Record<string, unknown>;
  const getText = (key: keyof StructuredReviewerComments): string => {
    const text = record[key];
    return typeof text === 'string' ? text : '';
  };
  return {
    fortalezas: getText('fortalezas'),
    debilidades: getText('debilidades'),
    metodologia: getText('metodologia'),
    comentario_confidencial: getText('comentario_confidencial'),
  };
}

interface SubmissionDetailProps {
  submissionId?: string;
  onBack?: () => void;
}

export function SubmissionDetail({ submissionId, onBack }: SubmissionDetailProps) {
  const { id: routeId } = useParams();
  const id = submissionId || routeId;
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const locale = language === 'es' ? 'es-ES' : 'en-US';
  const canManageSubmissions = user?.role === 'editor' || user?.role === 'admin';
  const isReviewer = user?.role === 'reviewer';
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<SubmissionAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [fileActionId, setFileActionId] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Submission['archivos'][number] | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpenUrl, setPreviewOpenUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState(100);
  const [isPreviewFullscreen, setIsPreviewFullscreen] = useState(false);
  const previewContainerRef = useRef<HTMLElement>(null);
  const [selectedTimelineStage, setSelectedTimelineStage] = useState<number | null>(null);
  const [reviewers, setReviewers] = useState<ReviewerSummary[]>([]);
  const [reviewersLoading, setReviewersLoading] = useState(false);
  const [reviewersError, setReviewersError] = useState<string | null>(null);
  const [selectedReviewerId, setSelectedReviewerId] = useState('');
  const [reviewDeadline, setReviewDeadline] = useState('');
  const [savingReviewAssignment, setSavingReviewAssignment] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<(typeof EDITORIAL_DECISIONS)[number] | null>(null);
  const [editorialComment, setEditorialComment] = useState('');
  const [savingDecision, setSavingDecision] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewRecommendation, setReviewRecommendation] = useState<ReviewerRecommendation | ''>('');
  const [reviewAuthorComments, setReviewAuthorComments] = useState('');
  const [hasSubmittedReview, setHasSubmittedReview] = useState(false);
  const [reviewAttachment, setReviewAttachment] = useState<File | null>(null);
  const [savedReviewAttachment, setSavedReviewAttachment] = useState<{
    nombre: string;
    tamano: number | null;
    historyId: string | number;
  } | null>(null);
  const [reviewEditorComments, setReviewEditorComments] = useState<StructuredReviewerComments>(emptyReviewerComments);
  const [savingReviewerReview, setSavingReviewerReview] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [issuesError, setIssuesError] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState('');
  const [savingIssueAssignment, setSavingIssueAssignment] = useState(false);
  const [doi, setDoi] = useState('');
  const [pdfGalleyUrl, setPdfGalleyUrl] = useState('');
  const [htmlGalleyUrl, setHtmlGalleyUrl] = useState('');
  const [pdfGalleyFile, setPdfGalleyFile] = useState<File | null>(null);
  const [htmlGalleyFile, setHtmlGalleyFile] = useState<File | null>(null);
  const [savingPublicationMetadata, setSavingPublicationMetadata] = useState(false);
  const [publicationMetadataError, setPublicationMetadataError] = useState<string | null>(null);
  const [editingPublicationMetadata, setEditingPublicationMetadata] = useState(false);
  const [deletingSubmission, setDeletingSubmission] = useState(false);
  const [activeDetailTab, setActiveDetailTab] = useState<'resumen' | 'proceso' | 'publicacion' | 'historial'>('resumen');
  const isEditorRoute = location.pathname.startsWith('/editor');

  const normalizedSubmissionStatus = normalizeSubmissionStatus(
    submission?.estado || submission?.status
  );
  const hasPublicationMetadata = Boolean(
    submission?.doi ||
    isPublicGalleyUrl(submission?.pdf_galley_url) ||
    isPublicGalleyUrl(submission?.html_galley_url)
  );
  const hasPublishedIssue =
    submission?.issue_status === 'published' ||
    (
      submission?.issue_status === 'scheduled' &&
      !!submission.issue_published_at &&
      new Date(submission.issue_published_at.replace(' ', 'T')).getTime() <= Date.now()
    );
  const scieloExportEnabled =
    normalizedSubmissionStatus === 'publicado' &&
    hasPublishedIssue &&
    hasPublicationMetadata;

  const refreshAuditLogs = useCallback(async () => {
    if (!id || !canManageSubmissions) return;

    setAuditLoading(true);
    setAuditError(null);
    try {
      const { auditLogs: result } = await submissionService.getSubmissionAuditLogs(id);
      setAuditLogs(result);
    } catch (cause) {
      console.error(`Error al cargar la bitácora del envío ${id}:`, cause);
      setAuditLogs([]);
      setAuditError(cause instanceof Error ? cause.message : text('No fue posible cargar la bitácora.', 'Could not load the audit log.'));
    } finally {
      setAuditLoading(false);
    }
  }, [id, canManageSubmissions]);

  useEffect(() => {
    if (canManageSubmissions) {
      void refreshAuditLogs();
    } else {
      setAuditLogs([]);
      setAuditError(null);
      setAuditLoading(false);
    }
  }, [canManageSubmissions, refreshAuditLogs]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const updateFullscreenState = () => {
      setIsPreviewFullscreen(document.fullscreenElement === previewContainerRef.current);
    };

    document.addEventListener('fullscreenchange', updateFullscreenState);
    return () => document.removeEventListener('fullscreenchange', updateFullscreenState);
  }, []);

  useEffect(() => {
    let active = true;

    if (!id) {
      setSubmission(null);
      setError(text('No se recibió el identificador del artículo.', 'The article identifier was not provided.'));
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);

    submissionService.getSubmissionById(id)
      .then(({ submission: result }) => {
        if (active) {
          setSubmission(result);
          setSelectedIssueId(result.issue_id ? String(result.issue_id) : '');
          setDoi(result.doi || '');
          setPdfGalleyUrl(result.pdf_galley_url || '');
          setHtmlGalleyUrl(result.html_galley_url || '');
          setEditingPublicationMetadata(!result.doi && !result.pdf_galley_url && !result.html_galley_url);
          const assignedReview = result.revisores?.[0];
          if (assignedReview) {
            setSelectedReviewerId(String(assignedReview.reviewer_id));
            setReviewDeadline(assignedReview.fecha_limite ? String(assignedReview.fecha_limite).slice(0, 10) : '');
          }
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error(`Error al cargar el envío ${id}:`, cause);
          setSubmission(null);
          setError(cause instanceof Error ? cause.message : text('No fue posible consultar el artículo.', 'Could not retrieve the article.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!isReviewer || !id) return;

    let active = true;
    setReviewLoading(true);
    setReviewError(null);
    submissionService.getReviewerReview(id)
      .then(({ review }) => {
        if (!active) return;
        setReviewRecommendation(review.recomendacion || '');
        setReviewAuthorComments(review.comentarios_autor || '');
        setHasSubmittedReview(review.estado === 'completado');
        setSavedReviewAttachment(review.archivo_nombre && review.historial_id !== null
          ? {
            nombre: review.archivo_nombre,
            tamano: review.archivo_tamano,
            historyId: review.historial_id,
          }
          : null);
        setReviewEditorComments(parseReviewerComments(review.comentarios_editor));
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error(`Error al cargar el dictamen del envío ${id}:`, cause);
          setReviewError(cause instanceof Error ? cause.message : 'No fue posible cargar el dictamen.');
        }
      })
      .finally(() => {
        if (active) setReviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isReviewer]);

  useEffect(() => {
    if (!canManageSubmissions) return;

    let active = true;
    setReviewersLoading(true);
    setReviewersError(null);

    submissionService.getReviewers()
      .then(({ reviewers: result }) => {
        if (active) setReviewers(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          console.error('Error al cargar la lista de revisores:', cause);
          setReviewersError(cause instanceof Error ? cause.message : 'No fue posible cargar los revisores.');
        }
      })
      .finally(() => {
        if (active) setReviewersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManageSubmissions]);

  useEffect(() => {
    if (!canManageSubmissions) return;

    let active = true;
    setIssuesLoading(true);
    setIssuesError(null);
    getIssues()
      .then((result) => {
        if (active) setIssues(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setIssues([]);
          setIssuesError(cause instanceof Error ? cause.message : text('No fue posible cargar los volúmenes.', 'Could not load the issues.'));
        }
      })
      .finally(() => {
        if (active) setIssuesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [canManageSubmissions]);

  const returnToList = () => {
    if (onBack) {
      onBack();
      return;
    }

    const basePath = location.pathname.startsWith('/autor')
      ? '/autor/envios'
      : location.pathname.startsWith('/revisor')
        ? '/revisor/asignados'
        : location.pathname.startsWith('/editor')
          ? '/editor/submissions'
          : '/admin/submissions';
    navigate(basePath);
  };

  const deleteSubmission = async () => {
    if (!id || !submission || deletingSubmission || user?.role !== 'admin') return;
    if (!window.confirm(`${text('¿Eliminar el envío', 'Delete the submission')} "${submission.titulo || text('Sin título', 'Untitled')}"? ${text('Esta acción no se puede deshacer.', 'This action cannot be undone.')}`)) {
          return;
    }

    setDeletingSubmission(true);
    try {
          await submissionService.deleteSubmission(id);
          toast.success(text('Envío eliminado correctamente.', 'Submission deleted successfully.'));
          returnToList();
    } catch (cause) {
          toast.error(cause instanceof Error ? cause.message : text('No fue posible eliminar el envío.', 'Could not delete the submission.'));
    } finally {
          setDeletingSubmission(false);
    }
  };

  const handleFileDownload = async (file: Submission['archivos'][number]) => {
    const actionId = String(file.id);
    setFileActionId(actionId);
    setFileError(null);

    try {
      const blob = await submissionService.getFileContent(file.id, true);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = file.nombre_original;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (cause) {
      console.error(`Error al obtener el archivo ${file.id}:`, cause);
      setFileError(cause instanceof Error ? cause.message : text('No fue posible descargar el archivo.', 'Could not download the file.'));
    } finally {
      setFileActionId(null);
    }
  };

  const handlePreviewFile = async (file: Submission['archivos'][number]) => {
    setPreviewFile(file);
    setPreviewUrl(null);
    setPreviewOpenUrl(null);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewZoom(100);
    setFileError(null);
    setFileActionId(String(file.id));

    try {
      const [blob, openUrl] = await Promise.all([
        submissionService.getFileContent(file.id),
        submissionService.getFilePreviewUrl(file.id),
      ]);
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      setPreviewUrl(URL.createObjectURL(pdfBlob));
      setPreviewOpenUrl(openUrl);
    } catch (cause) {
      console.error(`Error al cargar el visor del archivo ${file.id}:`, cause);
      setPreviewLoading(false);
      setPreviewError(cause instanceof Error ? cause.message : text('No fue posible cargar el archivo PDF.', 'Could not load the PDF file.'));
    } finally {
      setFileActionId(null);
    }
  };

  const togglePreviewFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await previewContainerRef.current?.requestFullscreen();
      }
    } catch (cause) {
      console.error('No fue posible cambiar el visor a pantalla completa:', cause);
      setPreviewError(text('No fue posible activar la pantalla completa en este navegador.', 'Could not enable full screen in this browser.'));
    }
  };

  const assignReviewer = async () => {
    if (!id || !selectedReviewerId || !reviewDeadline) return;

    setSavingReviewAssignment(true);
    setReviewersError(null);
    try {
      await submissionService.assignReviewer(id, selectedReviewerId, reviewDeadline);
      const { submission: updatedSubmission } = await submissionService.getSubmissionById(id);
      setSubmission(updatedSubmission);
      await refreshAuditLogs();
      toast.success(text('Revisor asignado y fecha límite registrada.', 'Reviewer assigned and deadline recorded.'), {
        description: text('Se envió la notificación por correo al evaluador.', 'An email notification was sent to the reviewer.'),
      });
    } catch (cause) {
      console.error(`Error al asignar un revisor al envío ${id}:`, cause);
      const message = cause instanceof Error ? cause.message : text('No fue posible asignar el revisor.', 'Could not assign the reviewer.');
      setReviewersError(message);
      toast.error(message);
    } finally {
      setSavingReviewAssignment(false);
    }
  };

  const unassignReviewer = async () => {
    if (!id || !submission?.revisores?.length || savingReviewAssignment) return;
    setSavingReviewAssignment(true);
    setReviewersError(null);
    try {
      await submissionService.assignReviewer(id, null);
      const { submission: updatedSubmission } = await submissionService.getSubmissionById(id);
      setSubmission(updatedSubmission);
      setSelectedReviewerId('');
      setReviewDeadline('');
      await refreshAuditLogs();
      toast.success(text('Revisor desasignado correctamente.', 'Reviewer unassigned successfully.'));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : text('No fue posible desasignar el revisor.', 'Could not unassign the reviewer.');
      setReviewersError(message);
      toast.error(message);
    } finally {
      setSavingReviewAssignment(false);
    }
  };

  const assignIssue = async () => {
    if (!id || !selectedIssueId || savingIssueAssignment) return;

    const issueId = Number(selectedIssueId);
    if (!Number.isInteger(issueId) || issueId <= 0) {
      toast.error(text('Selecciona un volumen válido.', 'Select a valid issue.'));
      return;
    }

    setSavingIssueAssignment(true);
    setIssuesError(null);
    try {
      await assignSubmissionToIssue(id, issueId);
      setSubmission((current) => current ? { ...current, issue_id: issueId } : current);
      await refreshAuditLogs();
      toast.success(text('Artículo asociado al volumen correctamente.', 'Article assigned to the issue successfully.'));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : text('No fue posible asociar el volumen.', 'Could not assign the issue.');
      setIssuesError(message);
      toast.error(message);
    } finally {
      setSavingIssueAssignment(false);
    }
  };

  const unassignIssue = async () => {
    if (!id || !submission?.issue_id || savingIssueAssignment) return;
    setSavingIssueAssignment(true);
    setIssuesError(null);
    try {
      await assignSubmissionToIssue(id, null);
      setSubmission((current) => current ? { ...current, issue_id: null } : current);
      setSelectedIssueId('');
      await refreshAuditLogs();
      toast.success(text('Volumen desasignado correctamente.', 'Issue unassigned successfully.'));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : text('No fue posible desasignar el volumen.', 'Could not unassign the issue.');
      setIssuesError(message);
      toast.error(message);
    } finally {
      setSavingIssueAssignment(false);
    }
  };

  const savePublicationMetadata = async () => {
    if (!id || savingPublicationMetadata) return;

    setSavingPublicationMetadata(true);
    setPublicationMetadataError(null);
    try {
      let metadataSubmission: SubmissionDetail | null = null;
      if (pdfGalleyFile || htmlGalleyFile) {
        const galleyResponse = await submissionService.updatePublicationGalleys(id, {
          pdf: pdfGalleyFile || undefined,
          html: htmlGalleyFile || undefined,
        });
        metadataSubmission = galleyResponse.submission;
      }
      const metadataData: { doi?: string | null } = {
        doi: doi.trim() || null,
      };
      const response = await submissionService.updatePublicationMetadata(id, metadataData);
      const metadata = response.submission;
      setSubmission((current) => current ? {
        ...current,
        doi: metadata.doi,
        pdf_galley_url: metadataSubmission?.pdf_galley_url || metadata.pdf_galley_url,
        html_galley_url: metadataSubmission?.html_galley_url || metadata.html_galley_url,
      } : current);
      setDoi(metadata.doi || '');
      setPdfGalleyUrl(metadataSubmission?.pdf_galley_url || metadata.pdf_galley_url || '');
      setHtmlGalleyUrl(metadataSubmission?.html_galley_url || metadata.html_galley_url || '');
      setPdfGalleyFile(null);
      setHtmlGalleyFile(null);
      setEditingPublicationMetadata(false);
      await refreshAuditLogs();
      toast.success(text('Metadatos de publicación guardados correctamente.', 'Publication metadata saved successfully.'));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : text('No fue posible guardar los metadatos.', 'Could not save the metadata.');
      setPublicationMetadataError(message);
      toast.error(message);
    } finally {
      setSavingPublicationMetadata(false);
    }
  };

  const confirmEditorialDecision = async () => {
    if (!id || !submission || !selectedDecision || savingDecision) return;

    const previousStatus = submission.estado;
    const previousComment = submission.comentarios_editor;
    const comment = editorialComment.trim();
    setSavingDecision(true);
    setSubmission({
      ...submission,
      estado: selectedDecision.status,
      ...(comment ? { comentarios_editor: comment } : {}),
    });

    try {
      await submissionService.updateSubmissionStatus(id, selectedDecision.status, comment || undefined);
      await refreshAuditLogs();
      toast.success(`${text('Estado actualizado:', 'Status updated:')} ${getDecisionLabel(selectedDecision.status, language)}.`, {
        description: getSubmissionStatusEmailDescription(selectedDecision.status)
          || text('No se requiere una notificación por correo para este estado.', 'No email notification is required for this status.'),
      });
      setSelectedDecision(null);
      setEditorialComment('');
    } catch (cause) {
      console.error(`Error al registrar la decisión editorial para el envío ${id}:`, cause);
      setSubmission({
        ...submission,
        estado: previousStatus,
        comentarios_editor: previousComment,
      });
      toast.error(cause instanceof Error ? cause.message : text('No fue posible registrar la decisión editorial.', 'Could not record the editorial decision.'));
    } finally {
      setSavingDecision(false);
    }
  };

  const submitReviewerReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!id || !reviewRecommendation || savingReviewerReview) return;
    if (!reviewAuthorComments.trim()) {
      toast.error(text('Escribe los comentarios dirigidos al autor.', 'Enter comments for the author.'));
      return;
    }
    if (!Object.values(reviewEditorComments).some((comment) => comment.trim())) {
      toast.error(text('Completa al menos un comentario estructurado para el editor.', 'Complete at least one structured comment for the editor.'));
      return;
    }

    setSavingReviewerReview(true);
    setReviewError(null);
    try {
      const { historyId } = await submissionService.saveReviewerReview(id, {
        recomendacion: reviewRecommendation,
        comentarios_autor: reviewAuthorComments.trim(),
        comentarios_editor: reviewEditorComments,
        archivo_anotaciones: reviewAttachment,
      });
      setHasSubmittedReview(true);
      if (reviewAttachment) {
        setSavedReviewAttachment({
          nombre: reviewAttachment.name,
          tamano: reviewAttachment.size,
          historyId,
        });
        setReviewAttachment(null);
      } else if (savedReviewAttachment) {
        setSavedReviewAttachment({ ...savedReviewAttachment, historyId });
      }
      toast.success(text('Dictamen guardado y enviado al editor.', 'Review saved and sent to the editor.'));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : text('No fue posible guardar el dictamen.', 'Could not save the review.');
      setReviewError(message);
      toast.error(message);
    } finally {
      setSavingReviewerReview(false);
    }
  };

  const openReviewAttachment = async (
    reviewerId: string,
    historyId: string | number,
    fileName: string,
    download = false
  ) => {
    if (!id) return;
    try {
      await openReviewerReviewAttachment(id, reviewerId, historyId, fileName, download);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : text('No fue posible abrir el archivo de anotaciones.', 'Could not open the annotated file.'));
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-gray-500">{text('Cargando información del artículo...', 'Loading article information...')}</div>;
  }

  if (error || !submission) {
    return (
      <div className="p-8 text-center bg-white rounded-lg border border-gray-200 mt-6 max-w-xl mx-auto shadow-sm">
        <h2 className="text-xl font-bold text-gray-700">
          {error?.includes('404') || error?.toLocaleLowerCase().includes('no encontrado') || error?.toLocaleLowerCase().includes('not found')
            ? text('Envío no encontrado', 'Submission not found')
            : text('No se pudo cargar el artículo', 'Could not load the article')}
        </h2>
        <p role="alert" className="text-sm text-gray-500 mt-1">
          {error || text('La respuesta del servidor no contiene información para este artículo.', 'The server response does not contain information for this article.')}
        </p>
        <button
          type="button"
          onClick={returnToList}
          className="mt-4 px-4 py-2 text-white text-sm rounded font-medium"
          style={{ backgroundColor: FESC_RED }}
        >
          {text('Volver a la lista', 'Back to list')}
        </button>
      </div>
    );
  }

  const files = submission.archivos || [];
  const authors = submission.autores || [];
  const isDraft = submission.borrador === true || submission.borrador === 1;
  const currentTimelineStage = isDraft
    ? -1
    : getEditorialStageIndex(submission.estado || submission.status, submission.paso_envio);
  const visibleTimelineStage = selectedTimelineStage ?? Math.max(currentTimelineStage, 0);
  const currentStage = currentTimelineStage >= 0 ? EDITORIAL_STAGES[currentTimelineStage] : null;
  const currentStatus = submission.estado || submission.status || '';
  const hasSavedPublicationMetadata = !!(
    submission.doi ||
    isPublicGalleyUrl(submission.pdf_galley_url) ||
    isPublicGalleyUrl(submission.html_galley_url)
  );

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto p-4">
      <div className="order-1 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={returnToList}
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black"
        >
          <ArrowLeft className="w-4 h-4" /> {text('Volver a la lista', 'Back to list')}
        </button>
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => void deleteSubmission()}
            disabled={deletingSubmission}
            className="inline-flex items-center gap-2 rounded-md border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {deletingSubmission ? text('Eliminando...', 'Deleting...') : text('Eliminar envío', 'Delete submission')}
          </button>
        )}
      </div>

      <section className="order-2 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
        <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
          <div>
            <span className="text-xs font-mono bg-gray-100 text-gray-600 px-2.5 py-1 rounded">
              ID: {submission.id}
            </span>
            <h1 className="text-2xl font-bold mt-3" style={{ color: FESC_DARK_RED }}>
              {submission.titulo || text('Sin título', 'Untitled')}
            </h1>
            <p className="text-sm text-gray-600 mt-2">
              {text('Autor principal:', 'Primary author:')} <strong>{submission.autor_nombre}</strong>
              {submission.autor_email && ` · ${submission.autor_email}`}
            </p>
          </div>
        </div>
      </section>

      <nav className="order-3 overflow-x-auto rounded-lg border border-gray-200 bg-white p-2 shadow-sm" aria-label={text('Secciones del envío', 'Submission sections')}>
        <div className="flex min-w-max gap-1">
          {([
            { id: 'resumen', label: text('Resumen', 'Overview') },
            { id: 'proceso', label: text('Proceso editorial', 'Editorial process') },
            ...(canManageSubmissions ? [
              { id: 'publicacion', label: text('Publicación', 'Publication') },
              { id: 'historial', label: text('Historial', 'History') },
            ] : []),
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeDetailTab === tab.id}
              onClick={() => setActiveDetailTab(tab.id)}
              className="rounded-md px-4 py-2.5 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: activeDetailTab === tab.id ? FESC_DARK_RED : 'transparent',
                color: activeDetailTab === tab.id ? '#fff' : '#4b5563',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {activeDetailTab === 'proceso' && (
      <section className="order-8 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
        <h2 className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2" style={{ color: FESC_DARK_RED }}>
          <History className="w-5 h-5" style={{ color: FESC_RED }} />
          {text('Estado del envío', 'Submission status')}
        </h2>

        <div className="border-b pb-5 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
          <div>
              <h3 className="font-semibold text-base text-gray-800">{text('Etapas del proceso editorial', 'Editorial workflow stages')}</h3>
            </div>
          </div>

          <ol aria-label={text('Etapas del proceso editorial', 'Editorial workflow stages')} className="flex overflow-x-auto pb-2">
            {EDITORIAL_STAGES.map(({ label, Icon }, index) => {
              const isCurrent = index === currentTimelineStage;
              const isComplete = currentTimelineStage >= 0 && index < currentTimelineStage;
              const isSelected = index === visibleTimelineStage;
              const stageLabel = getStageLabel(index, language);

              return (
                <li key={label} className="flex min-w-[148px] flex-1 items-start">
                  <button
                    type="button"
                    onClick={() => setSelectedTimelineStage(index)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-pressed={isSelected}
                    aria-label={`${index + 1}. ${stageLabel}${isCurrent ? `, ${text('etapa actual', 'current stage')}` : isComplete ? `, ${text('completada', 'completed')}` : ''}`}
                    className="group flex w-full flex-col items-center text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded"
                    style={{ '--tw-ring-color': FESC_RED } as React.CSSProperties}
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors"
                      style={{
                        borderColor: isCurrent || isComplete ? FESC_RED : '#d1d5db',
                        backgroundColor: isCurrent ? FESC_RED : isComplete ? '#fee2e2' : '#fff',
                        color: isCurrent ? '#fff' : isComplete ? FESC_DARK_RED : '#6b7280',
                      }}
                    >
                      {isComplete ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </span>
                    <span
                      className="mt-2 px-1 text-xs font-semibold leading-snug"
                      style={{ color: isCurrent || isSelected ? FESC_DARK_RED : isComplete ? '#4b5563' : '#6b7280' }}
                    >
                      {index + 1}. {stageLabel}
                    </span>
                    <span className="mt-1 text-[11px] text-gray-500">
                      {isCurrent ? text('Etapa actual', 'Current stage') : isComplete ? text('Completada', 'Completed') : text('Pendiente', 'Pending')}
                    </span>
                  </button>
                  {index < EDITORIAL_STAGES.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="mt-5 h-0.5 min-w-4 flex-1"
                      style={{ backgroundColor: isComplete ? FESC_RED : '#e5e7eb' }}
                    />
                  )}
                </li>
              );
            })}
          </ol>

        </div>

        <ol aria-label={text('Trazabilidad disponible del envío', 'Available submission timeline')} className="mb-5">
          <li className="relative flex gap-3 pb-4">
            <span className="absolute left-[15px] top-8 h-full w-px bg-gray-200" aria-hidden="true" />
            <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
              <Send className="h-4 w-4" />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-sm font-semibold text-gray-800">{text('Fecha de envío original', 'Original submission date')}</p>
              <p className="mt-1 text-sm text-gray-600">
                {submission.fecha_envio
                  ? formatDate(submission.fecha_envio, locale)
                  : isDraft
                    ? text('El artículo aún no ha sido enviado.', 'The article has not been submitted yet.')
                    : text('Fecha de envío no disponible en el detalle.', 'Submission date is unavailable in the details.')}
              </p>
            </div>
          </li>
        </ol>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-md border border-gray-200 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Clock3 className="h-4 w-4" style={{ color: FESC_RED }} />
              {text('Estado actual', 'Current status')}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span
                className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                  getSubmissionStatusBadgeClass(isDraft ? 'borrador' : currentStatus)
                }`}
              >
                {isDraft ? text('Borrador', 'Draft') : getSubmissionStatusLabel(currentStatus)}
              </span>
              {currentStage && (
                <p className="text-sm text-gray-600">{getStageDescription(currentTimelineStage, language)}</p>
              )}
            </div>
          </div>

          <div className="rounded-md border border-gray-200 p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <UserRound className="h-4 w-4" style={{ color: FESC_RED }} />
              {text('Editor asignado', 'Assigned editor')}
            </div>
            <p className="text-sm text-gray-700">{submission.editor_nombre || text('Sin asignar', 'Unassigned')}</p>
          </div>
        </div>

        <div className="mt-4 rounded-md border border-gray-200 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-700">
            <CalendarClock className="h-4 w-4" style={{ color: FESC_RED }} />
            {text('Fechas límite de los revisores asignados', 'Deadlines for assigned reviewers')}
          </div>
          {(submission.revisores?.length ?? 0) > 0 ? (
            <ul className="space-y-2">
              {submission.revisores?.map((review) => (
                <li
                  key={review.id}
                  className="flex flex-col gap-1 border-b border-gray-100 pb-2 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm font-medium text-gray-800">{review.reviewer_nombre}</span>
                  <span className="text-sm text-gray-600">
                    {review.fecha_limite ? formatDate(review.fecha_limite, locale) : text('Fecha límite no registrada', 'Deadline not recorded')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">{text('No hay revisores asignados.', 'No reviewers assigned.')}</p>
          )}
        </div>

        {canManageSubmissions && (submission.dictamenes?.length ?? 0) > 0 && (
          <div className="mt-4 space-y-4">
            {submission.dictamenes?.map((decision) => {
              const editorComments = parseReviewerComments(decision.comentarios_editor);
              const commentSections: [string, string][] = [
                [getReviewCommentLabel('fortalezas', language), editorComments.fortalezas],
                [getReviewCommentLabel('debilidades', language), editorComments.debilidades],
                [getReviewCommentLabel('metodologia', language), editorComments.metodologia],
                [text('Recomendación confidencial', 'Confidential recommendation'), editorComments.comentario_confidencial],
              ].filter(([, comment]) => Boolean(comment.trim()));

              return (
                <article key={decision.id} className="rounded-md border border-amber-200 bg-amber-50 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-amber-950">
                      {text('Dictamen de', 'Review by')} {decision.reviewer_nombre}
                    </h3>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                      {decision.recomendacion
                        ? getRecommendationLabel(decision.recomendacion, language)
                        : text('Recomendación no disponible', 'Recommendation unavailable')}
                    </span>
                  </div>
                  {decision.comentarios_autor && (
                    <div className="mb-3">
                      <h4 className="text-xs font-bold uppercase text-gray-700">{text('Comentarios para el autor', 'Comments for the author')}</h4>
                      <p className="mt-1 whitespace-pre-line text-sm text-gray-800">{decision.comentarios_autor}</p>
                    </div>
                  )}
                  <div className="space-y-3 border-t border-amber-200 pt-3">
                    <h4 className="text-xs font-bold uppercase text-amber-950">{text('Comentarios confidenciales para el editor', 'Confidential comments for the editor')}</h4>
                    {commentSections.length ? commentSections.map(([label, comment]) => (
                      <div key={label}>
                        <p className="text-xs font-semibold text-gray-700">{label}</p>
                        <p className="whitespace-pre-line text-sm text-gray-800">{comment}</p>
                      </div>
                    )) : (
                      <p className="text-sm text-gray-600">{text('No hay comentarios estructurados disponibles.', 'No structured comments available.')}</p>
                    )}
                  </div>
                  {decision.archivo_nombre && decision.historial_id !== null && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-amber-200 pt-3">
                      <FileText className="h-4 w-4 shrink-0 text-gray-600" />
                      <span className="mr-auto break-all text-sm text-gray-800">
                        {decision.archivo_nombre}
                        {decision.archivo_tamano !== null && (
                          <span className="ml-2 text-xs text-gray-500">
                            {(decision.archivo_tamano / 1024 / 1024).toFixed(2)} MB
                          </span>
                        )}
                      </span>
                      {decision.archivo_nombre.toLocaleLowerCase().endsWith('.pdf') && (
                        <button
                          type="button"
                          onClick={() => void openReviewAttachment(
                            decision.reviewer_id,
                            decision.historial_id,
                            decision.archivo_nombre
                          )}
                          className="inline-flex items-center gap-1 rounded border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          <Eye className="h-4 w-4" /> Ver
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void openReviewAttachment(
                          decision.reviewer_id,
                          decision.historial_id,
                          decision.archivo_nombre,
                          true
                        )}
                        className="inline-flex items-center gap-1 rounded border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        <Download className="h-4 w-4" /> Descargar
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {submission.comentarios_editor?.trim() && (
          <article className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-900">
              <MessageSquareText className="h-4 w-4" />
              {text('Observaciones del editor (última actualización)', 'Editor comments (last updated)')}
            </h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-amber-950">
              {submission.comentarios_editor}
            </p>
          </article>
        )}

      </section>
      )}

      {activeDetailTab === 'historial' && canManageSubmissions && (
        <section className="order-9 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2
            className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2"
            style={{ color: FESC_DARK_RED }}
          >
            <History className="w-5 h-5" style={{ color: FESC_RED }} />
            {text('Historial de actividad y auditoría', 'Activity and audit history')}
          </h2>

          {auditLoading ? (
            <div className="flex items-center gap-2 py-3 text-sm text-gray-500" role="status">
              <Loader2 className="h-4 w-4 animate-spin" />
              {text('Cargando historial de auditoría...', 'Loading audit history...')}
            </div>
          ) : auditError ? (
            <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {text('No se pudo cargar el historial de auditoría:', 'Could not load audit history:')} {auditError}
            </p>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-gray-500">
              {text('Aún no hay eventos registrados en la bitácora de este envío.', 'No events have been recorded in this submission log yet.')}
            </p>
          ) : (
            <ol aria-label={text('Historial cronológico de auditoría', 'Chronological audit history')} className="space-y-0">
              {[...auditLogs]
                .sort((first, second) => {
                  const firstTimestamp = new Date(first.created_at.replace(' ', 'T')).getTime();
                  const secondTimestamp = new Date(second.created_at.replace(' ', 'T')).getTime();
                  if (Number.isNaN(firstTimestamp) || Number.isNaN(secondTimestamp)) return 0;
                  return firstTimestamp - secondTimestamp;
                })
                .map((log, index, logs) => (
                  <li key={log.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {index < logs.length - 1 && (
                      <span className="absolute left-[15px] top-8 h-full w-px bg-gray-200" aria-hidden="true" />
                    )}
                    <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
                      <Clock3 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <p className="text-sm font-semibold text-gray-800">{formatAuditAction(log.action, language)}</p>
                        <time className="shrink-0 text-xs text-gray-500" dateTime={log.created_at}>
                          {formatDate(log.created_at, locale)}
                        </time>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-sm text-gray-600">{log.description}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {text('Usuario responsable:', 'Responsible user:')} {log.user_nombre || text('Usuario no disponible', 'User unavailable')}
                      </p>
                    </div>
                  </li>
                ))}
            </ol>
          )}
        </section>
      )}

      {activeDetailTab === 'publicacion' && canManageSubmissions && (
        <section className="order-4 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2">
            <ExternalLink className="w-5 h-5" style={{ color: FESC_RED }} />
            {text('Metadatos de publicación y galeradas', 'Publication metadata and galleys')}
          </h2>
          {publicationMetadataError && (
            <p role="alert" className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {publicationMetadataError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="block text-sm font-medium text-gray-700">
              DOI
              <input
                type="text"
                value={doi}
                onChange={(event) => setDoi(event.target.value)}
                placeholder={text('10.1234/ejemplo.2026', '10.1234/example.2026')}
                disabled={savingPublicationMetadata || (hasSavedPublicationMetadata && !editingPublicationMetadata)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {text('Galerada PDF', 'PDF galley')}
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) => setPdfGalleyFile(event.target.files?.[0] || null)}
                disabled={savingPublicationMetadata || (hasSavedPublicationMetadata && !editingPublicationMetadata)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              />
              {pdfGalleyFile ? (
                <span className="mt-1 block text-xs text-slate-500">{pdfGalleyFile.name}</span>
              ) : (
                files.some((file) => /\.pdf$/i.test(file.nombre_original || '') || file.tipo?.toLowerCase() === 'pdf') && (
                  <span className="mt-1 block text-xs text-slate-500">
                    {text('Se usará el PDF enviado por el autor automáticamente.', 'The PDF submitted by the author will be used automatically.')}
                  </span>
                )
              )}
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {text('Galerada HTML', 'HTML galley')}
              <input
                type="file"
                accept=".html,.htm,text/html"
                onChange={(event) => setHtmlGalleyFile(event.target.files?.[0] || null)}
                disabled={savingPublicationMetadata || (hasSavedPublicationMetadata && !editingPublicationMetadata)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              />
              {htmlGalleyFile && (
                <span className="mt-1 block text-xs text-slate-500">{htmlGalleyFile.name}</span>
              )}
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const hasSavedMetadata = !!(
                  submission.doi ||
                  isPublicGalleyUrl(submission.pdf_galley_url) ||
                  isPublicGalleyUrl(submission.html_galley_url)
                );
                if (hasSavedMetadata && !editingPublicationMetadata) {
                  setEditingPublicationMetadata(true);
                  return;
                }
                void savePublicationMetadata();
              }}
              disabled={savingPublicationMetadata}
              className="rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: FESC_DARK_RED }}
            >
              {savingPublicationMetadata
                ? text('Guardando...', 'Saving...')
                  : submission.doi || isPublicGalleyUrl(submission.pdf_galley_url) || isPublicGalleyUrl(submission.html_galley_url)
                    ? editingPublicationMetadata
                      ? text('Guardar cambios', 'Save changes')
                      : text('Editar metadatos', 'Edit metadata')
                    : text('Guardar metadatos', 'Save metadata')}
            </button>
            {isPublicGalleyUrl(submission.pdf_galley_url) && (
              <a href={resolveApiUrl(submission.pdf_galley_url) || undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline">
                <Download className="h-4 w-4" /> {text('Abrir PDF', 'Open PDF')}
              </a>
            )}
            {isPublicGalleyUrl(submission.html_galley_url) && (
              <a href={resolveApiUrl(submission.html_galley_url) || undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline">
                <ExternalLink className="h-4 w-4" /> {text('Abrir HTML', 'Open HTML')}
              </a>
            )}
            <button
              type="button"
              onClick={() => window.open(getSubmissionScieloXmlUrl(submission.id), '_blank', 'noopener,noreferrer')}
              disabled={!scieloExportEnabled}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#9c0f06] hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
            >
              <ExternalLink className="h-4 w-4" /> {text('Previsualizar XML SciELO / JATS', 'Preview SciELO / JATS XML')}
            </button>
            <button
              type="button"
              onClick={() => {
                void downloadSubmissionScieloXml(submission.id).catch((cause: unknown) => {
                  toast.error(cause instanceof Error ? cause.message : text('No fue posible descargar el XML.', 'Could not download the XML.'));
                });
              }}
              disabled={!scieloExportEnabled}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#9c0f06] hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
            >
              <Download className="h-4 w-4" /> {text('Descargar XML SciELO', 'Download SciELO XML')}
            </button>
          </div>
        </section>
      )}

      {activeDetailTab === 'publicacion' && canManageSubmissions && (
        <section className="order-5 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5" style={{ color: FESC_RED }} />
            {text('Volumen de publicación', 'Publication issue')}
          </h2>
          {issuesError && (
            <p role="alert" className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {issuesError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto] md:items-end">
            <label className="block text-sm font-medium text-gray-700">
              {text('Volumen disponible', 'Available issue')}
              <select
                value={selectedIssueId}
                onChange={(event) => setSelectedIssueId(event.target.value)}
                disabled={issuesLoading || issues.length === 0 || savingIssueAssignment}
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value="">
                  {issuesLoading ? text('Cargando volúmenes...', 'Loading issues...') : text('Seleccionar volumen', 'Select an issue')}
                </option>
                {issues.map((issue) => (
                  <option key={issue.id} value={issue.id}>
                    Vol. {issue.volume} · {text('Núm.', 'No.')} {issue.number} · {issue.year}
                    {issue.title ? ` · ${issue.title}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void assignIssue()}
                disabled={
                  !selectedIssueId ||
                  issuesLoading ||
                  savingIssueAssignment ||
                  (
                    submission?.issue_id !== null &&
                    submission?.issue_id !== undefined &&
                    Number(selectedIssueId) === Number(submission.issue_id)
                  )
                }
                className="rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: FESC_DARK_RED }}
              >
                {savingIssueAssignment
                  ? text('Guardando...', 'Saving...')
                  : submission?.issue_id && Number(selectedIssueId) !== Number(submission.issue_id)
                    ? text('Cambiar volumen', 'Change issue')
                    : submission?.issue_id
                      ? text('Volumen asignado', 'Issue assigned')
                      : text('Asignar volumen', 'Assign issue')}
              </button>
              {submission?.issue_id && (
                <button
                  type="button"
                  onClick={() => void unassignIssue()}
                  disabled={savingIssueAssignment}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {text('Desasignar', 'Unassign')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {activeDetailTab === 'proceso' && canManageSubmissions && (
        <section className="order-7 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2">
            <ClipboardList className="w-5 h-5" style={{ color: FESC_RED }} />
            {text('Asignar revisor', 'Assign reviewer')}
          </h2>

          {reviewersError && (
            <p role="alert" className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {reviewersError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_220px_auto] md:items-end">
            <label className="block text-sm font-medium text-gray-700">
              {text('Revisor / evaluador', 'Reviewer')}
              <select
                value={selectedReviewerId}
                onChange={(event) => setSelectedReviewerId(event.target.value)}
                disabled={reviewersLoading || reviewers.length === 0 || savingReviewAssignment}
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value="">
                  {reviewersLoading ? text('Cargando revisores...', 'Loading reviewers...') : text('Seleccionar revisor', 'Select a reviewer')}
                </option>
                {reviewers.map((reviewer) => (
                  <option key={reviewer.id} value={reviewer.id}>
                    {[reviewer.nombre, reviewer.apellidos].filter(Boolean).join(' ')} · {reviewer.email}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {text('Fecha límite de revisión', 'Review deadline')}
              <input
                type="date"
                value={reviewDeadline}
                onChange={(event) => setReviewDeadline(event.target.value)}
                disabled={savingReviewAssignment}
                min={new Date().toISOString().slice(0, 10)}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void assignReviewer()}
                disabled={!selectedReviewerId || !reviewDeadline || savingReviewAssignment || reviewersLoading}
                className="rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: FESC_DARK_RED }}
              >
                {savingReviewAssignment
                  ? text('Guardando...', 'Saving...')
                  : submission?.revisores?.some((review) => String(review.reviewer_id) === selectedReviewerId)
                    ? text('Actualizar revisor', 'Update reviewer')
                    : submission?.revisores?.length
                      ? text('Cambiar revisor', 'Change reviewer')
                      : text('Asignar revisor', 'Assign reviewer')}
              </button>
              {(submission?.revisores?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => void unassignReviewer()}
                  disabled={savingReviewAssignment}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {text('Desasignar', 'Unassign')}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {activeDetailTab === 'proceso' && canManageSubmissions && (
        <section className="order-6 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-3 mb-4 flex items-center gap-2">
            <Scale className="w-5 h-5" style={{ color: FESC_RED }} />
            {text('Decisión editorial', 'Editorial decision')}
          </h2>
          <p className="mb-4 text-sm text-gray-600">
            {text('Registra una decisión para este artículo. Puedes añadir observaciones para el autor.', 'Record a decision for this article. You can add comments for the author.')}
          </p>
          <div className="flex flex-wrap gap-3">
            {EDITORIAL_DECISIONS.map(({ status, Icon, color }) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setEditorialComment('');
                  setSelectedDecision(EDITORIAL_DECISIONS.find((decision) => decision.status === status) ?? null);
                }}
                disabled={
                  isDraft ||
                  savingDecision ||
                  normalizeSubmissionStatus(submission.estado || submission.status) === status
                }
                className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: color }}
              >
                <Icon className="h-4 w-4" />
                {getDecisionLabel(status, language)}
              </button>
            ))}
          </div>
          {isDraft && (
            <p className="mt-3 text-sm text-gray-500">
              {text('Las decisiones editoriales estarán disponibles cuando el artículo haya sido enviado.', 'Editorial decisions will be available once the article has been submitted.')}
            </p>
          )}
        </section>
      )}

      {activeDetailTab === 'resumen' && (
      <section className="order-3 bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
        <h2 className="font-semibold text-lg border-b pb-2 mb-4 flex items-center gap-2">
          <BookOpen className="w-5 h-5" style={{ color: FESC_RED }} /> {text('Información del artículo', 'Article information')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 text-sm">
          <DetailField label={text('Sección', 'Section')} value={submission.seccion} emptyLabel={text('No registrado', 'Not recorded')} />
          <DetailField label={text('Idioma', 'Language')} value={submission.idioma} emptyLabel={text('No registrado', 'Not recorded')} />
          <DetailField label={text('Palabras clave', 'Keywords')} value={submission.palabras_clave} emptyLabel={text('No registrado', 'Not recorded')} />
          <DetailField label={text('Paso del envío', 'Submission step')} value={String(submission.paso_wizard)} emptyLabel={text('No registrado', 'Not recorded')} />
          <DetailField label="DOI" value={submission.doi} emptyLabel={text('No registrado', 'Not recorded')} />
        </div>
        {(isPublicGalleyUrl(submission.pdf_galley_url) || isPublicGalleyUrl(submission.html_galley_url)) && (
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {isPublicGalleyUrl(submission.pdf_galley_url) && (
              <a href={resolveApiUrl(submission.pdf_galley_url) || undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline">
                <Download className="h-4 w-4" /> PDF
              </a>
            )}
            {isPublicGalleyUrl(submission.html_galley_url) && (
              <a href={resolveApiUrl(submission.html_galley_url) || undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline">
                <ExternalLink className="h-4 w-4" /> HTML
              </a>
            )}
          </div>
        )}
        <div className="mt-5">
          <h3 className="text-xs font-bold text-gray-600 uppercase mb-2">{text('Resumen', 'Abstract')}</h3>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
            {submission.resumen || text('No se registró un resumen.', 'No abstract was provided.')}
          </p>
        </div>
        <div className="mt-5">
          <h3 className="text-xs font-bold text-gray-600 uppercase mb-2">{text('Referencias', 'References')}</h3>
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
            {submission.referencias || text('No se registraron referencias.', 'No references were provided.')}
          </p>
        </div>
      </section>
      )}

      {activeDetailTab === 'resumen' && isReviewer && (
        <section className="order-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold" style={{ color: FESC_DARK_RED }}>
              <ClipboardCheck className="h-5 w-5" style={{ color: FESC_RED }} />
              {text('Dictamen de evaluación', 'Review report')}
            </h2>
            {hasSubmittedReview && (
              <span className="w-fit rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                {text('Dictamen enviado', 'Review submitted')}
              </span>
            )}
          </div>

          {reviewLoading ? (
            <p role="status" className="text-sm text-gray-500">{text('Cargando el dictamen guardado...', 'Loading saved review...')}</p>
          ) : (
            <form className="space-y-5" onSubmit={(event) => void submitReviewerReview(event)}>
              {reviewError && (
                <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {reviewError}
                </p>
              )}
              <label className="block text-sm font-medium text-gray-700">
                {text('Recomendación final', 'Final recommendation')} <span className="text-red-600">*</span>
                <select
                  required
                  value={reviewRecommendation}
                  onChange={(event) => setReviewRecommendation(
                    REVIEWER_RECOMMENDATIONS.find(({ value }) => value === event.target.value)?.value || ''
                  )}
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{text('Selecciona una recomendación', 'Select a recommendation')}</option>
                  {REVIEWER_RECOMMENDATIONS.map(({ value }) => (
                    <option key={value} value={value}>{getRecommendationLabel(value, language)}</option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium text-gray-700">
                {text('Comentarios para el autor', 'Comments for the author')} <span className="text-red-600">*</span>
                <Textarea
                  required
                  maxLength={10000}
                  value={reviewAuthorComments}
                  onChange={(event) => setReviewAuthorComments(event.target.value)}
                  placeholder={text('Incluye observaciones constructivas que puedan compartirse con el autor.', 'Include constructive comments that can be shared with the author.')}
                  className="mt-1 min-h-32"
                />
              </label>

              <div>
                <label className="block text-sm font-medium text-gray-700" htmlFor="review-annotation-file">
                  {text('Archivo con anotaciones (PDF, DOC o DOCX)', 'Annotated file (PDF, DOC, or DOCX)')}
                </label>
                <input
                  id="review-annotation-file"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    if (!file) return;
                    const allowedExtension = /\.(pdf|doc|docx)$/i.test(file.name);
                    if (!allowedExtension) {
                      toast.error(text('Solo se permiten archivos PDF, DOC o DOCX.', 'Only PDF, DOC, or DOCX files are allowed.'));
                      event.currentTarget.value = '';
                      return;
                    }
                    if (file.size > 10 * 1024 * 1024) {
                      toast.error(text('El archivo no debe superar 10 MB.', 'The file must not exceed 10 MB.'));
                      event.currentTarget.value = '';
                      return;
                    }
                    setReviewAttachment(file);
                  }}
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-1.5 file:text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">{text('Tamaño máximo: 10 MB. Si ya hay un archivo, uno nuevo lo reemplazará.', 'Maximum size: 10 MB. If a file is already attached, a new one will replace it.')}</p>
                {reviewAttachment && (
                  <p className="mt-2 text-sm text-gray-700">{text('Seleccionado:', 'Selected:')} {reviewAttachment.name}</p>
                )}
                {savedReviewAttachment && user?.id && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded border border-gray-200 p-3">
                    <span className="mr-auto break-all text-sm text-gray-700">
                      {text('Archivo guardado:', 'Saved file:')} {savedReviewAttachment.nombre}
                    </span>
                    {savedReviewAttachment.nombre.toLocaleLowerCase().endsWith('.pdf') && (
                      <button
                        type="button"
                        onClick={() => void openReviewAttachment(
                          user.id,
                          savedReviewAttachment.historyId,
                          savedReviewAttachment.nombre
                        )}
                        className="inline-flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        <Eye className="h-4 w-4" /> {text('Ver', 'View')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void openReviewAttachment(
                        user.id,
                        savedReviewAttachment.historyId,
                        savedReviewAttachment.nombre,
                        true
                      )}
                      className="inline-flex items-center gap-1 rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <Download className="h-4 w-4" /> {text('Descargar', 'Download')}
                    </button>
                  </div>
                )}
              </div>

              <fieldset className="space-y-4 rounded-md border border-amber-200 bg-amber-50/50 p-4">
                <legend className="px-2 text-sm font-semibold text-amber-950">
                  {text('Comentarios confidenciales para el editor', 'Confidential comments for the editor')}
                </legend>
                <p className="text-xs text-amber-900">
                  {text('Estos comentarios solo son visibles para el equipo editorial.', 'These comments are only visible to the editorial team.')}
                </p>
                {([
                  ['fortalezas', getReviewCommentLabel('fortalezas', language)],
                  ['debilidades', getReviewCommentLabel('debilidades', language)],
                  ['metodologia', getReviewCommentLabel('metodologia', language)],
                  ['comentario_confidencial', getReviewCommentLabel('comentario_confidencial', language)],
                ] as const).map(([field, label]) => (
                  <label key={field} className="block text-sm font-medium text-gray-700">
                    {label}
                    <Textarea
                      maxLength={5000}
                      value={reviewEditorComments[field]}
                      onChange={(event) => setReviewEditorComments((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }))}
                      className="mt-1 min-h-20 bg-white"
                    />
                  </label>
                ))}
              </fieldset>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-gray-500">{text('La recomendación y al menos un comentario confidencial son obligatorios.', 'A recommendation and at least one confidential comment are required.')}</p>
                <button
                  type="submit"
                  disabled={savingReviewerReview || !reviewRecommendation || !reviewAuthorComments.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ backgroundColor: FESC_DARK_RED }}
                >
                  {savingReviewerReview ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {savingReviewerReview ? text('Guardando...', 'Saving...') : hasSubmittedReview ? text('Actualizar dictamen', 'Update review') : text('Enviar dictamen', 'Submit review')}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {activeDetailTab === 'resumen' && (
      <div className="order-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-2 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5" style={{ color: FESC_RED }} /> {text('Autores y colaboradores', 'Authors and contributors')}
          </h2>
          {authors.length === 0 ? (
            <p className="text-sm text-gray-500">{text('No hay autores adicionales registrados.', 'No additional authors are registered.')}</p>
          ) : (
            <div className="space-y-4">
              {authors.map((author) => (
                <article key={author.id} className="text-sm border-b last:border-0 pb-3 last:pb-0">
                  <p className="font-medium text-gray-800">
                    {author.nombre} {author.apellidos}
                    {(author.es_corresponsal === true || author.es_corresponsal === 1) && (
                      <span className="ml-2 text-xs text-gray-500">({text('corresponsal', 'corresponding author')})</span>
                    )}
                  </p>
                  <p className="text-gray-600">{author.email}</p>
                  <p className="text-gray-500">
                    {[author.afiliacion, author.pais].filter(Boolean).join(' · ') || text('Sin afiliación registrada', 'No affiliation recorded')}
                  </p>
                  {author.orcid && <p className="text-xs text-gray-500">ORCID: {author.orcid}</p>}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <h2 className="font-semibold text-lg border-b pb-2 mb-4 flex items-center gap-2">
            <Paperclip className="w-5 h-5" style={{ color: FESC_RED }} /> {text('Archivos adjuntos', 'Attachments')}
          </h2>
          {files.length === 0 ? (
            <p className="text-sm text-gray-500">{text('No hay archivos adjuntos registrados.', 'No attachments are registered.')}</p>
          ) : (
            <>
              <div className="space-y-3">
                {files.map((file) => {
                  const isPdf = file.nombre_original.toLocaleLowerCase().endsWith('.pdf');

                  return (
                    <div key={file.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="flex items-start gap-3 min-w-0">
                        <FileText className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" />
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800 break-all">{file.nombre_original}</p>
                          <p className="text-xs text-gray-500">
                            {file.tipo} · {formatFileSize(file.tamano)} · {formatDate(file.fecha_subida, locale)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isPdf && (
                          <button
                            type="button"
                            onClick={() => void handlePreviewFile(file)}
                            disabled={fileActionId !== null}
                            className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
                            title={text('Ver PDF en la página', 'View PDF on page')}
                            aria-label={`${text('Ver', 'View')} ${file.nombre_original} ${text('en la página', 'on page')}`}
                          >
                            {fileActionId === String(file.id) ? (
                              <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
                            ) : (
                              <Eye className="w-4 h-4 text-gray-600" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleFileDownload(file)}
                          disabled={fileActionId !== null}
                          className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"
                          title={text('Descargar archivo', 'Download file')}
                          aria-label={`${text('Descargar', 'Download')} ${file.nombre_original}`}
                        >
                          {fileActionId === String(file.id) ? (
                            <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
                          ) : (
                            <Download className="w-4 h-4 text-gray-600" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {fileError && (
                <p role="alert" className="mt-3 text-sm text-red-600">{fileError}</p>
              )}
            </>
          )}
        </section>
      </div>
      )}

      {activeDetailTab === 'resumen' && previewFile && (
        <section
          ref={previewContainerRef}
          className={`order-5 bg-white rounded-lg border border-gray-200 shadow-sm ${
            isPreviewFullscreen
              ? 'flex h-screen max-h-screen w-screen flex-col overflow-hidden rounded-none border-0 p-3 sm:p-4'
              : 'p-4 sm:p-6'
          }`}
          aria-label={`${text('Visor de', 'Viewer for')} ${previewFile.nombre_original}`}
        >
          <div className={`flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between ${
            isPreviewFullscreen ? 'mb-3 shrink-0' : 'mb-4'
          }`}>
            <div className="min-w-0">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                <FileText className="w-5 h-5 shrink-0" style={{ color: FESC_RED }} />
                {text('Visor de manuscrito', 'Manuscript viewer')}
              </h2>
              <p className="mt-1 text-sm text-gray-600 break-all">{previewFile.nombre_original}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewLoading(true);
                  setPreviewZoom((zoom) => Math.max(50, zoom - 10));
                }}
                disabled={!previewUrl || previewZoom <= 50}
                className="hidden items-center gap-1 rounded border border-gray-300 px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:inline-flex"
                aria-label={text('Reducir zoom', 'Zoom out')}
                title={text('Reducir zoom', 'Zoom out')}
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="hidden min-w-12 text-center text-sm text-gray-600 sm:inline" aria-live="polite">
                {previewZoom}%
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewLoading(true);
                  setPreviewZoom((zoom) => Math.min(200, zoom + 10));
                }}
                disabled={!previewUrl || previewZoom >= 200}
                className="hidden items-center gap-1 rounded border border-gray-300 px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:inline-flex"
                aria-label={text('Aumentar zoom', 'Zoom in')}
                title={text('Aumentar zoom', 'Zoom in')}
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <a
                href={previewOpenUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={text('Abrir PDF en una pestaña nueva', 'Open PDF in a new tab')}
                aria-disabled={!previewOpenUrl}
                tabIndex={previewOpenUrl ? undefined : -1}
                className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded border px-4 py-3 text-base font-semibold shadow-sm sm:w-auto sm:min-h-0 sm:px-3 sm:py-2 sm:text-sm sm:font-normal sm:shadow-none ${
                  previewOpenUrl
                    ? 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800 sm:border-gray-300 sm:bg-white sm:text-gray-700 sm:hover:bg-gray-50'
                    : 'pointer-events-none border-gray-300 bg-blue-700 text-white opacity-50 sm:bg-white sm:text-gray-700'
                }`}
              >
                <ExternalLink className="h-4 w-4" />
                <span className="sm:hidden">{text('Abrir PDF', 'Open PDF')}</span>
                <span className="hidden sm:inline">{text('Abrir en pestaña nueva', 'Open in new tab')}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleFileDownload(previewFile)}
                disabled={fileActionId !== null}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded border border-gray-300 bg-white px-4 py-3 text-base font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:w-auto sm:min-h-0 sm:px-3 sm:py-2 sm:text-sm sm:font-normal"
              >
                {fileActionId === String(previewFile.id) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{text('Descargar PDF', 'Download PDF')}</span>
              </button>
              <button
                type="button"
                onClick={() => void togglePreviewFullscreen()}
                disabled={!previewUrl}
                className="hidden items-center gap-2 rounded border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:inline-flex"
                aria-label={isPreviewFullscreen ? text('Salir de pantalla completa', 'Exit full screen') : text('Activar pantalla completa', 'Enable full screen')}
              >
                {isPreviewFullscreen ? (
                  <Minimize className="h-4 w-4" />
                ) : (
                  <Maximize className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {isPreviewFullscreen ? text('Salir de pantalla completa', 'Exit full screen') : text('Pantalla completa', 'Full screen')}
                </span>
              </button>
            </div>
            <p className="text-sm text-gray-600 sm:hidden">
              {text('Abre el PDF en una pestaña nueva para verlo en tu teléfono.', 'Open the PDF in a new tab to view it on your phone.')}
            </p>
          </div>
          {previewError ? (
            <p
              role="alert"
              className={`rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 ${
                isPreviewFullscreen ? 'flex-1' : ''
              }`}
            >
              {text('No se pudo cargar el PDF:', 'Could not load the PDF:')} {previewError}
            </p>
          ) : (
            <div className={`relative hidden overflow-auto rounded-md bg-gray-100 sm:block ${
              isPreviewFullscreen ? 'min-h-0 flex-1' : 'min-h-[60vh]'
            }`}>
              {previewLoading && (
                <div className={`absolute inset-0 z-10 flex items-center justify-center bg-white/90 ${
                  isPreviewFullscreen ? '' : 'min-h-[60vh]'
                }`}>
                  <div className="flex items-center gap-2 text-sm text-gray-600" role="status">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {text('Cargando documento PDF...', 'Loading PDF document...')}
                  </div>
                </div>
              )}
              {previewUrl && (
                <iframe
                  key={`${previewFile.id}-${previewZoom}`}
                  src={`${previewUrl}#toolbar=1&navpanes=0&zoom=${previewZoom}`}
                  title={`${text('Documento PDF:', 'PDF document:')} ${previewFile.nombre_original}`}
                  className={`w-full border-0 ${
                    isPreviewFullscreen ? 'h-full min-h-0' : 'h-[70vh] min-h-[60vh]'
                  }`}
                  onLoad={() => setPreviewLoading(false)}
                  onError={() => {
                    setPreviewLoading(false);
                    setPreviewError(text('El navegador no pudo mostrar el contenido del PDF.', 'The browser could not display the PDF content.'));
                  }}
                />
              )}
            </div>
          )}
        </section>
      )}

      {canManageSubmissions && <AlertDialog
        open={selectedDecision !== null}
        onOpenChange={(open) => {
          if (!open && !savingDecision) setSelectedDecision(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{selectedDecision ? getDecisionLabel(selectedDecision.status, language) : null}</AlertDialogTitle>
            <AlertDialogDescription>
              {text('Esta acción actualizará el estado editorial de', 'This action will update the editorial status of')} “{submission.titulo || text('este artículo', 'this article')}”.
              {selectedDecision?.status === 'rechazado' && text(' La decisión de rechazo quedará registrada.', ' The rejection decision will be recorded.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="space-y-2 text-sm font-medium text-gray-700">
            {text('Observaciones para el autor (opcional)', 'Comments for the author (optional)')}
            <Textarea
              value={editorialComment}
              onChange={(event) => setEditorialComment(event.target.value)}
              disabled={savingDecision}
              maxLength={5000}
              placeholder={text('Escribe las observaciones editoriales...', 'Enter editorial comments...')}
              className="min-h-28"
            />
          </label>
          <AlertDialogFooter>
            <button
              type="button"
              onClick={() => setSelectedDecision(null)}
              disabled={savingDecision}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-50"
            >
              {text('Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => void confirmEditorialDecision()}
              disabled={savingDecision}
              className="rounded-md px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: FESC_DARK_RED }}
            >
              {savingDecision ? text('Guardando...', 'Saving...') : text('Confirmar decisión', 'Confirm decision')}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>}
    </div>
  );
}

function DetailField({ label, value, emptyLabel = 'No registrado' }: { label: string; value: string | null; emptyLabel?: string }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-gray-600 uppercase mb-1">{label}</h3>
      <p className="text-gray-700 whitespace-pre-line">{value || emptyLabel}</p>
    </div>
  );
}

function getEditorialStageIndex(status: string | null | undefined, pasoEnvio: number | string | null | undefined): number {
  const normalizedStatus = normalizeEditorialStatus(status || '');
  const statusStages: Record<string, number> = {
    nuevo: 0,
    enviado: 0,
    submitted: 0,
    recibido: 1,
    en_revision: 1,
    en_evaluacion: 1,
    evaluacion: 1,
    under_review: 1,
    revisiones_requeridas: 2,
    revisions_required: 2,
    decision: 2,
    decision_editorial: 2,
    rechazado: 2,
    rejected: 2,
    aceptado: 3,
    accepted: 3,
    aprobado: 3,
    approved: 3,
    en_edicion: 3,
    aceptado_en_edicion: 3,
    en_publicacion: 3,
    publicado: 3,
    published: 3,
  };

  if (normalizedStatus in statusStages) return statusStages[normalizedStatus];
  if (typeof pasoEnvio === 'number' && Number.isInteger(pasoEnvio) && pasoEnvio >= 1 && pasoEnvio <= EDITORIAL_STAGES.length) {
    return pasoEnvio - 1;
  }

  const normalizedStep = normalizeEditorialStatus(String(pasoEnvio || ''));
  return statusStages[normalizedStep] ?? -1;
}

function normalizeEditorialStatus(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
}

function isRejectedStatus(status: string | null | undefined): boolean {
  const normalizedStatus = normalizeEditorialStatus(status || '');
  return normalizedStatus === 'rechazado' || normalizedStatus === 'rejected';
}

function formatDate(value: string | null, locale: string): string {
  if (!value) return locale === 'es-ES' ? 'Pendiente' : 'Pending';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime())
    ? locale === 'es-ES' ? 'Fecha no disponible' : 'Date unavailable'
    : date.toLocaleString(locale);
}

function formatAuditAction(action: string, language: 'es' | 'en'): string {
  const labels: Record<string, { es: string; en: string }> = {
    submission_created: { es: 'Creación del envío', en: 'Submission created' },
    submission_updated: { es: 'Actualización del envío', en: 'Submission updated' },
    status_updated: { es: 'Actualización de estado', en: 'Status updated' },
    editor_assigned: { es: 'Asignación de editor', en: 'Editor assigned' },
    reviewer_assigned: { es: 'Asignación de revisor', en: 'Reviewer assigned' },
    review_submitted: { es: 'Dictamen recibido', en: 'Review received' },
    issue_assigned: { es: 'Asignación de volumen', en: 'Issue assigned' },
    metadata_updated: { es: 'Actualización de metadatos', en: 'Metadata updated' },
  };
  return labels[action]?.[language] || (language === 'es' ? 'Actividad del envío' : 'Submission activity');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
