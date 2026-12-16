import { useMemo } from 'react';
import {
  ArrowLeft,
  Award,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Download,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { QUIZ_QUESTIONS } from '../../lib/data/quiz';
import {
  FieldLabel,
  GhostButton,
  SectionCard,
  StepHeader,
  TextArea,
} from '../ui/primitives';
import { cn } from '../../lib/cn';

export function Step10Evaluation() {
  const quizAnswers = useModuleStore((s) => s.quizAnswers);
  const quizSubmitted = useModuleStore((s) => s.quizSubmitted);
  const reflectionText = useModuleStore((s) => s.reflectionText);
  const studentProfile = useModuleStore((s) => s.studentProfile);
  const teacherGrades = useModuleStore((s) => s.teacherGrades);
  const setQuizAnswer = useModuleStore((s) => s.setQuizAnswer);
  const submitQuiz = useModuleStore((s) => s.submitQuiz);
  const setReflectionText = useModuleStore((s) => s.setReflectionText);
  const goToStep = useModuleStore((s) => s.goToStep);
  const readOnly = useModuleReadOnly();

  const quizScore = useMemo(() => {
    const correct = QUIZ_QUESTIONS.filter(
      (question) => quizAnswers[question.id] === question.correctIndex,
    ).length;
    return Math.round((correct / QUIZ_QUESTIONS.length) * 100);
  }, [quizAnswers]);

  const averageTeacherScore = useMemo(() => {
    const { lkpd, eksperimen, produk, presentasi } = teacherGrades;
    return Math.round((lkpd + eksperimen + produk + presentasi) / 4);
  }, [teacherGrades]);

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-5">
        <StepHeader
          badge="Evaluasi & Refleksi Diri"
          title="Kuis Evaluasi Pengelolaan Sampah, ESD & KPS"
          description="Jawab 4 pertanyaan evaluasi berikut untuk mengukur penguasaan konsep IPA dan keberlanjutan."
        />

        <div className="space-y-4">
          {QUIZ_QUESTIONS.map((question, questionIndex) => (
            <div
              key={question.id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5"
            >
              <p className="text-xs sm:text-sm font-bold text-slate-800">
                {questionIndex + 1}. {question.question}
              </p>
              <div className="space-y-1.5">
                {question.options.map((option, optionIndex) => {
                  const isSelected = quizAnswers[question.id] === optionIndex;
                  const isCorrectOption = question.correctIndex === optionIndex;

                  let optionStyle =
                    'bg-white border-slate-200 hover:border-emerald-400 text-slate-700';
                  if (quizSubmitted) {
                    if (isCorrectOption) {
                      optionStyle =
                        'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold';
                    } else if (isSelected) {
                      optionStyle = 'bg-rose-50 border-rose-400 text-rose-900';
                    }
                  } else if (isSelected) {
                    optionStyle =
                      'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold';
                  }

                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      disabled={quizSubmitted || readOnly}
                      onClick={
                        readOnly ? undefined : () => setQuizAnswer(question.id, optionIndex)
                      }
                      className={cn(
                        'w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2',
                        optionStyle,
                        quizSubmitted || readOnly ? 'cursor-default' : 'cursor-pointer',
                      )}
                    >
                      <span>{option}</span>
                      {quizSubmitted && isCorrectOption ? (
                        <CircleCheck
                          className="w-4 h-4 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                      ) : null}
                      {quizSubmitted && isSelected && !isCorrectOption ? (
                        <CircleX className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {quizSubmitted ? (
                <div className="text-xs bg-white border border-slate-200 p-3 rounded-xl text-slate-600">
                  <strong className="text-emerald-800">Pembahasan: </strong>
                  {question.explanation}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-2">
          <FieldLabel htmlFor="reflection">Refleksi Diri Pembelajaran:</FieldLabel>
          <p className="text-xs text-slate-500">
            Apa hal paling bermakna yang kamu pelajari dan perubahan sikap apa yang akan kamu
            lakukan dalam mengelola sampah sehari-hari?
          </p>
          <TextArea
            id="reflection"
            rows={3}
            value={reflectionText}
            readOnly={readOnly}
            onChange={(e) => setReflectionText(e.target.value)}
          />
        </div>

        {readOnly ? (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mode baca-saja — jawaban kuis dan refleksi siswa tidak dapat diubah.</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <GhostButton onClick={() => goToStep(9)}>
              <ArrowLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </GhostButton>

            <button
              type="button"
              onClick={submitQuiz}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              <span>Selesaikan Evaluasi &amp; Lihat Hasil Akhir</span>
            </button>
          </div>
        )}

      </SectionCard>

      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-5 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Award className="w-7 h-7 text-emerald-300" aria-hidden="true" />
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-widest text-emerald-300 font-bold">
                {quizSubmitted ? 'Status Penyelesaian: 100% Tuntas (Selesai)' : 'Status: Evaluasi Belum Diselesaikan'}
              </span>
              <h3 className="text-lg sm:text-2xl font-extrabold">Rapor &amp; Ringkasan Capaian Belajar</h3>
              <p className="text-xs text-emerald-100/80">
                {studentProfile.name} ({studentProfile.className}) • {studentProfile.groupName}
              </p>
            </div>
          </div>

          {readOnly ? (
            <span className="inline-flex items-center gap-2 bg-white/10 text-emerald-100/80 text-xs font-semibold px-4 py-2.5 rounded-xl border border-white/15">
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Gunakan menu Cetak browser untuk menyimpan rapor.</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold px-4 py-2.5 rounded-xl border border-white/20 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Cetak / Simpan Rapor</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center">
            <span className="block text-[11px] text-emerald-200">Skor Kuis Evaluasi</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">
              {quizSubmitted ? quizScore : '-'}
            </span>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center">
            <span className="block text-[11px] text-emerald-200">Nilai LKPD</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">
              {teacherGrades.lkpd}
            </span>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center">
            <span className="block text-[11px] text-emerald-200">Nilai Eksperimen</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">
              {teacherGrades.eksperimen}
            </span>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center">
            <span className="block text-[11px] text-emerald-200">Nilai Produk 3R</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">
              {teacherGrades.produk}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-emerald-500/30 border border-emerald-400/50 rounded-2xl p-3.5 text-center">
            <span className="block text-[11px] text-emerald-100">Rata-rata KPS &amp; ESD</span>
            <span className="text-2xl font-extrabold text-white mt-1 block">
              {averageTeacherScore}
            </span>
          </div>
        </div>

        <div className="bg-white/10 border border-white/15 rounded-2xl p-4">
          <p className="text-xs font-bold text-emerald-200 flex items-center gap-1.5 mb-1.5">
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            <span>Umpan Balik &amp; Apresiasi Guru IPA:</span>
          </p>
          <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">
            &ldquo;{teacherGrades.appreciationNote}&rdquo;
          </p>
        </div>

        <p className="text-[11px] text-emerald-100/70">
          Catatan: Nilai LKPD, eksperimen, produk, dan presentasi diisi oleh Guru IPA melalui Mode
          Guru. Skor kuis dihitung otomatis dari 4 butir soal evaluasi.
        </p>
      </div>

    </div>
  );
}
