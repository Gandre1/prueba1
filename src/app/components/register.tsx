import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useAuth } from './auth-context';
import axios from 'axios';
import { getPasswordValidationError } from '../lib/password-validation';
import { i18n, translations } from '../lib/i18n';
import { LanguageSelector } from './language-selector';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';
const FESC_GRAY = '#3c3c3b';

export function Register() {
  const [orcidDialogOpen, setOrcidDialogOpen] = useState(false);
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    nombre: '',
    apellidos: '',
    afiliacion: '',
    pais: '',
    email: '',
    password: '',
    confirmPassword: '',
    consentimiento: false,
    notificaciones: false,
    revisor: false
  });
  const navigate = useNavigate();
  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!/^[^\s@]+@fesc\.edu\.co$/i.test(formData.email.trim())) {
      setErrorMessage('register.invalidEmail');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('register.passwordMismatch');
      return;
    }

    const passwordError = getPasswordValidationError(formData.password);
    if (passwordError) {
      setErrorMessage('password.validation');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        nombre: formData.nombre.trim(),
        apellidos: formData.apellidos.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        afiliacion: formData.afiliacion.trim(),
        pais: formData.pais,
      });

      setSuccessMessage('register.success');
      window.setTimeout(() => navigate('/login'), 2000);
    } catch (requestError) {
      const message = axios.isAxiosError<{ message?: string }>(requestError)
        ? requestError.response?.data?.message || i18n.t('register.error')
        : requestError instanceof Error
          ? requestError.message
          : i18n.t('register.error');
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    });
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Top bar con ISSN e idiomas */}
      <div className="bg-gray-100 border-b border-gray-300">
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center justify-between text-xs">
          <div className="flex items-center gap-4 text-gray-700">
            <span>{i18n.t('login.issn')}</span>
            <span>{i18n.t('login.eissn')}</span>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSelector />
            <Link to="/register" className="text-gray-700 hover:text-gray-900">
              {i18n.t('public.nav.register')}
            </Link>
            <Link 
              to="/login" 
              className="px-3 py-1 text-white hover:opacity-90"
              style={{ backgroundColor: FESC_RED }}
            >
              {i18n.t('public.nav.signIn')}
            </Link>
          </div>
        </div>
      </div>

      {/* Header principal con logo */}
      <div className="bg-white border-b-4" style={{ borderBottomColor: FESC_RED }}>
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold mb-1" style={{ color: FESC_DARK_RED, fontFamily: "'Roboto', Calibri, sans-serif" }}>
                Revista Mundo FESC
              </h1>
              <p className="text-sm" style={{ color: FESC_GRAY }}>
                {i18n.t('login.systemTitle')}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-500 mb-1">ISSN: 2248-4000</div>
              <div className="text-xs text-gray-500">{i18n.t('login.institution')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido del formulario */}
      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">{/* Breadcrumb */}
          <div className="px-6 py-4 border-b border-gray-200">
            <nav className="text-sm">
              <Link to="/login" className="hover:underline" style={{ color: FESC_RED }}>
                {i18n.t('public.nav.signIn')}
              </Link>
              <span className="mx-2 text-gray-400">/</span>
              <span className="text-gray-600">{i18n.t('register.submit')}</span>
            </nav>
          </div>

          {/* Content */}
          <div className="px-6 py-8">
            <h2 className="text-2xl mb-2" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
              {i18n.t('register.submit')}
            </h2>
            <p className="text-sm text-gray-600 mb-6">
              {i18n.t('register.required')} <span style={{ color: FESC_RED }}>*</span>
            </p>

            {/* Mensajes de éxito y error */}
            {successMessage && (
              <div className="mb-6 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-700">
                {translations[successMessage] ? i18n.t(successMessage) : successMessage}
              </div>
            )}
            
            {errorMessage && (
              <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                {translations[errorMessage] ? i18n.t(errorMessage) : errorMessage}
              </div>
            )}

            {/* ORCID buttons */}
            <div className="flex flex-wrap gap-3 mb-8">
              <button
                type="button"
                className="px-4 py-2 text-sm border rounded hover:bg-gray-50 transition-colors"
                style={{ 
                  color: FESC_RED,
                  borderColor: FESC_RED
                }}
              >
                {i18n.t('register.orcid.connect')}
              </button>
              <button
                type="button"
                onClick={() => setOrcidDialogOpen(true)}
                className="text-sm hover:underline"
                style={{ color: FESC_RED }}
              >
                {i18n.t('register.orcid.what')}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Sección Perfil */}
              <div>
                <h2 className="text-lg mb-4" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
                  {i18n.t('register.profile')}
                </h2>
                
                <div className="space-y-4">
                  {/* Nombre */}
                  <div>
                    <label htmlFor="nombre" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.name')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <input
                      id="nombre"
                      name="nombre"
                      type="text"
                      value={formData.nombre}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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

                  {/* Apellidos */}
                  <div>
                    <label htmlFor="apellidos" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.surname')}
                    </label>
                    <input
                      id="apellidos"
                      name="apellidos"
                      type="text"
                      value={formData.apellidos}
                      onChange={handleChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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

                  {/* Afiliación */}
                  <div>
                    <label htmlFor="afiliacion" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.affiliation')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <input
                      id="afiliacion"
                      name="afiliacion"
                      type="text"
                      value={formData.afiliacion}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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

                  {/* País */}
                  <div>
                    <label htmlFor="pais" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.country')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <select
                      id="pais"
                      name="pais"
                      value={formData.pais}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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
                      <option value="">{i18n.t('register.selectCountry')}</option>
                      <option value="CO">Colombia</option>
                      <option value="AR">Argentina</option>
                      <option value="BR">Brasil</option>
                      <option value="CL">Chile</option>
                      <option value="MX">{i18n.t('register.country.mx')}</option>
                      <option value="PE">{i18n.t('register.country.pe')}</option>
                      <option value="ES">{i18n.t('register.country.es')}</option>
                      <option value="US">{i18n.t('register.country.us')}</option>
                      <option value="otros">{i18n.t('register.otherCountry')}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Sección Entrar */}
              <div>
                <h2 className="text-lg mb-4" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
                  {i18n.t('register.signInSection')}
                </h2>
                
                <div className="space-y-4">
                  {/* Correo electrónico */}
                  <div>
                    <label htmlFor="email" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.email')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      title={i18n.t('register.emailHint')}
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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

                  {/* Contraseña */}
                  <div>
                    <label htmlFor="password" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.password')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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

                  {/* Repita la contraseña */}
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm mb-2" style={{ color: FESC_GRAY }}>
                      {i18n.t('register.repeatPassword')} <span style={{ color: FESC_RED }}>*</span>
                    </label>
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 transition-all"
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
              </div>

              {/* Checkboxes de consentimiento */}
              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-2">
                  <input
                    id="consentimiento"
                    name="consentimiento"
                    type="checkbox"
                    checked={formData.consentimiento}
                    onChange={handleChange}
                    className="w-4 h-4 mt-0.5 rounded border-gray-300"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="consentimiento" className="text-sm" style={{ color: FESC_GRAY }}>
                    {i18n.t('register.privacyConsent')}{' '}
                    <button 
                      type="button"
                      onClick={() => setPrivacyDialogOpen(true)}
                      className="hover:underline" 
                      style={{ color: FESC_RED }}
                    >
                      {i18n.t('register.privacyStatement')}
                    </button>
                    .
                  </label>
                </div>

                <div className="flex items-start gap-2">
                  <input
                    id="notificaciones"
                    name="notificaciones"
                    type="checkbox"
                    checked={formData.notificaciones}
                    onChange={handleChange}
                    className="w-4 h-4 mt-0.5 rounded border-gray-300"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="notificaciones" className="text-sm" style={{ color: FESC_GRAY }}>
                    {i18n.t('register.notificationsConsent')}
                  </label>
                </div>

                <div className="flex items-start gap-2">
                  <input
                    id="revisor"
                    name="revisor"
                    type="checkbox"
                    checked={formData.revisor}
                    onChange={handleChange}
                    className="w-4 h-4 mt-0.5 rounded border-gray-300"
                    style={{ accentColor: FESC_RED }}
                  />
                  <label htmlFor="revisor" className="text-sm" style={{ color: FESC_GRAY }}>
                    {i18n.t('register.reviewerConsent')}
                  </label>
                </div>
              </div>

              {/* Botones */}
              <div className="flex items-center gap-3 pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 text-white rounded hover:opacity-90 transition-opacity"
                  style={{ 
                    backgroundColor: FESC_RED,
                    fontFamily: "'Roboto', Calibri, sans-serif"
                  }}
                >
                  {isSubmitting ? i18n.t('register.submitting') : i18n.t('register.submit')}
                </button>
                <Link
                  to="/login"
                  className="text-sm hover:underline"
                  style={{ color: FESC_RED }}
                >
                  {i18n.t('public.nav.signIn')}
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* ORCID Information Dialog */}
      <Dialog open={orcidDialogOpen} onOpenChange={setOrcidDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle style={{ color: FESC_RED, fontFamily: "'Roboto', Calibri, sans-serif" }}>
              {i18n.t('register.orcid.what')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
            <div>
              <h3 className="font-semibold mb-2" style={{ color: FESC_DARK_RED }}>
                {i18n.t('register.orcid.what')}
              </h3>
              <p className="text-gray-700 leading-relaxed">
                {i18n.t('register.orcid.intro')}{' '}
                <a 
                  href="https://orcid.org" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:underline"
                  style={{ color: FESC_RED }}
                >
                  orcid.org
                </a>.
              </p>
            </div>

            <div>
              <h3 className="font-semibold mb-2" style={{ color: FESC_DARK_RED }}>
                {i18n.t('register.orcid.collectTitle')}
              </h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                {i18n.t('register.orcid.collect')}
              </p>
              <p className="text-gray-700 leading-relaxed mb-2">
                {i18n.t('register.orcid.learnMore')}{' '}
                <a 
                  href="https://support.orcid.org/hc/en-us/articles/360006897454-What-s-so-special-about-signing-in" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:underline"
                  style={{ color: FESC_RED }}
                >
                  What's so special about signing in
                </a>.
              </p>
              <p className="text-gray-700 leading-relaxed">
                {i18n.t('register.orcid.publication')}
              </p>
            </div>

            <div>
              <h3 className="font-semibold mb-2" style={{ color: FESC_DARK_RED }}>
                {i18n.t('register.orcid.displayTitle')}
              </h3>
              <p className="text-gray-700 leading-relaxed mb-2">
                {i18n.t('register.orcid.display')}
              </p>
              <p className="text-gray-700 leading-relaxed">
                {i18n.t('register.orcid.displayMore')}{' '}
                <a 
                  href="https://support.orcid.org/hc/en-us/articles/360006973893" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:underline"
                  style={{ color: FESC_RED }}
                >
                  How should an ORCID iD be displayed
                </a>.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Privacy Policy Dialog */}
      <Dialog open={privacyDialogOpen} onOpenChange={setPrivacyDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle style={{ color: FESC_RED, fontFamily: "'Roboto', Calibri, sans-serif" }}>
              {i18n.t('register.privacy.title')}
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm" style={{ color: FESC_GRAY, fontFamily: "'Roboto', Calibri, sans-serif" }}>
            <p className="text-gray-700 leading-relaxed">
              {i18n.t('register.privacy.body')}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}