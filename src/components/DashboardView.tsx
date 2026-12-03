import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Database,
  Package,
  Syringe,
} from 'lucide-react';
import type {
  Appointment,
  FinancialTransaction,
  InventoryItem,
  Pet,
  Tutor,
  Vaccination,
} from '../types/clinic.ts';
import {
  APPOINTMENT_STATUS_LABELS,
  formatCurrencyBRL,
  formatDateBR,
  formatDateTimeBR,
} from '../lib/format.ts';

interface DashboardViewProps {
  tutors: Tutor[];
  pets: Pet[];
  appointments: Appointment[];
  vaccinations: Vaccination[];
  inventory: InventoryItem[];
  transactions: FinancialTransaction[];
  onNavigate: (tab: string) => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
  onOpenNewAppointment: () => void;
  onOpenCompleteAppointment: (appt: Appointment) => void;
  onTriggerAlerts: () => Promise<void>;
  processingAlerts: boolean;
}

export function DashboardView({
  tutors,
  pets,
  appointments,
  vaccinations,
  inventory,
  transactions,
  onNavigate,
  onSeedSampleData,
  seeding,
  onOpenNewAppointment,
  onOpenCompleteAppointment,
  onTriggerAlerts,
  processingAlerts,
}: DashboardViewProps) {
  const now = new Date();
  const currentMonthPrefix = now.toISOString().slice(0, 7);
  const todayStr = now.toISOString().slice(0, 10);
  const next14Str = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const upcomingAppointments = appointments
    .filter((a) => a.status === 'agendada' || a.status === 'confirmada')
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const monthRevenuePaid = transactions
    .filter(
      (t) =>
        t.type === 'receita' &&
        t.status === 'pago' &&
        t.dueDate.startsWith(currentMonthPrefix)
    )
    .reduce((acc, t) => acc + t.amountCents, 0);

  const pendingReceivables = transactions
    .filter((t) => t.type === 'receita' && t.status === 'pendente')
    .reduce((acc, t) => acc + t.amountCents, 0);

  const lowStockItems = inventory.filter((item) => item.quantity <= item.minQuantity);

  const dueVaccinations = vaccinations
    .filter(
      (v) => v.nextDueDate && v.nextDueDate <= next14Str
    )
    .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));

  const isEmptyClinic =
    tutors.length === 0 &&
    pets.length === 0 &&
    appointments.length === 0 &&
    inventory.length === 0;

  return (
    <div className="space-y-6">
      {isEmptyClinic && (
        <div className="rounded-xl border border-olive-200 bg-olive-50/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bem-vindo ao painel da clínica Pet Nutriaves
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Seu banco de dados SQL está pronto. Você pode começar cadastrando
              tutores e pets manualmente ou carregar dados iniciais de exemplo para
              explorar todas as telas imediatamente.
            </p>
          </div>
          <button
            type="button"
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-pine-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Database className="h-4 w-4" />
            {seeding ? 'Carregando...' : 'Carregar Dados de Exemplo'}
          </button>
        </div>
      )}

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Consultas Futuras</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {upcomingAppointments.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {upcomingAppointments.filter((a) => !a.reminderSent).length} pendentes
            de alerta
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pets e Tutores</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {pets.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {tutors.length} {tutors.length === 1 ? 'tutor ativo' : 'tutores ativos'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Receita Recebida (Mês)
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrencyBRL(monthRevenuePaid)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            A receber: {formatCurrencyBRL(pendingReceivables)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Alertas de Estoque
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              lowStockItems.length > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {lowStockItems.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {inventory.length} itens cadastrados
          </p>
        </div>
      </div>

      {/* Main 2-column operational panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Appointments */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Próximas Consultas e Procedimentos
              </h2>
              <p className="text-xs text-slate-500">
                Agendamentos futuros com envio automático de lembretes
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTriggerAlerts}
                disabled={processingAlerts}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Bell className="h-3.5 w-3.5" />
                {processingAlerts ? 'Verificando...' : 'Disparar Alertas'}
              </button>
              <button
                type="button"
                onClick={onOpenNewAppointment}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-pine-800 whitespace-nowrap shrink-0"
              >
                <Calendar className="h-3.5 w-3.5" />
                Agendar
              </button>
            </div>
          </div>

          {upcomingAppointments.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Calendar className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Nenhuma consulta futura agendada
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Crie um novo agendamento para ativar alertas por e-mail e push.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingAppointments.slice(0, 6).map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-semibold text-slate-900">
                        {appt.petName}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-600">
                        {appt.petSpecies}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-600">
                        Tutor: {appt.tutorName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-700">
                      {appt.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                      <span>{formatDateTimeBR(appt.scheduledAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{appt.veterinarian}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          appt.reminderSent
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {appt.reminderSent ? 'Alerta enviado' : 'Alerta pendente'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-slate-600">
                      {APPOINTMENT_STATUS_LABELS[appt.status] || appt.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCompleteAppointment(appt)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-olive-600 hover:text-pine-900 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Atender / Finalizar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-slate-100 px-6 py-3">
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-olive-700 hover:text-pine-900"
            >
              Ver agenda completa
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right column: Vaccine boosters + Low stock */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Syringe className="h-4 w-4 text-olive-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Reforços Vacinais Próximos
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('vaccinations')}
                className="text-xs font-medium text-olive-700 hover:text-pine-900"
              >
                Abrir
              </button>
            </div>

            {dueVaccinations.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">
                Nenhuma vacina vencida ou com reforço nos próximos 14 dias.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {dueVaccinations.slice(0, 4).map((v) => {
                  const isOverdue = Boolean(v.nextDueDate && v.nextDueDate < todayStr);
                  return (
                    <div key={v.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {v.petName}
                        </span>
                        <span
                          className={`font-mono text-xs font-medium tabular-nums ${
                            isOverdue ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {isOverdue ? 'Atrasada · ' : ''}
                          {formatDateBR(v.nextDueDate)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {v.vaccineName} · Tutor: {v.tutorName}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-amber-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Estoque Abaixo do Mínimo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-medium text-olive-700 hover:text-pine-900"
              >
                Gerenciar
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">
                Todos os medicamentos e insumos estão em níveis adequados.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStockItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.category} · Mínimo: {item.minQuantity} {item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-red-700 tabular-nums shrink-0">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {item.quantity} {item.unit}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
