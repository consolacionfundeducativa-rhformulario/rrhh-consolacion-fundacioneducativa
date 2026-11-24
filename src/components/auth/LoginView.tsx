import React from 'react';
import {
  ShieldCheck,
  Lock,
  Sparkles,
  Users,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  School,
  FileCheck2,
  KeyRound
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getFundacionSettings } from '../../utils/fundacionStorage';
import { DEFAULT_SYSTEM_LOGO_URL } from '../ConsolacionLogo';

export const LoginView: React.FC = () => {
  const {
    user,
    loading,
    isAdmin,
    loginGoogle,
    selectPredefinedAdmin,
    logout,
    authError,
    clearAuthError,
    pendingInvite,
    acceptPendingInvite,
    dismissPendingInvite,
  } = useAuth();

  const fundacion = getFundacionSettings();

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col justify-between selection:bg-amber-300 selection:text-slate-950 relative overflow-hidden">
      {/* Background Architectural campus image subtle overlay */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <img
          src="/assets/images/banner_academic_architecture_1790836038929.jpg"
          alt="Campus Consolación"
          className="w-full h-full object-cover object-center opacity-15 mix-blend-luminosity scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/95 to-slate-950" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 px-6 py-5 flex items-center justify-between border-b border-white/10 max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white p-1.5 flex items-center justify-center border border-white/30 shadow-lg shrink-0 overflow-hidden">
            <img
              src={fundacion.logoUrl || DEFAULT_SYSTEM_LOGO_URL}
              alt="Logo Fundación Consolación"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center gap-2">
              Colegios Consolación
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            </h1>
            <p className="text-xs text-white/70 font-medium">Fundación Educativa · Portal Claustro</p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-white/90 backdrop-blur-md">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Acceso Seguro Workspace</span>
        </div>
      </header>

      {/* Main Center Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
        <div className="max-w-md w-full bg-slate-800/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/15 shadow-2xl space-y-6">
          
          {/* Header Inside Card */}
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-200 text-slate-950 flex items-center justify-center mx-auto shadow-lg shadow-amber-400/20 font-sans font-black text-2xl">
              CC
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight pt-2">
              Claustro Talento
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Sistema de Selección y Gestión del Cuerpo Docente de los 17 colegios y la Sede de la Fundación.
            </p>
          </div>

          {/* Error Banner */}
          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">Error de autenticación</p>
                <p className="text-[11px] opacity-90 mt-0.5">{authError}</p>
              </div>
              <button
                onClick={clearAuthError}
                className="text-rose-300 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Verified Invitation Banner */}
          {pendingInvite && pendingInvite.status === 'valid' && pendingInvite.user && !user && (
            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-100 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-xs text-white">
                      Invitación verificada para {pendingInvite.user.nombre}
                    </p>
                    <p className="text-[11px] text-emerald-200/90 mt-0.5">
                      Rol: <strong>{pendingInvite.user.rol}</strong> · {pendingInvite.user.centrosAsignados}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissPendingInvite}
                  className="text-emerald-300 hover:text-white text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <button
                type="button"
                onClick={() => void acceptPendingInvite()}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>Activar acceso ({pendingInvite.email})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {pendingInvite && pendingInvite.status === 'invalid' && !user && (
            <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>El enlace de invitación ha caducado o el usuario está desactivado.</span>
              </div>
              <button
                type="button"
                onClick={dismissPendingInvite}
                className="text-amber-300 hover:text-white text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Conditional view: Unauthorized Account vs Sign-In Options */}
          {user && !isAdmin ? (
            /* User signed in with Google but not in the approved admin list */
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-3 text-center">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-sm text-white">Cuenta no autorizada para administración</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Has iniciado sesión con <strong className="text-amber-300 font-mono">{user.email}</strong>, pero esta cuenta no dispone de permisos de administrador en Colegios Consolación.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Cerrar sesión / Cambiar de cuenta
                </button>
              </div>
            </div>
          ) : (
            /* Regular Sign-In Options */
            <div className="space-y-4">
              {/* Primary Google Login Button */}
              <button
                type="button"
                onClick={() => void loginGoogle()}
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-black text-sm flex items-center justify-center gap-3 transition-all shadow-xl hover:shadow-2xl cursor-pointer active:scale-98 disabled:opacity-50"
              >
                {/* Official Google 'G' icon */}
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{loading ? 'Conectando con Google...' : 'Continuar con Google Workspace'}</span>
              </button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-white/10" />
                <span className="flex-shrink mx-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Cuentas Administradoras
                </span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              {/* Direct Access for the 3 authorized admin users */}
              <div className="space-y-2">
                <p className="text-[11px] text-slate-400 font-medium text-center">
                  Acceso rápido directo para los administradores designados:
                </p>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => selectPredefinedAdmin('rhformulario@colegiosconsolacion.com')}
                    className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <p className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                          Sede Central · RRHH Formulario
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        rhformulario@colegiosconsolacion.com
                      </p>
                    </div>
                    <span className="text-[10px] font-black uppercase text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded border border-amber-400/30">
                      Tu usuario
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectPredefinedAdmin('mjosecondomina@colegiosconsolacion.com')}
                    className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <p className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                          María José Condomina
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        mjosecondomina@colegiosconsolacion.com
                      </p>
                    </div>
                    <span className="text-[10px] font-black uppercase text-white/70 bg-white/10 px-2 py-0.5 rounded">
                      Admin General
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectPredefinedAdmin('recursoshumanos@colegiosconsolacion.com')}
                    className="w-full text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-400" />
                        <p className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
                          Recursos Humanos
                        </p>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        recursoshumanos@colegiosconsolacion.com
                      </p>
                    </div>
                    <span className="text-[10px] font-black uppercase text-white/70 bg-white/10 px-2 py-0.5 rounded">
                      RRHH Central
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Security Features */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Cifrado TLS 1.3 / SSL</span>
            </span>
            <span>RGPD & LOPD 3/2018</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 px-6 text-center text-xs text-slate-400 border-t border-white/10">
        <p>© 2026 Fundación Educativa Colegios Consolación · Todos los derechos reservados.</p>
      </footer>
    </div>
  );
};
