import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import type { MonthlyReport } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import {
  APPOINTMENT_STATUS_LABELS,
  formatCurrencyBRL,
  formatDateTimeBR,
} from '../lib/format.ts';

interface ReportsViewProps {
  onError: (msg: string) => void;
}

const MONTHS = [
  { value: 1, label: 'Janeiro' },
  { value: 2, label: 'Fevereiro' },
  { value: 3, label: 'Março' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Maio' },
  { value: 6, label: 'Junho' },
  { value: 7, label: 'Julho' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Setembro' },
  { value: 10, label: 'Outubro' },
  { value: 11, label: 'Novembro' },
  { value: 12, label: 'Dezembro' },
];

export function ReportsView({ onError }: ReportsViewProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<MonthlyReport>(
        `/api/reports/monthly?year=${year}&month=${month}`
      );
      setReport(data);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao gerar relatório');
    } finally {
      setLoading(false);
    }
  }, [year, month, onError]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = () => {
    if (!report) return;
    const headers = [
      'Data/Hora',
      'Pet',
      'Espécie',
      'Tutor',
      'Título',
      'Procedimento',
      'Veterinário',
      'Status',
    ];
    const rows = report.appointments.map((a) => [
      formatDateTimeBR(a.scheduledAt),
      a.petName,
      a.species,
      a.tutorName,
      a.title,
      a.procedureType,
      a.veterinarian,
      APPOINTMENT_STATUS_LABELS[a.status] || a.status,
    ]);
    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `pet-nutriaves-relatorio-${report.period}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxProcCount = Math.max(
    1,
    ...(report?.byProcedure.map((p) => p.count) || [1])
  );
  const maxSpeciesCount = Math.max(
    1,
    ...(report?.bySpecies.map((s) => s.count) || [1])
  );

  const completionRate =
    report && report.totalAppointments > 0
      ? Math.round((report.completedAppointments / report.totalAppointments) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Period Selector & CSV Export */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="Selecionar mês"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-olive-600 focus:outline-none"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Selecionar ano"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-medium text-slate-900 focus:border-olive-600 focus:outline-none"
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
              (y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              )
            )}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!report || report.appointments.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Exportar CSV
        </button>
      </div>

      {loading || !report ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Total de Atendimentos
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {report.totalAppointments}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {report.completedAppointments} concluídos ({completionRate}%)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Vacinas Aplicadas
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {report.totalVaccinations}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                No período {report.period}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Receita Recebida
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrencyBRL(report.revenuePaidCents)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Pendente: {formatCurrencyBRL(report.revenuePendingCents)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Resultado Líquido
              </p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  report.netBalanceCents >= 0 ? 'text-olive-700' : 'text-red-700'
                }`}
              >
                {formatCurrencyBRL(report.netBalanceCents)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Despesas: {formatCurrencyBRL(report.expensesPaidCents)}
              </p>
            </div>
          </div>

          {/* Breakdown Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Atendimentos por Procedimento
              </h3>
              {report.byProcedure.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  Sem procedimentos registrados neste mês.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {report.byProcedure.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-olive-600"
                          style={{
                            width: `${(item.count / maxProcCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Distribuição por Espécie
              </h3>
              {report.bySpecies.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  Sem atendimentos registrados neste mês.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {report.bySpecies.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-700"
                          style={{
                            width: `${(item.count / maxSpeciesCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Monthly Appointments Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Detalhamento de Atendimentos no Período ({report.period})
              </h3>
            </div>
            {report.appointments.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <BarChart3 className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Nenhum atendimento registrado em {report.period}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Data / Hora</th>
                      <th className="px-5 py-3">Paciente</th>
                      <th className="px-5 py-3">Tutor</th>
                      <th className="px-5 py-3">Procedimento</th>
                      <th className="px-5 py-3">Veterinário</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.appointments.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {formatDateTimeBR(appt.scheduledAt)}
                        </td>
                        <td className="px-5 py-3 font-medium text-slate-900">
                          {appt.petName}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            · {appt.species}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {appt.tutorName}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {appt.procedureType} — {appt.title}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600">
                          {appt.veterinarian}
                        </td>
                        <td className="px-5 py-3 text-xs font-medium">
                          <span
                            className={
                              appt.status === 'concluida'
                                ? 'text-emerald-700'
                                : appt.status === 'cancelada'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }
                          >
                            {APPOINTMENT_STATUS_LABELS[appt.status] || appt.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
