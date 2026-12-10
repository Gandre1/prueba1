import { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { Check, Upload, X, FileText, Plus, Trash2, Save } from 'lucide-react';
import { storage, Author } from '../lib/storage';
import { useAuth } from './auth-context';
import { submissionService } from '../../services/submissionService';
import { useLanguage } from '../lib/i18n';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';
const FESC_GRAY = '#3c3c3b';

const STEPS = [
  { id: 1, es: 'Inicio', en: 'Start' },
  { id: 2, es: 'Detalles', en: 'Details' },
  { id: 3, es: 'Cargar archivos', en: 'Upload files' },
  { id: 4, es: 'Colaboradores/as', en: 'Contributors' },
  { id: 5, es: 'Para editores/as', en: 'For editors' },
  { id: 6, es: 'Revisión', en: 'Review' },
];

const SECCIONES = [
  'Artículos de Investigación',
  'Artículos Originales',
  'Artículos de Revisión',
  'Reflexión',
  'Prácticas educativas',
];

export function SubmissionWizardNew() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: draftId } = useParams();
  const { user } = useAuth();
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const steps = STEPS.map((step) => ({ id: step.id, name: language === 'es' ? step.es : step.en }));
  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [loadingDraft, setLoadingDraft] = useState(Boolean(draftId));
  const [draftLoadError, setDraftLoadError] = useState<string | null>(null);

  // Redirigir al login si no hay usuario
  useEffect(() => {
    if (!user) {
      alert(text('Debe iniciar sesión para enviar un artículo', 'You must sign in to submit an article.'));
      navigate('/login');
    }
  }, [user, navigate]);

  const [formData, setFormData] = useState({
    titulo: '',
    seccion: '',
    idioma: 'Español',
    resumen: '',
    palabrasClave: [] as string[],
    autores: [] as Author[],
    archivos: [] as { nombre: string; tamano: number; tipo?: string }[],
    checklistItems: {
      noPublicado: false,
      formatoWord: false,
      urlsReferencias: false,
      formato: false,
      formatosAdicionales: false,
      requisitosEstilisticos: false,
    },
    consentimientoPrivacidad: false,
    comentariosEditor: '',
    referencias: '',
  });

  const [keywordInput, setKeywordInput] = useState('');
  const [showAuthorDialog, setShowAuthorDialog] = useState(false);
  const [showFileTypeDialog, setShowFileTypeDialog] = useState(false);
  const [tempFile, setTempFile] = useState<{ nombre: string; tamano: number } | null>(null);
  const [currentAuthor, setCurrentAuthor] = useState({
    nombre: '',
    apellidos: '',
    email: '',
    afiliacion: '',
    pais: '',
    orcid: '',
    esCorresponsal: false,
  });

  // Los borradores seleccionados desde Mis envíos se recuperan desde el backend.
  useEffect(() => {
    let active = true;

    if (draftId) {
      setLoadingDraft(true);
      setDraftLoadError(null);
      submissionService.getSubmissionById(draftId)
        .then(({ submission }) => {
          if (!active) return;

          const localDraft = localStorage.getItem('submission_draft');
          let localFormData: any = {};
          try {
            const parsed = localDraft ? JSON.parse(localDraft) : null;
            if (String(parsed?.submissionId || '') === String(draftId)) {
              localFormData = parsed?.formData || {};
            }
          } catch (error) {
            console.error('Error al recuperar los datos locales del borrador:', error);
          }

          const keywords = submission.palabras_clave || '';
          setFormData((previous) => ({
            ...previous,
            ...localFormData,
            id: submission.id,
            titulo: submission.titulo || '',
            seccion: submission.seccion || '',
            idioma: submission.idioma || 'Español',
            resumen: submission.resumen || '',
            palabrasClave: Array.isArray(localFormData.palabrasClave)
              && localFormData.palabrasClave.join(', ') === keywords
              ? localFormData.palabrasClave
              : keywords.split(',').map((keyword) => keyword.trim()).filter(Boolean),
            referencias: submission.referencias || '',
            comentariosEditor: submission.comentarios_editor || '',
            autores: (submission.autores || []).map((author: any) => ({
              id: author.id,
              nombre: author.nombre,
              apellidos: author.apellidos,
              email: author.email,
              afiliacion: author.afiliacion || '',
              pais: author.pais || '',
              orcid: author.orcid || '',
              esCorresponsal: Boolean(author.es_corresponsal),
            })),
            archivos: (submission.archivos || []).map((file: any) => ({
              id: file.id,
              nombre: file.nombre_original,
              tamano: file.tamano,
              tipo: file.tipo,
            })),
          }));
          setSubmissionId(String(submission.id));
          const savedStep = Number(submission.paso_wizard);
          const localStep = Number(localFormData.paso_wizard);
          const stepToRestore = Number.isInteger(localStep) && localStep >= 1 && localStep <= STEPS.length
            ? localStep
            : savedStep;
          setCurrentStep(Number.isInteger(stepToRestore) && stepToRestore >= 1 && stepToRestore <= STEPS.length ? stepToRestore : 1);
        })
        .catch((error: unknown) => {
          if (!active) return;
          console.error(`Error al cargar el borrador ${draftId}:`, error);
          setDraftLoadError(error instanceof Error ? error.message : text('No fue posible cargar el borrador.', 'Could not load the draft.'));
        })
        .finally(() => {
          if (active) setLoadingDraft(false);
        });

      return () => {
        active = false;
      };
    }

    const savedDraft = localStorage.getItem('submission_draft');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        
        // Preguntamos al usuario si desea continuar el borrador
        const confirmRestore = window.confirm(
          text('Se encontró un borrador guardado localmente. ¿Desea continuar con él?', 'A locally saved draft was found. Would you like to continue it?')
        );

        if (confirmRestore) {
          // Carga los datos del formulario
          if (parsed.formData) setFormData(parsed.formData);
          const savedStep = Number(parsed.paso_wizard ?? parsed.formData?.paso_wizard);
          if (Number.isInteger(savedStep) && savedStep >= 1 && savedStep <= STEPS.length) {
            setCurrentStep(savedStep);
          }
          
          // Restaurar el ID del backend para no duplicar
          if (parsed.submissionId) {
            setSubmissionId(parsed.submissionId);
            fetchUploadedFiles(parsed.submissionId);
          }

        } else {
          localStorage.removeItem('submission_draft');
        }
      } catch (e) {
        console.error('Error al parsear el borrador local:', e);
      }
    }
    setLoadingDraft(false);

    return () => {
      active = false;
    };
  }, [draftId]);

  useEffect(() => {
    const fetchAuthors = async () => {
      if (submissionId && currentStep === 4) {
        try {
          const response: any = await submissionService.getAuthors(String(submissionId));
          if (response && response.authors) {
            setFormData((prev: any) => ({
              ...prev,
              autores: response.authors.map((author: any) => ({
                id: author.id,
                nombre: author.nombre,
                apellidos: author.apellidos,
                email: author.email,
                afiliacion: author.afiliacion || '',
                pais: author.pais || '',
                orcid: author.orcid || '',
                esCorresponsal: Boolean(author.es_corresponsal ?? author.esCorresponsal),
              })),
            }));
          }
        } catch (error) {
          console.error('Error al obtener la lista de colaboradores:', error);
        }
      }
    };

    fetchAuthors();
  }, [currentStep, submissionId]);

  // Guardar en la Base de Datos
  const saveToBackend = async (_mode?: string, wizardStep = currentStep) => {
    console.log('>>> [BACKEND] Sincronizando con MySQL...');
    setSaving(true);

    try {
      const keywordsString = Array.isArray(formData.palabrasClave)
        ? formData.palabrasClave.join(', ')
        : formData.palabrasClave || '';

      const payload = {
        titulo: formData.titulo || 'Borrador sin título',
        resumen: formData.resumen || '',
        palabras_clave: keywordsString,
        seccion: formData.seccion || 'Artículos de Investigación',
        idioma: formData.idioma || 'es',
        comentarios_editor: formData.comentariosEditor || '',
        referencias: formData.referencias || '',
        paso_wizard: wizardStep,
      };

      let response: any;

      if (submissionId) {
        response = await submissionService.updateSubmission(String(submissionId), payload);
      } else {
        response = await submissionService.createSubmission(payload);

        const createdId = response?.submissionId || response?.id;
        if (createdId) {
          const idString = String(createdId);
          setSubmissionId(idString);
          setFormData((prev: any) => ({ ...prev, id: idString }));
        }
      }

      const currentId = submissionId || response?.submissionId || response?.id;
      if (currentId) {
        localStorage.setItem(
          'submission_draft',
          JSON.stringify({
            formData: { ...formData, id: currentId, paso_wizard: wizardStep },
            submissionId: currentId,
            updatedAt: new Date().toISOString(),
          })
        );
      }

      return response;
    } catch (error) {
      console.error('>>> [BACKEND] Error al conectar con el servidor:', error);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  // Guardar Borrador manualmente
  const handleSaveDraft = async () => {
    try {
      await saveToBackend('draft');
      alert(text('Borrador guardado exitosamente en la base de datos', 'Draft saved successfully to the database.'));
    } catch (error) {
      alert(text('Error al guardar el borrador en la base de datos', 'Could not save the draft to the database.'));
    }
  };

  const handleNext = async () => {
    console.log('>>> Avanzando paso actual:', currentStep);
    
    try {
      await saveToBackend('draft', currentStep + 1);
    } catch (e) {
      console.warn('Continuando navegación local aunque falló la API backend');
    }

    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo(0, 0);
    }
  };

  const addKeyword = () => {
    if (keywordInput.trim() && formData.palabrasClave.length < 10) {
      setFormData({
        ...formData,
        palabrasClave: [...formData.palabrasClave, keywordInput.trim()]
      });
      setKeywordInput('');
    }
  };

  const removeKeyword = (index: number) => {
    setFormData({
      ...formData,
      palabrasClave: formData.palabrasClave.filter((_, i) => i !== index)
    });
  };

  const handleAddAuthor = async () => {
    if (!currentAuthor.nombre || !currentAuthor.apellidos || !currentAuthor.email) {
      alert(text('Nombre, apellidos y email son requeridos.', 'First name, last name, and email are required.'));
      return;
    }

    // Asegurarnos de tener el ID del envío borrador
    if (!submissionId) {
      alert(text('No se ha encontrado el ID de la postulación actual.', 'The current submission ID could not be found.'));
      return;
    }

    try {
      setSaving(true);
      
      // Hacemos el llamado al servicio
      const response: any = await submissionService.addAuthor({
        submission_id: String(submissionId),
        nombre: currentAuthor.nombre,
        apellidos: currentAuthor.apellidos,
        email: currentAuthor.email,
        afiliacion: currentAuthor.afiliacion,
        pais: currentAuthor.pais,
        orcid: currentAuthor.orcid,
        es_corresponsal: currentAuthor.esCorresponsal,
        orden: formData.autores.length + 1,
      });

      const newAuthor = response?.author || {
        ...currentAuthor,
        id: response?.id,
      };

      setFormData((prev: any) => ({
        ...prev,
        autores: [...prev.autores, newAuthor],
      }));

      setCurrentAuthor({
        nombre: '',
        apellidos: '',
        email: '',
        afiliacion: '',
        pais: '',
        orcid: '',
        esCorresponsal: false,
      });
      setShowAuthorDialog(false);
    } catch (error) {
      console.error('Error al guardar el colaborador:', error);
      alert(text('Error al guardar el colaborador en la base de datos.', 'Could not save the contributor to the database.'));
    } finally {
      setSaving(false);
    }
  };

  const removeAuthor = async (autor: any, index: number) => {
    if (!window.confirm(text('¿Está seguro de eliminar este colaborador?', 'Are you sure you want to delete this contributor?'))) return;

    try {
      setSaving(true);

      if (autor && autor.id) {
        const authorId = typeof autor.id === 'string' ? parseInt(autor.id, 10) : autor.id;
        await submissionService.deleteAuthor(authorId);
      }

      setFormData((prev: any) => ({
        ...prev,
        autores: prev.autores.filter((item: any, i: number) => {
          if (autor && autor.id) {
            return String(item.id) !== String(autor.id);
          }
          return i !== index;
        }),
      }));
    } catch (error: any) {
      console.error('Error al eliminar el colaborador:', error);
      alert(text('No se pudo eliminar el colaborador.', 'Could not delete the contributor.'));
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, tipoDocumento: string = 'manuscrito') => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!submissionId) {
      alert(text('Primero debes guardar la información básica del artículo en el Paso 1 o 2.', 'Save the basic article information in step 1 or 2 first.'));
      return;
    }

    try {
      setSaving(true);
      console.log('>>> [FRONTEND] Subiendo archivo real a MySQL...');

      const response = await submissionService.uploadFile(String(submissionId), file, tipoDocumento);
      console.log('>>> [BACKEND] Respuesta de subida:', response);

      const newFile = {
        id: response.file.id,
        nombre: response.file.nombre_original,
        tamano: response.file.tamano,
        tipo: response.file.tipo || tipoDocumento || 'manuscrito', // Asegurar que tipo NUNCA sea undefined
      };

      setFormData((prev) => ({
        ...prev,
        archivos: [...prev.archivos, newFile],
      }));

      alert(text('¡Archivo subido correctamente!', 'File uploaded successfully!'));
    } catch (error: any) {
      console.error('>>> [FRONTEND] Error al subir el archivo:', error);
      alert(text('No se pudo subir el archivo.', 'Could not upload the file.'));
    } finally {
      setSaving(false);
    }
  };

  const fetchUploadedFiles = async (id: number | string) => {
    try {
      const data: any = await submissionService.getSubmissionFiles(String(id));
      const files = Array.isArray(data?.files) ? data.files : [];

      if (files.length > 0) {
        const formattedFiles = files.map((f: any) => ({
          id: f.id,
          nombre: f.nombre_original,
          tamano: f.tamano,
          tipo: f.tipo,
        }));

        setFormData((prev) => ({
          ...prev,
          archivos: formattedFiles,
        }));
      }
    } catch (err) {
      console.error('Error al cargar archivos subidos:', err);
    }
  };

  const handleFileTypeSelect = (tipo: string) => {
    if (tempFile) {
      setFormData({
        ...formData,
        archivos: [...formData.archivos, {
          nombre: tempFile.nombre,
          tamano: tempFile.tamano,
          tipo
        }]
      });
      setTempFile(null);
    }
    setShowFileTypeDialog(false);
  };

  const removeFile = async (archivo: any, index: number) => {
    if (!window.confirm(text('¿Está seguro de eliminar este archivo?', 'Are you sure you want to delete this file?'))) return;

    try {
      setSaving(true);

      if (archivo && archivo.id) {
        console.log('>>> [FRONTEND] Eliminando archivo de MySQL con ID:', archivo.id);
        await submissionService.deleteFile(archivo.id);
      }

      setFormData((prev) => ({
        ...prev,
        archivos: prev.archivos.filter((item: any, i: number) => {
          if (archivo && archivo.id) {
            return item.id !== archivo.id;
          }
          return i !== index;
        }),
      }));

      console.log('>>> [FRONTEND] Archivo eliminado con éxito.');
    } catch (error: any) {
      console.error('>>> [FRONTEND] Error al eliminar el archivo:', error);
      alert(text('No se pudo eliminar el archivo.', 'Could not delete the file.'));
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    const currentId = submissionId || (formData as any).id;

    if (!currentId) {
      alert(text('No se encontró un código de envío válido.', 'A valid submission ID was not found.'));
      return;
    }

    const confirmSend = window.confirm(
      text('¿Está seguro de enviar su artículo? Una vez enviado, no podrá modificar la información ingresada.', 'Are you sure you want to submit your article? Once submitted, you will not be able to edit the information.')
    );

    if (!confirmSend) return;

    try {
      setSaving(true);

      await submissionService.updateSubmission(String(currentId), {
        titulo: formData.titulo,
        resumen: formData.resumen,
        palabras_clave: Array.isArray(formData.palabrasClave) ? formData.palabrasClave.join(', ') : formData.palabrasClave,
        seccion: formData.seccion,
        idioma: formData.idioma,
        comentarios_editor: formData.comentariosEditor,
        referencias: formData.referencias,
      });

      const response: any = await submissionService.finalizeSubmission(String(currentId));

      // Limpiar borrador local al finalizar exitosamente
      localStorage.removeItem('submission_draft');

      alert(text('¡Artículo enviado con éxito!', 'Article submitted successfully!'));
      const destination = location.pathname.startsWith('/autor/')
        ? '/autor/envios'
        : location.pathname.startsWith('/admin/')
          ? '/admin/submissions'
          : '/submission/success';
      navigate(destination);
    } catch (error: any) {
      console.error('Error al finalizar el envío:', error);
      alert(text('No se pudo enviar el artículo. Asegúrese de haber subido al menos un archivo.', 'Could not submit the article. Make sure you have uploaded at least one file.'));
    } finally {
      setSaving(false);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1: {
        const allChecked = Object.values(formData.checklistItems).every((v) => v === true);
        return Boolean(formData.titulo && formData.seccion && formData.idioma && allChecked && formData.consentimientoPrivacidad);
      }
      case 2:
        return Boolean(formData.resumen && formData.palabrasClave.length > 0 && formData.referencias);
      case 3:
        return formData.archivos.length > 0 && formData.archivos.every((a) => Boolean(a.tipo));
      case 4:
        return formData.autores.length > 0;
      case 5:
      case 6:
      default:
        return true;
    }
  };

  if (loadingDraft) {
    return <div className="p-8 text-center text-sm text-gray-500">{text('Cargando borrador...', 'Loading draft...')}</div>;
  }

  if (draftLoadError) {
    return (
      <div className="p-8 text-center bg-white rounded-lg border border-gray-200 max-w-xl mx-auto">
        <p role="alert" className="text-sm text-red-700">{draftLoadError}</p>
        <button
          type="button"
          onClick={() => navigate('/autor/envios')}
          className="mt-4 px-4 py-2 text-white rounded"
          style={{ backgroundColor: FESC_RED }}
        >
          {text('Volver a Mis envíos', 'Back to My Submissions')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                    currentStep > step.id
                      ? 'text-white'
                      : currentStep === step.id
                      ? 'text-white'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                  style={{
                    backgroundColor: currentStep >= step.id ? FESC_RED : undefined
                  }}
                >
                  {currentStep > step.id ? <Check className="w-5 h-5" /> : step.id}
                </div>
                <span className="text-xs mt-2 text-center" style={{ color: currentStep === step.id ? FESC_RED : FESC_GRAY }}>
                  {step.name}
                </span>
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className="flex-1 h-1 mx-2"
                  style={{
                    backgroundColor: currentStep > step.id ? FESC_RED : '#e5e7eb'
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Form Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
        {/* Step 1: Inicio */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Hacer un envío', 'Start a submission')}
            </h2>

            <div className="bg-blue-50 border border-blue-200 rounded p-4">
              <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Antes de empezar', 'Before you begin')}</h3>
              <p className="text-sm text-gray-700 mb-2">
                {text('Gracias por su envío a Mundo FESC Journal. Se le pedirá que cargue archivos, identifique coautores y proporcione información como el título y el resumen.', 'Thank you for submitting to Mundo FESC Journal. You will be asked to upload files, identify coauthors, and provide details such as the title and abstract.')}
              </p>
              <p className="text-sm text-gray-700 mb-2">
                {text('Lea nuestras directrices de envío si aún no lo ha hecho. Cuando rellene los formularios, proporcione todos los detalles posibles para ayudar a nuestros editores/as a evaluar su trabajo.', 'Please read our submission guidelines if you have not already. Provide as much detail as possible in the forms to help our editors evaluate your work.')}
              </p>
              <p className="text-sm text-gray-700">
                {text('Una vez iniciado, podrá guardar el envío y recuperarlo más tarde, así como revisar y corregir cualquier información antes de remitirlo.', 'Once started, you can save the submission and return to it later, and review or correct any information before sending it.')}
              </p>
            </div>

            <div>
              <label className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                {text('Idioma del envío', 'Submission language')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <p className="text-xs text-gray-600 mb-2">{text('Seleccione el idioma principal del envío.', 'Select the primary language of the submission.')}</p>
              <select
                value={formData.idioma}
                onChange={(e) => setFormData({ ...formData, idioma: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <option value="Español">{text('Español', 'Spanish')}</option>
                <option value="Inglés">{text('Inglés', 'English')}</option>
                <option value="Portugués">{text('Portugués', 'Portuguese')}</option>
              </select>
            </div>

            <div>
              <label className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                {text('Título', 'Title')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <input
                type="text"
                value={formData.titulo}
                onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                placeholder={text('Ingrese el título completo del artículo', 'Enter the full article title')}
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>

            <div>
              <label className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                {text('Sección', 'Section')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <p className="text-xs text-gray-600 mb-2">{text('Los artículos deben enviarse a una de las secciones de la revista.', 'Articles must be submitted to one of the journal sections.')}</p>
              <select
                value={formData.seccion}
                onChange={(e) => setFormData({ ...formData, seccion: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <option value="">{text('Seleccione una sección', 'Select a section')}</option>
                {SECCIONES.map((seccion, index) => (
                  <option key={seccion} value={seccion}>{language === 'es' ? seccion : [
                    'Research Articles',
                    'Original Articles',
                    'Review Articles',
                    'Reflection',
                    'Educational Practices',
                  ][index]}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Lista de verificación del envío', 'Submission checklist')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <p className="text-xs text-gray-600 mb-3">{text('Todos los envíos deben cumplir los siguientes requisitos.', 'All submissions must meet the following requirements.')}</p>
              <div className="space-y-3 bg-gray-50 p-4 rounded">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check1"
                    checked={formData.checklistItems.noPublicado}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, noPublicado: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check1" className="text-sm text-gray-700">
                    {text('El envío no ha sido publicado previamente ni se ha sometido a consideración por ninguna otra revista (o se ha proporcionado una explicación al respecto en los Comentarios al editor/a).', 'The submission has not been previously published or submitted to another journal (or an explanation has been provided in the Comments to the Editor).')}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check2"
                    checked={formData.checklistItems.formatoWord}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, formatoWord: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check2" className="text-sm text-gray-700">
                    {text('El archivo de envío está en formato Microsoft Word.', 'The submission file is in Microsoft Word format.')}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check3"
                    checked={formData.checklistItems.urlsReferencias}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, urlsReferencias: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check3" className="text-sm text-gray-700">
                    {text('Se proporcionan direcciones URL para cada una de las referencias incorporadas en el trabajo.', 'URLs are provided for all references included in the work.')}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check4"
                    checked={formData.checklistItems.formato}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, formato: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check4" className="text-sm text-gray-700">
                    {text('El texto tiene un interlineado sencillo de (1), tamaño carta, en letra Times New Roman 12 justificado, con márgenes de 2,5 cm por todos los lados. Todas las figuras y tablas se encuentran colocadas en los lugares del texto apropiados.', 'The text uses single spacing, letter-size pages, justified 12-point Times New Roman, and 2.5 cm margins on all sides. All figures and tables are placed in the appropriate locations in the text.')}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check5"
                    checked={formData.checklistItems.formatosAdicionales}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, formatosAdicionales: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check5" className="text-sm text-gray-700">
                    {text('El autor del artículo debe diligenciar los formatos de: Carta de originalidad, Acta de cesión de derechos, Ficha datos autores.', 'The article author must complete the following forms: Originality Statement, Copyright Transfer Agreement, and Author Information Form.')}
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="check6"
                    checked={formData.checklistItems.requisitosEstilisticos}
                    onChange={(e) => setFormData({
                      ...formData,
                      checklistItems: { ...formData.checklistItems, requisitosEstilisticos: e.target.checked }
                    })}
                    className="mt-1"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="check6" className="text-sm text-gray-700">
                    {text('El texto cumple con los requisitos estilísticos y bibliográficos establecidos en las Directrices del autor/a, que aparecen en la sección Envíos de la revista.', 'The text meets the stylistic and bibliographic requirements in the Author Guidelines, available in the journal’s Submissions section.')}
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Consentimiento de privacidad', 'Privacy consent')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <div className="flex items-start gap-3 bg-gray-50 p-4 rounded">
                <input
                  type="checkbox"
                  id="privacy"
                  checked={formData.consentimientoPrivacidad}
                  onChange={(e) => setFormData({ ...formData, consentimientoPrivacidad: e.target.checked })}
                  className="mt-1"
                  style={{ accentColor: FESC_RED }}
                />
                <label htmlFor="privacy" className="text-sm text-gray-700">
                  {text('Sí, consiento que mis datos se recopilen y se almacenen de acuerdo con la declaración de privacidad.', 'I consent to my data being collected and stored in accordance with the privacy statement.')}
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Detalles */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Detalles del envío', 'Submission details')}
            </h2>
            <p className="text-sm text-gray-600">
              {text('Proporcione los detalles siguientes para ayudarnos a gestionar su envío en nuestro sistema.', 'Provide the following details to help us manage your submission in our system.')}
            </p>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Título', 'Title')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <input
                type="text"
                value={formData.titulo}
                onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                placeholder={text('Ingrese el título completo del artículo', 'Enter the full article title')}
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Palabras clave', 'Keywords')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <p className="text-xs text-gray-600 mb-2">
                {text('Las palabras clave normalmente son expresiones de una a tres palabras que se usan para indicar los temas principales del envío.', 'Keywords are usually one- to three-word phrases that indicate the main topics of the submission.')}
              </p>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addKeyword())}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                  placeholder={text('Escriba una palabra clave y presione Enter', 'Enter a keyword and press Enter')}
                  style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                  onFocus={(e) => {
                    e.currentTarget.style.borderColor = FESC_RED;
                    e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.borderColor = '#d1d5db';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                />
                <button
                  type="button"
                  onClick={addKeyword}
                  className="px-4 py-2 text-white rounded hover:opacity-90"
                  style={{ backgroundColor: FESC_RED }}
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mb-2">
                {formData.palabrasClave.map((keyword, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 rounded-full text-sm flex items-center gap-2"
                    style={{ backgroundColor: `${FESC_RED}20`, color: FESC_RED }}
                  >
                    {keyword}
                    <button onClick={() => removeKeyword(index)}>
                      <X className="w-4 h-4" />
                    </button>
                  </span>
                ))}
              </div>
              <p className="text-xs text-gray-500">
                {text('Seleccionado:', 'Selected:')} {formData.palabrasClave.length > 0 ? formData.palabrasClave.join(', ') : text('Ninguno', 'None')}
              </p>
            </div>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Resumen', 'Abstract')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <textarea
                value={formData.resumen}
                onChange={(e) => setFormData({ ...formData, resumen: e.target.value })}
                rows={6}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                placeholder={text('Escriba el resumen del artículo (máximo 250 palabras)', 'Enter the article abstract (maximum 250 words)')}
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>

            <div>
              <label className="block text-sm mb-2 font-semibold" style={{ color: FESC_GRAY }}>
                {text('Referencias', 'References')} <span style={{ color: FESC_RED }}>*</span>
              </label>
              <p className="text-xs text-gray-600 mb-2">
                {text('Introduzca cada referencia en una línea nueva, así podrán ser extraídas y registradas por separado.', 'Enter each reference on a new line so they can be extracted and recorded separately.')}
              </p>
              <textarea
                value={formData.referencias}
                onChange={(e) => setFormData({ ...formData, referencias: e.target.value })}
                rows={6}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                placeholder={text('Ingrese las referencias bibliográficas, una por línea', 'Enter the references, one per line')}
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>
        )}

        {/* Step 3: Cargar archivos */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Cargar archivos', 'Upload files')}
            </h2>
            <p className="text-sm text-gray-600">
              {text('Proporcione todos los archivos que nuestro equipo editorial necesite para evaluar su envío. Puede subir múltiples archivos de diferentes tipos.', 'Provide all files our editorial team needs to evaluate your submission. You can upload multiple files of different types.')}
            </p>

            <div className="bg-blue-50 border border-blue-200 rounded p-4">
              <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Tipos de archivos que puede enviar:', 'File types you can submit:')}</h3>
              <ul className="text-sm text-gray-700 space-y-1">
                <li>• <strong>{text('Texto del artículo:', 'Article text:')}</strong> {text('Manuscrito principal en Word o PDF', 'Main manuscript in Word or PDF')}</li>
                <li>• <strong>{text('Figuras/Imágenes:', 'Figures/Images:')}</strong> {text('Gráficos, fotografías, diagramas (JPG, PNG, TIFF)', 'Charts, photographs, diagrams (JPG, PNG, TIFF)')}</li>
                <li>• <strong>{text('Tablas suplementarias:', 'Supplementary tables:')}</strong> {text('Datos tabulados adicionales', 'Additional tabular data')}</li>
                <li>• <strong>{text('Material suplementario:', 'Supplementary material:')}</strong> {text('Anexos, apéndices, videos', 'Attachments, appendices, videos')}</li>
                <li>• <strong>{text('Conjunto de datos:', 'Dataset:')}</strong> {text('Datos de investigación en Excel, CSV, etc.', 'Research data in Excel, CSV, etc.')}</li>
                <li>• <strong>{text('Declaraciones:', 'Statements:')}</strong> {text('Conflictos de interés, permisos, consentimientos', 'Conflicts of interest, permissions, consents')}</li>
                <li>• <strong>{text('Cartas:', 'Letters:')}</strong> {text('Carta de presentación para el editor', 'Cover letter to the editor')}</li>
              </ul>
            </div>

            {/* Botón de carga */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p className="text-gray-600 mb-4">
                {text('Cargue todos los archivos necesarios para evaluar su envío', 'Upload all files needed to evaluate your submission')}
              </p>
              <label className="inline-block px-6 py-3 text-white rounded hover:opacity-90 cursor-pointer" style={{ backgroundColor: FESC_RED }}>
                <Plus className="w-5 h-5 inline mr-2" />
                {text('Agregar archivo', 'Add file')}
                <input
                  type="file"
                  onChange={handleFileUpload}
                  accept=".doc,.docx,.pdf,.jpg,.jpeg,.png,.tiff,.xlsx,.xls,.csv,.zip,.rar"
                  className="hidden"
                />
              </label>
              <p className="text-xs text-gray-500 mt-4">
                {text('Formatos aceptados:', 'Accepted formats:')} DOC, DOCX, PDF, JPG, PNG, TIFF, XLSX, XLS, CSV, ZIP, RAR ({text('máx.', 'max.')} 20 MB {text('por archivo', 'per file')})
              </p>
            </div>

            {/* Lista de archivos */}
            {formData.archivos.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-semibold" style={{ color: FESC_GRAY }}>
                  {text('Archivos cargados', 'Uploaded files')} ({formData.archivos.length})
                </h3>
                {formData.archivos.map((archivo, index) => (
                  <div key={archivo.id || index} className="flex items-start gap-3 p-4 border border-gray-200 rounded bg-white">
                    <FileText className="w-10 h-10 flex-shrink-0" style={{ color: FESC_RED }} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {archivo.nombre}
                      </p>
                      <p className="text-sm text-gray-500">
                        {(archivo.tamano / 1024 / 1024).toFixed(2)} MB
                      </p>
                      {archivo.tipo && (
                        <p className="text-sm mt-1 font-medium" style={{ color: FESC_RED }}>
                          {text('Tipo:', 'Type:')} {archivo.tipo}
                        </p>
                      )}
                      {!archivo.tipo && (
                        <p className="text-sm mt-1 text-yellow-700">
                          ⚠️ {text('Debe seleccionar el tipo de archivo', 'You must select a file type')}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {!archivo.tipo && (
                        <button
                          type="button"
                          onClick={() => {
                            setTempFile({ nombre: archivo.nombre, tamano: archivo.tamano });
                            removeFile(archivo, index);
                            setShowFileTypeDialog(true);
                          }}
                          className="text-xs px-3 py-1 border rounded hover:bg-gray-50 whitespace-nowrap"
                          style={{ borderColor: FESC_RED, color: FESC_RED }}
                        >
                          {text('Seleccionar tipo', 'Select type')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeFile(archivo, index)}
                        className="p-2 hover:bg-red-50 rounded"
                        title={text('Eliminar archivo', 'Delete file')}
                      >
                        <Trash2 className="w-5 h-5 text-red-600" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {formData.archivos.length === 0 && (
              <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded">
                <p className="text-gray-500">{text('No se han cargado archivos aún', 'No files uploaded yet')}</p>
                <p className="text-sm text-gray-400 mt-1">{text('Debe cargar al menos el manuscrito principal', 'You must upload at least the main manuscript')}</p>
              </div>
            )}

            {formData.archivos.some(a => !a.tipo) && (
              <div className="bg-yellow-50 border border-yellow-200 rounded p-4">
                <p className="text-sm text-yellow-800">
                  <strong>{text('Atención:', 'Attention:')}</strong> {text('Todos los archivos deben tener un tipo asignado antes de continuar.', 'All files must have a type assigned before continuing.')}
                </p>
              </div>
            )}

            {/* File Type Dialog */}
            {showFileTypeDialog && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                  <h3 className="text-xl font-semibold mb-4" style={{ color: FESC_GRAY }}>
                    {text('¿Qué tipo de archivo es?', 'What type of file is this?')}
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    {text('Seleccione la categoría que mejor describa este archivo.', 'Select the category that best describes this file.')}
                  </p>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {[
                      ['Texto del artículo', 'Article text'],
                      ['Figura/Imagen', 'Figure/Image'],
                      ['Tabla suplementaria', 'Supplementary table'],
                      ['Material suplementario', 'Supplementary material'],
                      ['Conjunto de datos', 'Dataset'],
                      ['Instrumento de investigación', 'Research instrument'],
                      ['Materiales de investigación', 'Research materials'],
                      ['Resultados de la investigación', 'Research results'],
                      ['Transcripciones', 'Transcripts'],
                      ['Análisis de datos', 'Data analysis'],
                      ['Declaración de conflictos de interés', 'Conflict of interest statement'],
                      ['Carta de presentación', 'Cover letter'],
                      ['Permisos y consentimientos', 'Permissions and consents'],
                      ['Otro', 'Other'],
                    ].map(([tipo, translatedType]) => (
                      <button
                        key={tipo}
                        onClick={() => handleFileTypeSelect(tipo)}
                        className="w-full text-left px-4 py-3 border border-gray-200 rounded hover:bg-gray-50 transition-colors"
                      >
                        {language === 'es' ? tipo : translatedType}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      setShowFileTypeDialog(false);
                      setTempFile(null);
                    }}
                    className="w-full mt-4 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                  >
                    {text('Cancelar', 'Cancel')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 4: Colaboradores/as */}
        {currentStep === 4 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Colaboradores/as', 'Contributors')}
            </h2>
            <p className="text-sm text-gray-600">
              {text('Añada los detalles de todos los colaboradores/as de este envío. Los colaboradores/as que añada aquí recibirán un correo electrónico de confirmación del envío, así como una copia de todas las decisiones editoriales registradas relacionadas con este envío.', 'Add details for all contributors to this submission. Contributors added here will receive a submission confirmation email and a copy of all editorial decisions related to this submission.')}
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded p-4">
              <p className="text-sm text-gray-700">
                {text('Si un colaborador/a no quiere ser contactado por correo electrónico, ya sea porque quiere permanecer anónimo o porque no tiene una cuenta de correo, no introduzca una dirección de correo electrónico falsa. Puede añadir información sobre este colaborador/a en un mensaje para el editor/a en el último paso del proceso de envío.', 'If a contributor does not want to be contacted by email, either because they wish to remain anonymous or do not have an email account, do not enter a fake email address. You can provide information about them in a message to the editor in the final submission step.')}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="font-semibold" style={{ color: FESC_GRAY }}>
                {text('Lista de Colaboradores/as', 'Contributor list')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthorDialog(true)}
                className="px-4 py-2 text-white rounded hover:opacity-90 flex items-center gap-2"
                style={{ backgroundColor: FESC_RED }}
              >
                <Plus className="w-5 h-5" />
                {text('Añadir colaborador/a', 'Add contributor')}
              </button>
            </div>

            {formData.autores.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded">
                <p className="text-gray-500">{text('Ningún elemento encontrado.', 'No items found.')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {formData.autores.map((autor: any, index: number) => (
                  <div key={autor.id || index} className="flex items-center justify-between p-4 border border-gray-200 rounded">
                    <div className="flex-1">
                      <p className="font-semibold" style={{ color: FESC_GRAY }}>
                        {autor.nombre} {autor.apellidos}
                        {(autor.esCorresponsal || autor.es_corresponsal) && (
                          <span className="ml-2 text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${FESC_RED}20`, color: FESC_RED }}>
                            {text('Corresponsal', 'Corresponding author')}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-600">{autor.email}</p>
                      <p className="text-sm text-gray-500">
                        {autor.afiliacion} {autor.pais ? `- ${autor.pais}` : ''}
                      </p>
                      {autor.orcid && (
                        <p className="text-xs text-green-700 mt-1 font-mono">
                          ORCID: {autor.orcid}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAuthor(autor, index)}
                      className="p-2 hover:bg-red-50 rounded"
                      title={text('Eliminar colaborador', 'Remove contributor')}
                    >
                      <Trash2 className="w-5 h-5 text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Author Dialog */}
            {showAuthorDialog && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                  <h3 className="text-xl font-semibold mb-4" style={{ color: FESC_GRAY }}>
                    {text('Añadir colaborador/a', 'Add contributor')}
                  </h3>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                          {text('Nombre', 'First name')} *
                        </label>
                        <input
                          type="text"
                          value={currentAuthor.nombre}
                          onChange={(e) => setCurrentAuthor({ ...currentAuthor, nombre: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                          onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                          onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                        />
                      </div>
                      <div>
                        <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                          {text('Apellidos', 'Last name')} *
                        </label>
                        <input
                          type="text"
                          value={currentAuthor.apellidos}
                          onChange={(e) => setCurrentAuthor({ ...currentAuthor, apellidos: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                          onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                          onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                        Email *
                      </label>
                      <input
                        type="email"
                        value={currentAuthor.email}
                        onChange={(e) => setCurrentAuthor({ ...currentAuthor, email: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                        onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                        onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                          {text('Afiliación', 'Affiliation')}
                        </label>
                        <input
                          type="text"
                          value={currentAuthor.afiliacion}
                          onChange={(e) => setCurrentAuthor({ ...currentAuthor, afiliacion: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                          placeholder={text('Ej: FESC', 'e.g. FESC')}
                          onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                          onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                        />
                      </div>
                      <div>
                        <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                          {text('País', 'Country')}
                        </label>
                        <input
                          type="text"
                          value={currentAuthor.pais}
                          onChange={(e) => setCurrentAuthor({ ...currentAuthor, pais: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                          placeholder={text('Ej: Colombia', 'e.g. Colombia')}
                          onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                          onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm mb-1" style={{ color: FESC_GRAY }}>
                        ORCID iD
                      </label>
                      <input
                        type="text"
                        value={currentAuthor.orcid}
                        onChange={(e) => setCurrentAuthor({ ...currentAuthor, orcid: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1"
                        placeholder={text('Ej.: 0000-0002-1825-0097', 'e.g. 0000-0002-1825-0097')}
                        onFocus={(e) => e.currentTarget.style.borderColor = FESC_RED}
                        onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id="corresponsal"
                        checked={currentAuthor.esCorresponsal}
                        onChange={(e) => setCurrentAuthor({ ...currentAuthor, esCorresponsal: e.target.checked })}
                        style={{ accentColor: FESC_RED }}
                      />
                      <label htmlFor="corresponsal" className="text-sm" style={{ color: FESC_GRAY }}>
                        {text('Autor corresponsal', 'Corresponding author')}
                      </label>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded p-3">
                      <p className="text-xs text-gray-700">
                        <strong>{text('Nota:', 'Note:')}</strong> {text('El autor corresponsal es la persona principal de contacto para el artículo y recibirá todas las comunicaciones editoriales.', 'The corresponding author is the primary contact for the article and will receive all editorial communications.')}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 mt-6">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAuthorDialog(false);
                        setCurrentAuthor({
                          nombre: '',
                          apellidos: '',
                          email: '',
                          afiliacion: '',
                          pais: '',
                          orcid: '',
                          esCorresponsal: false,
                        });
                      }}
                      className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                    >
                      {text('Cancelar', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddAuthor}
                      className="px-4 py-2 text-white rounded hover:opacity-90"
                      style={{ backgroundColor: FESC_RED }}
                    >
                      {text('Agregar', 'Add')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 5: Para editores/as */}
        {currentStep === 5 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Para los editores/as', 'For the editors')}
            </h2>
            <p className="text-sm text-gray-600">
              {text('Proporcione los detalles siguientes para ayudar a nuestro equipo editorial a gestionar su envío.', 'Provide the following information to help our editorial team manage your submission.')}
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded p-4">
              <p className="text-sm text-gray-700">
                {text('Cuando introduzca los metadatos, facilite las entradas que considere más útiles para la persona que gestione su envío. Esta información puede modificarse antes de la publicación.', 'When entering metadata, provide the information you consider most useful to the person managing your submission. This information can be changed before publication.')}
              </p>
            </div>

            <div>
              <label className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                {text('Comentarios para el editor/a', 'Comments to the editor')}
              </label>
              <p className="text-xs text-gray-600 mb-2">
                {text('Añada la información que considere que nuestro personal editorial debería conocer en el momento de evaluar su envío.', 'Add any information our editorial staff should know when evaluating your submission.')}
              </p>
              <textarea
                value={formData.comentariosEditor}
                onChange={(e) => setFormData({ ...formData, comentariosEditor: e.target.value })}
                rows={6}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2"
                placeholder={text('Escriba aquí cualquier comentario o aclaración para los editores/as...', 'Enter any comments or clarifications for the editors here...')}
                style={{ fontFamily: "'Roboto', Calibri, sans-serif" }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = FESC_RED;
                  e.currentTarget.style.boxShadow = `0 0 0 1px ${FESC_RED}`;
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#d1d5db';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>
        )}

        {/* Step 6: Revisión */}
        {currentStep === 6 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold" style={{ color: FESC_GRAY }}>
              {text('Revisar y enviar', 'Review and submit')}
            </h2>
            <p className="text-sm text-gray-600">
              {text('Por favor revise toda la información antes de enviar. Una vez enviado, el artículo entrará en el proceso de revisión editorial.', 'Please review all information before submitting. Once submitted, the article will enter the editorial review process.')}
            </p>

            <div className="space-y-4">
              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Idioma', 'Language')}</h3>
                <p className="text-gray-700">{language === 'es' ? formData.idioma : ({
                  Español: 'Spanish',
                  Inglés: 'English',
                  Portugués: 'Portuguese',
                } as Record<string, string>)[formData.idioma] || formData.idioma}</p>
              </div>

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Título', 'Title')}</h3>
                <p className="text-gray-700">{formData.titulo}</p>
              </div>

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Sección', 'Section')}</h3>
                <p className="text-gray-700">{language === 'es' ? formData.seccion : ({
                  'Artículos de Investigación': 'Research Articles',
                  'Artículos Originales': 'Original Articles',
                  'Artículos de Revisión': 'Review Articles',
                  Reflexión: 'Reflection',
                  'Prácticas educativas': 'Educational Practices',
                } as Record<string, string>)[formData.seccion] || formData.seccion}</p>
              </div>

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Palabras clave', 'Keywords')}</h3>
                <div className="flex flex-wrap gap-2">
                  {formData.palabrasClave.map((keyword, index) => (
                    <span
                      key={index}
                      className="px-3 py-1 rounded-full text-sm"
                      style={{ backgroundColor: `${FESC_RED}20`, color: FESC_RED }}
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Resumen', 'Abstract')}</h3>
                <p className="text-gray-700 whitespace-pre-wrap">{formData.resumen}</p>
              </div>

              {formData.referencias && (
                <div className="border border-gray-200 rounded p-4">
                  <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Referencias', 'References')}</h3>
                  <p className="text-gray-700 whitespace-pre-wrap text-sm">{formData.referencias}</p>
                </div>
              )}

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-3" style={{ color: FESC_GRAY }}>
                  {text('Archivos', 'Files')} ({formData.archivos.length})
                </h3>
                {formData.archivos.length > 0 ? (
                  <div className="space-y-2">
                    {formData.archivos.map((archivo, index) => (
                      <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded">
                        <FileText className="w-6 h-6 flex-shrink-0" style={{ color: FESC_RED }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-gray-900 font-medium truncate">{archivo.nombre}</p>
                          <p className="text-sm text-gray-600">
                            {archivo.tipo} • {(archivo.tamano / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">{text('Sin archivos', 'No files')}</p>
                )}
              </div>

              <div className="border border-gray-200 rounded p-4">
                <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Colaboradores/as', 'Contributors')} ({formData.autores.length})</h3>
                <div className="space-y-2">
                  {formData.autores.map((autor, index) => (
                    <div key={index} className="text-gray-700">
                      <p className="font-medium">
                        {autor.nombre} {autor.apellidos}
                        {autor.esCorresponsal && (
                          <span className="ml-2 text-xs px-2 py-0.5 rounded" style={{ backgroundColor: `${FESC_RED}20`, color: FESC_RED }}>
                            {text('Corresponsal', 'Corresponding author')}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-600">{autor.email}</p>
                      <p className="text-sm text-gray-500">{autor.afiliacion} - {autor.pais}</p>
                    </div>
                  ))}
                </div>
              </div>

              {formData.comentariosEditor && (
                <div className="border border-gray-200 rounded p-4">
                  <h3 className="font-semibold mb-2" style={{ color: FESC_GRAY }}>{text('Comentarios para el editor/a', 'Comments to the editor')}</h3>
                  <p className="text-gray-700 whitespace-pre-wrap">{formData.comentariosEditor}</p>
                </div>
              )}
            </div>

            <div className="bg-green-50 border border-green-200 rounded p-4">
              <p className="text-sm text-green-800">
                <strong>{text('¿Listo para enviar?', 'Ready to submit?')}</strong> {text('Al hacer clic en "Enviar Artículo", su trabajo será enviado al equipo editorial de Mundo FESC para su revisión. Recibirá un correo de confirmación con el número de referencia de su envío.', 'Clicking "Submit Article" will send your work to the Mundo FESC editorial team for review. You will receive a confirmation email with your submission reference number.')}
              </p>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
          <button
            onClick={handlePrev}
            disabled={currentStep === 1}
            className="px-6 py-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {text('Anterior', 'Previous')}
          </button>

          <div className="flex gap-3">
            <button
              onClick={handleSaveDraft}
              disabled={saving}
              className="px-6 py-2 border rounded hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
              style={{ borderColor: FESC_RED, color: FESC_RED }}
            >
              <Save className="w-5 h-5" />
              {saving ? text('Guardando...', 'Saving...') : text('Guardar borrador', 'Save draft')}
            </button>

            {currentStep < STEPS.length ? (
              <button
                onClick={handleNext}
                disabled={!canProceed() || saving}
                className="px-6 py-2 text-white rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: FESC_RED }}
              >
                {text('Siguiente', 'Next')}
              </button>
            ) : (
                  <button
                    type="button"
                    onClick={handleFinalize}
                    disabled={saving}
                    className="px-6 py-2 text-white font-semibold rounded hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: '#16a34a' }}
                  >
                    {saving ? text('Enviando...', 'Submitting...') : text('Enviar artículo', 'Submit article')}
                  </button>
                )}
          </div>
        </div>
      </div>
    </div>
  );
}
