export const GRADE_POINTS = {
  A: 4.0,
  'A-': 3.7,
  AB: 3.5,
  'B+': 3.3,
  B: 3.0,
  'B-': 2.7,
  BC: 2.5,
  'C+': 2.3,
  C: 2.0,
  D: 1.0,
  E: 0.0,
};

export const GRADE_OPTIONS = Object.entries(GRADE_POINTS).map(
  ([letter, points]) => ({
    value: letter,
    label: `${letter} (${points.toFixed(1)})`,
    points,
  })
);

export function getGradePoint(nilaiHuruf) {
  if (!nilaiHuruf || typeof nilaiHuruf !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(GRADE_POINTS, nilaiHuruf)
    ? GRADE_POINTS[nilaiHuruf]
    : null;
}

export function calculateGpaSummary(courses) {
  let totalPoints = 0;
  let totalSksGraded = 0;
  let totalSksAll = 0;

  const bySemester = new Map();

  for (const course of courses) {
    const sks = Number(course.sks || 0);
    totalSksAll += sks;

    const semName = course.semester?.trim() || 'Tanpa Semester';
    if (!bySemester.has(semName)) {
      bySemester.set(semName, {
        semester: semName,
        courses: [],
        gradedSks: 0,
        qualityPoints: 0,
      });
    }
    const semEntry = bySemester.get(semName);
    semEntry.courses.push(course);

    const point = getGradePoint(course.nilai_huruf);
    if (point !== null && sks > 0) {
      totalPoints += point * sks;
      totalSksGraded += sks;
      semEntry.qualityPoints += point * sks;
      semEntry.gradedSks += sks;
    }
  }

  const semesters = Array.from(bySemester.values())
    .map((item) => ({
      semester: item.semester,
      courses: item.courses,
      gradedSks: item.gradedSks,
      ips:
        item.gradedSks > 0
          ? Number((item.qualityPoints / item.gradedSks).toFixed(2))
          : null,
    }))
    .sort((a, b) => a.semester.localeCompare(b.semester));

  const ipk =
    totalSksGraded > 0
      ? Number((totalPoints / totalSksGraded).toFixed(2))
      : null;

  return {
    ipk,
    totalSksGraded,
    totalSksAll,
    semesters,
  };
}

export function scoreToLetterGrade(score) {
  const num = Number(score);
  if (!Number.isFinite(num)) return null;
  if (num >= 85) return 'A';
  if (num >= 80) return 'A-';
  if (num >= 75) return 'B+';
  if (num >= 70) return 'B';
  if (num >= 65) return 'B-';
  if (num >= 60) return 'C+';
  if (num >= 55) return 'C';
  if (num >= 40) return 'D';
  return 'E';
}

export function calculateTargetExamScore(
  currentWeightedScore,
  remainingWeightPercent,
  targetFinalScore
) {
  if (remainingWeightPercent <= 0) {
    return { possible: currentWeightedScore >= targetFinalScore, needed: 0 };
  }
  const needed =
    ((targetFinalScore - currentWeightedScore) / remainingWeightPercent) * 100;
  return {
    needed: Number(needed.toFixed(1)),
    possible: needed <= 100,
    alreadyMet: needed <= 0,
  };
}
