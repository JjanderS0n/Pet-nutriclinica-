import React, { useState } from 'react';
import { Plus, Search, Syringe, Trash2 } from 'lucide-react';
import type { InventoryItem, Pet, Vaccination } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import { formatDateBR, parseReaisToCents } from '../lib/format.ts';
import { Modal } from './Modal.tsx';

interface VaccinationsViewProps {
  vaccinations: Vaccination[];
  pets: Pet[];
  inventory: InventoryItem[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
}

export function VaccinationsView({
  vaccinations,
  pets,
  inventory,
  onRefresh,
  onError,
}: VaccinationsViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'todas' | 'proximas'>('todas');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const next30Str = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [form, setForm] = useState({
    petId: '',
    vaccineName: '',
    manufacturer: '',
    batchNumber: '',
    doseLabel: '1ª Dose',
    appliedDate: todayStr,
    nextDueDate: '',
    veterinarian: 'Dra. Camila Duarte',
    inventoryItemId: '',
    chargeReais: '',
    paymentMethod: 'PIX',
    paymentStatus: 'pago',
    notes: '',
  });

  const openModal = () => {
    setForm({
      petId: pets[0] ? String(pets[0].id) : '',
      vaccineName: '',
      manufacturer: '',
      batchNumber: '',
      doseLabel: 'Reforço Anual',
      appliedDate: todayStr,
      nextDueDate: '',
      veterinarian: 'Dra. Camila Duarte',
      inventoryItemId: '',
      chargeReais: '110,00',
      paymentMethod: 'PIX',
      paymentStatus: 'pago',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const chargeAmountCents = form.chargeReais
        ? parseReaisToCents(form.chargeReais)
        : null;
      await apiRequest('/api/vaccinations', {
        method: 'POST',
        body: JSON.stringify({
          petId: Number(form.petId),
          vaccineName: form.vaccineName,
          manufacturer: form.manufacturer,
          batchNumber: form.batchNumber,
          doseLabel: form.doseLabel,
          appliedDate: form.appliedDate,
          nextDueDate: form.nextDueDate || null,
          veterinarian: form.veterinarian,
          inventoryItemId: form.inventoryItemId
            ? Number(form.inventoryItemId)
            : null,
          chargeAmountCents,
          paymentMethod: form.paymentMethod,
          paymentStatus: form.paymentStatus,
          notes: form.notes,
        }),
      });
      setModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao registrar vacina');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/vaccinations/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao remover registro');
    }
  };

  const vaccineInventory = inventory.filter(
    (item) => item.category === 'Vacina' && item.quantity > 0
  );

  const q = search.trim().toLowerCase();
  const filtered = vaccinations.filter((v) => {
    const matchesFilter =
      filter === 'todas' ||
      (v.nextDueDate && v.nextDueDate <= next30Str);
    const matchesSearch =
      !q ||
      v.petName.toLowerCase().includes(q) ||
      v.tutorName.toLowerCase().includes(q) ||
      v.vaccineName.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setFilter('todas')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === 'todas'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Histórico Completo ({vaccinations.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('proximas')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === 'proximas'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reforços Próximos (30 dias)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pet, tutor ou vacina..."
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-olive-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openModal}
            disabled={pets.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Registrar Vacina
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Syringe className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhuma vacinação encontrada
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Registre aplicações de vacinas para manter a carteira digital atualizada.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Paciente / Tutor</th>
                  <th className="px-5 py-3">Vacina / Lote</th>
                  <th className="px-5 py-3">Dose</th>
                  <th className="px-5 py-3">Aplicação</th>
                  <th className="px-5 py-3">Próximo Reforço</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((v) => {
                  const isOverdue = Boolean(
                    v.nextDueDate && v.nextDueDate < todayStr
                  );
                  return (
                    <tr
                      key={v.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {v.petName}{' '}
                          <span className="font-normal text-xs text-slate-500">
                            · {v.petSpecies}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.tutorName}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {v.vaccineName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.manufacturer || 'Lab não informado'}
                          {v.batchNumber ? ` · Lote ${v.batchNumber}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {v.doseLabel}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                        {formatDateBR(v.appliedDate)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                        <span
                          className={
                            isOverdue
                              ? 'font-semibold text-red-700'
                              : v.nextDueDate
                              ? 'font-medium text-slate-800'
                              : 'text-slate-400'
                          }
                        >
                          {v.nextDueDate ? formatDateBR(v.nextDueDate) : '—'}
                          {isOverdue ? ' (Vencida)' : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(v.id)}
                          aria-label="Excluir vacinação"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Aplicação de Vacina"
        subtitle="Atualiza a carteira vacinal, deduz do estoque e lança no financeiro."
        maxWidth="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Paciente (Pet) *
              </label>
              <select
                required
                value={form.petId}
                onChange={(e) => setForm({ ...form, petId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="">Selecione um pet</option>
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.species}) — {p.tutorName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Baixar Vacina do Estoque (Opcional)
              </label>
              <select
                value={form.inventoryItemId}
                onChange={(e) => {
                  const itemId = e.target.value;
                  const item = inventory.find((i) => i.id === Number(itemId));
                  setForm({
                    ...form,
                    inventoryItemId: itemId,
                    ...(item
                      ? {
                          vaccineName: form.vaccineName || item.name,
                          manufacturer: form.manufacturer || item.supplier || '',
                        }
                      : {}),
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="">Não vincular ao estoque</option>
                {vaccineInventory.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.quantity} {item.unit} disp.)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Nome da Vacina *
              </label>
              <input
                type="text"
                required
                value={form.vaccineName}
                onChange={(e) =>
                  setForm({ ...form, vaccineName: e.target.value })
                }
                placeholder="Ex: V10 Polivalente, Antirrábica"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Dose
              </label>
              <input
                type="text"
                value={form.doseLabel}
                onChange={(e) =>
                  setForm({ ...form, doseLabel: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Fabricante
              </label>
              <input
                type="text"
                value={form.manufacturer}
                onChange={(e) =>
                  setForm({ ...form, manufacturer: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Lote
              </label>
              <input
                type="text"
                value={form.batchNumber}
                onChange={(e) =>
                  setForm({ ...form, batchNumber: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Veterinário
              </label>
              <input
                type="text"
                value={form.veterinarian}
                onChange={(e) =>
                  setForm({ ...form, veterinarian: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Data da Aplicação *
              </label>
              <input
                type="date"
                required
                value={form.appliedDate}
                onChange={(e) =>
                  setForm({ ...form, appliedDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Próximo Reforço
              </label>
              <input
                type="date"
                value={form.nextDueDate}
                onChange={(e) =>
                  setForm({ ...form, nextDueDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Cobrar Vacina (R$ - Opcional)
              </label>
              <input
                type="text"
                value={form.chargeReais}
                onChange={(e) =>
                  setForm({ ...form, chargeReais: e.target.value })
                }
                placeholder="0,00"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Pagamento
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão Crédito">Cartão Crédito</option>
                <option value="Cartão Débito">Cartão Débito</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status Financeiro
              </label>
              <select
                value={form.paymentStatus}
                onChange={(e) =>
                  setForm({ ...form, paymentStatus: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="pago">Pago</option>
                <option value="pendente">Pendente</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
            >
              {saving ? 'Registrando...' : 'Salvar Vacinação'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
