import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateId,
  formatDateTimeId,
  formatTimeId,
  formatTodayLongId,
  getDeadlineInfo,
  getDefaultTaskDeadline,
  getLocalNow,
  getScheduleTimeStatus,
  getTodayHari,
} from '../src/utils/date.js';
import { buildSchedulesIcs } from '../src/utils/ics.js';
import {
  buildCalendarDays,
  groupTasksByDate,
  toDateKey,
} from '../src/utils/calendar.js';
import {
  calculateGpaSummary,
  calculateTargetExamScore,
  scoreToLetterGrade,
} from '../src/utils/gpa.js';

test('date helpers format Indonesian timestamps and deadline tones accurately', () => {
  const now = new Date(2026, 11, 16, 10, 0, 0); // 16 Des 2026 10:00
  assert.equal(getLocalNow(now), '2026-12-16 10:00');
  assert.equal(getDefaultTaskDeadline(now), '2026-12-17 23:59');
  assert.equal(getTodayHari(now), 3); // Rabu
  assert.equal(formatTimeId('09:00'), '09.00');
  assert.equal(formatDateId('2027-01-02'), '2 Jan 2027');
  assert.equal(formatDateTimeId('2026-12-16 23:59'), '16 Des 2026, 23.59');
  assert.equal(formatDateTimeId('2027-01-02 09:00'), '2 Jan 2027, 09.00');

  const done = getDeadlineInfo('2026-12-10 10:00', 'done', now);
  assert.deepEqual(done, { text: 'Selesai', tone: 'done' });

  const overdue = getDeadlineInfo('2026-12-14 10:00', 'todo', now);
  assert.deepEqual(overdue, { text: 'Terlambat 2 hari', tone: 'overdue' });

  const soon = getDeadlineInfo('2026-12-16 20:00', 'doing', now);
  assert.deepEqual(soon, { text: 'Hari ini, 20.00', tone: 'soon' });

  const tomorrow = getDeadlineInfo('2026-12-17 09:00', 'todo', now);
  assert.deepEqual(tomorrow, { text: 'Besok, 09.00', tone: 'soon' });

  const twoDays = getDeadlineInfo('2026-12-18 09:00', 'todo', now); // 47 jam lagi
  assert.deepEqual(twoDays, { text: '2 hari lagi', tone: 'soon' });
});

test('buildSchedulesIcs generates valid RFC 5545 recurring events', () => {
  const ref = new Date(2026, 11, 16, 10, 0, 0);
  const ics = buildSchedulesIcs(
    [
      {
        id: 7,
        course_nama: 'Basis Data, Lanjut',
        hari: 3,
        jam_mulai: '08:00',
        jam_selesai: '09:40',
        ruangan: 'Lab 2; Lt 3',
        link_kelas: 'https://meet.google.com/xyz',
      },
    ],
    ref
  );

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /SUMMARY:Basis Data\\, Lanjut/);
  assert.match(ics, /LOCATION:Lab 2\\; Lt 3/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=WE/);
  assert.match(ics, /DTSTART:20261216T080000/);
  assert.match(ics, /DTEND:20261216T094000/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test('calendar helpers build 42-cell Monday-first month grid and group tasks', () => {
  const cells = buildCalendarDays(2026, 11); // Desember 2026
  assert.equal(cells.length, 42);
  assert.equal(toDateKey(2026, 11, 16), '2026-12-16');

  const grouped = groupTasksByDate([
    { id: 1, deadline: '2026-12-16 23:59' },
    { id: 2, deadline: '2026-12-16 12:00' },
  ]);
  assert.equal(grouped.get('2026-12-16')?.length, 2);
});

test('gpa helpers compute weighted IPS/IPK and UAS target score accurately', () => {
  const summary = calculateGpaSummary([
    { id: 1, nama: 'Matkul A', sks: 3, semester: 'Sem 1', nilai_huruf: 'A' },
    { id: 2, nama: 'Matkul B', sks: 3, semester: 'Sem 1', nilai_huruf: 'B' },
    { id: 3, nama: 'Matkul C', sks: 2, semester: 'Sem 2', nilai_huruf: null },
  ]);

  assert.equal(summary.ipk, 3.5);
  assert.equal(summary.totalSksGraded, 6);
  assert.equal(summary.totalSksAll, 8);
  assert.equal(summary.semesters[0].ips, 3.5);
  assert.equal(summary.semesters[1].ips, null);

  const exam = calculateTargetExamScore(50, 40, 82);
  assert.equal(exam.needed, 80);
  assert.equal(exam.possible, true);

  assert.equal(scoreToLetterGrade(85), 'A');
  assert.equal(scoreToLetterGrade(80), 'A-');
  assert.equal(scoreToLetterGrade(70), 'B');
  assert.equal(scoreToLetterGrade(40), 'D');
  assert.equal(scoreToLetterGrade(30), 'E');
});

test('schedule time status detects live, upcoming, and done classes', () => {
  const now = new Date(2026, 11, 16, 10, 30, 0); // 10:30
  assert.equal(formatTodayLongId(now), 'Rabu, 16 Des 2026');
  assert.equal(getScheduleTimeStatus('08:00', '09:40', now), 'done');
  assert.equal(getScheduleTimeStatus('10:00', '11:40', now), 'live');
  assert.equal(getScheduleTimeStatus('13:00', '14:40', now), 'upcoming');
});
