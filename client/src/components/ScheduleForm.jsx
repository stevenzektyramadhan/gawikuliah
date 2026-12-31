import { useState } from 'react';
import { DAYS } from '../utils/constants.js';
import { getTodayHari } from '../utils/date.js';

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function ScheduleForm({
  courses,
  initialData = null,
  submitting = false,
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [courseId, setCourseId] = useState(
    initialData?.course_id
      ? String(initialData.course_id)
      : courses[0]
        ? String(courses[0].id)
        : ''
  );
  const [hari, setHari] = useState(
    initialData?.hari ? String(initialData.hari) : String(getTodayHari())
  );
  const [jamMulai, setJamMulai] = useState(initialData?.jam_mulai || '08:00');
  const [jamSelesai, setJamSelesai] = useState(
    initialData?.jam_selesai || '09:40'
  );
  const [ruangan, setRuangan] = useState(initialData?.ruangan || '');
  const [linkKelas, setLinkKelas] = useState(initialData?.link_kelas || '');
  const [touched, setTouched] = useState({});

  const errors = {};
  if (!courseId) {
    errors.course_id = 'Mata kuliah wajib dipilih.';
  }
  if (!hari) {
    errors.hari = 'Hari wajib dipilih.';
  }
  if (!jamMulai) {
    errors.jam_mulai = 'Jam mulai wajib diisi.';
  }
  if (!jamSelesai) {
    errors.jam_selesai = 'Jam selesai wajib diisi.';
  } else if (jamMulai && jamSelesai <= jamMulai) {
    errors.jam_selesai = 'Jam selesai harus lebih besar dari jam mulai.';
  }
  if (ruangan.trim().length > 100) {
    errors.ruangan = 'Ruangan maksimal 100 karakter.';
  }
  const trimmedLink = linkKelas.trim();
  if (trimmedLink) {
    if (trimmedLink.length > 300) {
      errors.link_kelas = 'Link kelas maksimal 300 karakter.';
    } else if (!isValidHttpUrl(trimmedLink)) {
      errors.link_kelas = 'Link kelas harus diawali http:// atau https://.';
    }
  }

  const isValid = Object.keys(errors).length === 0;

  function handleSubmit(event) {
    event.preventDefault();
    setTouched({
      course_id: true,
      hari: true,
      jam_mulai: true,
      jam_selesai: true,
      ruangan: true,
      link_kelas: true,
    });
    if (!isValid || submitting) {
      return;
    }

    onSubmit({
      course_id: Number(courseId),
      hari: Number(hari),
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      ruangan: ruangan.trim() || null,
      link_kelas: trimmedLink || null,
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
        <label htmlFor="schedule-course" className="form-label">
          Mata Kuliah
        </label>
        <select
          id="schedule-course"
          className={`form-select${touched.course_id && errors.course_id ? ' form-input-error' : ''}`}
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, course_id: true }))}
          required
        >
          <option value="">Pilih mata kuliah</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.nama}
            </option>
          ))}
        </select>
        {touched.course_id && errors.course_id && (
          <p className="field-error">{errors.course_id}</p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="schedule-hari" className="form-label">
          Hari
        </label>
        <select
          id="schedule-hari"
          className="form-select"
          value={hari}
          onChange={(e) => setHari(e.target.value)}
          required
        >
          {DAYS.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-row form-row-2">
        <div className="form-field">
          <label htmlFor="schedule-start" className="form-label">
            Jam Mulai
          </label>
          <input
            id="schedule-start"
            type="time"
            className={`form-input${touched.jam_mulai && errors.jam_mulai ? ' form-input-error' : ''}`}
            value={jamMulai}
            onChange={(e) => setJamMulai(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, jam_mulai: true }))}
            required
          />
          {touched.jam_mulai && errors.jam_mulai && (
            <p className="field-error">{errors.jam_mulai}</p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="schedule-end" className="form-label">
            Jam Selesai
          </label>
          <input
            id="schedule-end"
            type="time"
            className={`form-input${(touched.jam_selesai || jamSelesai <= jamMulai) && errors.jam_selesai ? ' form-input-error' : ''}`}
            value={jamSelesai}
            onChange={(e) => {
              setJamSelesai(e.target.value);
              setTouched((prev) => ({ ...prev, jam_selesai: true }));
            }}
            required
          />
          {(touched.jam_selesai || (jamMulai && jamSelesai <= jamMulai)) &&
            errors.jam_selesai && (
              <p className="field-error">{errors.jam_selesai}</p>
            )}
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="schedule-room" className="form-label">
          Ruangan (opsional)
        </label>
        <input
          id="schedule-room"
          type="text"
          className="form-input"
          value={ruangan}
          onChange={(e) => setRuangan(e.target.value)}
          placeholder="Contoh: Lab 2 / Gedung B R301"
          maxLength={100}
        />
        {touched.ruangan && errors.ruangan && (
          <p className="field-error">{errors.ruangan}</p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="schedule-link" className="form-label">
          Link Kelas / LMS (opsional)
        </label>
        <input
          id="schedule-link"
          type="url"
          className={`form-input${touched.link_kelas && errors.link_kelas ? ' form-input-error' : ''}`}
          value={linkKelas}
          onChange={(e) => setLinkKelas(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, link_kelas: true }))}
          placeholder="https://meet.google.com/..."
          maxLength={300}
        />
        {touched.link_kelas && errors.link_kelas && (
          <p className="field-error">{errors.link_kelas}</p>
        )}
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
              : 'Tambah Jadwal'}
        </button>
      </div>
    </form>
  );
}

export default ScheduleForm;
