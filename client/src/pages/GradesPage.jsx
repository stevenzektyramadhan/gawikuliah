import { useMemo, useState } from 'react';
import { getCoursesApi, updateCourseGradeApi } from '../api/courses.js';
import { useFetch } from '../hooks/useFetch.js';
import {
  GRADE_OPTIONS,
  calculateGpaSummary,
  calculateTargetExamScore,
  scoreToLetterGrade,
} from '../utils/gpa.js';
import { useToast } from '../components/Toast.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { DashboardSkeleton } from '../components/Skeleton.jsx';

export function GradesPage() {
  const { showToast } = useToast();
  const { data, initialLoading, hasLoaded, error, refetch } = useFetch(
    getCoursesApi,
    {
      courses: [],
    }
  );
  const [updatingId, setUpdatingId] = useState(null);

  // State kalkulator simulasi nilai mata kuliah
  const [tugasWeight, setTugasWeight] = useState('30');
  const [tugasScore, setTugasScore] = useState('85');
  const [utsWeight, setUtsWeight] = useState('30');
  const [utsScore, setUtsScore] = useState('80');
  const [uasWeight, setUasWeight] = useState('40');
  const [targetFinal, setTargetFinal] = useState('85');

  const courses = data?.courses || [];
  const summary = useMemo(() => calculateGpaSummary(courses), [courses]);

  const simulation = useMemo(() => {
    const hasTugasScore = tugasScore.trim() !== '';
    const hasUtsScore = utsScore.trim() !== '';
    const hasTarget = targetFinal.trim() !== '';

    const wTugas = Number(tugasWeight) || 0;
    const sTugas = hasTugasScore ? Number(tugasScore) || 0 : 0;
    const wUts = Number(utsWeight) || 0;
    const sUts = hasUtsScore ? Number(utsScore) || 0 : 0;
    const wUas = Number(uasWeight) || 0;
    const target = hasTarget ? Number(targetFinal) || 0 : 0;

    const totalWeight = wTugas + wUts + wUas;
    const currentWeighted = (wTugas * sTugas + wUts * sUts) / 100;
    const hasAnyScore = hasTugasScore || hasUtsScore;
    const isReady =
      totalWeight === 100 && hasAnyScore && hasTarget && wUas > 0;
    const targetLetter = hasTarget ? scoreToLetterGrade(target) : null;
    const result = calculateTargetExamScore(currentWeighted, wUas, target);

    return {
      totalWeight,
      currentWeighted: Number(currentWeighted.toFixed(1)),
      isReady,
      targetLetter,
      ...result,
    };
  }, [tugasWeight, tugasScore, utsWeight, utsScore, uasWeight, targetFinal]);

  async function handleGradeChange(course, nextLetter) {
    setUpdatingId(course.id);
    try {
      await updateCourseGradeApi(course.id, {
        nilai_huruf: nextLetter || null,
        nilai_angka: course.nilai_angka ?? null,
      });
      showToast(`Nilai ${course.nama} diperbarui.`);
      await refetch();
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui nilai.', 'error');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">IPK & Nilai</h1>
          <p className="page-subtitle">
            Pantau IPK, IPS per semester, dan simulasi target nilai ujian.
          </p>
        </div>
      </header>

      {initialLoading && (
        <DashboardSkeleton label="Memuat data IPK & nilai..." />
      )}

      {!initialLoading && error && !hasLoaded && (
        <section className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={refetch}>
            Coba lagi
          </button>
        </section>
      )}

      {hasLoaded && (
        <>
          <section className="stats-grid" aria-label="Ringkasan IPK">
            <div className="card stat-card">
              <span className="stat-label">IPK</span>
              <span className="stat-value stat-value-success">
                {summary.ipk !== null ? summary.ipk.toFixed(2) : '-'}
              </span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">SKS Bernilai</span>
              <span className="stat-value">{summary.totalSksGraded}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Total SKS Tercatat</span>
              <span className="stat-value">{summary.totalSksAll}</span>
            </div>
            <div className="card stat-card">
              <span className="stat-label">Jumlah Semester</span>
              <span className="stat-value">{summary.semesters.length}</span>
            </div>
          </section>

          <div className="profile-grid">
            <section className="card" aria-labelledby="semester-grades-heading">
              <h2 id="semester-grades-heading" className="section-title">
                Nilai per Semester
              </h2>
              <p className="page-subtitle" style={{ marginBottom: 'var(--space-4)' }}>
                Pilih nilai huruf untuk setiap mata kuliah (termasuk mata kuliah diarsipkan).
              </p>

              {courses.length === 0 ? (
                <EmptyState
                  title="Belum ada mata kuliah"
                  description="Tambahkan mata kuliah terlebih dahulu di menu Mata Kuliah."
                />
              ) : (
                <div className="simple-list">
                  {summary.semesters.map((sem) => (
                    <div key={sem.semester} className="semester-grade-box">
                      <div className="section-header" style={{ marginBottom: 'var(--space-2)' }}>
                        <h3 className="preference-title">{sem.semester}</h3>
                        <span className="badge badge-primary">
                          IPS:{' '}
                          {sem.ips !== null ? sem.ips.toFixed(2) : '-'}
                        </span>
                      </div>

                      <div className="simple-list">
                        {sem.courses.map((course) => (
                          <div key={course.id} className="grade-course-row">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="course-chip">
                                <span
                                  className="course-dot"
                                  style={{ backgroundColor: course.warna }}
                                  aria-hidden="true"
                                />
                                <strong>{course.nama}</strong>
                                <span className="attendance-note">
                                  {' '}• {course.sks} SKS
                                  {course.is_archived ? ' • Diarsipkan' : ''}
                                </span>
                              </div>
                            </div>
                            <div style={{ minWidth: '8rem' }}>
                              <label
                                htmlFor={`grade-${course.id}`}
                                className="sr-only"
                              >
                                Nilai {course.nama}
                              </label>
                              <select
                                id={`grade-${course.id}`}
                                className="form-select"
                                value={course.nilai_huruf || ''}
                                disabled={updatingId === course.id}
                                onChange={(e) =>
                                  handleGradeChange(course, e.target.value)
                                }
                              >
                                <option value="">Belum dinilai</option>
                                {GRADE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card" aria-labelledby="target-calc-heading">
              <h2 id="target-calc-heading" className="section-title">
                Simulasi Target Nilai UAS
              </h2>
              <p className="page-subtitle" style={{ marginBottom: 'var(--space-4)' }}>
                Hitung nilai UAS minimum untuk mencapai target nilai akhir mata kuliah.
              </p>

              <div className="form">
                <div className="form-row form-row-2">
                  <div className="form-field">
                    <label htmlFor="calc-tugas-w" className="form-label">
                      Bobot Tugas (%)
                    </label>
                    <input
                      id="calc-tugas-w"
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      value={tugasWeight}
                      onChange={(e) => setTugasWeight(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="calc-tugas-s" className="form-label">
                      Rata-rata Tugas
                    </label>
                    <input
                      id="calc-tugas-s"
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      value={tugasScore}
                      onChange={(e) => setTugasScore(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row form-row-2">
                  <div className="form-field">
                    <label htmlFor="calc-uts-w" className="form-label">
                      Bobot UTS (%)
                    </label>
                    <input
                      id="calc-uts-w"
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      value={utsWeight}
                      onChange={(e) => setUtsWeight(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="calc-uts-s" className="form-label">
                      Nilai UTS
                    </label>
                    <input
                      id="calc-uts-s"
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      value={utsScore}
                      onChange={(e) => setUtsScore(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-row form-row-2">
                  <div className="form-field">
                    <label htmlFor="calc-uas-w" className="form-label">
                      Bobot UAS (%)
                    </label>
                    <input
                      id="calc-uas-w"
                      type="number"
                      min={1}
                      max={100}
                      className="form-input"
                      value={uasWeight}
                      onChange={(e) => setUasWeight(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="calc-target" className="form-label">
                      Target Nilai Akhir
                    </label>
                    <input
                      id="calc-target"
                      type="number"
                      min={0}
                      max={100}
                      className="form-input"
                      value={targetFinal}
                      onChange={(e) => setTargetFinal(e.target.value)}
                    />
                  </div>
                </div>

                <div className="attendance-box">
                  {simulation.totalWeight !== 100 && (
                    <p className="field-error">
                      Total bobot saat ini {simulation.totalWeight}%, sesuaikan hingga tepat 100%.
                    </p>
                  )}
                  {!simulation.isReady ? (
                    <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
                      Lengkapi bobot dan nilai untuk melihat estimasi.
                    </p>
                  ) : (
                    <>
                      <div className="attendance-header">
                        <span>Poin Terkumpul: {simulation.currentWeighted}</span>
                        {simulation.targetLetter && (
                          <span className="badge badge-primary">
                            Estimasi huruf target: {simulation.targetLetter}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: 0, fontWeight: 700 }}>
                        {simulation.alreadyMet
                          ? 'Target sudah tercapai bahkan sebelum UAS.'
                          : simulation.possible
                            ? `Nilai UAS minimal yang dibutuhkan: ${simulation.needed}`
                            : `Butuh ${simulation.needed} di UAS (melebihi 100, target sulit tercapai).`}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default GradesPage;
