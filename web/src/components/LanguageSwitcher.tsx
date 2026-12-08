'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Globe, Loader2 } from 'lucide-react';

declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
  }
}

const SESSION_LANG_KEY = 'stepflow_session_lang';
const RELOAD_ONCE_KEY = 'stepflow_lang_reload_once';

// Membersihkan seluruh variasi cookie googtrans di semua cakupan domain dan path
const clearAllGoogleCookies = () => {
  if (typeof window === 'undefined') return;
  const domain = window.location.hostname;
  document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  if (domain && domain !== 'localhost' && domain !== '127.0.0.1') {
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${domain};`;
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${domain};`;
  }
};

// Memasang satu cookie googtrans sesuai bahasa target (EN: /id/en, ID: /en/id)
// Dengan pola ini, konten tutorial berbahasa Inggris maupun Indonesia akan diterjemahkan dua arah.
const setGoogleTranslateCookie = (targetLang: 'id' | 'en') => {
  if (typeof window === 'undefined') return;
  clearAllGoogleCookies();
  const cookiePair = targetLang === 'id' ? '/en/id' : '/id/en';
  document.cookie = `googtrans=${cookiePair}; path=/; SameSite=Lax`;
};

// Memanipulasi elemen select bawaan Google Translate (.goog-te-combo) secara terprogram
const triggerCombo = (targetLang: 'id' | 'en', forceDispatch = false): boolean => {
  const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
  if (!combo || !combo.options || combo.options.length <= 1) return false;

  let optionExists = false;
  for (let i = 0; i < combo.options.length; i++) {
    if (combo.options[i].value === targetLang) {
      optionExists = true;
      break;
    }
  }

  if (!optionExists) {
    return false;
  }

  if (combo.value !== targetLang || forceDispatch) {
    combo.value = targetLang;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
    combo.dispatchEvent(new Event('input', { bubbles: true }));
  }

  return combo.value === targetLang;
};

// Cek apakah DOM halaman sudah benar-benar diproses oleh Google Translate
const isDomTranslated = (targetLang: 'id' | 'en'): boolean => {
  if (typeof document === 'undefined') return false;
  const hasTranslatedClass =
    document.documentElement.classList.contains('translated-ltr') ||
    document.documentElement.classList.contains('translated-rtl');

  const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
  const comboMatches = !combo || combo.value === targetLang;

  const hasFontInContent =
    document.querySelector('main font, header font, nav font, h1 font, h2 font') !== null ||
    document.querySelector('font[color], font[style]') !== null;

  return (hasTranslatedClass || hasFontInContent) && comboMatches;
};

// Menghapus kelas kabut putih dari html maupun body
const removeTranslatingOverlay = () => {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('page-translating');
    document.body.classList.remove('page-translating');
  }
};

// Memasang kelas kabut putih
const addTranslatingOverlay = () => {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.add('page-translating');
    document.body.classList.add('page-translating');
  }
};

export const LanguageSwitcher: React.FC = () => {
  const [currentLang, setCurrentLang] = useState<'id' | 'en'>('en');
  const [isTranslating, setIsTranslating] = useState(false);
  const lockRef = useRef(false);
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const registerInterval = (id: ReturnType<typeof setInterval>) => {
    intervalsRef.current.push(id);
    return id;
  };

  const registerTimeout = (id: ReturnType<typeof setTimeout>) => {
    timeoutsRef.current.push(id);
    return id;
  };

  const clearAllTimers = () => {
    intervalsRef.current.forEach((id) => clearInterval(id));
    intervalsRef.current = [];
    timeoutsRef.current.forEach((id) => clearTimeout(id));
    timeoutsRef.current = [];
  };

  // Inisialisasi widget Google Translate dengan pageLanguage berlawanan dari targetLang:
  // - Mode EN -> pageLanguage: 'id' (menerjemahkan UI & panduan ID -> EN, teks EN tetap EN)
  // - Mode ID -> pageLanguage: 'en' (menerjemahkan panduan/teks EN -> ID, teks ID tetap ID)
  const initWidgetIfNeeded = (targetLang: 'id' | 'en'): boolean => {
    if (typeof window === 'undefined' || !window.google?.translate?.TranslateElement) {
      return false;
    }

    const container = document.getElementById('google_translate_element');
    if (!container) return false;

    if (!container.querySelector('.goog-te-combo')) {
      container.innerHTML = '';
      new window.google.translate.TranslateElement(
        {
          pageLanguage: targetLang === 'id' ? 'en' : 'id',
          includedLanguages: 'en,id',
          autoDisplay: false
        },
        'google_translate_element'
      );
    }
    return true;
  };

  // Menunggu hingga Google Translate selesai menerjemahkan DOM
  const waitForTranslationState = (
    targetLang: 'id' | 'en',
    onComplete: (success: boolean) => void,
    maxWaitMs = 8000
  ) => {
    const startTime = Date.now();

    if (isDomTranslated(targetLang)) {
      onComplete(true);
      return;
    }

    const checkInterval = registerInterval(
      setInterval(() => {
        if (isDomTranslated(targetLang)) {
          clearInterval(checkInterval);
          onComplete(true);
        } else if (Date.now() - startTime >= maxWaitMs) {
          clearInterval(checkInterval);
          onComplete(false);
        }
      }, 80)
    );
  };

  useEffect(() => {
    let isMounted = true;

    const finishLoadingUi = () => {
      if (!isMounted) return;
      removeTranslatingOverlay();
      setIsTranslating(false);
      lockRef.current = false;
    };

    // Default ke EN pada kunjungan pertama, atau gunakan pilihan sesi (EN / ID)
    const sessionLang = typeof window !== 'undefined' ? sessionStorage.getItem(SESSION_LANG_KEY) : null;
    const activeLang: 'id' | 'en' = sessionLang === 'id' ? 'id' : 'en';

    setCurrentLang(activeLang);
    sessionStorage.setItem(SESSION_LANG_KEY, activeLang);
    setGoogleTranslateCookie(activeLang);
    addTranslatingOverlay();
    setIsTranslating(true);
    lockRef.current = true;

    const ensureScriptLoaded = (onScriptError?: () => void) => {
      window.googleTranslateElementInit = () => {
        if (!isMounted) return;
        initWidgetIfNeeded(activeLang);
      };

      const existingScript = document.getElementById('google-translate-script') as HTMLScriptElement | null;
      if (!existingScript) {
        const script = document.createElement('script');
        script.id = 'google-translate-script';
        script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        script.async = true;
        script.onerror = () => {
          onScriptError?.();
        };
        document.body.appendChild(script);
      } else {
        if (onScriptError) {
          existingScript.addEventListener('error', onScriptError, { once: true });
        }
        initWidgetIfNeeded(activeLang);
      }
    };

    const handleBlockedScript = () => {
      finishLoadingUi();
    };

    ensureScriptLoaded(handleBlockedScript);

    // Pantau sampai widget siap & bahasa target terpicu
    let comboTriggered = false;
    const startMs = Date.now();

    const triggerInterval = registerInterval(
      setInterval(() => {
        if (!isMounted) {
          clearInterval(triggerInterval);
          return;
        }

        initWidgetIfNeeded(activeLang);

        if (!comboTriggered) {
          const alreadyTranslated = isDomTranslated(activeLang);
          const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
          const needsTrigger = !alreadyTranslated || (combo && combo.value !== activeLang);

          if (needsTrigger) {
            const ok = triggerCombo(activeLang, !alreadyTranslated);
            if (ok) {
              comboTriggered = true;
              clearInterval(triggerInterval);
            }
          } else if (combo) {
            comboTriggered = true;
            clearInterval(triggerInterval);
          }
        }

        if (Date.now() - startMs >= 8000) {
          clearInterval(triggerInterval);
        }
      }, 80)
    );

    // Tahan kabut putih hingga terjemahan selesai di DOM
    waitForTranslationState(
      activeLang,
      (success) => {
        if (!isMounted) return;

        if (success) {
          sessionStorage.removeItem(RELOAD_ONCE_KEY);
          registerTimeout(setTimeout(finishLoadingUi, 180));
          return;
        }

        // Timeout 8 detik belum terdeteksi -> coba paksa trigger sekali lagi
        initWidgetIfNeeded(activeLang);
        triggerCombo(activeLang, true);

        registerTimeout(
          setTimeout(() => {
            if (!isMounted) return;
            if (isDomTranslated(activeLang)) {
              sessionStorage.removeItem(RELOAD_ONCE_KEY);
              finishLoadingUi();
              return;
            }

            // Fallback reload 1x agar Google membaca cookie googtrans sejak awal
            if (!sessionStorage.getItem(RELOAD_ONCE_KEY)) {
              sessionStorage.setItem(RELOAD_ONCE_KEY, '1');
              setGoogleTranslateCookie(activeLang);
              window.location.reload();
              return;
            }

            // Jika offline / diblokir, buka kabut agar web tetap dapat digunakan
            finishLoadingUi();
          }, 600)
        );
      },
      8000
    );

    return () => {
      isMounted = false;
      clearAllTimers();
    };
  }, []);

  const changeLanguage = (lang: 'id' | 'en') => {
    if (lockRef.current || isTranslating) return;
    if (lang === currentLang) return;

    clearAllTimers();
    lockRef.current = true;
    setIsTranslating(true);
    addTranslatingOverlay();

    setCurrentLang(lang);
    sessionStorage.setItem(SESSION_LANG_KEY, lang);
    sessionStorage.removeItem(RELOAD_ONCE_KEY);
    setGoogleTranslateCookie(lang);

    // Reload bersih di bawah kabut putih agar Google Translate menginisialisasi
    // pageLanguage berlawanan ('id' untuk mode EN, 'en' untuk mode ID) secara penuh.
    window.location.reload();
  };

  return (
    <div className="flex items-center notranslate select-none">
      {/* Wadah Google Translate: Tersembunyi rapi dan aman */}
      <div
        id="google_translate_element"
        style={{
          position: 'fixed',
          top: -9999,
          left: -9999,
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: 'none',
          overflow: 'hidden'
        }}
      />

      {/* Tombol Sakelar Segmented [ 🌐 EN | ID ] */}
      <div
        className={`flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold shadow-2xs gap-0.5 transition-opacity duration-200 ${isTranslating ? 'opacity-70 pointer-events-none' : 'opacity-100'
          }`}
      >
        <Globe
          size={13}
          className={`hidden sm:inline-block ml-1 mr-0.5 shrink-0 transition-all duration-300 ${isTranslating ? 'text-[#FF5C35] animate-pulse' : 'text-slate-400'
            }`}
        />

        {/* Tombol EN (Default) */}
        <button
          type="button"
          disabled={isTranslating}
          onClick={() => changeLanguage('en')}
          className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all duration-200 flex items-center gap-1 ${currentLang === 'en'
              ? 'bg-[#FF5C35] text-white shadow-xs scale-[1.03]'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          title="Translate to English"
        >
          {isTranslating && currentLang === 'en' && (
            <Loader2 size={11} className="animate-spin text-white" />
          )}
          <span>EN</span>
        </button>

        {/* Tombol ID */}
        <button
          type="button"
          disabled={isTranslating}
          onClick={() => changeLanguage('id')}
          className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-all duration-200 flex items-center gap-1 ${currentLang === 'id'
              ? 'bg-[#FF5C35] text-white shadow-xs scale-[1.03]'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          title="Terjemahkan ke Bahasa Indonesia"
        >
          {isTranslating && currentLang === 'id' && (
            <Loader2 size={11} className="animate-spin text-white" />
          )}
          <span>ID</span>
        </button>
      </div>
    </div>
  );
};
