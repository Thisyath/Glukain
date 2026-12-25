import { prisma } from '../lib/prisma';
import { env } from '../config/env';

const ALL_DAYS = 127;

const MED_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** @db.Time disimpan sebagai Date 1970-01-01 dengan jam UTC. */
function timeToDate(hhmm: string): Date {
  const [hour, minute] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hour, minute, 0));
}

function dateToTime(value: Date): string {
  const hour = String(value.getUTCHours()).padStart(2, '0');
  const minute = String(value.getUTCMinutes()).padStart(2, '0');
  return `${hour}:${minute}`;
}

function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function endOfToday(): Date {
  const tomorrow = startOfToday();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow;
}

function dayBit(date: Date): number {
  return 1 << date.getDay();
}

function invalid(message: string) {
  return Object.assign(new Error(message), { code: 'VALIDATION_ERROR', status: 400 });
}

function notFound() {
  return Object.assign(new Error('Obat tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
}

export interface MedicationInput {
  name: string;
  dose: string;
  times: string[];
}

export class MedicationService {
  /** Buat catatan minum hari ini untuk setiap jadwal yang berlaku. */
  private async ensureTodayLogs(userId: string): Promise<void> {
    const today = startOfToday();
    const schedules = await prisma.medicationSchedule.findMany({
      where: { medication: { userId, isActive: true } },
    });

    const rows = schedules
      .filter((schedule) => (schedule.daysOfWeek & dayBit(today)) !== 0)
      .map((schedule) => {
        const scheduledFor = new Date(today);
        scheduledFor.setHours(
          schedule.timeOfDay.getUTCHours(),
          schedule.timeOfDay.getUTCMinutes(),
          0,
          0
        );
        return { userId, scheduleId: schedule.id, scheduledFor };
      });

    if (rows.length === 0) return;

    await prisma.medicationLog.createMany({ data: rows, skipDuplicates: true });
  }

  async getOverview(userId: string) {
    await this.ensureTodayLogs(userId);

    const since = startOfToday();
    since.setDate(since.getDate() - 6);

    const [medications, logs, weekly] = await Promise.all([
      prisma.medication.findMany({
        where: { userId },
        include: { schedules: { orderBy: { timeOfDay: 'asc' } } },
        orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.medicationLog.findMany({
        where: { userId, scheduledFor: { gte: startOfToday(), lt: endOfToday() } },
        include: { schedule: { include: { medication: true } } },
        orderBy: { scheduledFor: 'asc' },
      }),
      prisma.medicationLog.findMany({
        where: { userId, scheduledFor: { gte: since, lt: endOfToday() } },
        select: { status: true },
      }),
    ]);

    return {
      medications: medications.map((med) => ({
        id: med.id,
        name: med.name,
        dose: med.dose,
        isActive: med.isActive,
        source: med.source,
        createdAt: med.createdAt,
        times: med.schedules.map((schedule) => dateToTime(schedule.timeOfDay)),
      })),
      today: logs
        .filter((log) => log.schedule.medication.isActive)
        .map((log) => ({
          logId: log.id,
          medicationId: log.schedule.medicationId,
          medicationName: log.schedule.medication.name,
          dose: log.schedule.medication.dose,
          scheduledFor: log.scheduledFor,
          time: dateToTime(log.schedule.timeOfDay),
          status: log.status,
          confirmedAt: log.confirmedAt,
        })),
      weekly: {
        total: weekly.length,
        confirmed: weekly.filter((log) => log.status === 'CONFIRMED').length,
      },
    };
  }

  private validateTimes(times: string[]): string[] {
    if (!Array.isArray(times) || times.length === 0) {
      throw invalid('Tambahkan minimal satu jam minum obat');
    }
    if (times.length > env.medication.maxTimesPerDay) {
      throw invalid(`Maksimal ${env.medication.maxTimesPerDay} jam minum untuk satu obat`);
    }
    if (times.some((time) => !MED_TIME.test(time))) {
      throw invalid('Format jam harus HH:MM');
    }
    // buang duplikat, urutkan
    return [...new Set(times)].sort();
  }

  async create(userId: string, input: MedicationInput) {
    const times = this.validateTimes(input.times);

    const medication = await prisma.medication.create({
      data: {
        userId,
        name: input.name.trim(),
        dose: input.dose.trim(),
        source: 'MANUAL',
        schedules: {
          create: times.map((time) => ({ timeOfDay: timeToDate(time), daysOfWeek: ALL_DAYS })),
        },
      },
    });

    await this.ensureTodayLogs(userId);
    return { id: medication.id };
  }

  async update(
    userId: string,
    id: string,
    input: { name?: string; dose?: string; isActive?: boolean; times?: string[] }
  ) {
    const existing = await prisma.medication.findFirst({ where: { id, userId } });
    if (!existing) throw notFound();

    const data: any = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.dose !== undefined) data.dose = input.dose.trim();
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length === 0 && input.times === undefined) {
      throw invalid('Tidak ada perubahan yang dikirim');
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 0) {
        await tx.medication.update({ where: { id }, data });
      }

      if (input.times !== undefined) {
        const times = this.validateTimes(input.times);
        await tx.medicationSchedule.deleteMany({ where: { medicationId: id } });
        await tx.medicationSchedule.createMany({
          data: times.map((time) => ({
            medicationId: id,
            timeOfDay: timeToDate(time),
            daysOfWeek: ALL_DAYS,
          })),
        });
      }
    });

    await this.ensureTodayLogs(userId);
    return { id };
  }

  async remove(userId: string, id: string) {
    const result = await prisma.medication.deleteMany({ where: { id, userId } });
    if (result.count === 0) throw notFound();
  }

  async setLogStatus(userId: string, logId: string, status: 'CONFIRMED' | 'PENDING') {
    const result = await prisma.medicationLog.updateMany({
      where: { id: logId, userId },
      data: {
        status,
        confirmedAt: status === 'CONFIRMED' ? new Date() : null,
      },
    });

    if (result.count === 0) {
      throw Object.assign(new Error('Jadwal minum tidak ditemukan'), {
        code: 'NOT_FOUND',
        status: 404,
      });
    }
  }
}

export const medicationService = new MedicationService();
