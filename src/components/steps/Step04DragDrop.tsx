import { useState } from 'react';
import { CircleCheck, CircleX, ClipboardCheck, RefreshCw } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { WASTE_CHARACTERISTICS, WASTE_ITEMS, WASTE_ZONES } from '../../lib/data/waste';
import { SectionCard, StepHeader } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';
import { cn } from '../../lib/cn';
import type { WasteCategory } from '../../types';

export function Step04DragDrop() {
  const itemPlacements = useModuleStore((s) => s.itemPlacements);
  const selectedTouchItem = useModuleStore((s) => s.selectedTouchItem);
  const dragCheckResult = useModuleStore((s) => s.dragCheckResult);
  const maxUnlockedStep = useModuleStore((s) => s.maxUnlockedStep);
  const setSelectedTouchItem = useModuleStore((s) => s.setSelectedTouchItem);
  const assignItemToCategory = useModuleStore((s) => s.assignItemToCategory);
  const handleZoneClick = useModuleStore((s) => s.handleZoneClick);
  const checkDragAndDropAnswer = useModuleStore((s) => s.checkDragAndDropAnswer);
  const resetDragAndDrop = useModuleStore((s) => s.resetDragAndDrop);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const showToast = useModuleStore((s) => s.showToast);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const readOnly = useModuleReadOnly();

  const unassignedItems = WASTE_ITEMS.filter(
    (item) => itemPlacements[item.id] === 'unassigned',
  );

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('text/plain', itemId);
    e.dataTransfer.effectAllowed = 'move';
    setSelectedTouchItem(itemId);
    setDraggingId(itemId);
  };

  const handleDropToZone = (e: React.DragEvent, target: WasteCategory) => {
    e.preventDefault();
    const itemId = e.dataTransfer.getData('text/plain') || selectedTouchItem;
    setDraggingId(null);
    if (!itemId) return;
    assignItemToCategory(itemId, target);
  };

  const isUnlocked = dragCheckResult?.isCorrect || maxUnlockedStep >= 5;

  const handleNext = () => {
    if (!isUnlocked) {
      showToast('Selesaikan klasifikasi Drag & Drop hingga benar terlebih dahulu!');
      return;
    }
    completeAndNext(5);
  };

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="Aktivitas Interaktif & Evaluasi Pemahaman Awal"
          badgeClassName="text-amber-700 bg-amber-50 border-amber-200"
          title="Klasifikasi Jenis Sampah (Drag & Drop)"
          description={
            readOnly
              ? 'Tampilan hasil klasifikasi sampah milik siswa (baca-saja).'
              : 'Seret (drag) atau ketuk kartu sampah lalu ketuk kotak kategori untuk mengelompokkan sampah ke dalam Organik, Anorganik, atau B3.'
          }
          right={
            readOnly ? undefined : (
              <button
                type="button"
                onClick={resetDragAndDrop}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Item</span>
              </button>
            )
          }
        />

        <div className="bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Daftar Item Sampah ({unassignedItems.length} tersisa)
            </span>
            {!readOnly && selectedTouchItem ? (
              <span className="text-xs text-emerald-700 font-semibold animate-pulse">
                Item dipilih! Klik salah satu kotak kategori di bawah untuk menempatkannya.
              </span>
            ) : null}
          </div>

          {unassignedItems.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              {readOnly ? (
                'Semua item sudah dimasukkan ke dalam kategori oleh siswa.'
              ) : (
                <>
                  Semua item sudah dimasukkan ke dalam kategori. Klik tombol{' '}
                  <strong>&ldquo;Periksa Jawaban&rdquo;</strong> di bawah!
                </>
              )}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {unassignedItems.map((item) => {
                const isSelected = !readOnly && selectedTouchItem === item.id;
                return (
                  <div
                    key={item.id}
                    role={readOnly ? undefined : 'button'}
                    tabIndex={readOnly ? undefined : 0}
                    draggable={!readOnly}
                    aria-pressed={readOnly ? undefined : isSelected}
                    onDragStart={readOnly ? undefined : (e) => handleDragStart(e, item.id)}
                    onDragEnd={readOnly ? undefined : () => setDraggingId(null)}
                    onClick={
                      readOnly ? undefined : () => setSelectedTouchItem(isSelected ? null : item.id)
                    }
                    onKeyDown={
                      readOnly
                        ? undefined
                        : (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedTouchItem(isSelected ? null : item.id);
                            }
                          }
                    }
                    className={cn(
                      'flex items-center gap-3 p-3 rounded-xl border bg-white shadow-2xs transition-all select-none',
                      readOnly ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-300 bg-emerald-50/40'
                        : 'border-slate-200 hover:border-emerald-400',
                      draggingId === item.id && 'opacity-50',
                    )}
                  >
                    <span className="text-2xl" aria-hidden="true">
                      {item.emoji}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 leading-snug">
                      {item.name}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {WASTE_ZONES.map((zone) => {
            const zoneItems = WASTE_ITEMS.filter((item) => itemPlacements[item.id] === zone.id);
            return (
              <div
                key={zone.id}
                role={readOnly ? undefined : 'button'}
                tabIndex={readOnly ? undefined : 0}
                onDragOver={readOnly ? undefined : (e) => e.preventDefault()}
                onDrop={readOnly ? undefined : (e) => handleDropToZone(e, zone.id)}
                onClick={readOnly ? undefined : () => handleZoneClick(zone.id)}
                onKeyDown={
                  readOnly
                    ? undefined
                    : (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleZoneClick(zone.id);
                        }
                      }
                }
                className={`rounded-2xl border-2 border-dashed ${zone.zoneBg} flex flex-col min-h-[210px] transition-all ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <div
                  className={`${zone.headerBg} text-white px-4 py-3 rounded-t-xl flex items-center justify-between`}
                >
                  <div>
                    <h3 className="font-bold text-sm">{zone.title}</h3>
                    <p className="text-[11px] text-white/90">{zone.desc}</p>
                  </div>
                  <span className="text-[10px] font-bold bg-black/20 px-2 py-0.5 rounded-full">
                    {zone.badgeText}
                  </span>
                </div>

                <div className="p-3 flex-1 space-y-2">
                  {zoneItems.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-center p-4 text-xs text-slate-400">
                      Letakkan item {zone.title.toLowerCase()} di sini
                    </div>
                  ) : (
                    zoneItems.map((item) => {
                      const isWrong =
                        dragCheckResult && !dragCheckResult.isCorrect && item.category !== zone.id;
                      return (
                        <div
                          key={item.id}
                          role={readOnly ? undefined : 'button'}
                          tabIndex={readOnly ? undefined : 0}
                          draggable={!readOnly}
                          onDragStart={readOnly ? undefined : (e) => handleDragStart(e, item.id)}
                          onClick={
                            readOnly
                              ? undefined
                              : (e) => {
                                  e.stopPropagation();
                                  assignItemToCategory(item.id, 'unassigned');
                                }
                          }
                          onKeyDown={
                            readOnly
                              ? undefined
                              : (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    assignItemToCategory(item.id, 'unassigned');
                                  }
                                }
                          }
                          title={
                            readOnly ? undefined : 'Klik untuk mengembalikan item ke daftar atas'
                          }
                          className={cn(
                            'flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border text-xs shadow-2xs',
                            isWrong
                              ? 'border-rose-500 ring-2 ring-rose-200 bg-rose-50/50'
                              : 'border-slate-200',
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg" aria-hidden="true">
                              {item.emoji}
                            </span>
                            <span className="font-medium text-slate-800">{item.name}</span>
                          </div>
                          {readOnly ? null : (
                            <span className="text-[10px] text-slate-400 hover:text-rose-600 font-semibold">
                              Keluarkan
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {readOnly ? null : (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={checkDragAndDropAnswer}
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-bold px-7 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              <span>Periksa Jawaban Klasifikasi</span>
            </button>
          </div>
        )}

        {dragCheckResult && !dragCheckResult.isCorrect ? (
          <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <CircleX className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h4 className="font-bold text-rose-900 text-sm">
                  Percabangan Keputusan: Jawaban Belum Tepat (Tidak)
                </h4>
                <p className="text-xs sm:text-sm text-rose-800 mt-1">{dragCheckResult.message}</p>
              </div>
            </div>
            {dragCheckResult.wrongItems.length > 0 ? (
              <div className="bg-white rounded-xl p-3.5 border border-rose-200 space-y-2">
                <p className="text-xs font-bold text-slate-800">Petunjuk Perbaikan Item:</p>
                <ul className="text-xs text-slate-700 space-y-1.5">
                  {dragCheckResult.wrongItems.map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <span aria-hidden="true">{item.emoji}</span>
                      <span>
                        <strong>{item.name}:</strong> {item.hint}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {dragCheckResult?.isCorrect ? (
          <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <CircleCheck
                className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h4 className="font-bold text-emerald-900 text-sm">
                  Percabangan Keputusan: Jawaban Benar (Ya)!
                </h4>
                <p className="text-xs sm:text-sm text-emerald-800 mt-1">
                  {dragCheckResult.message}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {WASTE_CHARACTERISTICS.map((item) => (
                <div
                  key={item.title}
                  className="bg-white rounded-xl p-3.5 border border-emerald-200 space-y-1.5"
                >
                  <h5 className="text-xs font-bold text-emerald-900">{item.title}</h5>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    {item.body} <strong className="text-emerald-800">Dampak ESD:</strong>{' '}
                    {item.esd}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <StepFooter
          onPrev={() => goToStep(3)}
          onNext={handleNext}
          nextLabel="Lanjut ke Kerja Kelompok & LKPD"
        />


      </SectionCard>
    </div>
  );
}
