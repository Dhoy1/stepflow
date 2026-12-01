'use client';

import React, { useState, useEffect } from 'react';
import { Lock, KeyRound, X, AlertCircle, User, Loader2, ShieldCheck } from 'lucide-react';
import {
  saveAuthenticatedSession,
  getStoredEditorName,
  type TeamProfile
} from '@/lib/auth';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (team?: TeamProfile) => void;
}

const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

export const PinModal: React.FC<PinModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [pin, setPin] = useState('');
  const [editorName, setEditorName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form saat modal dibuka, atur tampil/sembunyi badge, & muat script reCAPTCHA v3
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('show-recaptcha-badge');
    } else {
      document.body.classList.remove('show-recaptcha-badge');
      return;
    }

    setEditorName(getStoredEditorName() || '');
    setPin('');
    setErrorMsg('');
    setIsSubmitting(false);

    if (RECAPTCHA_SITE_KEY && !document.getElementById('google-recaptcha-v3-script')) {
      const script = document.createElement('script');
      script.id = 'google-recaptcha-v3-script';
      script.src = `https://www.google.com/recaptcha/api.js?render=${RECAPTCHA_SITE_KEY}`;
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }

    return () => {
      document.body.classList.remove('show-recaptcha-badge');
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const executeRecaptcha = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const g = (window as any).grecaptcha;
      if (!g || typeof g.ready !== 'function') {
        reject(new Error('Google reCAPTCHA belum siap. Silakan tunggu sebentar atau refresh halaman.'));
        return;
      }

      g.ready(() => {
        g.execute(RECAPTCHA_SITE_KEY, { action: 'team_login' })
          .then((token: string) => resolve(token))
          .catch((err: any) => reject(err));
      });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      if (!RECAPTCHA_SITE_KEY) {
        throw new Error('NEXT_PUBLIC_RECAPTCHA_SITE_KEY belum disetel di .env.local.');
      }

      const recaptchaToken = await executeRecaptcha();

      const res = await fetch('/api/auth/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin,
          editorName: editorName.trim(),
          recaptchaToken
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'PIN salah atau verifikasi reCAPTCHA gagal.');
        return;
      }

      const effectiveName = editorName.trim() || data.team?.name || 'Editor Tim';
      saveAuthenticatedSession(data.team, effectiveName);
      setPin('');
      onSuccess(data.team);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memverifikasi akses.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-[#FF5C35] flex items-center justify-center shadow-xs">
              <Lock size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-tight">Akses Editor Tim</h3>
              <p className="text-[11px] text-slate-400">Masukkan Nama &amp; PIN untuk membuka kunci.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-slate-600">Nama Anda (Editor):</label>
            <div className="relative">
              <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Contoh: Budi Santoso"
                value={editorName}
                onChange={(e) => setEditorName(e.target.value)}
                disabled={isSubmitting}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-semibold text-slate-600">PIN</label>
            <div className="relative">
              <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                maxLength={10}
                placeholder="Masukkan PIN tim Anda..."
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setErrorMsg('');
                }}
                disabled={isSubmitting}
                autoFocus
                className={`w-full pl-9 pr-3 py-2 bg-slate-50 border rounded-xl text-sm font-semibold tracking-wider text-slate-800 focus:outline-none focus:ring-2 transition-all ${errorMsg
                  ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30'
                  : 'border-slate-200 focus:ring-orange-500'
                  }`}
              />
            </div>

            {errorMsg && (
              <span className="text-[11px] text-rose-500 font-semibold flex items-center gap-1 mt-1">
                <AlertCircle size={12} className="shrink-0" /> {errorMsg}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
            <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
            <span>Dilindungi oleh Google reCAPTCHA v3</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-[#FF5C35] hover:bg-[#E54A24] text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Buka Kunci Akses</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};