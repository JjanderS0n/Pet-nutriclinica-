import nodemailer from 'nodemailer';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  notificationLogs,
  pets,
  tutors,
  vaccinations,
} from '../db/schema.ts';

interface PendingPushPayload {
  id: number;
  title: string;
  body: string;
  petName: string;
  tutorName: string;
  scheduledAt: string;
  channel: string;
}

function createSmtpTransport() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || '587');

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendEmailIfConfigured(
  to: string,
  subject: string,
  text: string
): Promise<'enviado' | 'pendente_smtp'> {
  const transporter = createSmtpTransport();
  if (!transporter) {
    return 'pendente_smtp';
  }

  const from = process.env.SMTP_FROM || 'Pet Nutriaves <no-reply@petnutriaves.com.br>';
  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
    });
    return 'enviado';
  } catch (err) {
    console.error('Erro ao enviar e-mail SMTP:', err);
    return 'pendente_smtp';
  }
}

export async function processAutomaticReminders(userId: number, forceAppointmentId?: number) {
  const now = new Date();
  const pushPayloads: PendingPushPayload[] = [];
  const logsCreated: Array<typeof notificationLogs.$inferSelect> = [];

  try {
    const upcomingRows = await db
      .select({
        id: appointments.id,
        title: appointments.title,
        procedureType: appointments.procedureType,
        scheduledAt: appointments.scheduledAt,
        veterinarian: appointments.veterinarian,
        reminderChannel: appointments.reminderChannel,
        reminderHoursBefore: appointments.reminderHoursBefore,
        reminderSent: appointments.reminderSent,
        petName: pets.name,
        petSpecies: pets.species,
        tutorName: tutors.name,
        tutorEmail: tutors.email,
      })
      .from(appointments)
      .innerJoin(pets, eq(appointments.petId, pets.id))
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(
        and(
          eq(appointments.userId, userId),
          inArray(appointments.status, ['agendada', 'confirmada'])
        )
      );

    for (const appt of upcomingRows) {
      const scheduledDate = new Date(appt.scheduledAt);
      if (Number.isNaN(scheduledDate.getTime())) continue;

      const diffHours = (scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      const isForced = forceAppointmentId !== undefined && appt.id === forceAppointmentId;
      const isWithinWindow = diffHours > -1 && diffHours <= appt.reminderHoursBefore;

      if (!isForced && (appt.reminderSent || !isWithinWindow || appt.reminderChannel === 'nenhum')) {
        continue;
      }

      const formattedDate = scheduledDate.toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });

      const subject = `Lembrete Pet Nutriaves: ${appt.procedureType} para ${appt.petName}`;
      const message = `Olá ${appt.tutorName}, lembramos da consulta "${appt.title}" para ${appt.petName} (${appt.petSpecies}) agendada para ${formattedDate} com ${appt.veterinarian}.`;

      let emailStatus: 'enviado' | 'pendente_smtp' | null = null;
      if (appt.reminderChannel === 'email' || appt.reminderChannel === 'ambos') {
        emailStatus = await sendEmailIfConfigured(appt.tutorEmail, subject, message);
        const [log] = await db
          .insert(notificationLogs)
          .values({
            userId,
            appointmentId: appt.id,
            recipientName: appt.tutorName,
            recipientEmail: appt.tutorEmail,
            channel: 'email',
            subject,
            message,
            deliveryStatus: emailStatus,
          })
          .returning();
        logsCreated.push(log);
      }

      if (appt.reminderChannel === 'push' || appt.reminderChannel === 'ambos') {
        const [log] = await db
          .insert(notificationLogs)
          .values({
            userId,
            appointmentId: appt.id,
            recipientName: appt.tutorName,
            recipientEmail: appt.tutorEmail,
            channel: 'push',
            subject,
            message,
            deliveryStatus: 'entregue_push',
          })
          .returning();
        logsCreated.push(log);

        pushPayloads.push({
          id: appt.id,
          title: subject,
          body: message,
          petName: appt.petName,
          tutorName: appt.tutorName,
          scheduledAt: appt.scheduledAt,
          channel: appt.reminderChannel,
        });
      }

      await db
        .update(appointments)
        .set({
          reminderSent: true,
          reminderSentAt: new Date(),
        })
        .where(eq(appointments.id, appt.id));
    }

    // Check upcoming vaccine boosters due in the next 7 days (informational alerts)
    const todayStr = now.toISOString().slice(0, 10);
    const next7Str = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const upcomingVaccines = await db
      .select({
        id: vaccinations.id,
        vaccineName: vaccinations.vaccineName,
        nextDueDate: vaccinations.nextDueDate,
        petName: pets.name,
        tutorName: tutors.name,
        tutorEmail: tutors.email,
      })
      .from(vaccinations)
      .innerJoin(pets, eq(vaccinations.petId, pets.id))
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(eq(vaccinations.userId, userId));

    const dueVaccines = upcomingVaccines.filter(
      (v) => v.nextDueDate && v.nextDueDate >= todayStr && v.nextDueDate <= next7Str
    );

    return {
      processedCount: logsCreated.length,
      smtpConfigured: Boolean(createSmtpTransport()),
      pushPayloads,
      logsCreated,
      dueVaccines,
    };
  } catch (error) {
    console.error('Erro ao processar alertas automáticos:', error);
    throw new Error('Falha ao processar lembretes automáticos.', { cause: error });
  }
}
