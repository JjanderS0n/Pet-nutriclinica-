import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Appointment, InventoryItem, Pet } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import {
  APPOINTMENT_STATUS_LABELS,
  CHANNEL_LABELS,
  centsToInputString,
  formatCurrencyBRL,
  formatDateTimeBR,
  parseReaisToCents,
} from '../lib/format.ts';
import { Modal } from './Modal.tsx';

interface AppointmentsViewProps {
  appointments: Appointment[];
  pets: Pet[];
  inventory: InventoryItem[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSendReminder: (appointmentId: number) => Promise<void>;
  externalNewOpen: boolean;
  onCloseExternalNew: () => void;
  externalCompleteAppt: Appointment | null;
  onCloseExternalComplete: () => void;
}

const PROCEDURE_TYPES = [
  'Consulta',
  'Vacinação',
  'Exame',
  'Cirurgia',
  'Nutrição',
  'Banho e Tosa',
];

const STATUS_FILTERS = [
  { id: 'todas', label: 'Todas' },
  { id: 'agendada', label: 'Agendadas' },
  { id: 'confirmada', label: 'Confirmadas' },
  { id: 'concluida', label: 'Concluídas' },
  { id: 'cancelada', label: 'Canceladas' },
];

export function AppointmentsView({
  appointments,
  pets,
  inventory,
  onRefresh,
  onError,
  onSendReminder,
  externalNewOpen,
  onCloseExternalNew,
  externalCompleteAppt,
  onCloseExternalComplete,
}: AppointmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState('todas');
  const [search, setSearch] = useState('');
  const [localNewOpen, setLocalNewOpen] = useState(false);

  const isNewOpen = localNewOpen || externalNewOpen;
  const closeNewModal = () => {
    setLocalNewOpen(false);
    onCloseExternalNew();
  };

  const defaultDateTime = () => {
    const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 16);
  };

  const [newForm, setNewForm] = useState({
    petId: '',
    title: '',
    procedureType: 'Consulta',
    scheduledAt: defaultDateTime(),
    veterinarian: 'Dra. Camila Duarte',
    reminderChannel: 'ambos',
    reminderHoursBefore: '24',
    notes: '',
  });
  const [savingNew, setSavingNew] = useState(false);

  // Complete / Clinical Finish modal state
  const [localCompleteAppt, setLocalCompleteAppt] = useState<Appointment | null>(null);
  const activeCompleteAppt = externalCompleteAppt || localCompleteAppt;

  const [diagnosis, setDiagnosis] = useState('');
  const [completeNotes, setCompleteNotes] = useState('');
  const [consumedRows, setConsumedRows] = useState<
    Array<{ itemId: string; quantity: string }>
  >([]);
  const [generateCharge, setGenerateCharge] = useState(true);
  const [chargeReais, setChargeReais] = useState('180,00');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [paymentStatus, setPaymentStatus] = useState('pago');
  const [completing, setCompleting] = useState(false);

  const openNewModal = () => {
    setNewForm({
      petId: pets[0] ? String(pets[0].id) : '',
      title: '',
      procedureType: 'Consulta',
      scheduledAt: defaultDateTime(),
      veterinarian: 'Dra. Camila Duarte',
      reminderChannel: 'ambos',
      reminderHoursBefore: '24',
      notes: '',
    });
    setLocalNewOpen(true);
  };

  const openCompleteModal = (appt: Appointment) => {
    setDiagnosis(appt.diagnosis || '');
    setCompleteNotes(appt.notes || '');
    setConsumedRows([]);
    setGenerateCharge(true);
    setChargeReais('180,00');
    setPaymentMethod('PIX');
    setPaymentStatus('pago');
    setLocalCompleteAppt(appt);
  };

  const closeCompleteModal = () => {
    setLocalCompleteAppt(null);
    onCloseExternalComplete();
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    try {
      await apiRequest('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          petId: Number(newForm.petId),
          title: newForm.title,
          procedureType: newForm.procedureType,
          scheduledAt: newForm.scheduledAt,
          veterinarian: newForm.veterinarian,
          reminderChannel: newForm.reminderChannel,
          reminderHoursBefore: Number(newForm.reminderHoursBefore),
          notes: newForm.notes,
        }),
      });
      closeNewModal();
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao agendar consulta');
    } finally {
      setSavingNew(false);
    }
  };

  const handleAddConsumedRow = () => {
    const firstAvailable = inventory.find((i) => i.quantity > 0);
    if (!firstAvailable) return;
    setConsumedRows((prev) => [
      ...prev,
      { itemId: String(firstAvailable.id), quantity: '1' },
    ]);
  };

  const handleUpdateConsumedRow = (
    idx: number,
    field: 'itemId' | 'quantity',
    value: string
  ) => {
    setConsumedRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const handleRemoveConsumedRow = (idx: number) => {
    setConsumedRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRecalcSuggestedTotal = () => {
    let itemsCents = 0;
    for (const row of consumedRows) {
      const item = inventory.find((i) => i.id === Number(row.itemId));
      const qty = Math.max(0, Number(row.quantity) || 0);
      if (item) itemsCents += item.salePriceCents * qty;
    }
    const baseFeeCents = 15000;
    setChargeReais(centsToInputString(baseFeeCents + itemsCents));
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCompleteAppt) return;
    setCompleting(true);
    try {
      const consumedItems = consumedRows
        .map((r) => ({
          itemId: Number(r.itemId),
          quantity: Math.max(0, Math.floor(Number(r.quantity) || 0)),
        }))
        .filter((r) => r.itemId > 0 && r.quantity > 0);

      const amountCents = parseReaisToCents(chargeReais);

      await apiRequest(`/api/appointments/${activeCompleteAppt.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'concluida',
          diagnosis,
          notes: completeNotes,
          consumedItems,
          ...(generateCharge && amountCents > 0
            ? {
                financialCharge: {
                  amountCents,
                  paymentMethod,
                  status: paymentStatus,
                },
              }
            : {}),
        }),
      });
      closeCompleteModal();
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao finalizar atendimento');
    } finally {
      setCompleting(false);
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await apiRequest(`/api/appointments/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao atualizar status');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/appointments/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao excluir consulta');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = appointments.filter((a) => {
    const matchesStatus = statusFilter === 'todas' || a.status === statusFilter;
    const matchesSearch =
      !q ||
      a.petName.toLowerCase().includes(q) ||
      a.tutorName.toLowerCase().includes(q) ||
      a.title.toLowerCase().includes(q) ||
      a.veterinarian.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar consulta, pet ou tutor..."
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-olive-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openNewModal}
            disabled={pets.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Nova Consulta
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhuma consulta encontrada
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {pets.length === 0
                ? 'Cadastre um pet antes de agendar consultas.'
                : 'Agende uma nova consulta ou ajuste os filtros.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Data e Hora</th>
                  <th className="px-5 py-3">Paciente / Tutor</th>
                  <th className="px-5 py-3">Atendimento</th>
                  <th className="px-5 py-3">Lembrete</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {formatDateTimeBR(appt.scheduledAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {appt.petName}{' '}
                        <span className="font-normal text-xs text-slate-500">
                          · {appt.petSpecies}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{appt.tutorName}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{appt.title}</div>
                      <div className="text-xs text-slate-500">
                        {appt.procedureType} · {appt.veterinarian}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="text-slate-700">
                        {CHANNEL_LABELS[appt.reminderChannel] || appt.reminderChannel}
                      </div>
                      <div
                        className={
                          appt.reminderSent
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {appt.reminderSent
                          ? 'Enviado'
                          : `${appt.reminderHoursBefore}h antes`}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      <span
                        className={
                          appt.status === 'concluida'
                            ? 'text-emerald-700'
                            : appt.status === 'cancelada'
                            ? 'text-red-700'
                            : appt.status === 'confirmada'
                            ? 'text-olive-700'
                            : 'text-amber-700'
                        }
                      >
                        {APPOINTMENT_STATUS_LABELS[appt.status] || appt.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {appt.status !== 'concluida' &&
                          appt.status !== 'cancelada' && (
                            <>
                              <button
                                type="button"
                                onClick={() => openCompleteModal(appt)}
                                title="Finalizar atendimento, baixar estoque e cobrar"
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-olive-700 hover:bg-olive-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Finalizar
                              </button>
                              <button
                                type="button"
                                onClick={() => onSendReminder(appt.id)}
                                title="Disparar lembrete agora"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              >
                                <Bell className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(appt.id, 'cancelada')
                                }
                                title="Cancelar consulta"
                                className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        <button
                          type="button"
                          onClick={() => handleDelete(appt.id)}
                          title="Excluir registro"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Appointment Modal */}
      <Modal
        open={isNewOpen}
        onClose={closeNewModal}
        title="Agendar Nova Consulta"
        subtitle="Configure horário, procedimento e canal automático de alerta."
      >
        <form onSubmit={handleCreateAppointment} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Paciente (Pet) *
            </label>
            <select
              required
              value={newForm.petId}
              onChange={(e) => setNewForm({ ...newForm, petId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            >
              <option value="">Selecione um pet</option>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.species}) — Tutor: {p.tutorName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Título do Atendimento *
              </label>
              <input
                type="text"
                required
                value={newForm.title}
                onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                placeholder="Ex: Consulta de Retorno"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tipo de Procedimento *
              </label>
              <select
                value={newForm.procedureType}
                onChange={(e) =>
                  setNewForm({ ...newForm, procedureType: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                {PROCEDURE_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Data e Horário *
              </label>
              <input
                type="datetime-local"
                required
                value={newForm.scheduledAt}
                onChange={(e) =>
                  setNewForm({ ...newForm, scheduledAt: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Veterinário Responsável *
              </label>
              <input
                type="text"
                required
                value={newForm.veterinarian}
                onChange={(e) =>
                  setNewForm({ ...newForm, veterinarian: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Canal de Alerta Automático
              </label>
              <select
                value={newForm.reminderChannel}
                onChange={(e) =>
                  setNewForm({ ...newForm, reminderChannel: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="ambos">E-mail e Notificação Push</option>
                <option value="email">Apenas E-mail</option>
                <option value="push">Apenas Notificação Push</option>
                <option value="nenhum">Sem alerta</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Antecedência do Alerta
              </label>
              <select
                value={newForm.reminderHoursBefore}
                onChange={(e) =>
                  setNewForm({ ...newForm, reminderHoursBefore: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="12">12 horas antes</option>
                <option value="24">24 horas antes</option>
                <option value="48">48 horas antes</option>
                <option value="72">72 horas antes</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Observações Iniciais
            </label>
            <textarea
              rows={2}
              value={newForm.notes}
              onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeNewModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingNew}
              className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
            >
              {savingNew ? 'Agendando...' : 'Confirmar Agendamento'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Appointment (Integrated with Inventory + Financial) */}
      <Modal
        open={Boolean(activeCompleteAppt)}
        onClose={closeCompleteModal}
        title={
          activeCompleteAppt
            ? `Finalizar Atendimento: ${activeCompleteAppt.petName}`
            : ''
        }
        subtitle={
          activeCompleteAppt
            ? `${activeCompleteAppt.title} · Tutor: ${activeCompleteAppt.tutorName}`
            : ''
        }
        maxWidth="2xl"
      >
        {activeCompleteAppt && (
          <form onSubmit={handleCompleteSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Diagnóstico e Conduta Clínica
              </label>
              <textarea
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Descreva o exame físico, diagnóstico e prescrição..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            {/* Inventory integration */}
            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Medicamentos e Insumos Utilizados (Estoque)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Os itens selecionados serão baixados automaticamente do estoque.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddConsumedRow}
                  disabled={inventory.every((i) => i.quantity <= 0)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar Item
                </button>
              </div>

              {consumedRows.length > 0 && (
                <div className="mt-3 space-y-2">
                  {consumedRows.map((row, idx) => {
                    const selected = inventory.find(
                      (i) => i.id === Number(row.itemId)
                    );
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={row.itemId}
                          onChange={(e) =>
                            handleUpdateConsumedRow(idx, 'itemId', e.target.value)
                          }
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-olive-600 focus:outline-none"
                        >
                          {inventory.map((item) => (
                            <option
                              key={item.id}
                              value={item.id}
                              disabled={item.quantity <= 0}
                            >
                              {item.name} (Disp: {item.quantity} {item.unit} ·{' '}
                              {formatCurrencyBRL(item.salePriceCents)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          max={selected?.quantity ?? 999}
                          value={row.quantity}
                          onChange={(e) =>
                            handleUpdateConsumedRow(
                              idx,
                              'quantity',
                              e.target.value
                            )
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono tabular-nums focus:border-olive-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveConsumedRow(idx)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Financial integration */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={generateCharge}
                    onChange={(e) => setGenerateCharge(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-pine-900 focus:ring-olive-600"
                  />
                  Gerar Cobrança Financeira do Procedimento
                </label>

                {generateCharge && consumedRows.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRecalcSuggestedTotal}
                    className="text-xs font-medium text-olive-700 hover:text-pine-900"
                  >
                    Somar insumos + taxa base
                  </button>
                )}
              </div>

              {generateCharge && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Valor Total (R$)
                    </label>
                    <input
                      type="text"
                      value={chargeReais}
                      onChange={(e) => setChargeReais(e.target.value)}
                      placeholder="180,00"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Forma de Pagamento
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                    >
                      <option value="PIX">PIX</option>
                      <option value="Cartão Crédito">Cartão Crédito</option>
                      <option value="Cartão Débito">Cartão Débito</option>
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="Boleto">Boleto</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Situação
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                    >
                      <option value="pago">Pago no ato</option>
                      <option value="pendente">Pendente (A receber)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeCompleteModal}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={completing}
                className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
              >
                {completing ? 'Registrando...' : 'Concluir Atendimento'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
