'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  ExternalLink,
  Trash2,
  Calendar,
  Layers,
  ArrowRight,
  Tag,
  Filter,
  Lock,
  Unlock,
  Edit,
  ChevronDown,
  Check,
  Video,
  Plus,
  X,
  Loader2,
  Play,
  BookOpen,
  ListOrdered,
  PlayCircle
} from 'lucide-react';
import { isEditorAuthenticated, logoutEditor, getActiveTeam, getStoredEditorName, type TeamProfile } from '@/lib/auth';
import { extractYoutubeId, getYoutubeEmbedUrl, getYoutubeThumbnailUrl } from '@/lib/video';
import { PinModal } from './PinModal';
import { HeroIllustration } from './HeroIllustration';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import type { Workflow } from '@/types';

interface DashboardViewProps {
  initialWorkflows: Workflow[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({ initialWorkflows }) => {
  const [workflows, setWorkflows] = useState<Workflow[]>(initialWorkflows);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [selectedFormat, setSelectedFormat] = useState<'all' | 'video' | 'steps'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterHydrated, setIsFilterHydrated] = useState(false);
  const [isAuth, setIsAuth] = useState(false);
  const [activeTeam, setActiveTeam] = useState<TeamProfile | null>(null);
  const [editorName, setEditorName] = useState<string>('');
  const [showPinModal, setShowPinModal] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isFormatDropdownOpen, setIsFormatDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const formatDropdownRef = useRef<HTMLDivElement>(null);

  // State modal buat panduan khusus video
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCategory, setVideoCategory] = useState('General SOP');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoFormError, setVideoFormError] = useState('');
  const [isCreatingVideo, setIsCreatingVideo] = useState(false);

  useEffect(() => {
    const authStatus = isEditorAuthenticated();
    setIsAuth(authStatus);
    if (authStatus) {
      setActiveTeam(getActiveTeam());
      setEditorName(getStoredEditorName());
    }
  }, []);

  // Menutup dropdown saat klik di luar area
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (formatDropdownRef.current && !formatDropdownRef.current.contains(event.target as Node)) {
        setIsFormatDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasMainVideo = (w: Workflow) => Boolean(w.videoUrl?.trim());
  const hasAnyStepVideo = (w: Workflow) => Boolean(w.stepVideoCount && w.stepVideoCount > 0);

  // Extract all unique categories
  const categories = ['Semua', ...Array.from(new Set(workflows.map((w) => w.category || 'Umum')))];

  // Menghitung jumlah panduan di tiap kategori
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: workflows.length };
    workflows.forEach((w) => {
      const cat = w.category || 'Umum';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [workflows]);

  const formatCounts = useMemo(() => {
    const videoCount = workflows.filter((w) => hasMainVideo(w)).length;
    return {
      all: workflows.length,
      video: videoCount,
      steps: workflows.length - videoCount
    };
  }, [workflows]);

  // Reset filter tipe jika belum/tidak ada panduan video yang tersedia
  useEffect(() => {
    if (formatCounts.video === 0 && selectedFormat !== 'all') {
      setSelectedFormat('all');
      setIsFormatDropdownOpen(false);
    }
  }, [formatCounts.video, selectedFormat]);

  // Pulihkan filter aktif dari URL query params saat mount (agar bertahan saat reload ganti bahasa)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlCategory = params.get('category');
      const urlType = params.get('type');
      const urlQuery = params.get('q');

      if (urlCategory && categories.includes(urlCategory)) {
        setSelectedCategory(urlCategory);
      }
      if ((urlType === 'video' || urlType === 'steps') && formatCounts.video > 0) {
        setSelectedFormat(urlType);
      }
      if (urlQuery) {
        setSearchQuery(urlQuery);
      }
    } catch { }
    setIsFilterHydrated(true);
  }, []);

  // Sinkronkan filter aktif ke URL query params tanpa menambah entry history
  useEffect(() => {
    if (!isFilterHydrated) return;
    try {
      const url = new URL(window.location.href);
      if (selectedCategory && selectedCategory !== 'Semua') {
        url.searchParams.set('category', selectedCategory);
      } else {
        url.searchParams.delete('category');
      }
      if (selectedFormat && selectedFormat !== 'all') {
        url.searchParams.set('type', selectedFormat);
      } else {
        url.searchParams.delete('type');
      }
      if (searchQuery.trim()) {
        url.searchParams.set('q', searchQuery);
      } else {
        url.searchParams.delete('q');
      }
      const nextRelativeUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentRelativeUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextRelativeUrl !== currentRelativeUrl) {
        window.history.replaceState(null, '', nextRelativeUrl);
      }
    } catch { }
  }, [isFilterHydrated, selectedCategory, selectedFormat, searchQuery]);

  // Filter workflows
  const filteredWorkflows = workflows.filter((w) => {
    const matchesCategory = selectedCategory === 'Semua' || (w.category || 'Umum') === selectedCategory;
    const isVideo = hasMainVideo(w);
    const matchesFormat =
      selectedFormat === 'all' ||
      (selectedFormat === 'video' && isVideo) ||
      (selectedFormat === 'steps' && !isVideo);
    const matchesSearch =
      w.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (w.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesFormat && matchesSearch;
  });

  const handleDelete = async (id: string, title: string) => {
    if (confirm(`Apakah Anda yakin ingin menghapus panduan "${title}"?`)) {
      try {
        const res = await fetch(`/api/workflows/${id}`, { method: 'DELETE' });
        if (res.ok) {
          setWorkflows((prev) => prev.filter((w) => w.id !== id));
        } else {
          alert('Gagal menghapus panduan.');
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleCreateVideoGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    setVideoFormError('');

    if (!videoTitle.trim()) {
      setVideoFormError('Judul panduan wajib diisi.');
      return;
    }
    if (!extractYoutubeId(videoUrlInput)) {
      setVideoFormError('Link YouTube tidak valid. Contoh: https://www.youtube.com/watch?v=... atau https://youtu.be/...');
      return;
    }

    setIsCreatingVideo(true);
    const now = Date.now();
    const newId = 'wf_' + now.toString(36) + '_' + Math.random().toString(36).substring(2, 7);
    const authorName = editorName?.trim() || activeTeam?.name || 'Tim Perusahaan';

    const newWorkflow: Workflow = {
      id: newId,
      title: videoTitle.trim(),
      description: videoDesc.trim(),
      category: videoCategory.trim() || 'General SOP',
      targetUrl: '',
      videoUrl: videoUrlInput.trim(),
      author: authorName,
      lastEditedBy: authorName,
      createdAt: now,
      updatedAt: now,
      steps: []
    };

    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newWorkflow)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal menyimpan panduan video ke server.');
      }

      setWorkflows((prev) => [newWorkflow, ...prev]);
      setShowVideoModal(false);
      setVideoTitle('');
      setVideoCategory('General SOP');
      setVideoDesc('');
      setVideoUrlInput('');
      setVideoFormError('');
    } catch (err: any) {
      setVideoFormError(err?.message || 'Terjadi kesalahan saat menyimpan panduan video.');
    } finally {
      setIsCreatingVideo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCF9F6] text-slate-800 font-sans flex flex-col relative overflow-x-hidden">
      {/* Subtle Bottom-Right Decorative Wave */}
      <svg
        viewBox="0 0 420 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none fixed bottom-0 right-0 w-[340px] sm:w-[460px] h-auto z-0 opacity-90"
        aria-hidden="true"
      >
        <path
          d="M90 260C140 170 250 150 320 95C365 60 395 25 420 0V260H90Z"
          fill="#FFE8D6"
          fillOpacity="0.65"
        />
        <path
          d="M210 260C250 205 335 190 385 130C402 110 412 92 420 75V260H210Z"
          fill="#FF8142"
          fillOpacity="0.88"
        />
      </svg>

      {/* Navbar */}
      <nav className="bg-[#FFFDFB]/95 backdrop-blur-sm border-b border-orange-100/80 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FF5C35] flex items-center justify-center text-white font-bold text-sm shadow-xs shrink-0">
              S
            </div>
            <h1 className="notranslate text-[15px] font-bold text-slate-900 tracking-tight truncate">
              StepFlow Hub
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* tombol pilihan bahasa */}
            <LanguageSwitcher />

            {/* Team PIN Access (Hanya tampil di Laptop/Desktop, disembunyikan di HP agar navbar clean) */}
            <div className="hidden sm:flex items-center">
              {isAuth ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border ${activeTeam?.badgeColor === 'blue'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : activeTeam?.badgeColor === 'purple'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                  >
                    <Unlock size={13} />
                    <span>{activeTeam ? activeTeam.name : 'Tim Editor Aktif'}</span>
                    {editorName && (
                      <span className="font-normal text-slate-500 ml-0.5">• {editorName}</span>
                    )}
                  </span>
                  <button
                    onClick={() => {
                      logoutEditor();
                      setIsAuth(false);
                      setActiveTeam(null);
                      setEditorName('');
                    }}
                    className="text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg font-medium px-2 py-1.5 transition-colors"
                    title="Kunci Akses Editor"
                  >
                    Kunci
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPinModal(true)}
                  className="flex items-center gap-1.5 text-xs bg-white hover:bg-slate-50 text-slate-700 font-semibold px-3.5 py-1.5 rounded-xl border border-slate-200 transition-colors shadow-2xs"
                >
                  <Lock size={13} className="text-slate-500" />
                  <span>Akses Tim</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Warm Hero Banner */}
      <header className="relative z-10 overflow-hidden bg-gradient-to-r from-[#FFFDFB] via-[#FFF6EE] to-[#FFE9D9] border-b border-orange-100/80 py-7 sm:py-9 px-4 sm:px-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full bg-orange-200/30 blur-3xl"
          aria-hidden="true"
        />

        <div className="max-w-6xl mx-auto relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Left Hero Copy */}
          <div className="w-full lg:flex-1 lg:min-w-0 max-w-xl">
            <p className="text-[11px] font-bold tracking-[0.09em] text-[#FF5C35] uppercase mb-1.5">
              PUSAT PANDUAN INTERNAL
            </p>
            <h2 className="text-2xl sm:text-3xl xl:text-[34px] font-extrabold text-slate-900 tracking-tight leading-[1.18] flex flex-wrap items-baseline gap-x-2">
              <span>Panduan Sistem &amp; Portal</span>
              <span className="notranslate text-[#FF5C35] whitespace-nowrap">
                KANMO GROUP
              </span>
            </h2>
            <p className="mt-2.5 text-xs sm:text-[13px] text-slate-600 font-medium leading-relaxed">
              Tutorial langkah demi langkah dan video panduan untuk membantu Anda menggunakan sistem internal perusahaan.
            </p>
          </div>

          {/* Right Illustration + 2-Stat Floating Card */}
          <div className="flex items-center gap-4 xl:gap-5 w-full lg:w-auto justify-between lg:justify-end shrink-0">
            <HeroIllustration />

            <div className="bg-white/95 backdrop-blur-sm rounded-2xl border border-orange-100/90 shadow-[0_10px_28px_-8px_rgba(124,45,18,0.1)] px-4 sm:px-5 py-3.5 flex items-center justify-around sm:justify-start gap-4 sm:gap-5 w-full sm:w-auto shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-100/80 text-[#FF5C35] flex items-center justify-center shrink-0">
                  <FileText size={17} />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums leading-none">
                    {workflows.length}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 mt-1">
                    Panduan
                  </div>
                </div>
              </div>

              <div className="w-px h-9 bg-slate-200/80" />

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-100/80 text-[#FF5C35] flex items-center justify-center shrink-0">
                  <Layers size={17} />
                </div>
                <div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums leading-none">
                    {Math.max(0, categories.length - 1)}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 mt-1">
                    Kategori
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-7 sm:py-8 flex-1 flex flex-col gap-6 relative z-10">
        {/* Controls: Category & Format Dropdowns + Search */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 relative z-30">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-wrap">
            {/* Category Dropdown (PILIH PANDUAN) */}
            <div className="relative inline-block" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2 rounded-xl text-xs transition-all border shadow-2xs w-full sm:w-auto ${selectedCategory !== 'Semua'
                  ? 'bg-orange-50/90 text-[#FF5C35] border-orange-200 ring-2 ring-orange-500/10'
                  : 'bg-white text-slate-700 hover:border-slate-300 border-slate-200/90'
                  }`}
                title="Pilih Kategori Panduan"
              >
                <div className="flex items-center gap-2 truncate">
                  <Layers
                    size={14}
                    className={`shrink-0 ${selectedCategory !== 'Semua' ? 'text-[#FF5C35]' : 'text-slate-500'}`}
                  />
                  <span className="text-xs font-medium text-slate-500 shrink-0">
                    Pilih Panduan:
                  </span>
                  <span className="truncate max-w-[170px] sm:max-w-[240px] font-bold text-slate-900">
                    {`${selectedCategory} (${categoryCounts[selectedCategory] || 0})`}
                  </span>
                </div>

                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform duration-200 shrink-0 ml-1 ${isDropdownOpen ? 'rotate-180 text-slate-600' : ''
                    }`}
                />
              </button>

              {/* Dropdown Floating Menu */}
              {isDropdownOpen && (
                <div className="absolute left-0 mt-2 w-full sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 max-h-72 overflow-y-auto">
                  <div className="px-3.5 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 flex items-center justify-between">
                    <span>Daftar Kategori Panduan</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      {`${categories.length - 1} Kategori`}
                    </span>
                  </div>

                  <div className="py-1">
                    {categories.map((cat) => {
                      const isSelected = selectedCategory === cat;
                      const count = categoryCounts[cat] || 0;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(cat);
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors ${isSelected
                            ? 'bg-orange-50/90 text-[#FF5C35] font-bold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                            }`}
                        >
                          <div className="flex items-center gap-2 truncate pr-2">
                            <div
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-[#FF5C35]' : 'bg-slate-300'
                                }`}
                            />
                            <span className="truncate">{cat}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${isSelected
                                ? 'bg-orange-100 text-[#FF5C35]'
                                : 'bg-slate-100 text-slate-500'
                                }`}
                            >
                              {count}
                            </span>
                            {isSelected && <Check size={13} className="text-[#FF5C35] shrink-0" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Format / Video Filter Dropdown (Tampil hanya jika sudah ada panduan video) */}
            {formatCounts.video > 0 && (
              <div className="relative inline-block" ref={formatDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsFormatDropdownOpen((prev) => !prev)}
                  className={`flex items-center justify-between sm:justify-start gap-2 px-3.5 py-2 rounded-xl text-xs transition-all border shadow-2xs w-full sm:w-auto ${selectedFormat === 'video'
                    ? 'bg-rose-50/90 text-rose-700 border-rose-200 ring-2 ring-rose-500/10'
                    : selectedFormat === 'steps'
                      ? 'bg-blue-50/90 text-blue-700 border-blue-200 ring-2 ring-blue-500/10'
                      : 'bg-white text-slate-700 hover:border-slate-300 border-slate-200/90'
                    }`}
                  title="Filter Berdasarkan Tipe Panduan (Video atau Langkah)"
                >
                  <div className="flex items-center gap-2 truncate">
                    {selectedFormat === 'video' ? (
                      <Video size={14} className="shrink-0 text-rose-600" />
                    ) : selectedFormat === 'steps' ? (
                      <BookOpen size={14} className="shrink-0 text-blue-600" />
                    ) : (
                      <Filter size={14} className="shrink-0 text-slate-500" />
                    )}
                    <span className="text-xs font-medium text-slate-500 shrink-0">
                      Tipe Panduan:
                    </span>
                    <span className="font-bold text-slate-900">
                      {`${selectedFormat === 'all'
                        ? 'Semua Tipe'
                        : selectedFormat === 'video'
                          ? 'Video Tutorial'
                          : 'Panduan Langkah'
                        } (${formatCounts[selectedFormat]})`}
                    </span>
                  </div>

                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform duration-200 shrink-0 ml-1 ${isFormatDropdownOpen ? 'rotate-180 text-slate-600' : ''
                      }`}
                  />
                </button>

                {isFormatDropdownOpen && (
                  <div className="absolute left-0 mt-2 w-full sm:w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-3.5 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                      Filter Format Panduan
                    </div>
                    <div className="py-1">
                      {(
                        [
                          { key: 'all', label: 'Semua Tipe', count: formatCounts.all, icon: Layers, activeClass: 'bg-orange-50/90 text-[#FF5C35]' },
                          { key: 'video', label: 'Video Tutorial', count: formatCounts.video, icon: Video, activeClass: 'bg-rose-50/90 text-rose-700' },
                          { key: 'steps', label: 'Panduan Langkah', count: formatCounts.steps, icon: BookOpen, activeClass: 'bg-blue-50/90 text-blue-700' }
                        ] as const
                      ).map((opt) => {
                        const isSelected = selectedFormat === opt.key;
                        const IconComp = opt.icon;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setSelectedFormat(opt.key);
                              setIsFormatDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors ${isSelected ? `${opt.activeClass} font-bold` : 'text-slate-700 hover:bg-slate-50 font-medium'
                              }`}
                          >
                            <div className="flex items-center gap-2">
                              <IconComp size={13} className="shrink-0" />
                              <span>{opt.label}</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">
                                {opt.count}
                              </span>
                              {isSelected && <Check size={13} className="shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search Box & Create Video Guide (Team Only) */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="relative w-full sm:flex-1 lg:w-72 lg:flex-none">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari judul panduan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-colors"
              />
            </div>

            {isAuth && (
              <button
                type="button"
                onClick={() => {
                  setVideoFormError('');
                  setShowVideoModal(true);
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[#FF5C35] hover:bg-[#E54A24] text-white text-xs font-semibold rounded-xl transition-colors shrink-0"
              >
                <Plus size={14} />
                <Video size={14} />
                <span>Buat Panduan Video</span>
              </button>
            )}
          </div>
        </div>

        {/* Workflow Cards Grid */}
        {filteredWorkflows.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center">
              <FileText size={22} />
            </div>
            <h4 className="text-sm font-semibold text-slate-900">
              {searchQuery || selectedCategory !== 'Semua' || selectedFormat !== 'all'
                ? 'Tidak Ada Panduan yang Sesuai'
                : 'Belum Ada Panduan yang Dibagikan'}
            </h4>
            <p className="text-xs text-slate-500 max-w-md leading-relaxed">
              {searchQuery || selectedCategory !== 'Semua' || selectedFormat !== 'all'
                ? 'Coba ganti kata kunci pencarian, tipe panduan, atau pilih kategori lain.'
                : 'Gunakan ekstensi browser StepFlow untuk merekam alur website, lalu klik "Bagikan Link Online" untuk mempublikasikannya ke sini.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {filteredWorkflows.map((wf) => {
              const videoThumb = getYoutubeThumbnailUrl(wf.videoUrl);
              const hasAnyVideo = hasMainVideo(wf) || hasAnyStepVideo(wf);
              return (
                <div
                  key={wf.id}
                  className="bg-white rounded-2xl border border-slate-200/75 shadow-[0_6px_22px_-6px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(255,92,53,0.12)] hover:border-orange-200 p-5 flex flex-col justify-between transition-all duration-200 group"
                >
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold text-slate-700 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200/80 flex items-center gap-1.5">
                          <Layers size={11} className="text-[#FF5C35]" /> {wf.category || 'Umum'}
                        </span>
                        {hasAnyVideo && (
                          <span className="text-[11px] font-semibold text-rose-600 bg-rose-50/90 px-2.5 py-1 rounded-full border border-rose-200/80 flex items-center gap-1">
                            <Video size={11} /> {!videoThumb && (wf.stepVideoCount || 0) > 0 ? 'Video + Langkah' : 'Video'}
                          </span>
                        )}
                      </div>
                      {isAuth && (
                        <button
                          onClick={() => handleDelete(wf.id, wf.title)}
                          title="Hapus Panduan Ini"
                          className="p-1.5 text-slate-300 hover:text-rose-500 rounded-lg hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {videoThumb ? (
                      <div className="flex items-start gap-3.5">
                        <a
                          href={`/guide/${wf.id}`}
                          className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200 shadow-2xs"
                          title={`Tonton video: ${wf.title}`}
                        >
                          <img
                            src={videoThumb}
                            alt={wf.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-slate-950/20 group-hover:bg-slate-950/10 transition-colors flex items-center justify-center">
                            <div className="w-8 h-8 rounded-full bg-[#FF5C35]/95 group-hover:bg-[#FF5C35] text-white flex items-center justify-center shadow-md ring-2 ring-white/40 transition-all">
                              <Play size={12} fill="currentColor" className="ml-0.5" />
                            </div>
                          </div>
                        </a>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-bold text-slate-900 group-hover:text-[#FF5C35] transition-colors line-clamp-2 leading-snug">
                            {wf.title}
                          </h4>
                          <p className="text-xs text-slate-500 line-clamp-3 mt-1 leading-relaxed">
                            {wf.description || 'Tidak ada deskripsi'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h4 className="text-[15px] font-bold text-slate-900 group-hover:text-[#FF5C35] transition-colors line-clamp-2 leading-snug">
                          {wf.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-3 mt-1 leading-relaxed">
                          {wf.description || 'Tidak ada deskripsi'}
                        </p>
                      </div>
                    )}

                    {/* Internal Only: Last Edited Log (Hidden from public audience) */}
                    {isAuth && (wf.lastEditedBy || wf.author) && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 font-medium bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100">
                        <span className="text-slate-400">Diedit oleh:</span>
                        <strong className="text-slate-700">{wf.lastEditedBy || wf.author}</strong>
                      </div>
                    )}
                  </div>

                  <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium tabular-nums">
                      {videoThumb && wf.steps?.length === 0 ? (
                        <PlayCircle size={14} className="text-slate-400 shrink-0" />
                      ) : (
                        <ListOrdered size={14} className="text-slate-400 shrink-0" />
                      )}
                      <span>
                        {wf.steps?.length > 0
                          ? `${wf.steps.length} Langkah`
                          : wf.videoUrl
                            ? 'Panduan Video'
                            : '0 Langkah'}
                      </span>
                    </span>
                    <div className="flex items-center gap-3">
                      {isAuth && (
                        <a
                          href={`/guide/${wf.id}/edit`}
                          className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
                        >
                          <Edit size={12} /> Edit
                        </a>
                      )}
                      <a
                        href={`/guide/${wf.id}`}
                        className="flex items-center gap-1 text-xs font-bold text-[#FF5C35] hover:text-[#E54A24] transition-colors"
                      >
                        <span>{videoThumb && wf.steps?.length === 0 ? 'Tonton Video' : 'Buka Panduan'}</span>
                        <ArrowRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-orange-100/90 bg-[#FFF8F3]/95 backdrop-blur-xs py-5 px-4 sm:px-8 text-center text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
          <span>Platform Dokumentasi Internal oleh</span>
          <span className="notranslate font-semibold text-slate-700">StepFlow</span>
          <span>•</span>
          <span>Copyright © 2026</span>
          <span className="notranslate">Kanmo Group</span>
        </div>
      </footer>

      {/* Team PIN Modal */}
      <PinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onSuccess={(team) => {
          setShowPinModal(false);
          setIsAuth(true);
          setActiveTeam(team || getActiveTeam());
          setEditorName(getStoredEditorName());
        }}
      />

      {/* Modal Buat Panduan Video (Khusus Tim) */}
      {showVideoModal && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <Video size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Buat Panduan Video Baru</h3>
                  <p className="text-[11px] text-slate-400">
                    Sematkan tutorial video YouTube ke dalam StepFlow Hub.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                disabled={isCreatingVideo}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateVideoGuide} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600">Judul Panduan *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tutorial Pengajuan Cuti di Talenta"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  disabled={isCreatingVideo}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600">Kategori</label>
                <input
                  type="text"
                  list="dashboard-video-categories"
                  placeholder="Pilih atau ketik kategori..."
                  value={videoCategory}
                  onChange={(e) => setVideoCategory(e.target.value)}
                  disabled={isCreatingVideo}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <datalist id="dashboard-video-categories">
                  {categories
                    .filter((c) => c !== 'Semua')
                    .map((c) => (
                      <option key={c} value={c} />
                    ))}
                  <option value="General SOP" />
                  <option value="Human Resources" />
                  <option value="Finance & Accounting" />
                  <option value="IT & Operations" />
                </datalist>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600">Deskripsi / Keterangan</label>
                <textarea
                  rows={2}
                  placeholder="Tuliskan ringkasan singkat isi tutorial video ini..."
                  value={videoDesc}
                  onChange={(e) => setVideoDesc(e.target.value)}
                  disabled={isCreatingVideo}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600">Link Video YouTube *</label>
                <input
                  type="url"
                  required
                  placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                  value={videoUrlInput}
                  onChange={(e) => {
                    setVideoUrlInput(e.target.value);
                    setVideoFormError('');
                  }}
                  disabled={isCreatingVideo}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {getYoutubeEmbedUrl(videoUrlInput) && (
                <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-slate-200 shadow-xs">
                  <iframe
                    src={getYoutubeEmbedUrl(videoUrlInput)!}
                    title="Preview Video YouTube"
                    className="w-full h-full"
                    allowFullScreen
                  />
                </div>
              )}

              {videoFormError && (
                <p className="text-[11px] text-rose-600 font-semibold bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {videoFormError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVideoModal(false)}
                  disabled={isCreatingVideo}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreatingVideo}
                  className="px-4 py-2 bg-[#FF5C35] hover:bg-[#E54A24] text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isCreatingVideo ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Publikasikan Panduan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

