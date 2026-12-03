import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { ShieldCheck, Stethoscope } from 'lucide-react';

export function SignInView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o login com o Google.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="flex flex-col justify-between p-8 sm:p-12">
            <div>
              <div className="flex items-center">
                {!logoError ? (
                  <img
                    src="/assets/aistudio/Screenshot_20261203_185722_Instagram_aa454d5c.jpg"
                    alt="Logo Pet Nutri-Clinica Veterinária"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoError(true)}
                    className="h-24 w-auto object-contain mix-blend-multiply"
                  />
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-pine-900 text-white">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <span className="font-display text-xl font-bold tracking-tight text-pine-900">
                      Pet Nutriaves
                    </span>
                  </div>
                )}
              </div>

              <h1
                className="mt-8 font-display text-3xl font-bold tracking-tight text-pine-900 sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Gestão clínica veterinária completa em um só lugar.
              </h1>

              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Centralize o cadastro de pets e tutores, histórico de vacinação,
                alertas automáticos de consultas, controle financeiro de
                procedimentos e estoque de medicamentos com persistência em banco
                de dados SQL.
              </p>

              <dl className="mt-8 grid grid-cols-1 gap-4 border-t border-olive-200 pt-6 text-sm text-slate-700 sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-pine-900">
                    Prontuário & Vacinas
                  </dt>
                  <dd className="mt-0.5 text-slate-500">
                    Carteira vacinal, doses e lembretes de reforço.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-pine-900">
                    Alertas Automáticos
                  </dt>
                  <dd className="mt-0.5 text-slate-500">
                    Notificações push e disparo por e-mail para tutores.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-pine-900">
                    Financeiro & Estoque
                  </dt>
                  <dd className="mt-0.5 text-slate-500">
                    Baixa automática de insumos e faturamento por atendimento.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-pine-900">
                    Relatórios Mensais
                  </dt>
                  <dd className="mt-0.5 text-slate-500">
                    Consolidado de atendimentos, espécies e receita líquida.
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-10">
              {error && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-lg bg-pine-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine-900 whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-olive-200" />
                {loading ? 'Conectando...' : 'Entrar com Google'}
              </button>

              <p className="mt-3 text-center text-xs text-slate-500">
                Acesso seguro autenticado para a equipe da clínica Pet Nutriaves.
              </p>
            </div>
          </div>

          <div className="relative min-h-[300px] lg:min-h-full bg-olive-50">
            {!imgError ? (
              <img
                src="/src/assets/images/clinic_vet_care_1796333515110.jpg"
                alt="Veterinária examinando um cão Golden Retriever e um papagaio em consultório iluminado"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-pine-900 p-8 text-center text-white">
                <Stethoscope className="h-12 w-12 text-olive-200" />
                <p className="mt-4 font-display text-lg font-semibold">
                  Pet Nutriaves
                </p>
                <p className="mt-1 text-sm text-olive-200">
                  Cuidado clínico especializado para cães, gatos e aves.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
