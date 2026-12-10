import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Mail, Send, Inbox, Trash2, Search, Filter, FileText, User, Calendar, Paperclip, Eye, MailOpen } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteMessage,
  getMessageRecipients,
  getMessages,
  markMessageAsRead,
  Message,
  MessageRecipient,
  sendMessage,
} from '../../services/messageService';
import { useAuth } from './auth-context';
import { useLanguage } from '../lib/i18n';

const FESC_RED = '#e30513';
const FESC_DARK_RED = '#9c0f06';
const FESC_GRAY = '#3c3c3b';

export function Mensajeria() {
  const { user } = useAuth();
  const language = useLanguage();
  const text = (es: string, en: string) => language === 'es' ? es : en;
  const locale = language === 'es' ? 'es-ES' : 'en-US';
  const [messages, setMessages] = useState<Message[]>([]);
  const [recipients, setRecipients] = useState<MessageRecipient[]>([]);
  const [view, setView] = useState<'recibidos' | 'enviados' | 'nuevo'>('recibidos');
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCompose, setShowCompose] = useState(false);

  // Nuevo mensaje
  const [newMessage, setNewMessage] = useState({
    destinatarioId: '',
    asunto: '',
    contenido: '',
    submissionId: ''
  });

  useEffect(() => {
    void loadMessages();
    void loadRecipients();
    const interval = setInterval(() => void loadMessages(), 2000);
    return () => clearInterval(interval);
  }, [user]);

  const loadMessages = async () => {
    if (!user) return;
    try {
      setMessages(await getMessages());
      toast.dismiss('messages-load-error');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text('No fue posible cargar los mensajes.', 'Could not load messages.'), {
        id: 'messages-load-error',
      });
    }
  };

  const loadRecipients = async () => {
    if (!user) return;
    try {
      setRecipients(await getMessageRecipients());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text('No fue posible cargar los destinatarios.', 'Could not load recipients.'));
    }
  };

  const getReceivedMessages = () => {
    return messages.filter(m => 
      user?.role === 'admin'
        ? true
        : m.destinatarioId === user?.id ||
          (!!m.submissionId && m.remitenteId !== user?.id && m.destinatarioId !== user?.id)
    );
  };

  const getSentMessages = () => {
    return messages.filter(m => 
      user?.role === 'admin' ? true : m.remitenteId === user?.id
    );
  };

  const getFilteredMessages = () => {
    const messagesForView = view === 'recibidos' ? getReceivedMessages() : getSentMessages();
    
    if (!searchQuery) return messagesForView;
    
    return messagesForView.filter(m =>
      m.asunto.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.contenido.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.remitenteNombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.destinatarioNombre.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      await sendMessage({
        recipientId: newMessage.destinatarioId,
        subject: newMessage.asunto,
        body: newMessage.contenido,
        ...(newMessage.submissionId ? { submissionId: newMessage.submissionId } : {}),
      });
      setNewMessage({ destinatarioId: '', asunto: '', contenido: '', submissionId: '' });
      setShowCompose(false);
      setView('enviados');
      toast.success(text('Mensaje enviado correctamente.', 'Message sent successfully.'));
      await loadMessages();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text('No fue posible enviar el mensaje.', 'Could not send the message.'));
    }
  };

  const handleMessageClick = (message: Message) => {
    setSelectedMessage(message);
    
    // Marcar como leído si es el destinatario
    if (message.destinatarioId === user?.id && !message.leido) {
      void markMessageAsRead(message.id)
        .then(loadMessages)
        .catch((error: unknown) => toast.error(
          error instanceof Error ? error.message : text('No fue posible marcar el mensaje como leído.', 'Could not mark the message as read.')
        ));
    }
  };

  const handleDeleteMessage = async (id: string | number) => {
    if (confirm(text('¿Está seguro de eliminar este mensaje?', 'Are you sure you want to delete this message?'))) {
      try {
        await deleteMessage(id);
        setSelectedMessage(null);
        await loadMessages();
        toast.success(text('Mensaje eliminado.', 'Message deleted.'));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : text('No fue posible eliminar el mensaje.', 'Could not delete the message.'));
      }
    }
  };

  const getUsers = () => {
    return recipients;
  };

  const unreadCount = getReceivedMessages().filter(m => !m.leido && m.destinatarioId === user?.id).length;
  const getSubmissionPath = (submissionId: string) => {
    const basePath = user?.role === 'admin'
      ? '/admin/submissions'
      : user?.role === 'editor'
        ? '/editor/submissions'
        : user?.role === 'reviewer'
          ? '/revisor/asignados'
          : user?.role === 'author'
            ? '/autor/envios'
            : null;
    return basePath ? `${basePath}/${encodeURIComponent(submissionId)}` : '/login';
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2" style={{ color: FESC_GRAY }}>
          {text('Mensajería', 'Messaging')}
        </h1>
        <p className="text-gray-600">
          {user?.role === 'admin' && text('Mensajes accesibles para el equipo editorial', 'Messages accessible to the editorial team')}
          {user?.role === 'author' && text('Gestiona tu comunicación con editores y revisores', 'Manage your communication with editors and reviewers')}
          {user?.role === 'reviewer' && text('Comunicación relacionada con tus revisiones', 'Communication related to your reviews')}
        </p>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Sidebar */}
        <div className="col-span-12 lg:col-span-3">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <button
              onClick={() => setShowCompose(!showCompose)}
              className="w-full px-4 py-2.5 rounded text-white font-medium mb-4 hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              style={{ backgroundColor: FESC_RED }}
            >
              <Send className="w-4 h-4" />
              {text('Nuevo mensaje', 'New message')}
            </button>

            <div className="space-y-1">
              <button
                onClick={() => {
                  setView('recibidos');
                  setSelectedMessage(null);
                  setShowCompose(false);
                }}
                className={`w-full text-left px-3 py-2 rounded flex items-center justify-between transition-colors ${
                  view === 'recibidos' ? 'bg-red-50' : 'hover:bg-gray-50'
                }`}
                style={view === 'recibidos' ? { color: FESC_RED } : { color: FESC_GRAY }}
              >
                <div className="flex items-center gap-2">
                  <Inbox className="w-4 h-4" />
                  <span>{text('Recibidos', 'Inbox')}</span>
                </div>
                {unreadCount > 0 && (
                  <span 
                    className="px-2 py-0.5 text-xs font-semibold rounded-full text-white"
                    style={{ backgroundColor: FESC_RED }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setView('enviados');
                  setSelectedMessage(null);
                  setShowCompose(false);
                }}
                className={`w-full text-left px-3 py-2 rounded flex items-center gap-2 transition-colors ${
                  view === 'enviados' ? 'bg-red-50' : 'hover:bg-gray-50'
                }`}
                style={view === 'enviados' ? { color: FESC_RED } : { color: FESC_GRAY }}
              >
                <Mail className="w-4 h-4" />
                <span>{text('Enviados', 'Sent')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="col-span-12 lg:col-span-9">
          {/* Compose Form */}
          {showCompose && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4" style={{ color: FESC_GRAY }}>
                {text('Nuevo mensaje', 'New message')}
              </h2>
              
              <form onSubmit={handleSendMessage} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: FESC_GRAY }}>
                    {text('Destinatario', 'Recipient')} <span style={{ color: FESC_RED }}>*</span>
                  </label>
                  <select
                    value={newMessage.destinatarioId}
                    onChange={(e) => setNewMessage({ ...newMessage, destinatarioId: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    style={{ focusRingColor: FESC_RED }}
                    required
                  >
                    <option value="">{text('Seleccionar destinatario...', 'Select a recipient...')}</option>
                    {getUsers().map(u => (
                      <option key={u.id} value={u.id}>
                        {u.nombre} {u.apellidos} ({u.role === 'admin' ? text('Administrador', 'Administrator') : u.role === 'editor' ? 'Editor' : u.role === 'reviewer' ? text('Revisor', 'Reviewer') : text('Autor', 'Author')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: FESC_GRAY }}>
                    {text('Asunto', 'Subject')} <span style={{ color: FESC_RED }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={newMessage.asunto}
                    onChange={(e) => setNewMessage({ ...newMessage, asunto: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    placeholder={text('Ingrese el asunto del mensaje', 'Enter the message subject')}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: FESC_GRAY }}>
                    {text('Mensaje', 'Message')} <span style={{ color: FESC_RED }}>*</span>
                  </label>
                  <textarea
                    value={newMessage.contenido}
                    onChange={(e) => setNewMessage({ ...newMessage, contenido: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    rows={6}
                    placeholder={text('Escriba su mensaje aquí...', 'Write your message here...')}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2" style={{ color: FESC_GRAY }}>
                    {text('ID de envío (opcional)', 'Submission ID (optional)')}
                  </label>
                  <input
                    type="text"
                    value={newMessage.submissionId}
                    onChange={(e) => setNewMessage({ ...newMessage, submissionId: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    placeholder={text('Ej: SUB-2024-001', 'e.g. SUB-2024-001')}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {text('Asocia este mensaje con un artículo específico', 'Link this message to a specific article')}
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded text-white font-medium hover:opacity-90 transition-opacity flex items-center gap-2"
                    style={{ backgroundColor: FESC_RED }}
                  >
                    <Send className="w-4 h-4" />
                    {text('Enviar mensaje', 'Send message')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    className="px-6 py-2.5 bg-gray-200 rounded text-gray-700 font-medium hover:bg-gray-300 transition-colors"
                  >
                    {text('Cancelar', 'Cancel')}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Messages List or Detail */}
          {!showCompose && !selectedMessage && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              {/* Search Bar */}
              <div className="p-4 border-b border-gray-200">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={text('Buscar mensajes...', 'Search messages...')}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-opacity-50"
                  />
                </div>
              </div>

              {/* Messages */}
              <div className="divide-y divide-gray-200">
                {getFilteredMessages().length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <Mail className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-sm">
                      {view === 'recibidos' ? text('No hay mensajes recibidos', 'No received messages') : text('No hay mensajes enviados', 'No sent messages')}
                    </p>
                  </div>
                ) : (
                  getFilteredMessages().map((message) => (
                    <div
                      key={message.id}
                      onClick={() => handleMessageClick(message)}
                      className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                        !message.leido && message.destinatarioId === user?.id ? 'bg-blue-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {!message.leido && message.destinatarioId === user?.id && (
                              <div 
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: FESC_RED }}
                              />
                            )}
                            <span className="font-semibold text-gray-900">
                              {view === 'recibidos' ? message.remitenteNombre : message.destinatarioNombre}
                            </span>
                            {user?.role === 'admin' && (
                              <span className="text-xs text-gray-500">
                                ({view === 'recibidos' ? text('De', 'From') : text('Para', 'To')}: {view === 'recibidos' ? message.remitenteNombre : message.destinatarioNombre})
                              </span>
                            )}
                          </div>
                          
                          <h3 className={`mb-1 ${!message.leido && message.destinatarioId === user?.id ? 'font-semibold' : 'font-normal'}`} style={{ color: FESC_GRAY }}>
                            {message.asunto}
                          </h3>
                          
                          <p className="text-sm text-gray-600 truncate">
                            {message.contenido}
                          </p>
                          
                          <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(message.fecha).toLocaleDateString(locale, {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                            
                            {message.submissionId && (
                              <Link
                                to={getSubmissionPath(message.submissionId)}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1 hover:underline"
                                style={{ color: FESC_RED }}
                              >
                                <FileText className="w-3 h-3" />
                                {message.submissionId}
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Message Detail */}
          {!showCompose && selectedMessage && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-start justify-between mb-4">
                  <button
                    onClick={() => setSelectedMessage(null)}
                    className="text-sm hover:underline flex items-center gap-1"
                    style={{ color: FESC_RED }}
                  >
                    ← {text('Volver', 'Back')}
                  </button>
                  
                  {(selectedMessage.remitenteId === user?.id || selectedMessage.destinatarioId === user?.id) && (
                    <button
                      onClick={() => handleDeleteMessage(selectedMessage.id)}
                      className="p-2 hover:bg-gray-100 rounded transition-colors"
                      title={text('Eliminar mensaje', 'Delete message')}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  )}
                </div>

                <h2 className="text-2xl font-bold mb-4" style={{ color: FESC_GRAY }}>
                  {selectedMessage.asunto}
                </h2>

                <div className="flex items-center gap-6 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4" />
                    <span>
                      <strong>{text('De:', 'From:')}</strong> {selectedMessage.remitenteNombre}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4" />
                    <span>
                      <strong>{text('Para:', 'To:')}</strong> {selectedMessage.destinatarioNombre}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {new Date(selectedMessage.fecha).toLocaleDateString(locale, {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>

                {selectedMessage.submissionId && (
                  <div className="mt-3 p-3 bg-blue-50 rounded flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <FileText className="w-4 h-4" style={{ color: FESC_RED }} />
                      <span className="text-gray-700">
                        {text('Relacionado con el envío:', 'Related submission:')} <strong>{selectedMessage.submissionId}</strong>
                      </span>
                    </div>
                    <Link
                      to={getSubmissionPath(selectedMessage.submissionId)}
                      className="text-sm hover:underline"
                      style={{ color: FESC_RED }}
                    >
                      {text('Ver envío', 'View submission')} →
                    </Link>
                  </div>
                )}
              </div>

              <div className="p-6">
                <div className="prose max-w-none">
                  <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {selectedMessage.contenido}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
