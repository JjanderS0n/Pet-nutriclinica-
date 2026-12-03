import React, { useState } from 'react';
import { Check, DollarSign, Plus, Search, Trash2 } from 'lucide-react';
import type { FinancialTransaction, Pet, Tutor } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import {
  formatCurrencyBRL,
  formatDateBR,
  parseReaisToCents,
} from '../lib/format.ts';
import { Modal } from './Modal.tsx';

interface FinancialViewProps {
  transactions: FinancialTransaction[];
  tutors: Tutor[];
  pets: Pet[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
}

export function FinancialView({
  transactions,
  tutors,
  pets,
  onRefresh,
  onError,
}: FinancialViewProps) {
  const [filter, setFilter] = useState<'todos' | 'receita' | 'despesa' | 'pendente'>(
    'todos'
  );
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    type: 'receita' as 'receita' | 'despesa',
    description: '',
    category: 'Consulta',
    tutorId: '',
    petId: '',
    amountReais: '',
    paymentMethod: 'PIX',
    status: 'pago',
    dueDate: todayStr,
  });

  const paidRevenue = transactions
    .filter((t) => t.type === 'receita' && t.status === 'pago')
    .reduce((acc, t) => acc + t.amountCents, 0);

  const pendingRevenue = transactions
    .filter((t) => t.type === 'receita' && t.status === 'pendente')
    .reduce((acc, t) => acc + t.amountCents, 0);

  const totalExpenses = transactions
    .filter((t) => t.type === 'despesa' && t.status !== 'cancelado')
    .reduce((acc, t) => acc + t.amountCents, 0);

  const netBalance = paidRevenue - totalExpenses;

  const handleMarkPaid = async (tx: FinancialTransaction) => {
    try {
      await apiRequest(`/api/financial/${tx.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'pago',
          paidAt: todayStr,
        }),
      });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao confirmar pagamento');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/financial/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao remover lançamento');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = parseReaisToCents(form.amountReais);
    if (amountCents <= 0) {
      onError('Informe um valor válido maior que zero.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/api/financial', {
        method: 'POST',
        body: JSON.stringify({
          type: form.type,
          description: form.description,
          category: form.category,
          tutorId: form.tutorId ? Number(form.tutorId) : null,
          petId: form.petId ? Number(form.petId) : null,
          amountCents,
          paymentMethod: form.paymentMethod,
          status: form.status,
          dueDate: form.dueDate,
        }),
      });
      setModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao registrar lançamento');
    } finally {
      setSaving(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = transactions.filter((t) => {
    const matchesFilter =
      filter === 'todos' ||
      (filter === 'pendente' && t.status === 'pendente') ||
      (filter === 'receita' && t.type === 'receita') ||
      (filter === 'despesa' && t.type === 'despesa');
    const matchesSearch =
      !q ||
      t.description.toLowerCase().includes(q) ||
      (t.tutorName && t.tutorName.toLowerCase().includes(q)) ||
      (t.petName && t.petName.toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Receita Recebida</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrencyBRL(paidRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pagamentos A Receber</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {formatCurrencyBRL(pendingRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Despesas e Compras</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrencyBRL(totalExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Líquido</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              netBalance >= 0 ? 'text-olive-700' : 'text-red-700'
            }`}
          >
            {formatCurrencyBRL(netBalance)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'receita', label: 'Receitas' },
            { id: 'despesa', label: 'Despesas' },
            { id: 'pendente', label: 'Pendentes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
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
              placeholder="Buscar procedimento ou tutor..."
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-olive-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setForm({
                type: 'receita',
                description: '',
                category: 'Consulta',
                tutorId: '',
                petId: '',
                amountReais: '',
                paymentMethod: 'PIX',
                status: 'pago',
                dueDate: todayStr,
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Novo Lançamento
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <DollarSign className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhum lançamento encontrado
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Data</th>
                  <th className="px-5 py-3">Descrição / Procedimento</th>
                  <th className="px-5 py-3">Meio de Pagamento</th>
                  <th className="px-5 py-3">Situação</th>
                  <th className="px-5 py-3 text-right">Valor</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDateBR(tx.dueDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">
                        {tx.description}
                      </div>
                      <div className="text-xs text-slate-500">
                        {tx.category}
                        {tx.tutorName ? ` · Tutor: ${tx.tutorName}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {tx.paymentMethod}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      <span
                        className={
                          tx.status === 'pago'
                            ? 'text-emerald-700'
                            : tx.status === 'pendente'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }
                      >
                        {tx.status === 'pago'
                          ? 'Pago'
                          : tx.status === 'pendente'
                          ? 'Pendente'
                          : 'Cancelado'}
                      </span>
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'receita' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {tx.type === 'receita' ? '+ ' : '- '}
                      {formatCurrencyBRL(tx.amountCents)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {tx.status === 'pendente' && (
                          <button
                            type="button"
                            onClick={() => handleMarkPaid(tx)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Receber
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          aria-label="Excluir lançamento"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo Lançamento Financeiro"
        subtitle="Registre pagamentos de procedimentos ou despesas da clínica."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'receita' })}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                form.type === 'receita'
                  ? 'border-olive-600 bg-olive-50 text-pine-900'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Receita (Entrada)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, type: 'despesa' })}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                form.type === 'despesa'
                  ? 'border-red-700 bg-red-50 text-red-800'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Despesa (Saída)
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Descrição *
            </label>
            <input
              type="text"
              required
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Ex: Consulta + Hemograma completo"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Categoria
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="Consulta">Consulta</option>
                <option value="Vacinação">Vacinação</option>
                <option value="Exame">Exame</option>
                <option value="Cirurgia">Cirurgia</option>
                <option value="Medicamento">Medicamento</option>
                <option value="Nutrição">Nutrição</option>
                <option value="Outros">Outros</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Valor (R$) *
              </label>
              <input
                type="text"
                required
                value={form.amountReais}
                onChange={(e) =>
                  setForm({ ...form, amountReais: e.target.value })
                }
                placeholder="150,00"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          {form.type === 'receita' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Tutor (Opcional)
                </label>
                <select
                  value={form.tutorId}
                  onChange={(e) =>
                    setForm({ ...form, tutorId: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                >
                  <option value="">Sem vínculo</option>
                  {tutors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Pet (Opcional)
                </label>
                <select
                  value={form.petId}
                  onChange={(e) => setForm({ ...form, petId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                >
                  <option value="">Sem vínculo</option>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.species})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Meio de Pagamento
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
                <option value="Boleto">Boleto</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Situação
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="pago">Pago</option>
                <option value="pendente">Pendente</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Data *
              </label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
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
              {saving ? 'Salvando...' : 'Salvar Lançamento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
