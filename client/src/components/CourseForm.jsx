import { useState } from 'react';
import { COURSE_COLORS, COURSE_COLOR_NAMES } from '../utils/constants.js';
import { GRADE_OPTIONS } from '../utils/gpa.js';

export function CourseForm({
  initialData = null,
  submitting = false,
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [nama, setNama] = useState(initialData?.nama || '');
  const [sks, setSks] = useState(
    initialData?.sks ? String(initialData.sks) : '3'
  );
  const [dosen, setDosen] = useState(initialData?.dosen || '');
  const [semester, setSemester] = useState(initialData?.semester || '');
  const [targetPertemuan, setTargetPertemuan] = useState(
    initialData?.target_pertemuan ? String(initialData.target_pertemuan) : '14'
  );
  const [nilaiHuruf, setNilaiHuruf] = useState(initialData?.nilai_huruf || '');
  const [warna, setWarna] = useState(initialData?.warna || COURSE_COLORS[0]);
  const [touched, setTouched] = useState({});

  const errors = {};
  const trimmedNama = nama.trim();
  const parsedSks = Number(sks);
  const parsedTarget = Number(targetPertemuan);

  if (!trimmedNama) {
    errors.nama = 'Nama mata kuliah wajib diisi.';
  } else if (trimmedNama.length > 100) {
    errors.nama = 'Nama mata kuliah maksimal 100 karakter.';
  }

  if (!Number.isInteger(parsedSks) || parsedSks < 1 || parsedSks > 6) {
    errors.sks = 'SKS harus berupa angka antara 1 sampai 6.';
  }

  if (dosen.trim().length > 100) {
    errors.dosen = 'Nama dosen maksimal 100 karakter.';
  }

  if (semester.trim().length > 40) {
    errors.semester = 'Semester maksimal 40 karakter.';
  }

  if (
    !Number.isInteger(parsedTarget) ||
    parsedTarget < 1 ||
    parsedTarget > 32
  ) {
    errors.target_pertemuan = 'Target pertemuan harus antara 1 sampai 32.';
  }

  const isValid = Object.keys(errors).length === 0;

  function handleSubmit(event) {
    event.preventDefault();
    setTouched({
      nama: true,
      sks: true,
      dosen: true,
      semester: true,
      target_pertemuan: true,
    });
    if (!isValid || submitting) {
      return;
    }

    onSubmit({
      nama: trimmedNama,
      sks: parsedSks,
      dosen: dosen.trim() || null,
      semester: semester.trim() || null,
      target_pertemuan: parsedTarget,
      nilai_huruf: nilaiHuruf || null,
      warna,
    });
  }

  return (
    <form className="modal-form" onSubmit={handleSubmit} noValidate>
      <div className="modal-body form">
      {serverError && (
        <div className="form-banner-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="form-field">
        <label htmlFor="course-nama" className="form-label">
          Nama Mata Kuliah
        </label>
        <input
          id="course-nama"
          type="text"
          className={`form-input${touched.nama && errors.nama ? ' form-input-error' : ''}`}
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, nama: true }))}
          placeholder="Contoh: Pemrograman Web"
          maxLength={100}
          required
        />
        {touched.nama && errors.nama && (
          <p className="field-error">{errors.nama}</p>
        )}
      </div>

      <div className="form-row form-row-2">
        <div className="form-field">
          <label htmlFor="course-sks" className="form-label">
            SKS
          </label>
          <input
            id="course-sks"
            type="number"
            min={1}
            max={6}
            className={`form-input${touched.sks && errors.sks ? ' form-input-error' : ''}`}
            value={sks}
            onChange={(e) => setSks(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, sks: true }))}
            required
          />
          {touched.sks && errors.sks && (
            <p className="field-error">{errors.sks}</p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="course-target" className="form-label">
            Target Pertemuan
          </label>
          <input
            id="course-target"
            type="number"
            min={1}
            max={32}
            className={`form-input${touched.target_pertemuan && errors.target_pertemuan ? ' form-input-error' : ''}`}
            value={targetPertemuan}
            onChange={(e) => setTargetPertemuan(e.target.value)}
            onBlur={() =>
              setTouched((prev) => ({ ...prev, target_pertemuan: true }))
            }
            required
          />
          {touched.target_pertemuan && errors.target_pertemuan && (
            <p className="field-error">{errors.target_pertemuan}</p>
          )}
        </div>
      </div>

      <div className="form-row form-row-2">
        <div className="form-field">
          <label htmlFor="course-dosen" className="form-label">
            Dosen (opsional)
          </label>
          <input
            id="course-dosen"
            type="text"
            className={`form-input${touched.dosen && errors.dosen ? ' form-input-error' : ''}`}
            value={dosen}
            onChange={(e) => setDosen(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, dosen: true }))}
            placeholder="Contoh: Dr. Andi"
            maxLength={100}
          />
          {touched.dosen && errors.dosen && (
            <p className="field-error">{errors.dosen}</p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="course-semester" className="form-label">
            Semester (opsional)
          </label>
          <input
            id="course-semester"
            type="text"
            className={`form-input${touched.semester && errors.semester ? ' form-input-error' : ''}`}
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, semester: true }))}
            placeholder="Contoh: 2026/2027 Ganjil"
            maxLength={40}
          />
          {touched.semester && errors.semester && (
            <p className="field-error">{errors.semester}</p>
          )}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="course-grade" className="form-label">
          Nilai Akhir (opsional)
        </label>
        <select
          id="course-grade"
          className="form-select"
          value={nilaiHuruf}
          onChange={(e) => setNilaiHuruf(e.target.value)}
        >
          <option value="">Belum ada nilai</option>
          {GRADE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <span className="form-label">Warna Penanda</span>
        <div
          className="color-palette"
          role="radiogroup"
          aria-label="Pilih warna mata kuliah"
        >
          {COURSE_COLORS.map((hex) => {
            const colorName = COURSE_COLOR_NAMES[hex] || hex;
            return (
              <button
                key={hex}
                type="button"
                role="radio"
                aria-checked={warna === hex}
                aria-label={`Warna ${colorName}`}
                title={colorName}
                className={`color-swatch${warna === hex ? ' selected' : ''}`}
                style={{ backgroundColor: hex }}
                onClick={() => setWarna(hex)}
              >
                {warna === hex ? '✓' : ''}
              </button>
            );
          })}
        </div>
      </div>
      </div>

      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!isValid || submitting}
        >
          {submitting
            ? 'Menyimpan...'
            : initialData
              ? 'Simpan Perubahan'
              : 'Tambah Mata Kuliah'}
        </button>
      </div>
    </form>
  );
}

export default CourseForm;
