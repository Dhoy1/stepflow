'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Save,
  Check,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  Lock,
  Sparkles,
  Info,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  Loader2,
  Tag,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  GripVertical,
  Video
} from 'lucide-react';
import { isEditorAuthenticated, logoutEditor, getStoredEditorName, getActiveTeam, type TeamProfile } from '@/lib/auth';
import { getYoutubeEmbedUrl } from '@/lib/video';
import { PinModal } from '@/components/PinModal';
import { StepCanvas } from '@/components/StepCanvas';
import type { Workflow, Step } from '@/types';
import { ShieldCheck, History, Unlock } from 'lucide-react';

interface WebEditorProps {
  initialWorkflow: Workflow;
}

const CATEGORIES = [
  'Human Resources',
  'Finance & Accounting',
  'IT & Operations',
  'Customer Support',
  'Sales & Marketing',
  'General SOP'
];

export const WebEditor: React.FC<WebEditorProps> = ({ initialWorkflow }) => {
  const router = useRouter();
  const [workflow, setWorkflow] = useState<Workflow>(initialWorkflow);
  const [selectedStepIndex, setSelectedStepIndex] = useState(0);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [showPinModal, setShowPinModal] = useState(false);
  const [isAuth, setIsAuth] = useState(false);
  const [activeTeam, setActiveTeam] = useState<TeamProfile | null>(null);
  const [draggedStepIndex, setDraggedStepIndex] = useState<number | null>(null);
  const [dragOverStepIndex, setDragOverStepIndex] = useState<number | null>(null);
  const stepHistoryCacheRef = useRef<Map<string, any>>(new Map());

  useEffect(() => {
    if (!isEditorAuthenticated()) {
      setShowPinModal(true);
    } else {
      setIsAuth(true);
      setActiveTeam(getActiveTeam());
    }
  }, []);

  const handlePinSuccess = (team?: TeamProfile) => {
    setIsAuth(true);
    setActiveTeam(team || getActiveTeam());
    setShowPinModal(false);
  };

  const handlePinCancel = () => {
    setShowPinModal(false);
    if (!isAuth) {
      router.push(`/guide/${initialWorkflow.id}`);
    }
  };

  const currentStep = workflow.steps[selectedStepIndex] || workflow.steps[0];

  // Save changes to Cloud (API)
  const handleSaveToCloud = async (wfToSave?: Workflow) => {
    const editor = getStoredEditorName();
    const team = activeTeam || getActiveTeam();

    let authorSignature = 'Tim Perusahaan';
    if (editor && team) {
      authorSignature = (editor.trim().toLowerCase() === team.name.trim().toLowerCase())
        ? editor.trim()
        : `${editor.trim()} (${team.name.trim()})`;
    } else if (team) {
      authorSignature = team.name.trim();
    } else if (editor) {
      authorSignature = editor.trim();
    }

    const target = { ...(wfToSave || workflow), lastEditedBy: authorSignature, updatedAt: Date.now() };
    try {
      setSaveStatus('saving');
      const res = await fetch(`/api/workflows/${target.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(target)
      });
      if (res.ok) {
        setSaveStatus('saved');
        setWorkflow(target);
        router.refresh();
      } else {
        alert('Gagal menyimpan perubahan ke server.');
        setSaveStatus('unsaved');
      }
    } catch (err) {
      console.error(err);
      setSaveStatus('unsaved');
    }
  };

  // Update workflow fields
  const handleUpdateWorkflow = (updated: Partial<Workflow>, autoSave = false) => {
    const newWf: Workflow = {
      ...workflow,
      ...updated,
      updatedAt: Date.now()
    };
    setWorkflow(newWf);
    setSaveStatus('unsaved');
    if (autoSave) {
      handleSaveToCloud(newWf);
    }
  };

  // Update a step by ID
  const handleUpdateStepById = (stepId: string, updated: Partial<Step>) => {
    const newSteps = workflow.steps.map((st) =>
      st.id === stepId ? { ...st, ...updated } : st
    );
    handleUpdateWorkflow({ steps: newSteps });
  };

  // Reorder steps
  const moveStep = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= workflow.steps.length) return;

    const newSteps = [...workflow.steps];
    const temp = newSteps[index];
    newSteps[index] = newSteps[targetIndex];
    newSteps[targetIndex] = temp;

    newSteps.forEach((s, idx) => (s.order = idx + 1));
    handleUpdateWorkflow({ steps: newSteps });
    setSelectedStepIndex(targetIndex);
  };

  // Drag-and-Drop Reorder handler (Kanban-style)
  const handleReorderStep = (sourceIndex: number, targetIndex: number) => {
    if (sourceIndex === targetIndex) return;

    const newSteps = [...workflow.steps];
    const [movedStep] = newSteps.splice(sourceIndex, 1);
    newSteps.splice(targetIndex, 0, movedStep);

    newSteps.forEach((s, idx) => (s.order = idx + 1));
    handleUpdateWorkflow({ steps: newSteps });
    setSelectedStepIndex(targetIndex);
  };

  // Delete step
  const deleteStep = (index: number) => {
    if (workflow.steps.length <= 1 && !workflow.videoUrl?.trim()) {
      alert('Minimal harus ada 1 langkah dalam panduan (atau isi Video Utama terlebih dahulu).');
      return;
    }
    if (confirm(`Hapus langkah ${index + 1}?`)) {
      const stepToDelete = workflow.steps[index];
      const newSteps = workflow.steps.filter((st) => st.id !== stepToDelete.id);
      newSteps.forEach((s, idx) => (s.order = idx + 1));
      handleUpdateWorkflow({ steps: newSteps });
      if (selectedStepIndex >= newSteps.length) {
        setSelectedStepIndex(Math.max(0, newSteps.length - 1));
      }
    }
  };

  // Add manual step
  const addManualStep = () => {
    const newStepIndex = workflow.steps.length + 1;
    const newStep: Step = {
      id: 'step_manual_' + Date.now(),
      order: newStepIndex,
      actionType: 'manual',
      title: `Langkah ${newStepIndex}`,
      description: 'Tuliskan instruksi atau catatan untuk langkah ini.',
      url: workflow.targetUrl || '',
      pageTitle: workflow.title || '',
      screenshot: '', // Kosong agar user bisa upload atau paste gambar
      originalScreenshot: '',
      annotatedScreenshot: '',
      highlights: [],
      numberBadges: [],
      arrows: [],
      blurRegions: [],
      callout: { type: 'none', text: '' }
    };
    const newSteps = [...workflow.steps, newStep];
    handleUpdateWorkflow({ steps: newSteps });
    setSelectedStepIndex(newSteps.length - 1);
  };

  const handleLogout = () => {
    if (confirm('Keluar dari Akses Editor Tim?')) {
      logoutEditor();
      router.push(`/guide/${workflow.id}`);
    }
  };

  if (!isAuth) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <PinModal
          isOpen={showPinModal}
          onClose={handlePinCancel}
          onSuccess={handlePinSuccess}
        />
        <div className="text-white text-sm flex items-center gap-2">
          <Loader2 className="animate-spin text-orange-500" size={18} />
          <span>Memverifikasi izin akses editor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-100 flex flex-col font-sans select-none overflow-hidden">
      {/* Top Studio Navbar */}
      <nav className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between shrink-0 z-40 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <a
            href={`/guide/${workflow.id}`}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 font-medium px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">Kembali</span>
          </a>
          <div className="h-5 w-[1px] bg-slate-200" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="bg-orange-100 text-orange-700 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded tracking-wider">
              Studio Web
            </span>
            <input
              type="text"
              value={workflow.title}
              onChange={(e) => handleUpdateWorkflow({ title: e.target.value })}
              className="text-sm font-bold text-slate-800 bg-transparent hover:bg-slate-50 focus:bg-white px-2 py-1 rounded border border-transparent focus:border-slate-300 focus:outline-none transition-all truncate max-w-xs sm:max-w-md"
              placeholder="Judul Panduan..."
            />
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Active Team Badge */}
          {activeTeam && (
            <div className="hidden md:flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Unlock size={12} className="text-emerald-600" />
              <span>{activeTeam.name}</span>
            </div>
          )}

          {/* Internal Last Edited Badge */}
          {workflow.lastEditedBy && (
            <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
              <ShieldCheck size={13} className="text-emerald-600" />
              <span>Diedit: <strong className="text-slate-700">{workflow.lastEditedBy}</strong></span>
            </div>
          )}

          {/* Category Selector (Dropdown with Custom Input Support) */}
          <div className="flex items-center gap-1 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
            <Tag size={13} className="text-slate-400 shrink-0" />
            <input
              list="webeditor-categories"
              value={workflow.category !== undefined ? workflow.category : ''}
              onChange={(e) => handleUpdateWorkflow({ category: e.target.value })}
              onBlur={() => {
                if (!workflow.category || !workflow.category.trim()) {
                  handleUpdateWorkflow({ category: 'General SOP' });
                }
              }}
              placeholder="Kategori..."
              title="Pilih atau ketik kategori baru"
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none w-28 sm:w-36 hover:bg-white focus:bg-white rounded px-1 transition-all"
            />
            <datalist id="webeditor-categories">
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          {/* Status Indicator */}
          <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg">
            {saveStatus === 'saving' && (
              <span className="text-slate-400 flex items-center gap-1 font-medium">
                <Loader2 size={13} className="animate-spin text-orange-500" /> Menyimpan...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-emerald-600 flex items-center gap-1 font-semibold">
                <CheckCircle2 size={14} /> Tersimpan
              </span>
            )}
            {saveStatus === 'unsaved' && (
              <span className="text-amber-600 flex items-center gap-1 font-semibold">
                ● Belum Disimpan
              </span>
            )}
          </div>

          {/* Save Button */}
          <button
            onClick={() => handleSaveToCloud()}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FF5C35] hover:bg-[#E54A24] text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50"
          >
            <Save size={14} />
            <span>Simpan</span>
          </button>

          {/* View Guide Button */}
          <a
            href={`/guide/${workflow.id}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
          >
            <Eye size={14} />
            <span className="hidden sm:inline">Lihat Hasil</span>
          </a>

          {/* Lock / Exit Editor */}
          <button
            onClick={handleLogout}
            title="Keluar dari mode editor"
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
          >
            <Lock size={15} />
          </button>
        </div>
      </nav>

      {/* Sub Bar: Guide Description / Subtitle & Target URL */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2 flex flex-col md:flex-row items-stretch md:items-center gap-3 text-xs shrink-0 z-30 shadow-xs">
        {/* Subtitle */}
        <div className="flex-1 flex items-center gap-2">
          <span className="font-bold text-slate-600 shrink-0 flex items-center gap-1.5">
            <FileText size={13} className="text-[#FF5C35]" /> Subtitle:
          </span>
          <input
            type="text"
            value={workflow.description || ''}
            onChange={(e) => handleUpdateWorkflow({ description: e.target.value })}
            placeholder="Tuliskan keterangan / subtitle panduan di sini (otomatis tersinkronisasi ke PDF, PPT, dan Word)..."
            className="flex-1 bg-white hover:bg-slate-100/60 focus:bg-white border border-slate-200 focus:border-[#FF5C35] focus:ring-1 focus:ring-[#FF5C35] rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all font-medium"
          />
        </div>

        {/* Target URL */}
        <div className="flex-1 flex items-center gap-2">
          <span className="font-bold text-slate-600 shrink-0 flex items-center gap-1.5">
            <Globe size={13} className="text-purple-600" /> Link Target:
          </span>
          <input
            type="url"
            value={workflow.targetUrl || ''}
            onChange={(e) => handleUpdateWorkflow({ targetUrl: e.target.value })}
            placeholder="https://contoh-aplikasi.com/..."
            title="Link target aplikasi atau situs web panduan ini"
            className="flex-1 bg-white hover:bg-slate-100/60 focus:bg-white border border-slate-200 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all font-medium"
          />
        </div>

        {/* Video Utama (YouTube) */}
        <div className="flex-1 flex items-center gap-2">
          <span className="font-bold text-slate-600 shrink-0 flex items-center gap-1.5">
            <Video size={13} className="text-rose-600" /> Video Utama:
          </span>
          <input
            type="url"
            value={workflow.videoUrl || ''}
            onChange={(e) => handleUpdateWorkflow({ videoUrl: e.target.value })}
            placeholder="Link YouTube utama (opsional)..."
            title="Link video YouTube untuk ditampilkan di bagian atas panduan"
            className={`flex-1 bg-white hover:bg-slate-100/60 focus:bg-white border rounded-lg px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 transition-all font-medium ${workflow.videoUrl && !getYoutubeEmbedUrl(workflow.videoUrl)
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 focus:border-rose-500 focus:ring-rose-500'
              }`}
          />
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        {/* Left Sidebar: Step Thumbnails */}
        <div className="w-full md:w-80 bg-white border-r border-slate-200 flex flex-col shrink-0 z-10 shadow-sm h-full overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
            <span className="text-xs font-bold text-slate-700">
              Daftar Langkah ({workflow.steps.length})
            </span>
            <button
              onClick={addManualStep}
              className="flex items-center gap-1 px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-[#FF5C35] text-[11px] font-bold rounded-lg transition-colors border border-orange-200"
            >
              <Plus size={13} /> Tambah
            </button>
          </div>

          {/* Step Thumbnails Scroll */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5 min-h-0">
            {workflow.steps.map((st, idx) => {
              const isSelected = selectedStepIndex === idx;
              const isDragging = draggedStepIndex === idx;
              const isDragOver = dragOverStepIndex === idx && !isDragging;

              return (
                <div
                  key={st.id || idx}
                  draggable={true}
                  onDragStart={(e) => {
                    setDraggedStepIndex(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    try {
                      e.dataTransfer.setData('text/plain', String(idx));
                    } catch { }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverStepIndex !== idx) {
                      setDragOverStepIndex(idx);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverStepIndex === idx) {
                      setDragOverStepIndex(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedStepIndex !== null && draggedStepIndex !== idx) {
                      handleReorderStep(draggedStepIndex, idx);
                    }
                    setDraggedStepIndex(null);
                    setDragOverStepIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedStepIndex(null);
                    setDragOverStepIndex(null);
                  }}
                  onClick={() => setSelectedStepIndex(idx)}
                  className={`group p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 relative select-none ${isDragging
                      ? 'opacity-40 border-dashed border-orange-500 bg-orange-50/50 scale-[0.98]'
                      : isDragOver
                        ? 'border-orange-500 ring-2 ring-orange-400 bg-orange-50/70 shadow-md'
                        : isSelected
                          ? 'bg-orange-50/60 border-orange-400 shadow-sm ring-1 ring-orange-400'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                >
                  {/* Drag Handle Icon */}
                  <div
                    title="Tarik untuk memindahkan urutan langkah"
                    className="cursor-grab active:cursor-grabbing text-slate-300 group-hover:text-slate-500 hover:text-orange-600 transition-colors shrink-0 -ml-1 p-0.5"
                  >
                    <GripVertical size={14} />
                  </div>

                  <div className="flex flex-col items-center justify-center w-5 text-slate-400 shrink-0">
                    <span className={`text-xs font-extrabold ${isSelected ? 'text-orange-600' : 'text-slate-700'}`}>
                      {idx + 1}
                    </span>
                  </div>

                  {st.screenshot && (
                    <div className="w-14 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex-shrink-0 relative">
                      <img
                        src={st.screenshot}
                        alt={`Step ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className={`text-xs font-bold truncate ${isSelected ? 'text-orange-950' : 'text-slate-800'}`}>
                        {st.title || `Langkah ${idx + 1}`}
                      </h4>
                      {st.videoUrl && getYoutubeEmbedUrl(st.videoUrl) && (
                        <span title="Memiliki Video Langkah" className="shrink-0">
                          <Video size={11} className="text-rose-500" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {st.description || 'Tanpa keterangan'}
                    </p>
                  </div>

                  {/* Quick Reorder & Delete */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(idx, 'up');
                      }}
                      disabled={idx === 0}
                      title="Geser ke Atas"
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(idx, 'down');
                      }}
                      disabled={idx === workflow.steps.length - 1}
                      title="Geser ke Bawah"
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteStep(idx);
                      }}
                      title="Hapus Langkah"
                      className="p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Canvas Workspace & Bottom Inspector */}
        <div className="flex-1 flex flex-col bg-slate-100 overflow-y-auto min-h-0">
          {/* Main Visual Canvas Area */}
          <div className="p-4 sm:p-6 flex flex-col items-center justify-start shrink-0">
            <div className="max-w-4xl w-full">
              {currentStep ? (
                <StepCanvas
                  key={currentStep.id}
                  step={currentStep}
                  onUpdateStep={(updated) => handleUpdateStepById(currentStep.id, updated)}
                  historyCache={stepHistoryCacheRef}
                />
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col items-center gap-4 text-center shadow-sm">
                  {getYoutubeEmbedUrl(workflow.videoUrl) ? (
                    <>
                      <div className="w-full flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
                          <Video size={13} /> Preview Video Utama
                        </span>
                        <span className="text-[11px] text-slate-400">Panduan Khusus Video (0 Langkah)</span>
                      </div>
                      <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-slate-200 shadow-sm">
                        <iframe
                          src={getYoutubeEmbedUrl(workflow.videoUrl)!}
                          title={`Preview Video - ${workflow.title}`}
                          className="w-full h-full"
                          allowFullScreen
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400 py-8">
                      Belum ada langkah maupun Video Utama. Isi Link Video Utama di atas atau tambah langkah baru.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={addManualStep}
                    className="flex items-center gap-1.5 px-4 py-2 bg-orange-50 hover:bg-orange-100 text-[#FF5C35] text-xs font-bold rounded-xl border border-orange-200 transition-colors"
                  >
                    <Plus size={14} /> Tambah Langkah Gambar / Video (Opsional)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Inspector Form: Step Title, Description, Callout */}
          {currentStep && (
            <div className="bg-white border-t border-slate-200 p-4 sm:p-6 flex flex-col gap-4 shadow-sm shrink-0">
              <div className="max-w-4xl w-full mx-auto flex flex-col gap-4">
                {/* Stepper Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="w-6 h-6 rounded-lg bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center">
                      {selectedStepIndex + 1}
                    </span>
                    <span className="text-xs font-bold text-slate-700">Pengaturan Keterangan Langkah</span>
                    <span className="text-xs text-slate-300">|</span>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-500">Tipe Aksi:</label>
                      <input
                        type="text"
                        list="webActionTypesList"
                        value={currentStep.actionType || ''}
                        onChange={(e) => handleUpdateStepById(currentStep.id, { actionType: e.target.value })}
                        placeholder="click, input..."
                        className="text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-orange-500 rounded-lg px-2.5 py-0.5 w-28 focus:w-36 transition-all focus:outline-none focus:ring-1 focus:ring-orange-500"
                        title="Klik untuk memilih atau ketik tipe aksi manual"
                      />
                      <datalist id="webActionTypesList">
                        <option value="click" label="Click (Klik)" />
                        <option value="input" label="Input (Ketik)" />
                        <option value="change" label="Change (Ubah Nilai)" />
                        <option value="select" label="Select (Pilih Opsi)" />
                        <option value="navigation" label="Navigation (Buka URL)" />
                        <option value="manual" label="Manual (Aksi Manual)" />
                      </datalist>
                    </div>
                  </div>

                  {/* Prev / Next controls */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSelectedStepIndex((prev) => Math.max(0, prev - 1))}
                      disabled={selectedStepIndex === 0}
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 text-slate-600 flex items-center gap-1"
                    >
                      <ChevronLeft size={14} /> Sebelumnya
                    </button>
                    <button
                      onClick={() => setSelectedStepIndex((prev) => Math.min(workflow.steps.length - 1, prev + 1))}
                      disabled={selectedStepIndex === workflow.steps.length - 1}
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 text-slate-600 flex items-center gap-1"
                    >
                      Berikutnya <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                {/* Form Fields Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Title & Action Type */}
                  <div className="md:col-span-2 flex flex-col gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-bold text-slate-600">Judul Instruksi:</label>
                      <input
                        type="text"
                        value={currentStep.title || ''}
                        onChange={(e) => handleUpdateStepById(currentStep.id, { title: e.target.value })}
                        placeholder="Contoh: Click on 'Submit Application' button"
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-bold text-slate-600">Deskripsi / Penjelasan:</label>
                      <textarea
                        rows={2}
                        value={currentStep.description || ''}
                        onChange={(e) => handleUpdateStepById(currentStep.id, { description: e.target.value })}
                        placeholder="Contoh: Ensure all required fields are filled before submitting the form..."
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500 leading-relaxed resize-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                        <Video size={12} className="text-rose-600" />
                        <span>Video Khusus Langkah Ini (Opsional - Link YouTube):</span>
                      </label>
                      <input
                        type="url"
                        value={currentStep.videoUrl || ''}
                        onChange={(e) => handleUpdateStepById(currentStep.id, { videoUrl: e.target.value })}
                        placeholder="https://youtu.be/... (kosongkan jika langkah ini cukup pakai gambar)"
                        className={`px-3 py-2 bg-slate-50 border rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 transition-all ${currentStep.videoUrl && !getYoutubeEmbedUrl(currentStep.videoUrl)
                            ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30'
                            : 'border-slate-200 focus:ring-rose-500'
                          }`}
                      />
                      {currentStep.videoUrl && !getYoutubeEmbedUrl(currentStep.videoUrl) && (
                        <span className="text-[11px] text-rose-500 font-medium">
                          Format link YouTube tidak dikenali. Gunakan link watch, youtu.be, shorts, atau embed.
                        </span>
                      )}
                      {getYoutubeEmbedUrl(currentStep.videoUrl) && (
                        <div className="w-full max-w-md aspect-video rounded-xl overflow-hidden bg-black border border-slate-200 shadow-xs mt-1">
                          <iframe
                            src={getYoutubeEmbedUrl(currentStep.videoUrl)!}
                            title={`Preview Video Langkah ${selectedStepIndex + 1}`}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Callout Notes */}
                  <div className="flex flex-col gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <label className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Sparkles size={13} className="text-orange-500" /> Catatan Tambahan (Callout)
                      </span>
                      <span className="text-[10px] text-slate-400 font-normal">
                        Tips, Peringatan, atau Informasi
                      </span>
                    </label>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(['none', 'tip', 'info', 'warning'] as const).map((type) => {
                        const isSelected = (currentStep.callout?.type || 'none') === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              const newCallout = {
                                type,
                                text: currentStep.callout?.text || ''
                              };
                              handleUpdateStepById(currentStep.id, { callout: newCallout });
                            }}
                            className={`py-1.5 px-1 text-[11px] font-bold rounded-xl border flex items-center justify-center gap-1 transition-all ${isSelected
                                ? type === 'tip'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                                  : type === 'warning'
                                    ? 'bg-amber-50 border-amber-500 text-amber-800 shadow-xs'
                                    : type === 'info'
                                      ? 'bg-blue-50 border-blue-500 text-blue-700 shadow-xs'
                                      : 'bg-white border-slate-400 text-slate-800 shadow-xs'
                                : 'border-slate-200 text-slate-500 hover:bg-white hover:text-slate-700'
                              }`}
                          >
                            {type === 'none' && <span>Tidak Ada</span>}
                            {type === 'tip' && (
                              <>
                                <Lightbulb size={12} className={isSelected ? 'text-emerald-600' : 'text-slate-400'} />
                                <span>Tips</span>
                              </>
                            )}
                            {type === 'info' && (
                              <>
                                <Info size={12} className={isSelected ? 'text-blue-600' : 'text-slate-400'} />
                                <span>Info</span>
                              </>
                            )}
                            {type === 'warning' && (
                              <>
                                <AlertTriangle size={12} className={isSelected ? 'text-amber-600' : 'text-slate-400'} />
                                <span>Peringatan</span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {currentStep.callout?.type && currentStep.callout.type !== 'none' && (
                      <div className="flex flex-col gap-1.5 mt-1">
                        <textarea
                          rows={2}
                          value={currentStep.callout.text || ''}
                          onChange={(e) => {
                            const newCallout = {
                              type: currentStep.callout?.type || 'tip',
                              text: e.target.value
                            };
                            handleUpdateStepById(currentStep.id, { callout: newCallout });
                          }}
                          placeholder={
                            currentStep.callout.type === 'tip'
                              ? 'Tuliskan tips praktis untuk langkah ini...'
                              : currentStep.callout.type === 'warning'
                                ? 'Tuliskan hal penting atau peringatan bahaya/keamanan...'
                                : 'Tuliskan informasi atau catatan penting...'
                          }
                          className="p-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none shadow-2xs leading-relaxed"
                        />

                        {/* Live Callout Preview in Editor */}
                        {currentStep.callout.text && (
                          <div
                            className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 shadow-2xs mt-0.5 ${currentStep.callout.type === 'tip'
                                ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                                : currentStep.callout.type === 'warning'
                                  ? 'bg-amber-50/90 border-amber-200 text-amber-900'
                                  : 'bg-blue-50/90 border-blue-200 text-blue-900'
                              }`}
                          >
                            {currentStep.callout.type === 'tip' && (
                              <Lightbulb size={14} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                            )}
                            {currentStep.callout.type === 'warning' && (
                              <AlertTriangle size={14} className="text-amber-600 flex-shrink-0 mt-0.5" />
                            )}
                            {currentStep.callout.type === 'info' && (
                              <Info size={14} className="text-blue-600 flex-shrink-0 mt-0.5" />
                            )}
                            <div className="flex-1 flex flex-wrap items-center gap-1.5 leading-relaxed">
                              <span
                                className={`font-extrabold uppercase tracking-wide text-[9px] px-1.5 py-0.2 rounded shrink-0 ${currentStep.callout.type === 'tip'
                                    ? 'bg-emerald-200/80 text-emerald-900'
                                    : currentStep.callout.type === 'warning'
                                      ? 'bg-amber-200/80 text-amber-900'
                                      : 'bg-blue-200/80 text-blue-900'
                                  }`}
                              >
                                {currentStep.callout.type === 'tip'
                                  ? 'TIPS'
                                  : currentStep.callout.type === 'warning'
                                    ? 'PERINGATAN'
                                    : 'INFO'}
                              </span>
                              <span className="font-medium text-slate-800">{currentStep.callout.text}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

