import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const tempDir = await fs.mkdtemp(
  path.resolve(process.cwd(), 'node_modules/.test-tmp-')
);

test.after(async () => {
  await fs.rm(tempDir, { recursive: true, force: true });
});

async function importComponent(relativeSrcPath) {
  const absInput = path.resolve(process.cwd(), relativeSrcPath);
  const outFile = path.join(
    tempDir,
    `${path.basename(relativeSrcPath, '.jsx')}-${Math.random().toString(36).slice(2)}.mjs`
  );

  await esbuild.build({
    entryPoints: [absInput],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react-dom', 'react-router-dom'],
  });

  return import(pathToFileURL(outFile).href);
}

test('CourseCard renders SKS, grade, semester, and attendance stats', async () => {
  const { CourseCard } = await importComponent('src/components/CourseCard.jsx');
  const html = renderToStaticMarkup(
    React.createElement(CourseCard, {
      course: {
        id: 1,
        nama: 'Basis Data',
        sks: 3,
        dosen: 'Dr. Budi',
        semester: '2026/2027 Ganjil',
        warna: '#4F46E5',
        nilai_huruf: 'A',
        hadir_count: 10,
        tidak_hadir_count: 1,
        target_pertemuan: 14,
        tugas_belum_selesai: 2,
        is_archived: false,
      },
      onEdit: () => {},
      onDelete: () => {},
      onToggleArchive: () => {},
      onAttendance: () => {},
    })
  );

  assert.match(html, /Basis Data/);
  assert.match(html, /3 SKS/);
  assert.match(html, /Nilai: A/);
  assert.match(html, /2026\/2027 Ganjil/);
  assert.match(html, /2 tugas belum selesai/);
});

test('TaskCard renders checklist subtasks and status controls', async () => {
  const { TaskCard } = await importComponent('src/components/TaskCard.jsx');
  const html = renderToStaticMarkup(
    React.createElement(TaskCard, {
      task: {
        id: 10,
        judul: 'Makalah Keamanan Web',
        deskripsi: 'Bahas XSS dan CSRF',
        deadline: '2026-12-20 23:59',
        prioritas: 'tinggi',
        status: 'doing',
        course_nama: 'Keamanan Informasi',
        course_warna: '#DC2626',
        subtasks: [
          { id: 1, judul: 'Cari referensi', is_done: true },
          { id: 2, judul: 'Tulis bab 2', is_done: false },
        ],
      },
      onStatusChange: () => {},
      onToggleSubtask: () => {},
      onEdit: () => {},
      onDelete: () => {},
    })
  );

  assert.match(html, /Makalah Keamanan Web/);
  assert.match(html, /Checklist \(1\/2\)/);
  assert.match(html, /Cari referensi/);
  assert.match(html, /Tulis bab 2/);
});

test('TaskKanban renders 3 status columns and groups tasks cleanly', async () => {
  const { TaskKanban } = await importComponent('src/components/TaskKanban.jsx');
  const html = renderToStaticMarkup(
    React.createElement(TaskKanban, {
      tasks: [
        {
          id: 1,
          judul: 'Tugas Todo',
          deadline: '2026-12-20 10:00',
          prioritas: 'sedang',
          status: 'todo',
        },
        {
          id: 2,
          judul: 'Tugas Done',
          deadline: '2026-12-18 10:00',
          prioritas: 'rendah',
          status: 'done',
        },
      ],
      onStatusChange: () => {},
      onEdit: () => {},
      onDelete: () => {},
    })
  );

  assert.match(html, /Belum/);
  assert.match(html, /Dikerjakan/);
  assert.match(html, /Selesai/);
  assert.match(html, /Tugas Todo/);
  assert.match(html, /Tugas Done/);
  assert.match(html, /Dikerjakan →/);
  assert.match(html, /Selesai →/);
  assert.match(html, /← Belum/);
});

test('TaskCalendar renders monthly grid and day detail section', async () => {
  const { TaskCalendar } = await importComponent(
    'src/components/TaskCalendar.jsx'
  );
  const html = renderToStaticMarkup(
    React.createElement(TaskCalendar, {
      tasks: [],
      onStatusChange: () => {},
      onToggleSubtask: () => {},
      onEdit: () => {},
      onDelete: () => {},
    })
  );

  assert.match(html, /Hari ini/);
  assert.match(html, /Tugas pada/);
});

test('PasswordInput and DashboardSkeleton render accessible UI markup', async () => {
  const { PasswordInput } = await importComponent(
    'src/components/PasswordInput.jsx'
  );
  const { DashboardSkeleton } = await importComponent(
    'src/components/Skeleton.jsx'
  );

  const passHtml = renderToStaticMarkup(
    React.createElement(PasswordInput, {
      id: 'pwd-test',
      value: 'rahasia',
      onChange: () => {},
    })
  );
  assert.match(passHtml, /type="password"/);
  assert.match(passHtml, /Tampilkan password/);

  const skelHtml = renderToStaticMarkup(React.createElement(DashboardSkeleton));
  assert.match(skelHtml, /aria-busy="true"/);
  assert.match(skelHtml, /skeleton-box/);
});

test('CourseForm uses readable Indonesian color names for screen readers', async () => {
  const { CourseForm } = await importComponent('src/components/CourseForm.jsx');
  const html = renderToStaticMarkup(
    React.createElement(CourseForm, {
      onSubmit: () => {},
      onCancel: () => {},
    })
  );

  assert.match(html, /aria-label="Warna Indigo"/);
  assert.match(html, /aria-label="Warna Teal"/);
  assert.doesNotMatch(html, /aria-label="Warna #/);
});

test('CardGridSkeleton uses custom page-specific aria-label', async () => {
  const { CardGridSkeleton } = await importComponent('src/components/Skeleton.jsx');
  const html = renderToStaticMarkup(
    React.createElement(CardGridSkeleton, {
      count: 2,
      label: 'Memuat daftar mata kuliah...',
    })
  );

  assert.match(html, /aria-label="Memuat daftar mata kuliah..."/);
});
