import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Leaf,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  GraduationCap,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../../firebase';
import { AuthUser, setActiveAuthUser } from '../../services/storageService';
import { UserProfile } from '../../types/nutrition';

export interface AuthSuccessMeta {
  isNewUser?: boolean;
  bearerToken?: string;
  serverProfile?: Partial<UserProfile> | null;
}

interface AuthViewProps {
  onAuthSuccess: (user: AuthUser, meta?: AuthSuccessMeta) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleToggleMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setError('');
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      const resolvedEmail = fbUser.email?.trim() || '';
      const resolvedName =
        fbUser.displayName?.trim() ||
        (resolvedEmail ? resolvedEmail.split('@')[0] : 'Campus Student');

      const authUser: AuthUser = {
        uid: fbUser.uid,
        email: resolvedEmail,
        displayName: resolvedName,
        role: 'student',
        authProvider: 'google',
      };

      setActiveAuthUser(authUser);
      onAuthSuccess(authUser, { isNewUser: false });
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else {
        setError(err?.message || 'Unable to sign in with Gmail right now. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError('Please enter a valid student email address.');
      return;
    }

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (isSignUp && !name.trim()) {
      setError('Please enter your full name to create your account.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isSignUp ? '/api/auth/register' : '/api/auth/login';
      const payload = isSignUp
        ? {
            email: cleanEmail,
            password,
            displayName: name.trim(),
            studentRollNo: rollNo.trim() || undefined,
          }
        : {
            email: cleanEmail,
            password,
          };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || !data?.success || !data?.user) {
        setError(data?.error || 'Authentication failed. Please check your credentials.');
        return;
      }

      const authUser: AuthUser = {
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        role: 'student',
        studentRollNo: data.user.studentRollNo,
        authProvider: 'password',
      };

      setActiveAuthUser(authUser);
      onAuthSuccess(authUser, {
        isNewUser: isSignUp,
        bearerToken: data.token,
        serverProfile: data.user.profile || null,
      });
    } catch {
      setError('Unable to reach the authentication server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 flex items-center justify-center p-3 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl shadow-emerald-950/10 border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
        {/* Left Side: Student Auth Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
          <div>
            {/* Header with App Logo */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
                  <Leaf className="w-5 h-5 fill-white/90" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                    NutriMind
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  </h1>
                  <p className="text-xs font-semibold text-slate-400">
                    Campus Nutrition & Mess Intelligence
                  </p>
                </div>
              </div>
            </div>

            {/* Student Portal Welcome Banner */}
            <div className="p-3.5 rounded-2xl mb-5 border text-xs flex items-start gap-2.5 bg-emerald-50/70 border-emerald-200/70 text-emerald-900">
              <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">
                  {isSignUp ? 'Create Student Account: ' : 'Student Sign In: '}
                </span>
                <span>
                  {isSignUp
                    ? 'Enter your name and campus details, or sign in instantly with your Gmail account.'
                    : 'Sign in with your Gmail account or registered student email and password.'}
                </span>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            {/* Gmail / Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="w-full py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm shadow-2xs transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
            >
              {googleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Connecting with Gmail...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.17 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5 13.98c-.25-.72-.39-1.49-.39-2.28 0-.79.14-1.56.39-2.28V6.28H1.01A11.97 11.97 0 0 0 0 11.7c0 1.94.46 3.77 1.01 5.42L5 13.98Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.83 1.01 6.28l3.99 3.14c.98-2.96 3.74-4.66 7-4.66Z"
                    />
                  </svg>
                  <span>Continue with Gmail</span>
                </>
              )}
            </button>

            <div className="relative my-5 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <span className="relative bg-white px-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                Or use email & password
              </span>
            </div>

            {/* Credentials Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {isSignUp && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Full Student Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Enter your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required={isSignUp}
                      maxLength={120}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Roll No / Student ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. M25MSA055"
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                      maxLength={40}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Student Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    placeholder="you@campus.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                  <span className="text-[11px] font-medium text-slate-400">
                    Minimum 6 characters
                  </span>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    maxLength={128}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full font-bold py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/25 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : isSignUp ? (
                  <>
                    <span>Create Student Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Toggle Sign Up / Sign In footer */}
          <div className="mt-5 text-center text-xs text-slate-500 font-medium border-t border-slate-100 pt-3">
            {isSignUp ? (
              <p>
                Already have a student account?{' '}
                <button
                  type="button"
                  onClick={() => handleToggleMode(false)}
                  className="font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            ) : (
              <p>
                New student?{' '}
                <button
                  type="button"
                  onClick={() => handleToggleMode(true)}
                  className="font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Create Student account
                </button>
              </p>
            )}
          </div>
        </div>

        {/* Right Side: Student Features Showcase */}
        <div className="hidden lg:flex lg:col-span-5 p-10 flex-col justify-between relative overflow-hidden border-l border-slate-200 bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900 text-white">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-bold text-white border border-white/20 mb-6 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Student Nutrition & Health
            </span>

            <h2 className="text-3xl font-black tracking-tight leading-snug">
              Eat smart on campus. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-200">
                Reach your targets.
              </span>
            </h2>

            <p className="text-xs text-white/80 mt-3 leading-relaxed">
              Accurate portion controls from daily mess menus, smart canteen store add-ons, and
              hourly water hydration analytics grounded in ICMR-NIN science.
            </p>
          </div>

          {/* Feature Highlights Card */}
          <div className="relative z-10 my-6 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 shadow-xl">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white/90 mb-3 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Key Student Features
            </h4>
            <ul className="space-y-2.5 text-xs text-white/90">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Daily Plan with Mess & Canteen portion sliders</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Mealwise nutrition guidance & Gemini Mifflin-St Jeor targets</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Water hydration tracker with 7 & 30-day analytics</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Meal history with cost expenditure breakdown</span>
              </li>
            </ul>
          </div>

          {/* Footer baseline */}
          <div className="relative z-10 flex items-center justify-between text-[11px] text-white/70 border-t border-white/10 pt-4">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Verified Campus Security
            </span>
            <span>Deterministic Portions</span>
          </div>

          {/* Ambient background glows */}
          <div className="absolute -top-12 -right-12 w-64 h-64 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-amber-500/20 rounded-full blur-3xl pointer-events-none"></div>
        </div>
      </div>
    </div>
  );
};
