import React, { useState } from 'react';
import {
  ArrowDownUp,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { InventoryItem, InventoryMovement } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatDateTimeBR,
  parseReaisToCents,
} from '../lib/format.ts';
import { Modal } from './Modal.tsx';

interface InventoryViewProps {
  items: InventoryItem[];
  movements: InventoryMovement[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
}

const CATEGORIES = ['Todas', 'Medicamento', 'Vacina', 'Insumo', 'Nutrição'];

export function InventoryView({
  items,
  movements,
  onRefresh,
  onError,
}: InventoryViewProps) {
  const [category, setCategory] = useState('Todas');
  const [search, setSearch] = useState('');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [savingNew, setSavingNew] = useState(false);

  const [newForm, setNewForm] = useState({
    name: '',
    sku: '',
    category: 'Medicamento',
    unit: 'frasco',
    quantity: '10',
    minQuantity: '5',
    costReais: '25,00',
    saleReais: '65,00',
    expirationDate: '',
    supplier: '',
  });

  // Movement modal
  const [moveItem, setMoveItem] = useState<InventoryItem | null>(null);
  const [moveType, setMoveType] = useState<'entrada' | 'saida' | 'ajuste'>(
    'entrada'
  );
  const [moveQty, setMoveQty] = useState('5');
  const [moveReason, setMoveReason] = useState('Reposição de fornecedor');
  const [savingMove, setSavingMove] = useState(false);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    try {
      await apiRequest('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          name: newForm.name,
          sku: newForm.sku,
          category: newForm.category,
          unit: newForm.unit,
          quantity: Number(newForm.quantity),
          minQuantity: Number(newForm.minQuantity),
          costCents: parseReaisToCents(newForm.costReais),
          salePriceCents: parseReaisToCents(newForm.saleReais),
          expirationDate: newForm.expirationDate || null,
          supplier: newForm.supplier,
        }),
      });
      setNewModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao cadastrar item');
    } finally {
      setSavingNew(false);
    }
  };

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveItem) return;
    setSavingMove(true);
    try {
      await apiRequest(`/api/inventory/${moveItem.id}/movement`, {
        method: 'POST',
        body: JSON.stringify({
          movementType: moveType,
          quantity: Number(moveQty),
          reason: moveReason,
        }),
      });
      setMoveItem(null);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao movimentar estoque');
    } finally {
      setSavingMove(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/inventory/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao excluir item');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchesCat = category === 'Todas' || item.category === category;
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      (item.sku && item.sku.toLowerCase().includes(q)) ||
      (item.supplier && item.supplier.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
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
              placeholder="Buscar medicamento ou SKU..."
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-olive-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Novo Item
          </button>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Package className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhum item encontrado no estoque
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Produto / SKU</th>
                  <th className="px-5 py-3">Categoria</th>
                  <th className="px-5 py-3 text-right">Qtd. Atual</th>
                  <th className="px-5 py-3 text-right">Preço Venda</th>
                  <th className="px-5 py-3">Validade</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const isLow = item.quantity <= item.minQuantity;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.sku ? `SKU ${item.sku}` : 'Sem SKU'}
                          {item.supplier ? ` · ${item.supplier}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {item.category}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums">
                        <span
                          className={
                            isLow
                              ? 'font-semibold text-red-700'
                              : 'font-semibold text-slate-900'
                          }
                        >
                          {item.quantity} {item.unit}
                        </span>
                        <div className="text-[11px] text-slate-400">
                          Mín: {item.minQuantity} {item.unit}
                          {isLow ? ' · Estoque baixo' : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-800 tabular-nums">
                        {formatCurrencyBRL(item.salePriceCents)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                        {formatDateBR(item.expirationDate)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMoveItem(item);
                              setMoveType('entrada');
                              setMoveQty('5');
                              setMoveReason('Reposição de estoque');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <ArrowDownUp className="h-3.5 w-3.5" />
                            Movimentar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            aria-label="Excluir item"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Inventory Movements */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Histórico de Movimentações (Insumos e Atendimentos)
          </h2>
        </div>
        {movements.length === 0 ? (
          <p className="px-5 py-6 text-xs text-slate-500">
            Nenhuma movimentação registrada ainda.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {movements.slice(0, 12).map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-1 px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span
                    className={`font-semibold ${
                      m.movementType === 'entrada'
                        ? 'text-emerald-700'
                        : m.movementType === 'saida'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {m.movementType === 'entrada'
                      ? '+'
                      : m.movementType === 'saida'
                      ? '-'
                      : '='}{' '}
                    {m.quantity} {m.itemUnit}
                  </span>{' '}
                  <span className="font-medium text-slate-900">
                    {m.itemName}
                  </span>
                  <span className="text-slate-500"> · {m.reason}</span>
                </div>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatDateTimeBR(m.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Inventory Item Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Cadastrar Medicamento ou Insumo"
      >
        <form onSubmit={handleCreateItem} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Nome do Produto *
              </label>
              <input
                type="text"
                required
                value={newForm.name}
                onChange={(e) =>
                  setNewForm({ ...newForm, name: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                SKU / Código
              </label>
              <input
                type="text"
                value={newForm.sku}
                onChange={(e) =>
                  setNewForm({ ...newForm, sku: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Categoria *
              </label>
              <select
                value={newForm.category}
                onChange={(e) =>
                  setNewForm({ ...newForm, category: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="Medicamento">Medicamento</option>
                <option value="Vacina">Vacina</option>
                <option value="Insumo">Insumo</option>
                <option value="Nutrição">Nutrição</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Unidade *
              </label>
              <select
                value={newForm.unit}
                onChange={(e) =>
                  setNewForm({ ...newForm, unit: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="un">Unidade (un)</option>
                <option value="frasco">Frasco</option>
                <option value="cx">Caixa (cx)</option>
                <option value="ml">Mililitro (ml)</option>
                <option value="kg">Quilo (kg)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Qtd. Inicial
              </label>
              <input
                type="number"
                min="0"
                required
                value={newForm.quantity}
                onChange={(e) =>
                  setNewForm({ ...newForm, quantity: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Estoque Mín.
              </label>
              <input
                type="number"
                min="0"
                required
                value={newForm.minQuantity}
                onChange={(e) =>
                  setNewForm({ ...newForm, minQuantity: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Custo (R$)
              </label>
              <input
                type="text"
                value={newForm.costReais}
                onChange={(e) =>
                  setNewForm({ ...newForm, costReais: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Venda (R$)
              </label>
              <input
                type="text"
                value={newForm.saleReais}
                onChange={(e) =>
                  setNewForm({ ...newForm, saleReais: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Fornecedor
              </label>
              <input
                type="text"
                value={newForm.supplier}
                onChange={(e) =>
                  setNewForm({ ...newForm, supplier: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Validade
              </label>
              <input
                type="date"
                value={newForm.expirationDate}
                onChange={(e) =>
                  setNewForm({ ...newForm, expirationDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingNew}
              className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
            >
              {savingNew ? 'Salvando...' : 'Cadastrar Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={Boolean(moveItem)}
        onClose={() => setMoveItem(null)}
        title={moveItem ? `Movimentar: ${moveItem.name}` : ''}
        subtitle={
          moveItem
            ? `Saldo atual: ${moveItem.quantity} ${moveItem.unit}`
            : undefined
        }
        maxWidth="md"
      >
        {moveItem && (
          <form onSubmit={handleMovementSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(['entrada', 'saida', 'ajuste'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMoveType(t)}
                  className={`rounded-lg border py-2 text-xs font-semibold capitalize ${
                    moveType === t
                      ? 'border-olive-600 bg-olive-50 text-pine-900'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {t === 'entrada'
                    ? 'Entrada'
                    : t === 'saida'
                    ? 'Saída'
                    : 'Definir Saldo'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Quantidade ({moveItem.unit}) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Motivo / Observação *
              </label>
              <input
                type="text"
                required
                value={moveReason}
                onChange={(e) => setMoveReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMoveItem(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingMove}
                className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
              >
                {savingMove ? 'Aplicando...' : 'Confirmar Movimentação'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
