'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  Sparkles,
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
  BookOpen
} from 'lucide-react';
import { isEditorAuthenticated, logoutEditor, getActiveTeam, getStoredEditorName, type TeamProfile } from '@/lib/auth';
import { extractYoutubeId, getYoutubeEmbedUrl, getYoutubeThumbnailUrl } from '@/lib/video';
import { PinModal } from './PinModal';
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
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      {/* Navbar */}
      <nav className="bg-white border-b border-slate-200 px-4 sm:px-12 py-3 sm:py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#FF5C35] flex items-center justify-center text-white font-bold text-sm shadow-sm">
            S
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 leading-tight">StepFlow Hub</h1>
            <p className="text-[11px] text-slate-400 font-medium">Koleksi Panduan & SOP Tim</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden sm:inline-flex text-xs bg-orange-50 text-orange-700 font-semibold px-3 py-1.5 rounded-full border border-orange-200">
            {`${workflows.length} Panduan Tersedia`}
          </span>

          {/* tombol pilihan bahasa */}
          <LanguageSwitcher />

          {/* Team PIN Access (Hanya tampil di Laptop/Desktop, disembunyikan di HP agar navbar clean) */}
          <div className="hidden sm:flex items-center">
            {isAuth ? (
              <div className="flex items-center gap-2">
                <span
                  className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border shadow-xs ${activeTeam?.badgeColor === 'blue'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : activeTeam?.badgeColor === 'purple'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                >
                  <Unlock size={13} />
                  <span>{activeTeam ? activeTeam.name : 'Tim Editor Aktif'}</span>
                  {editorName && (
                    <span className="font-medium text-slate-500 ml-0.5">• {editorName}</span>
                  )}
                </span>
                <button
                  onClick={() => {
                    logoutEditor();
                    setIsAuth(false);
                    setActiveTeam(null);
                    setEditorName('');
                  }}
                  className="text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-lg font-semibold px-2 py-1 transition-all"
                  title="Kunci Akses Editor"
                >
                  Kunci
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-xl border border-slate-200 transition-colors shadow-xs"
              >
                <Lock size={13} /> Akses Tim
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Banner */}
      <header className="bg-gradient-to-b from-white to-slate-50 border-b border-slate-200 py-10 px-6 sm:px-12 text-center">
        <div className="max-w-2xl mx-auto flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold">
            <Sparkles size={13} />
            <span>Pusat Dokumentasi & Onboarding Tim</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Semua panduan alur website dalam satu tempat
            <br />
            "KANMOGROUP"
          </h2>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl w-full mx-auto p-6 sm:p-12 flex-1 flex flex-col gap-6">
        {/* Controls: Category & Format Dropdowns + Search */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 relative z-30">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-wrap">
            {/* Category Dropdown (PILIH PANDUAN) */}
            <div className="relative inline-block" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              className={`flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border shadow-2xs w-full sm:w-auto ${
                selectedCategory !== 'Semua'
                  ? 'bg-orange-50/90 text-[#FF5C35] border-orange-200 ring-2 ring-orange-500/10'
                  : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
              }`}
              title="Pilih Kategori Panduan"
            >
              <div className="flex items-center gap-2 truncate">
                <Layers
                  size={14}
                  className={`shrink-0 ${selectedCategory !== 'Semua' ? 'text-[#FF5C35]' : 'text-slate-400'}`}
                />
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                  PILIH PANDUAN:
                </span>
                <span className="truncate max-w-[170px] sm:max-w-[260px] font-extrabold text-slate-800">
                  {selectedCategory}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-1">
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    selectedCategory !== 'Semua'
                      ? 'bg-[#FF5C35] text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {categoryCounts[selectedCategory] || 0}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-slate-400 transition-transform duration-200 ${
                    isDropdownOpen ? 'rotate-180 text-slate-600' : ''
                  }`}
                />
              </div>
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
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors ${
                          isSelected
                            ? 'bg-orange-50/90 text-[#FF5C35] font-bold'
                            : 'text-slate-700 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <div
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isSelected ? 'bg-[#FF5C35]' : 'bg-slate-300'
                            }`}
                          />
                          <span className="truncate">{cat}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                              isSelected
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
                className={`flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border shadow-2xs w-full sm:w-auto ${
                  selectedFormat === 'video'
                    ? 'bg-rose-50/90 text-rose-700 border-rose-200 ring-2 ring-rose-500/10'
                    : selectedFormat === 'steps'
                      ? 'bg-blue-50/90 text-blue-700 border-blue-200 ring-2 ring-blue-500/10'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'
                }`}
                title="Filter Berdasarkan Tipe Panduan (Video atau Langkah)"
              >
                <div className="flex items-center gap-2 truncate">
                  {selectedFormat === 'video' ? (
                    <Video size={14} className="shrink-0 text-rose-600" />
                  ) : selectedFormat === 'steps' ? (
                    <BookOpen size={14} className="shrink-0 text-blue-600" />
                  ) : (
                    <Filter size={14} className="shrink-0 text-slate-400" />
                  )}
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
                    TIPE PANDUAN:
                  </span>
                  <span className="font-extrabold text-slate-800">
                    {selectedFormat === 'all'
                      ? 'Semua Tipe'
                      : selectedFormat === 'video'
                        ? 'Video Tutorial'
                        : 'Panduan Langkah'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-1">
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      selectedFormat === 'video'
                        ? 'bg-rose-600 text-white'
                        : selectedFormat === 'steps'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {formatCounts[selectedFormat]}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform duration-200 ${
                      isFormatDropdownOpen ? 'rotate-180 text-slate-600' : ''
                    }`}
                  />
                </div>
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
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors ${
                            isSelected ? `${opt.activeClass} font-bold` : 'text-slate-700 hover:bg-slate-50 font-medium'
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
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <div className="relative sm:w-72 w-full">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari judul panduan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 shadow-2xs"
              />
            </div>

            {isAuth && (
              <button
                type="button"
                onClick={() => {
                  setVideoFormError('');
                  setShowVideoModal(true);
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[#FF5C35] hover:bg-[#E54A24] text-white text-xs font-bold rounded-xl shadow-sm transition-all shrink-0"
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
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <FileText size={28} />
            </div>
            <h4 className="text-base font-bold text-slate-800">
              {searchQuery || selectedCategory !== 'Semua' || selectedFormat !== 'all'
                ? 'Tidak Ada Panduan yang Sesuai'
                : 'Belum Ada Panduan yang Dibagikan'}
            </h4>
            <p className="text-xs text-slate-400 max-w-md">
              {searchQuery || selectedCategory !== 'Semua' || selectedFormat !== 'all'
                ? 'Coba ganti kata kunci pencarian, tipe panduan, atau pilih kategori lain.'
                : 'Gunakan ekstensi browser StepFlow untuk merekam alur website, lalu klik "Bagikan Link Online" untuk mempublikasikannya ke sini.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredWorkflows.map((wf) => {
              const videoThumb = getYoutubeThumbnailUrl(wf.videoUrl);
              const hasAnyVideo = hasMainVideo(wf) || hasAnyStepVideo(wf);
              return (
              <div
                key={wf.id}
                className={`bg-white rounded-2xl border p-6 flex flex-col justify-between transition-all group ${
                  videoThumb
                    ? 'border-rose-200/80 hover:border-rose-400 hover:shadow-md'
                    : 'border-slate-200 hover:border-orange-300 hover:shadow-md'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-100 flex items-center gap-1">
                        <Tag size={10} /> {wf.category || 'Umum'}
                      </span>
                      {hasAnyVideo && (
                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 flex items-center gap-1">
                          <Video size={10} /> {!videoThumb && (wf.stepVideoCount || 0) > 0 ? 'Video + Langkah' : 'Video'}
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
                        className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-rose-200 shadow-xs"
                        title={`Tonton video: ${wf.title}`}
                      >
                        <img
                          src={videoThumb}
                          alt={wf.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-slate-950/25 group-hover:bg-slate-950/15 transition-colors flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-rose-600/95 group-hover:bg-rose-600 group-hover:scale-110 text-white flex items-center justify-center shadow-md ring-2 ring-white/30 transition-all">
                            <Play size={13} fill="currentColor" className="ml-0.5" />
                          </div>
                        </div>
                      </a>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-base font-bold text-slate-900 group-hover:text-rose-600 transition-colors line-clamp-2">
                          {wf.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                          {wf.description || 'Tidak ada deskripsi'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h4 className="text-base font-bold text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2">
                        {wf.title}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {wf.description || 'Tidak ada deskripsi'}
                      </p>
                    </div>
                  )}

                  {/* Internal Only: Last Edited Log (Hidden from public audience) */}
                  {isAuth && (wf.lastEditedBy || wf.author) && (
                    <div className="text-[11px] text-slate-500 flex items-center gap-1 font-medium bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                      <span className="text-slate-400">Diedit oleh:</span>
                      <strong className="text-slate-700">{wf.lastEditedBy || wf.author}</strong>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">
                    {wf.steps?.length > 0
                      ? `${wf.steps.length} Langkah`
                      : wf.videoUrl
                        ? 'Panduan Video'
                        : '0 Langkah'}
                  </span>
                  <div className="flex items-center gap-3">
                    {isAuth && (
                      <a
                        href={`/guide/${wf.id}/edit`}
                        className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-orange-600"
                      >
                        <Edit size={12} /> Edit
                      </a>
                    )}
                    <a
                      href={`/guide/${wf.id}`}
                      className={`flex items-center gap-1 text-xs font-bold hover:underline ${
                        videoThumb && wf.steps?.length === 0 ? 'text-rose-600' : 'text-[#FF5C35]'
                      }`}
                    >
                      {videoThumb && wf.steps?.length === 0 ? 'Tonton Video' : 'Buka Panduan'} <ArrowRight size={13} />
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
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        © 2026 StepFlow by Kanmo Group. All rights reserved.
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

