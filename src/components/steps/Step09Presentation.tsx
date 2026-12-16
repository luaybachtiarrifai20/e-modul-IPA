import { useState } from 'react';
import { GraduationCap, Heart, Send, Star } from 'lucide-react';
import { useModuleStore } from '../../store/useModuleStore';
import { useModuleReadOnly } from '../layout/ModuleReadOnlyContext';
import { SectionCard, StepHeader } from '../ui/primitives';
import { StepFooter } from '../layout/StepFooter';

export function Step09Presentation() {
  const studentProfile = useModuleStore((s) => s.studentProfile);
  const studentProduct = useModuleStore((s) => s.studentProduct);
  const peerProjects = useModuleStore((s) => s.peerProjects);
  const teacherGrades = useModuleStore((s) => s.teacherGrades);
  const addOwnComment = useModuleStore((s) => s.addOwnComment);
  const addPeerComment = useModuleStore((s) => s.addPeerComment);
  const likePeerProject = useModuleStore((s) => s.likePeerProject);
  const goToStep = useModuleStore((s) => s.goToStep);
  const completeAndNext = useModuleStore((s) => s.completeAndNext);
  const readOnly = useModuleReadOnly();

  const [ownComment, setOwnComment] = useState('');
  const [peerComments, setPeerComments] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <SectionCard className="space-y-6">
        <StepHeader
          badge="KPS 10: Mengomunikasikan Hasil"
          badgeClassName="text-indigo-700 bg-indigo-50 border-indigo-200"
          title="Ruang Presentasi & Galeri Virtual Karya Siswa"
          description="Presentasikan karya kelompokmu, tanggapi pertanyaan teman sejawat, dan simak apresiasi dari Guru IPA."
        />

        <div className="rounded-2xl border-2 border-emerald-400 bg-emerald-50/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
                Karya Kelompok Anda • {studentProfile.groupName}
              </span>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5">
                {studentProduct.title}
              </h3>
              <p className="text-xs text-slate-500">
                Anggota: {studentProfile.groupMembers} • Jenis: {studentProduct.type}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold bg-white border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl">
              <Star className="w-4 h-4" aria-hidden="true" />
              <span>{studentProduct.likes} Apresiasi</span>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {studentProduct.description}
          </p>

          <div className="bg-white rounded-xl border border-emerald-200 p-3.5 flex items-start gap-2.5">
            <GraduationCap className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="text-xs font-bold text-purple-900">
                Apresiasi &amp; Penilaian Guru IPA (Skor Produk: {teacherGrades.produk}/100):
              </span>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                {teacherGrades.appreciationNote}
              </p>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-800 mb-2">
              Diskusi &amp; Tanggapan Presentasi ({studentProduct.comments.length}):
            </p>
            <div className="space-y-1.5">
              {studentProduct.comments.map((comment, index) => (
                <div
                  key={`${comment.author}-${index}`}
                  className="bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs"
                >
                  <span className="font-bold text-emerald-800">{comment.author}: </span>
                  <span className="text-slate-700">{comment.text}</span>
                </div>
              ))}
            </div>
            {readOnly ? null : (
              <form
                className="flex gap-2 pt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addOwnComment(ownComment);
                  setOwnComment('');
                }}
              >
                <input
                  type="text"
                  value={ownComment}
                  onChange={(e) => setOwnComment(e.target.value)}
                  placeholder="Tuliskan tanggapan atau jawaban atas pertanyaan teman..."
                  aria-label="Tanggapan presentasi kelompok sendiri"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kirim</span>
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-800">
            Galeri Karya Kelompok Lain (Beri Pertanyaan / Apresiasi)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {peerProjects.map((peer) => (
              <div
                key={peer.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-teal-800 bg-teal-100 px-2.5 py-0.5 rounded-full">
                      {peer.groupName}
                    </span>
                    <span className="text-[11px] text-slate-500">{peer.productType}</span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">{peer.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{peer.summary}</p>
                  <div className="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                    <strong>Dampak ESD:</strong> {peer.esdHighlight}
                  </div>
                  {readOnly ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 bg-white border border-rose-200 px-2.5 py-1 rounded-lg">
                      <Heart className="w-3 h-3" aria-hidden="true" />
                      <span>{peer.likes} Suka</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => likePeerProject(peer.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-white border border-rose-200 px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      <Heart className="w-3 h-3" aria-hidden="true" />
                      <span>{peer.likes} Suka</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200/80">
                  {peer.comments.map((comment, index) => (
                    <div
                      key={`${peer.id}-${index}`}
                      className="bg-white p-2 rounded-lg border border-slate-200 text-[11px]"
                    >
                      <strong className="text-slate-800">{comment.author}: </strong>
                      <span className="text-slate-600">{comment.text}</span>
                    </div>
                  ))}

                  {readOnly ? null : (
                    <form
                      className="flex gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        addPeerComment(peer.id, peerComments[peer.id] ?? '');
                        setPeerComments({ ...peerComments, [peer.id]: '' });
                      }}
                    >
                      <input
                        type="text"
                        value={peerComments[peer.id] ?? ''}
                        onChange={(e) =>
                          setPeerComments({ ...peerComments, [peer.id]: e.target.value })
                        }
                        placeholder="Ajukan pertanyaan/komentar..."
                        aria-label={`Komentar untuk ${peer.groupName}`}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="submit"
                        className="bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Kirim
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <StepFooter
          onPrev={() => goToStep(8)}
          onNext={() => completeAndNext(10)}
          nextLabel="Lanjut ke Evaluasi & Hasil Akhir"
        />

      </SectionCard>
    </div>
  );
}
