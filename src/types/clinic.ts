export interface ClinicUser {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: string;
}

export interface Tutor {
  id: number;
  userId: number;
  name: string;
  cpf: string | null;
  phone: string;
  email: string;
  address: string | null;
  notes: string | null;
  createdAt: string;
}

export interface Pet {
  id: number;
  userId: number;
  tutorId: number;
  name: string;
  species: string;
  breed: string | null;
  gender: string;
  birthDate: string | null;
  weightKg: number | null;
  microchip: string | null;
  allergies: string | null;
  notes: string | null;
  createdAt: string;
  tutorName: string;
  tutorPhone: string;
  tutorEmail: string;
}

export interface Vaccination {
  id: number;
  petId: number;
  petName: string;
  petSpecies: string;
  tutorName: string;
  tutorEmail: string;
  vaccineName: string;
  manufacturer: string | null;
  batchNumber: string | null;
  doseLabel: string;
  appliedDate: string;
  nextDueDate: string | null;
  veterinarian: string | null;
  inventoryItemId: number | null;
  notes: string | null;
  createdAt: string;
}

export interface Appointment {
  id: number;
  petId: number;
  petName: string;
  petSpecies: string;
  tutorId: number;
  tutorName: string;
  tutorEmail: string;
  tutorPhone: string;
  title: string;
  procedureType: string;
  scheduledAt: string;
  veterinarian: string;
  status: 'agendada' | 'confirmada' | 'em_atendimento' | 'concluida' | 'cancelada';
  diagnosis: string | null;
  notes: string | null;
  reminderChannel: 'email' | 'push' | 'ambos' | 'nenhum';
  reminderHoursBefore: number;
  reminderSent: boolean;
  reminderSentAt: string | null;
  createdAt: string;
}

export interface InventoryItem {
  id: number;
  userId: number;
  name: string;
  sku: string | null;
  category: string;
  unit: string;
  quantity: number;
  minQuantity: number;
  costCents: number;
  salePriceCents: number;
  expirationDate: string | null;
  supplier: string | null;
  updatedAt: string;
}

export interface InventoryMovement {
  id: number;
  itemId: number;
  itemName: string;
  itemUnit: string;
  appointmentId: number | null;
  movementType: 'entrada' | 'saida' | 'ajuste';
  quantity: number;
  reason: string;
  createdAt: string;
}

export interface FinancialTransaction {
  id: number;
  tutorId: number | null;
  tutorName: string | null;
  petId: number | null;
  petName: string | null;
  appointmentId: number | null;
  description: string;
  category: string;
  type: 'receita' | 'despesa';
  amountCents: number;
  paymentMethod: string;
  status: 'pago' | 'pendente' | 'cancelado';
  dueDate: string;
  paidAt: string | null;
  createdAt: string;
}

export interface NotificationLog {
  id: number;
  appointmentId: number | null;
  vaccinationId: number | null;
  recipientName: string;
  recipientEmail: string;
  channel: 'email' | 'push';
  subject: string;
  message: string;
  deliveryStatus: string;
  sentAt: string;
}

export interface MonthlyReport {
  period: string;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  totalVaccinations: number;
  revenuePaidCents: number;
  revenuePendingCents: number;
  expensesPaidCents: number;
  netBalanceCents: number;
  byProcedure: Array<{ name: string; count: number }>;
  bySpecies: Array<{ name: string; count: number }>;
  byStatus: Record<string, number>;
  byVaccine: Array<{ name: string; count: number }>;
  appointments: Array<{
    id: number;
    title: string;
    procedureType: string;
    scheduledAt: string;
    veterinarian: string;
    status: string;
    petName: string;
    species: string;
    tutorName: string;
  }>;
}
