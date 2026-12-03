import { Bell, Mail, Send } from 'lucide-react';
import type { NotificationLog } from '../types/clinic.ts';
import { formatDateTimeBR } from '../lib/format.ts';

interface AlertsViewProps {
  logs: NotificationLog[];
  pushPermission: NotificationPermission | 'unsupported';
  onRequestPushPermission: () => Promise<void>;
  onTestPush: () => void;
  onTriggerAlerts: () => Promise<void>;
  processingAlerts: boolean;
}

export function AlertsView({
  logs,
  pushPermission,
  onRequestPushPermission,
  onTestPush,
  onTriggerAlerts,
  processingAlerts,
}: AlertsViewProps) {
  return (
    <div className="space-y-6">
      {/* Channels configuration panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-olive-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Notificações Push no Navegador
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Receba alertas em tempo real sobre consultas próximas e reforços
                vacinais diretamente no dispositivo da clínica.
              </p>
              <p className="mt-2 text-xs font-medium text-slate-700">
                Estado atual:{' '}
                <span
                  className={
                    pushPermission === 'granted'
                      ? 'text-emerald-700'
                      : pushPermission === 'denied'
                      ? 'text-red-700'
                      : 'text-amber-700'
                  }
                >
                  {pushPermission === 'granted'
                    ? 'Ativadas'
                    : pushPermission === 'denied'
                    ? 'Bloqueadas pelo navegador'
                    : pushPermission === 'unsupported'
                    ? 'Não suportado neste navegador'
                    : 'Aguardando permissão'}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestPushPermission}
                className="rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pine-800 whitespace-nowrap"
              >
                Ativar Notificações Push
              </button>
            )}
            {pushPermission === 'granted' && (
              <button
                type="button"
                onClick={onTestPush}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Enviar Push de Teste
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-olive-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Varredura Automática de E-mail & Push
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Consultas agendadas entram automaticamente na fila dentro da janela
            de antecedência configurada (12h, 24h, 48h ou 72h). Quando variáveis
            SMTP estão configuradas no servidor, os e-mails são enviados
            automaticamente para o tutor.
          </p>

          <div className="mt-4">
            <button
              type="button"
              onClick={onTriggerAlerts}
              disabled={processingAlerts}
              className="inline-flex items-center gap-2 rounded-lg bg-pine-900 px-4 py-2 text-xs font-semibold text-white hover:bg-pine-800 disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {processingAlerts
                ? 'Processando fila...'
                : 'Verificar e Disparar Alertas Agora'}
            </button>
          </div>
        </div>
      </div>

      {/* Dispatch Logs */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-6 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Histórico de Alertas e Lembretes Enviados
          </h3>
        </div>
        {logs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhum alerta disparado ainda
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Clique em &quot;Verificar e Disparar Alertas Agora&quot; ou agende uma
              consulta próxima para gerar lembretes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Data / Hora</th>
                  <th className="px-5 py-3">Canal</th>
                  <th className="px-5 py-3">Destinatário</th>
                  <th className="px-5 py-3">Mensagem</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDateTimeBR(log.sentAt)}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-slate-900 uppercase">
                      {log.channel}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-xs font-semibold text-slate-900">
                        {log.recipientName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {log.recipientEmail}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 max-w-md">
                      <div className="text-xs font-medium text-slate-900">
                        {log.subject}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                        {log.message}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          log.deliveryStatus === 'enviado' ||
                          log.deliveryStatus === 'entregue_push'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }
                      >
                        {log.deliveryStatus === 'enviado'
                          ? 'E-mail Enviado'
                          : log.deliveryStatus === 'entregue_push'
                          ? 'Push Entregue'
                          : 'Registrado (SMTP não config.)'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
