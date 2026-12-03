import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').notNull().default('veterinario'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tutors = pgTable('tutors', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  cpf: text('cpf'),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  address: text('address'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pets = pgTable('pets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tutorId: integer('tutor_id')
    .references(() => tutors.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  species: text('species').notNull(),
  breed: text('breed'),
  gender: text('gender').notNull().default('Macho'),
  birthDate: text('birth_date'),
  weightKg: doublePrecision('weight_kg'),
  microchip: text('microchip'),
  allergies: text('allergies'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryItems = pgTable('inventory_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  sku: text('sku'),
  category: text('category').notNull(),
  unit: text('unit').notNull().default('un'),
  quantity: integer('quantity').notNull().default(0),
  minQuantity: integer('min_quantity').notNull().default(5),
  costCents: integer('cost_cents').notNull().default(0),
  salePriceCents: integer('sale_price_cents').notNull().default(0),
  expirationDate: text('expiration_date'),
  supplier: text('supplier'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  petId: integer('pet_id')
    .references(() => pets.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  procedureType: text('procedure_type').notNull(),
  scheduledAt: text('scheduled_at').notNull(),
  veterinarian: text('veterinarian').notNull(),
  status: text('status').notNull().default('agendada'),
  diagnosis: text('diagnosis'),
  notes: text('notes'),
  reminderChannel: text('reminder_channel').notNull().default('ambos'),
  reminderHoursBefore: integer('reminder_hours_before').notNull().default(24),
  reminderSent: boolean('reminder_sent').notNull().default(false),
  reminderSentAt: timestamp('reminder_sent_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vaccinations = pgTable('vaccinations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  petId: integer('pet_id')
    .references(() => pets.id, { onDelete: 'cascade' })
    .notNull(),
  vaccineName: text('vaccine_name').notNull(),
  manufacturer: text('manufacturer'),
  batchNumber: text('batch_number'),
  doseLabel: text('dose_label').notNull().default('Dose Única'),
  appliedDate: text('applied_date').notNull(),
  nextDueDate: text('next_due_date'),
  veterinarian: text('veterinarian'),
  inventoryItemId: integer('inventory_item_id').references(() => inventoryItems.id, {
    onDelete: 'set null',
  }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryMovements = pgTable('inventory_movements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  itemId: integer('item_id')
    .references(() => inventoryItems.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: integer('appointment_id').references(() => appointments.id, {
    onDelete: 'set null',
  }),
  movementType: text('movement_type').notNull(),
  quantity: integer('quantity').notNull(),
  reason: text('reason').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const financialTransactions = pgTable('financial_transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tutorId: integer('tutor_id').references(() => tutors.id, { onDelete: 'set null' }),
  petId: integer('pet_id').references(() => pets.id, { onDelete: 'set null' }),
  appointmentId: integer('appointment_id').references(() => appointments.id, {
    onDelete: 'set null',
  }),
  description: text('description').notNull(),
  category: text('category').notNull(),
  type: text('type').notNull().default('receita'),
  amountCents: integer('amount_cents').notNull(),
  paymentMethod: text('payment_method').notNull().default('PIX'),
  status: text('status').notNull().default('pendente'),
  dueDate: text('due_date').notNull(),
  paidAt: text('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationLogs = pgTable('notification_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  appointmentId: integer('appointment_id').references(() => appointments.id, {
    onDelete: 'set null',
  }),
  vaccinationId: integer('vaccination_id').references(() => vaccinations.id, {
    onDelete: 'set null',
  }),
  recipientName: text('recipient_name').notNull(),
  recipientEmail: text('recipient_email').notNull(),
  channel: text('channel').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  deliveryStatus: text('delivery_status').notNull(),
  sentAt: timestamp('sent_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  tutors: many(tutors),
  pets: many(pets),
  inventoryItems: many(inventoryItems),
  appointments: many(appointments),
  vaccinations: many(vaccinations),
  financialTransactions: many(financialTransactions),
  notificationLogs: many(notificationLogs),
}));

export const tutorsRelations = relations(tutors, ({ one, many }) => ({
  user: one(users, { fields: [tutors.userId], references: [users.id] }),
  pets: many(pets),
  transactions: many(financialTransactions),
}));

export const petsRelations = relations(pets, ({ one, many }) => ({
  user: one(users, { fields: [pets.userId], references: [users.id] }),
  tutor: one(tutors, { fields: [pets.tutorId], references: [tutors.id] }),
  vaccinations: many(vaccinations),
  appointments: many(appointments),
}));

export const vaccinationsRelations = relations(vaccinations, ({ one }) => ({
  pet: one(pets, { fields: [vaccinations.petId], references: [pets.id] }),
  inventoryItem: one(inventoryItems, {
    fields: [vaccinations.inventoryItemId],
    references: [inventoryItems.id],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  pet: one(pets, { fields: [appointments.petId], references: [pets.id] }),
}));
