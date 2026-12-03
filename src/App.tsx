import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Calendar,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PawPrint,
  Plus,
  Stethoscope,
  Syringe,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase.ts';
import { apiRequest } from './lib/api.ts';
import type {
  Appointment,
  ClinicUser,
  FinancialTransaction,
  InventoryItem,
  InventoryMovement,
  NotificationLog,
  Pet,
  Tutor,
  Vaccination,
} from './types/clinic.ts';
import { SignInView } from './components/SignInView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { AppointmentsView } from './components/AppointmentsView.tsx';
import { PetsTutorsView } from './components/PetsTutorsView.tsx';
import { VaccinationsView } from './components/VaccinationsView.tsx';
import { FinancialView } from './components/FinancialView.tsx';
import { InventoryView } from './components/InventoryView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { AlertsView } from './components/AlertsView.tsx';

type TabId =
  | 'dashboard'
  | 'appointments'
  | 'pets'
  | 'vaccinations'
  | 'financial'
  | 'inventory'
  | 'reports'
  | 'alerts';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'appointments', label: 'Agenda & Consultas', icon: Calendar },
  { id: 'pets', label: 'Pets & Tutores', icon: PawPrint },
  { id: 'vaccinations', label: 'Vacinação', icon: Syringe },
  { id: 'financial', label: 'Financeiro', icon: DollarSign },
  { id: 'inventory', label: 'Estoque', icon: Package },
  { id: 'reports', label: 'Relatórios Mensais', icon: BarChart3 },
  { id: 'alerts', label: 'Alertas', icon: Bell },
];

const LOGO_SRC = '/assets/aistudio/Screenshot_20261203_185722_Instagram_aa454d5c.jpg';

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [clinicUser, setClinicUser] = useState<ClinicUser | null>(null);
  const [logoError, setLogoError] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerInfo, setBannerInfo] = useState<string | null>(null);

  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [vaccinations, setVaccinations] = useState<Vaccination[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>([]);

  const [seeding, setSeeding] = useState(false);
  const [processingAlerts, setProcessingAlerts] = useState(false);
  const [externalNewAppt, setExternalNewAppt] = useState(false);
  const [externalCompleteAppt, setExternalCompleteAppt] =
    useState<Appointment | null>(null);

  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const showNotice = useCallback((msg: string) => {
    setBannerInfo(msg);
    setTimeout(() => {
      setBannerInfo((curr) => (curr === msg ? null : curr));
    }, 5000);
  }, []);

  const loadAllData = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingData(true);
    setBannerError(null);
    try {
      const [meRes, tutorsRes, petsRes, apptsRes, vacsRes, invRes, finRes, notifRes] =
        await Promise.all([
          apiRequest<{ user: ClinicUser }>('/api/me'),
          apiRequest<Tutor[]>('/api/tutors'),
          apiRequest<Pet[]>('/api/pets'),
          apiRequest<Appointment[]>('/api/appointments'),
          apiRequest<Vaccination[]>('/api/vaccinations'),
          apiRequest<{ items: InventoryItem[]; movements: InventoryMovement[] }>(
            '/api/inventory'
          ),
          apiRequest<FinancialTransaction[]>('/api/financial'),
          apiRequest<NotificationLog[]>('/api/notifications'),
        ]);

      setClinicUser(meRes.user);
      setTutors(tutorsRes);
      setPets(petsRes);
      setAppointments(apptsRes);
      setVaccinations(vacsRes);
      setInventory(invRes.items);
      setMovements(invRes.movements);
      setTransactions(finRes);
      setNotificationLogs(notifRes);
    } catch (err: unknown) {
      setBannerError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados da clínica.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  const dispatchBrowserPush = useCallback((title: string, body: string) => {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore if environment restricts Notification constructor
      }
    }
  }, []);

  const handleTriggerAlerts = useCallback(
    async (appointmentId?: number) => {
      if (!auth.currentUser) return;
      setProcessingAlerts(true);
      try {
        const res = await apiRequest<{
          processedCount: number;
          smtpConfigured: boolean;
          pushPayloads: Array<{ title: string; body: string }>;
          dueVaccines: Array<{ petName: string; vaccineName: string }>;
        }>('/api/notifications/process', {
          method: 'POST',
          body: JSON.stringify(appointmentId ? { appointmentId } : {}),
        });

        for (const payload of res.pushPayloads) {
          dispatchBrowserPush(payload.title, payload.body);
        }

        if (res.processedCount > 0) {
          showNotice(
            `${res.processedCount} alerta(s) processado(s)${
              res.pushPayloads.length > 0 ? ' com notificação push' : ''
            }.`
          );
        } else if (appointmentId) {
          showNotice('Nenhum novo alerta pendente para esta consulta.');
        } else {
          showNotice(
            'Verificação concluída: nenhuma consulta dentro da janela de alerta pendente.'
          );
        }

        await loadAllData();
      } catch (err: unknown) {
        setBannerError(
          err instanceof Error ? err.message : 'Erro ao processar alertas'
        );
      } finally {
        setProcessingAlerts(false);
      }
    },
    [dispatchBrowserPush, loadAllData, showNotice]
  );

  useEffect(() => {
    if (!firebaseUser) return;
    loadAllData().then(() => {
      apiRequest<{
        processedCount: number;
        pushPayloads: Array<{ title: string; body: string }>;
      }>('/api/notifications/process', {
        method: 'POST',
        body: JSON.stringify({}),
      })
        .then((res) => {
          for (const p of res.pushPayloads) {
            dispatchBrowserPush(p.title, p.body);
          }
          if (res.processedCount > 0) {
            showNotice(`${res.processedCount} alerta(s) automático(s) enviado(s).`);
          }
        })
        .catch(() => {
          // Silent background check
        });
    });
  }, [firebaseUser, loadAllData, dispatchBrowserPush, showNotice]);

  const handleSeedSampleData = async () => {
    setSeeding(true);
    try {
      await apiRequest('/api/seed', { method: 'POST' });
      showNotice('Dados iniciais da clínica Pet Nutriaves carregados com sucesso.');
      await loadAllData();
    } catch (err: unknown) {
      setBannerError(
        err instanceof Error ? err.message : 'Erro ao carregar dados iniciais'
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleRequestPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    if (perm === 'granted') {
      dispatchBrowserPush(
        'Pet Nutriaves',
        'Notificações push ativadas para alertas de consultas e vacinas.'
      );
    }
  };

  const handleTestPush = () => {
    dispatchBrowserPush(
      'Lembrete Pet Nutriaves (Teste)',
      'Consulta de retorno agendada em breve. Notificação push funcionando corretamente.'
    );
    showNotice('Notificação push de teste disparada.');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setClinicUser(null);
    setTutors([]);
    setPets([]);
    setAppointments([]);
    setVaccinations([]);
    setInventory([]);
    setTransactions([]);
    setNotificationLogs([]);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="text-sm font-medium text-pine-900">
          Carregando Pet Nutriaves...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <SignInView />;
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab)!;
  const pendingAlertCount = appointments.filter(
    (a) =>
      (a.status === 'agendada' || a.status === 'confirmada') && !a.reminderSent
  ).length;

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-20 items-center justify-center border-b border-slate-100 px-4">
          {!logoError ? (
            <img
              src={LOGO_SRC}
              alt="Logo Pet Nutri-Clinica Veterinária"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-14 w-auto object-contain mix-blend-multiply"
            />
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-pine-900 text-white shrink-0">
                <Stethoscope className="h-4 w-4" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-pine-900 whitespace-nowrap">
                Pet Nutriaves
              </span>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-olive-50 text-pine-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-pine-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-olive-600' : 'text-slate-400'
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === 'alerts' && pendingAlertCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-olive-700 tabular-nums">
                    {pendingAlertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-pine-900">
                {clinicUser?.name || firebaseUser.displayName || 'Veterinário'}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {firebaseUser.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sair"
              aria-label="Sair da conta"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-pine-900 shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] leading-snug text-slate-500">
            Desenvolvido por Janderson Borges Bezerra Branco
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-pine-900/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="flex w-64 flex-col bg-white h-full border-r border-slate-200">
            <div className="flex h-20 items-center justify-between border-b border-slate-100 px-4">
              {!logoError ? (
                <img
                  src={LOGO_SRC}
                  alt="Logo Pet Nutri-Clinica Veterinária"
                  referrerPolicy="no-referrer"
                  className="h-12 w-auto object-contain mix-blend-multiply"
                />
              ) : (
                <span className="font-display text-lg font-bold text-pine-900">
                  Pet Nutriaves
                </span>
              )}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-olive-50 text-pine-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-olive-600' : 'text-slate-400'
                      }`}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-100 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="truncate text-xs text-slate-600">
                  {firebaseUser.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
              <p className="border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-500">
                Desenvolvido por Janderson Borges Bezerra Branco
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="hidden sm:inline text-olive-700 font-medium">
                Pet Nutriaves
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display text-base font-semibold text-pine-900 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              aria-label="Alertas automáticos"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-pine-900 hover:bg-olive-50 whitespace-nowrap"
            >
              <Bell className="h-4 w-4 text-olive-600" />
              <span className="hidden sm:inline">Alertas</span>
              {pendingAlertCount > 0 && (
                <span className="font-mono font-semibold text-olive-700 tabular-nums">
                  ({pendingAlertCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('appointments');
                setExternalNewAppt(true);
              }}
              disabled={pets.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-olive-200" />
              Nova Consulta
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {bannerError && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs font-semibold text-red-900 hover:underline"
              >
                Fechar
              </button>
            </div>
          )}

          {bannerInfo && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-olive-200 bg-olive-50 px-4 py-3 text-sm text-pine-900">
              <span>{bannerInfo}</span>
              <button
                type="button"
                onClick={() => setBannerInfo(null)}
                className="text-xs font-semibold text-pine-900 hover:underline"
              >
                Ok
              </button>
            </div>
          )}

          {loadingData && tutors.length === 0 && pets.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  tutors={tutors}
                  pets={pets}
                  appointments={appointments}
                  vaccinations={vaccinations}
                  inventory={inventory}
                  transactions={transactions}
                  onNavigate={(tab) => setActiveTab(tab as TabId)}
                  onSeedSampleData={handleSeedSampleData}
                  seeding={seeding}
                  onOpenNewAppointment={() => {
                    setActiveTab('appointments');
                    setExternalNewAppt(true);
                  }}
                  onOpenCompleteAppointment={(appt) => {
                    setActiveTab('appointments');
                    setExternalCompleteAppt(appt);
                  }}
                  onTriggerAlerts={() => handleTriggerAlerts()}
                  processingAlerts={processingAlerts}
                />
              )}

              {activeTab === 'appointments' && (
                <AppointmentsView
                  appointments={appointments}
                  pets={pets}
                  inventory={inventory}
                  onRefresh={loadAllData}
                  onError={setBannerError}
                  onSendReminder={(id) => handleTriggerAlerts(id)}
                  externalNewOpen={externalNewAppt}
                  onCloseExternalNew={() => setExternalNewAppt(false)}
                  externalCompleteAppt={externalCompleteAppt}
                  onCloseExternalComplete={() => setExternalCompleteAppt(null)}
                />
              )}

              {activeTab === 'pets' && (
                <PetsTutorsView
                  tutors={tutors}
                  pets={pets}
                  vaccinations={vaccinations}
                  appointments={appointments}
                  onRefresh={loadAllData}
                  onError={setBannerError}
                />
              )}

              {activeTab === 'vaccinations' && (
                <VaccinationsView
                  vaccinations={vaccinations}
                  pets={pets}
                  inventory={inventory}
                  onRefresh={loadAllData}
                  onError={setBannerError}
                />
              )}

              {activeTab === 'financial' && (
                <FinancialView
                  transactions={transactions}
                  tutors={tutors}
                  pets={pets}
                  onRefresh={loadAllData}
                  onError={setBannerError}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryView
                  items={inventory}
                  movements={movements}
                  onRefresh={loadAllData}
                  onError={setBannerError}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView onError={setBannerError} />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  logs={notificationLogs}
                  pushPermission={pushPermission}
                  onRequestPushPermission={handleRequestPush}
                  onTestPush={handleTestPush}
                  onTriggerAlerts={() => handleTriggerAlerts()}
                  processingAlerts={processingAlerts}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
