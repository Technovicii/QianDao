import { describe, expect, it } from 'vitest';
import { StudyService } from './study-service.ts';

describe('domain state and resource invariants', () => {
  it('rotates tokens with an overlap and revokes old generations', () => {
    let now = 100000;
    const study = new StudyService({ clock: () => now, rotationMs: 15000, tokenLifetimeMs: 20000 });
    const date = (value: number) => new Date(value).toISOString();
    const session = study.createSession('admin', {
      title: 'Session',
      startAt: date(now),
      endAt: date(now + 60000),
      checkInStartAt: date(now - 1000),
      checkInEndAt: date(now + 50000),
    });
    study.setCheckIn('admin', session.id, true);
    const first = study.token('admin', session.id).token;
    now += 15000;
    const second = study.token('admin', session.id).token;
    expect(second).not.toBe(first);
    expect(study.checkIn('student-1', session.id, first).status).toBe('present');
    now += 5001;
    expect(() => study.checkIn('student-2', session.id, first)).toThrow();
    expect(study.checkIn('student-2', session.id, second).status).toBe('present');
    study.setCheckIn('admin', session.id, false);
    study.setCheckIn('admin', session.id, true);
    expect(() => study.checkIn('student-3', session.id, second)).toThrow();
  });
  it('accounts for in-flight uploads and releases reservations once', () => {
    const study = new StudyService({ imageBudget: 100 });
    const release = study.reserveUpload(90);
    expect(() => study.reserveUpload(11)).toThrow();
    release();
    release();
    const full = study.reserveUpload(100);
    expect(() => study.reserveUpload(1)).toThrow();
    full();
    expect(() => study.reserveUpload(101)).toThrow();
  });
  it('keeps manually assigned leave separate from approved requests', () => {
    let now = 100000;
    const study = new StudyService({ clock: () => now });
    const date = (value: number) => new Date(value).toISOString();
    const session = study.createSession('admin', {
      title: 'Session',
      startAt: date(now),
      endAt: date(now + 60000),
      checkInStartAt: date(now),
      checkInEndAt: date(now + 50000),
    });
    study.correct('admin', session.id, 'student-1', 'leave', 'Manual');
    now += 60001;
    expect(() =>
      study.submitMakeup('student-1', session.id, [
        { bytes: Buffer.from('test'), mime: 'image/png' },
      ]),
    ).toThrow();
    expect(study.myAttendance('student-1')[0].status).toBe('leave');
  });
});
