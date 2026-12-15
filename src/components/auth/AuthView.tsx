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
  ChevronRight,
  BadgeCheck,
} from 'lucide-react';
import {
  AuthUser,
  setActiveAuthUser,
  getRegisteredAccount,
  saveRegisteredAccount,
} from '../../services/storageService';

interface AuthViewProps {
  onAuthSuccess: (user: AuthUser, isNewUser?: boolean) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthSuccess }) => {
  // Mode: Sign In vs Sign Up
  const [isSignUp, setIsSignUp] = useState(false);

  // Form states - clean defaults
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // When switching between Sign In and Sign Up, reset error
  const handleToggleMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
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
    setTimeout(() => {
      setLoading(false);

      let resolvedName = name.trim();
      let resolvedRollNo = rollNo.trim() || undefined;

      if (isSignUp) {
        // Save to registered accounts dictionary
        saveRegisteredAccount({
          email: cleanEmail,
          name: resolvedName,
          rollNo: resolvedRollNo,
        });
      } else {
        // Signing in: Look up registered account by email first
        const existing = getRegisteredAccount(cleanEmail);
        if (existing && existing.name) {
          resolvedName = existing.name;
          resolvedRollNo = existing.rollNo || resolvedRollNo;
        } else if (!resolvedName) {
          // If no name entered and no registered record, derive from email name prefix
          const handle = cleanEmail.split('@')[0];
          resolvedName = handle.charAt(0).toUpperCase() + handle.slice(1);
        }
      }

      const user: AuthUser = {
        uid: 'std_' + Math.random().toString(36).substring(2, 9),
        email: cleanEmail,
        displayName: resolvedName,
        role: 'student',
        studentRollNo: resolvedRollNo,
        isDemo: false,
      };

      setActiveAuthUser(user);
      onAuthSuccess(user, isSignUp);
    }, 300);
  };

  // Demo Sign-in for Student (Rahul Sharma Demo)
  const handleDemoStudentSignIn = () => {
    const studentUser: AuthUser = {
      uid: 'usr_student_rahul',
      email: 'rahul.demo@campus.edu',
      displayName: 'Rahul Sharma',
      role: 'student',
      studentRollNo: 'B22CS042',
      isDemo: true,
    };
    setActiveAuthUser(studentUser);
    onAuthSuccess(studentUser, false);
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
                  <p className="text-xs font-semibold text-slate-400">Campus Nutrition & Mess Intelligence</p>
                </div>
              </div>

              {/* Status Badge */}
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[11px] font-bold text-emerald-700 border border-emerald-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                System Online
              </span>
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
                    ? 'Enter your name and campus details to personalize your daily mess & nutrition plan.'
                    : 'Log in to view your personalized daily nutrition targets and campus mess schedule.'}
                </span>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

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
                      placeholder="e.g. Reezwan / Your Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required={isSignUp}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Roll No / Student ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. M25MSA055 / B22CS042"
                      value={rollNo}
                      onChange={(e) => setRollNo(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Campus Student Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    placeholder="e.g. m25msa055@iitj.ac.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Password
                  </label>
                  {!isSignUp && (
                    <span className="text-[11px] font-medium text-slate-400">
                      Minimum 6 characters
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full font-bold py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/25"
              >
                {loading ? (
                  <span>Authenticating...</span>
                ) : isSignUp ? (
                  <>
                    <span>Create Student Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>Log In as Student</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Options Divider */}
            <div className="relative my-5 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <span className="relative bg-white px-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                Quick Demo Access
              </span>
            </div>

            {/* One-Click Student Demo Login */}
            <div>
              <button
                type="button"
                onClick={handleDemoStudentSignIn}
                className="w-full p-3.5 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100/70 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600/10 flex items-center justify-center text-emerald-700">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                      Demo Student Account
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Rahul Sharma (Demo Preset • B22CS042)
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  Instant Demo <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            </div>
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
              Accurate portion controls from daily mess menus, smart canteen store add-ons, and hourly water hydration analytics grounded in ICMR-NIN science.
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
