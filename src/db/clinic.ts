import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appointments,
  financialTransactions,
  inventoryItems,
  inventoryMovements,
  notificationLogs,
  pets,
  tutors,
  vaccinations,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): Error {
  console.error(`Database error in ${context}:`, error);
  return new Error(`Erro ao acessar o banco de dados (${context}). Tente novamente.`, {
    cause: error,
  });
}

// ============================================================================
// TUTORS
// ============================================================================

export async function listTutors(userId: number) {
  try {
    return await db
      .select()
      .from(tutors)
      .where(eq(tutors.userId, userId))
      .orderBy(desc(tutors.createdAt));
  } catch (error) {
    throw wrapDbError('listTutors', error);
  }
}

export async function createTutor(
  userId: number,
  data: {
    name: string;
    cpf?: string;
    phone: string;
    email: string;
    address?: string;
    notes?: string;
  }
) {
  try {
    const [created] = await db
      .insert(tutors)
      .values({
        userId,
        name: data.name.trim(),
        cpf: data.cpf?.trim() || null,
        phone: data.phone.trim(),
        email: data.email.trim(),
        address: data.address?.trim() || null,
        notes: data.notes?.trim() || null,
      })
      .returning();
    return created;
  } catch (error) {
    throw wrapDbError('createTutor', error);
  }
}

export async function updateTutor(
  userId: number,
  id: number,
  data: Partial<{
    name: string;
    cpf: string | null;
    phone: string;
    email: string;
    address: string | null;
    notes: string | null;
  }>
) {
  try {
    const [updated] = await db
      .update(tutors)
      .set(data)
      .where(and(eq(tutors.id, id), eq(tutors.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw wrapDbError('updateTutor', error);
  }
}

export async function deleteTutor(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(tutors)
      .where(and(eq(tutors.id, id), eq(tutors.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deleteTutor', error);
  }
}

// ============================================================================
// PETS
// ============================================================================

export async function listPets(userId: number) {
  try {
    const rows = await db
      .select({
        id: pets.id,
        userId: pets.userId,
        tutorId: pets.tutorId,
        name: pets.name,
        species: pets.species,
        breed: pets.breed,
        gender: pets.gender,
        birthDate: pets.birthDate,
        weightKg: pets.weightKg,
        microchip: pets.microchip,
        allergies: pets.allergies,
        notes: pets.notes,
        createdAt: pets.createdAt,
        tutorName: tutors.name,
        tutorPhone: tutors.phone,
        tutorEmail: tutors.email,
      })
      .from(pets)
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(eq(pets.userId, userId))
      .orderBy(desc(pets.createdAt));
    return rows;
  } catch (error) {
    throw wrapDbError('listPets', error);
  }
}

export async function createPet(
  userId: number,
  data: {
    tutorId: number;
    name: string;
    species: string;
    breed?: string;
    gender?: string;
    birthDate?: string;
    weightKg?: number | null;
    microchip?: string;
    allergies?: string;
    notes?: string;
  }
) {
  try {
    const [tutor] = await db
      .select()
      .from(tutors)
      .where(and(eq(tutors.id, data.tutorId), eq(tutors.userId, userId)));
    if (!tutor) {
      throw new Error('Tutor não encontrado para este usuário.');
    }

    const [created] = await db
      .insert(pets)
      .values({
        userId,
        tutorId: data.tutorId,
        name: data.name.trim(),
        species: data.species.trim(),
        breed: data.breed?.trim() || null,
        gender: data.gender?.trim() || 'Macho',
        birthDate: data.birthDate || null,
        weightKg: data.weightKg ?? null,
        microchip: data.microchip?.trim() || null,
        allergies: data.allergies?.trim() || null,
        notes: data.notes?.trim() || null,
      })
      .returning();
    return created;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Tutor não encontrado')) {
      throw error;
    }
    throw wrapDbError('createPet', error);
  }
}

export async function updatePet(
  userId: number,
  id: number,
  data: Partial<{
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
  }>
) {
  try {
    if (data.tutorId !== undefined) {
      const [tutor] = await db
        .select()
        .from(tutors)
        .where(and(eq(tutors.id, data.tutorId), eq(tutors.userId, userId)));
      if (!tutor) {
        throw new Error('Tutor não encontrado para este usuário.');
      }
    }
    const [updated] = await db
      .update(pets)
      .set(data)
      .where(and(eq(pets.id, id), eq(pets.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Tutor não encontrado')) {
      throw error;
    }
    throw wrapDbError('updatePet', error);
  }
}

export async function deletePet(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(pets)
      .where(and(eq(pets.id, id), eq(pets.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deletePet', error);
  }
}

// ============================================================================
// VACCINATIONS (WITH OPTIONAL INVENTORY DEDUCTION)
// ============================================================================

export async function listVaccinations(userId: number, petId?: number) {
  try {
    const conditions = [eq(vaccinations.userId, userId)];
    if (petId) {
      conditions.push(eq(vaccinations.petId, petId));
    }

    return await db
      .select({
        id: vaccinations.id,
        petId: vaccinations.petId,
        petName: pets.name,
        petSpecies: pets.species,
        tutorName: tutors.name,
        tutorEmail: tutors.email,
        vaccineName: vaccinations.vaccineName,
        manufacturer: vaccinations.manufacturer,
        batchNumber: vaccinations.batchNumber,
        doseLabel: vaccinations.doseLabel,
        appliedDate: vaccinations.appliedDate,
        nextDueDate: vaccinations.nextDueDate,
        veterinarian: vaccinations.veterinarian,
        inventoryItemId: vaccinations.inventoryItemId,
        notes: vaccinations.notes,
        createdAt: vaccinations.createdAt,
      })
      .from(vaccinations)
      .innerJoin(pets, eq(vaccinations.petId, pets.id))
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(and(...conditions))
      .orderBy(desc(vaccinations.appliedDate));
  } catch (error) {
    throw wrapDbError('listVaccinations', error);
  }
}

export async function createVaccination(
  userId: number,
  data: {
    petId: number;
    vaccineName: string;
    manufacturer?: string;
    batchNumber?: string;
    doseLabel?: string;
    appliedDate: string;
    nextDueDate?: string;
    veterinarian?: string;
    inventoryItemId?: number | null;
    chargeAmountCents?: number | null;
    paymentMethod?: string;
    paymentStatus?: string;
    notes?: string;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [pet] = await tx
        .select()
        .from(pets)
        .where(and(eq(pets.id, data.petId), eq(pets.userId, userId)));
      if (!pet) {
        throw new Error('Pet não encontrado.');
      }

      if (data.inventoryItemId) {
        const [item] = await tx
          .select()
          .from(inventoryItems)
          .where(
            and(
              eq(inventoryItems.id, data.inventoryItemId),
              eq(inventoryItems.userId, userId)
            )
          );
        if (!item) {
          throw new Error('Item de estoque não encontrado.');
        }
        if (item.quantity < 1) {
          throw new Error(`Estoque insuficiente para ${item.name}.`);
        }

        await tx
          .update(inventoryItems)
          .set({
            quantity: sql`${inventoryItems.quantity} - 1`,
            updatedAt: new Date(),
          })
          .where(eq(inventoryItems.id, item.id));

        await tx.insert(inventoryMovements).values({
          userId,
          itemId: item.id,
          movementType: 'saida',
          quantity: 1,
          reason: `Vacinação (${data.vaccineName}) - Pet: ${pet.name}`,
        });
      }

      const [created] = await tx
        .insert(vaccinations)
        .values({
          userId,
          petId: data.petId,
          vaccineName: data.vaccineName.trim(),
          manufacturer: data.manufacturer?.trim() || null,
          batchNumber: data.batchNumber?.trim() || null,
          doseLabel: data.doseLabel?.trim() || 'Dose Única',
          appliedDate: data.appliedDate,
          nextDueDate: data.nextDueDate || null,
          veterinarian: data.veterinarian?.trim() || null,
          inventoryItemId: data.inventoryItemId || null,
          notes: data.notes?.trim() || null,
        })
        .returning();

      if (data.chargeAmountCents && data.chargeAmountCents > 0) {
        await tx.insert(financialTransactions).values({
          userId,
          tutorId: pet.tutorId,
          petId: pet.id,
          description: `Vacinação: ${data.vaccineName} (${pet.name})`,
          category: 'Vacinação',
          type: 'receita',
          amountCents: data.chargeAmountCents,
          paymentMethod: data.paymentMethod || 'PIX',
          status: data.paymentStatus || 'pendente',
          dueDate: data.appliedDate,
          paidAt: data.paymentStatus === 'pago' ? data.appliedDate : null,
        });
      }

      return created;
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('não encontrado') || error.message.includes('insuficiente'))
    ) {
      throw error;
    }
    throw wrapDbError('createVaccination', error);
  }
}

export async function deleteVaccination(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(vaccinations)
      .where(and(eq(vaccinations.id, id), eq(vaccinations.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deleteVaccination', error);
  }
}

// ============================================================================
// INVENTORY (MEDICINES & SUPPLIES)
// ============================================================================

export async function listInventory(userId: number) {
  try {
    return await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.userId, userId))
      .orderBy(inventoryItems.name);
  } catch (error) {
    throw wrapDbError('listInventory', error);
  }
}

export async function listInventoryMovements(userId: number) {
  try {
    return await db
      .select({
        id: inventoryMovements.id,
        itemId: inventoryMovements.itemId,
        itemName: inventoryItems.name,
        itemUnit: inventoryItems.unit,
        appointmentId: inventoryMovements.appointmentId,
        movementType: inventoryMovements.movementType,
        quantity: inventoryMovements.quantity,
        reason: inventoryMovements.reason,
        createdAt: inventoryMovements.createdAt,
      })
      .from(inventoryMovements)
      .innerJoin(inventoryItems, eq(inventoryMovements.itemId, inventoryItems.id))
      .where(eq(inventoryMovements.userId, userId))
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(100);
  } catch (error) {
    throw wrapDbError('listInventoryMovements', error);
  }
}

export async function createInventoryItem(
  userId: number,
  data: {
    name: string;
    sku?: string;
    category: string;
    unit: string;
    quantity: number;
    minQuantity: number;
    costCents: number;
    salePriceCents: number;
    expirationDate?: string;
    supplier?: string;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(inventoryItems)
        .values({
          userId,
          name: data.name.trim(),
          sku: data.sku?.trim() || null,
          category: data.category,
          unit: data.unit,
          quantity: Math.max(0, data.quantity),
          minQuantity: Math.max(0, data.minQuantity),
          costCents: Math.max(0, data.costCents),
          salePriceCents: Math.max(0, data.salePriceCents),
          expirationDate: data.expirationDate || null,
          supplier: data.supplier?.trim() || null,
        })
        .returning();

      if (created.quantity > 0) {
        await tx.insert(inventoryMovements).values({
          userId,
          itemId: created.id,
          movementType: 'entrada',
          quantity: created.quantity,
          reason: 'Cadastro inicial no estoque',
        });
      }
      return created;
    });
  } catch (error) {
    throw wrapDbError('createInventoryItem', error);
  }
}

export async function adjustInventoryStock(
  userId: number,
  itemId: number,
  data: {
    movementType: 'entrada' | 'saida' | 'ajuste';
    quantity: number;
    reason: string;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, itemId), eq(inventoryItems.userId, userId)));
      if (!item) {
        throw new Error('Item de estoque não encontrado.');
      }

      const qty = Math.max(0, Math.floor(data.quantity));
      let nextQty = item.quantity;
      if (data.movementType === 'entrada') {
        nextQty = item.quantity + qty;
      } else if (data.movementType === 'saida') {
        if (item.quantity < qty) {
          throw new Error(`Quantidade insuficiente em estoque (${item.quantity} ${item.unit}).`);
        }
        nextQty = item.quantity - qty;
      } else {
        nextQty = qty;
      }

      const [updated] = await tx
        .update(inventoryItems)
        .set({
          quantity: nextQty,
          updatedAt: new Date(),
        })
        .where(eq(inventoryItems.id, itemId))
        .returning();

      await tx.insert(inventoryMovements).values({
        userId,
        itemId,
        movementType: data.movementType,
        quantity: qty,
        reason: data.reason.trim() || 'Movimentação manual',
      });

      return updated;
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('não encontrado') || error.message.includes('insuficiente'))
    ) {
      throw error;
    }
    throw wrapDbError('adjustInventoryStock', error);
  }
}

export async function updateInventoryItem(
  userId: number,
  id: number,
  data: Partial<{
    name: string;
    sku: string | null;
    category: string;
    unit: string;
    minQuantity: number;
    costCents: number;
    salePriceCents: number;
    expirationDate: string | null;
    supplier: string | null;
  }>
) {
  try {
    const [updated] = await db
      .update(inventoryItems)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(inventoryItems.id, id), eq(inventoryItems.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw wrapDbError('updateInventoryItem', error);
  }
}

export async function deleteInventoryItem(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(inventoryItems)
      .where(and(eq(inventoryItems.id, id), eq(inventoryItems.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deleteInventoryItem', error);
  }
}

// ============================================================================
// APPOINTMENTS (WITH INVENTORY CONSUMPTION & FINANCIAL INTEGRATION)
// ============================================================================

export async function listAppointments(userId: number) {
  try {
    return await db
      .select({
        id: appointments.id,
        petId: appointments.petId,
        petName: pets.name,
        petSpecies: pets.species,
        tutorId: tutors.id,
        tutorName: tutors.name,
        tutorEmail: tutors.email,
        tutorPhone: tutors.phone,
        title: appointments.title,
        procedureType: appointments.procedureType,
        scheduledAt: appointments.scheduledAt,
        veterinarian: appointments.veterinarian,
        status: appointments.status,
        diagnosis: appointments.diagnosis,
        notes: appointments.notes,
        reminderChannel: appointments.reminderChannel,
        reminderHoursBefore: appointments.reminderHoursBefore,
        reminderSent: appointments.reminderSent,
        reminderSentAt: appointments.reminderSentAt,
        createdAt: appointments.createdAt,
      })
      .from(appointments)
      .innerJoin(pets, eq(appointments.petId, pets.id))
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.scheduledAt));
  } catch (error) {
    throw wrapDbError('listAppointments', error);
  }
}

export async function createAppointment(
  userId: number,
  data: {
    petId: number;
    title: string;
    procedureType: string;
    scheduledAt: string;
    veterinarian: string;
    status?: string;
    notes?: string;
    reminderChannel?: string;
    reminderHoursBefore?: number;
  }
) {
  try {
    const [pet] = await db
      .select()
      .from(pets)
      .where(and(eq(pets.id, data.petId), eq(pets.userId, userId)));
    if (!pet) {
      throw new Error('Pet não encontrado.');
    }

    const [created] = await db
      .insert(appointments)
      .values({
        userId,
        petId: data.petId,
        title: data.title.trim(),
        procedureType: data.procedureType,
        scheduledAt: data.scheduledAt,
        veterinarian: data.veterinarian.trim(),
        status: data.status || 'agendada',
        notes: data.notes?.trim() || null,
        reminderChannel: data.reminderChannel || 'ambos',
        reminderHoursBefore: data.reminderHoursBefore ?? 24,
        reminderSent: false,
      })
      .returning();
    return created;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Pet não encontrado')) {
      throw error;
    }
    throw wrapDbError('createAppointment', error);
  }
}

export async function completeOrUpdateAppointment(
  userId: number,
  id: number,
  data: {
    status?: string;
    diagnosis?: string | null;
    notes?: string | null;
    scheduledAt?: string;
    veterinarian?: string;
    procedureType?: string;
    title?: string;
    reminderChannel?: string;
    reminderHoursBefore?: number;
    consumedItems?: Array<{ itemId: number; quantity: number }>;
    financialCharge?: {
      amountCents: number;
      paymentMethod: string;
      status: string;
      description?: string;
    };
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(appointments)
        .where(and(eq(appointments.id, id), eq(appointments.userId, userId)));
      if (!existing) {
        return null;
      }

      const [pet] = await tx
        .select()
        .from(pets)
        .where(eq(pets.id, existing.petId));

      const updateFields: Partial<typeof appointments.$inferInsert> = {};
      if (data.status !== undefined) updateFields.status = data.status;
      if (data.diagnosis !== undefined) updateFields.diagnosis = data.diagnosis;
      if (data.notes !== undefined) updateFields.notes = data.notes;
      if (data.scheduledAt !== undefined) {
        updateFields.scheduledAt = data.scheduledAt;
        if (data.scheduledAt !== existing.scheduledAt) {
          updateFields.reminderSent = false;
          updateFields.reminderSentAt = null;
        }
      }
      if (data.veterinarian !== undefined) updateFields.veterinarian = data.veterinarian;
      if (data.procedureType !== undefined) updateFields.procedureType = data.procedureType;
      if (data.title !== undefined) updateFields.title = data.title;
      if (data.reminderChannel !== undefined) updateFields.reminderChannel = data.reminderChannel;
      if (data.reminderHoursBefore !== undefined) {
        updateFields.reminderHoursBefore = data.reminderHoursBefore;
      }

      const [updated] = await tx
        .update(appointments)
        .set(updateFields)
        .where(and(eq(appointments.id, id), eq(appointments.userId, userId)))
        .returning();

      // Consume inventory items linked to this appointment
      if (data.consumedItems && data.consumedItems.length > 0) {
        for (const usage of data.consumedItems) {
          if (usage.quantity <= 0) continue;
          const [item] = await tx
            .select()
            .from(inventoryItems)
            .where(
              and(
                eq(inventoryItems.id, usage.itemId),
                eq(inventoryItems.userId, userId)
              )
            );
          if (!item) {
            throw new Error(`Item de estoque #${usage.itemId} não encontrado.`);
          }
          if (item.quantity < usage.quantity) {
            throw new Error(
              `Estoque insuficiente para ${item.name} (disponível: ${item.quantity} ${item.unit}).`
            );
          }

          await tx
            .update(inventoryItems)
            .set({
              quantity: sql`${inventoryItems.quantity} - ${usage.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(inventoryItems.id, item.id));

          await tx.insert(inventoryMovements).values({
            userId,
            itemId: item.id,
            appointmentId: updated.id,
            movementType: 'saida',
            quantity: usage.quantity,
            reason: `Atendimento: ${updated.title}${pet ? ` (${pet.name})` : ''}`,
          });
        }
      }

      // Generate financial transaction if provided
      if (data.financialCharge && data.financialCharge.amountCents > 0) {
        const todayStr = new Date().toISOString().slice(0, 10);
        await tx.insert(financialTransactions).values({
          userId,
          tutorId: pet?.tutorId ?? null,
          petId: pet?.id ?? null,
          appointmentId: updated.id,
          description:
            data.financialCharge.description?.trim() ||
            `${updated.procedureType}: ${updated.title}${pet ? ` (${pet.name})` : ''}`,
          category: updated.procedureType,
          type: 'receita',
          amountCents: data.financialCharge.amountCents,
          paymentMethod: data.financialCharge.paymentMethod || 'PIX',
          status: data.financialCharge.status || 'pendente',
          dueDate: todayStr,
          paidAt: data.financialCharge.status === 'pago' ? todayStr : null,
        });
      }

      return updated;
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('não encontrado') || error.message.includes('insuficiente'))
    ) {
      throw error;
    }
    throw wrapDbError('completeOrUpdateAppointment', error);
  }
}

export async function deleteAppointment(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(appointments)
      .where(and(eq(appointments.id, id), eq(appointments.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deleteAppointment', error);
  }
}

// ============================================================================
// FINANCIAL TRANSACTIONS
// ============================================================================

export async function listFinancialTransactions(userId: number) {
  try {
    return await db
      .select({
        id: financialTransactions.id,
        tutorId: financialTransactions.tutorId,
        tutorName: tutors.name,
        petId: financialTransactions.petId,
        petName: pets.name,
        appointmentId: financialTransactions.appointmentId,
        description: financialTransactions.description,
        category: financialTransactions.category,
        type: financialTransactions.type,
        amountCents: financialTransactions.amountCents,
        paymentMethod: financialTransactions.paymentMethod,
        status: financialTransactions.status,
        dueDate: financialTransactions.dueDate,
        paidAt: financialTransactions.paidAt,
        createdAt: financialTransactions.createdAt,
      })
      .from(financialTransactions)
      .leftJoin(tutors, eq(financialTransactions.tutorId, tutors.id))
      .leftJoin(pets, eq(financialTransactions.petId, pets.id))
      .where(eq(financialTransactions.userId, userId))
      .orderBy(desc(financialTransactions.dueDate), desc(financialTransactions.id));
  } catch (error) {
    throw wrapDbError('listFinancialTransactions', error);
  }
}

export async function createFinancialTransaction(
  userId: number,
  data: {
    tutorId?: number | null;
    petId?: number | null;
    appointmentId?: number | null;
    description: string;
    category: string;
    type: 'receita' | 'despesa';
    amountCents: number;
    paymentMethod: string;
    status: string;
    dueDate: string;
    paidAt?: string | null;
  }
) {
  try {
    const [created] = await db
      .insert(financialTransactions)
      .values({
        userId,
        tutorId: data.tutorId || null,
        petId: data.petId || null,
        appointmentId: data.appointmentId || null,
        description: data.description.trim(),
        category: data.category,
        type: data.type,
        amountCents: Math.max(0, Math.round(data.amountCents)),
        paymentMethod: data.paymentMethod,
        status: data.status,
        dueDate: data.dueDate,
        paidAt: data.status === 'pago' ? data.paidAt || data.dueDate : null,
      })
      .returning();
    return created;
  } catch (error) {
    throw wrapDbError('createFinancialTransaction', error);
  }
}

export async function updateFinancialTransaction(
  userId: number,
  id: number,
  data: Partial<{
    status: string;
    paymentMethod: string;
    paidAt: string | null;
    amountCents: number;
    description: string;
    dueDate: string;
  }>
) {
  try {
    const [updated] = await db
      .update(financialTransactions)
      .set(data)
      .where(and(eq(financialTransactions.id, id), eq(financialTransactions.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw wrapDbError('updateFinancialTransaction', error);
  }
}

export async function deleteFinancialTransaction(userId: number, id: number) {
  try {
    const [deleted] = await db
      .delete(financialTransactions)
      .where(and(eq(financialTransactions.id, id), eq(financialTransactions.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    throw wrapDbError('deleteFinancialTransaction', error);
  }
}

// ============================================================================
// MONTHLY REPORTS (SQL AGGREGATION)
// ============================================================================

export async function getMonthlyReport(userId: number, year: number, month: number) {
  try {
    const monthStr = String(month).padStart(2, '0');
    const prefix = `${year}-${monthStr}`;
    const startDate = `${prefix}-01`;
    const endDate = `${prefix}-31`;

    const monthAppointments = await db
      .select({
        id: appointments.id,
        title: appointments.title,
        procedureType: appointments.procedureType,
        scheduledAt: appointments.scheduledAt,
        veterinarian: appointments.veterinarian,
        status: appointments.status,
        petName: pets.name,
        species: pets.species,
        tutorName: tutors.name,
      })
      .from(appointments)
      .innerJoin(pets, eq(appointments.petId, pets.id))
      .innerJoin(tutors, eq(pets.tutorId, tutors.id))
      .where(
        and(
          eq(appointments.userId, userId),
          gte(appointments.scheduledAt, startDate),
          lte(appointments.scheduledAt, `${endDate}T23:59:59`)
        )
      )
      .orderBy(appointments.scheduledAt);

    const monthVaccinations = await db
      .select({
        id: vaccinations.id,
        vaccineName: vaccinations.vaccineName,
        appliedDate: vaccinations.appliedDate,
        petName: pets.name,
        species: pets.species,
      })
      .from(vaccinations)
      .innerJoin(pets, eq(vaccinations.petId, pets.id))
      .where(
        and(
          eq(vaccinations.userId, userId),
          gte(vaccinations.appliedDate, startDate),
          lte(vaccinations.appliedDate, endDate)
        )
      );

    const monthTransactions = await db
      .select()
      .from(financialTransactions)
      .where(
        and(
          eq(financialTransactions.userId, userId),
          gte(financialTransactions.dueDate, startDate),
          lte(financialTransactions.dueDate, endDate)
        )
      );

    const byProcedure: Record<string, number> = {};
    const bySpecies: Record<string, number> = {};
    const byStatus: Record<string, number> = {
      agendada: 0,
      confirmada: 0,
      em_atendimento: 0,
      concluida: 0,
      cancelada: 0,
    };

    for (const appt of monthAppointments) {
      byProcedure[appt.procedureType] = (byProcedure[appt.procedureType] || 0) + 1;
      bySpecies[appt.species] = (bySpecies[appt.species] || 0) + 1;
      byStatus[appt.status] = (byStatus[appt.status] || 0) + 1;
    }

    const byVaccine: Record<string, number> = {};
    for (const vac of monthVaccinations) {
      byVaccine[vac.vaccineName] = (byVaccine[vac.vaccineName] || 0) + 1;
    }

    let revenuePaidCents = 0;
    let revenuePendingCents = 0;
    let expensesPaidCents = 0;

    for (const tx of monthTransactions) {
      if (tx.type === 'receita') {
        if (tx.status === 'pago') revenuePaidCents += tx.amountCents;
        else if (tx.status === 'pendente') revenuePendingCents += tx.amountCents;
      } else if (tx.type === 'despesa' && tx.status !== 'cancelado') {
        expensesPaidCents += tx.amountCents;
      }
    }

    return {
      period: prefix,
      totalAppointments: monthAppointments.length,
      completedAppointments: byStatus.concluida || 0,
      cancelledAppointments: byStatus.cancelada || 0,
      totalVaccinations: monthVaccinations.length,
      revenuePaidCents,
      revenuePendingCents,
      expensesPaidCents,
      netBalanceCents: revenuePaidCents - expensesPaidCents,
      byProcedure: Object.entries(byProcedure).map(([name, count]) => ({ name, count })),
      bySpecies: Object.entries(bySpecies).map(([name, count]) => ({ name, count })),
      byStatus,
      byVaccine: Object.entries(byVaccine).map(([name, count]) => ({ name, count })),
      appointments: monthAppointments,
    };
  } catch (error) {
    throw wrapDbError('getMonthlyReport', error);
  }
}

// ============================================================================
// NOTIFICATION LOGS
// ============================================================================

export async function listNotificationLogs(userId: number) {
  try {
    return await db
      .select()
      .from(notificationLogs)
      .where(eq(notificationLogs.userId, userId))
      .orderBy(desc(notificationLogs.sentAt))
      .limit(100);
  } catch (error) {
    throw wrapDbError('listNotificationLogs', error);
  }
}

// ============================================================================
// SEED INITIAL SAMPLE DATA FOR NEW CLINIC WORKSPACE
// ============================================================================

export async function seedClinicSampleData(userId: number) {
  try {
    const existingTutors = await db
      .select({ id: tutors.id })
      .from(tutors)
      .where(eq(tutors.userId, userId))
      .limit(1);

    if (existingTutors.length > 0) {
      return { seeded: false, message: 'Workspace já possui registros.' };
    }

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const tomorrow = new Date(now.getTime() + 18 * 60 * 60 * 1000);
    const tomorrowIso = tomorrow.toISOString().slice(0, 16);
    const inThreeDays = new Date(now.getTime() + 72 * 60 * 60 * 1000);
    const inThreeDaysIso = inThreeDays.toISOString().slice(0, 16);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayIso = yesterday.toISOString().slice(0, 16);
    const nextWeekDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    return await db.transaction(async (tx) => {
      const insertedTutors = await tx
        .insert(tutors)
        .values([
          {
            userId,
            name: 'Mariana Oliveira',
            cpf: '345.678.912-00',
            phone: '(11) 98432-1190',
            email: 'mariana.oliveira@exemplo.com.br',
            address: 'Rua das Acácias, 240 - Vila Nova',
            notes: 'Tutora de cão e ave silvestre cadastrada no programa preventivo.',
          },
          {
            userId,
            name: 'Carlos Eduardo Mendes',
            cpf: '219.845.331-44',
            phone: '(11) 99710-4421',
            email: 'carlos.mendes@exemplo.com.br',
            address: 'Av. Brasil, 1180 - Centro',
            notes: 'Prefere lembretes por e-mail e notificação push.',
          },
          {
            userId,
            name: 'Fernanda Costa Lima',
            cpf: '412.990.128-15',
            phone: '(11) 97220-8834',
            email: 'fernanda.lima@exemplo.com.br',
            address: 'Alameda Santos, 512 - Jardim Paulista',
            notes: 'Acompanhamento nutricional aviário trimestral.',
          },
        ])
        .returning();

      const insertedPets = await tx
        .insert(pets)
        .values([
          {
            userId,
            tutorId: insertedTutors[0].id,
            name: 'Thor',
            species: 'Cão',
            breed: 'Golden Retriever',
            gender: 'Macho',
            birthDate: '2022-04-12',
            weightKg: 31.4,
            microchip: 'BR-98200041239',
            allergies: 'Nenhuma conhecida',
          },
          {
            userId,
            tutorId: insertedTutors[0].id,
            name: 'Paco',
            species: 'Ave',
            breed: 'Papagaio-verdadeiro',
            gender: 'Macho',
            birthDate: '2021-09-03',
            weightKg: 0.42,
            notes: 'Dieta extrusada Nutriaves + frutas frescas.',
          },
          {
            userId,
            tutorId: insertedTutors[1].id,
            name: 'Luna',
            species: 'Gato',
            breed: 'Siamês',
            gender: 'Fêmea',
            birthDate: '2023-01-20',
            weightKg: 3.9,
            allergies: 'Sensibilidade leve a dipirona',
          },
          {
            userId,
            tutorId: insertedTutors[2].id,
            name: 'Kiwi',
            species: 'Ave',
            breed: 'Calopsita Lutino',
            gender: 'Fêmea',
            birthDate: '2024-02-15',
            weightKg: 0.09,
            notes: 'Suplementação vitamínica em acompanhamento.',
          },
        ])
        .returning();

      const insertedInventory = await tx
        .insert(inventoryItems)
        .values([
          {
            userId,
            name: 'Vacina V10 Polivalente (Nobivac)',
            sku: 'VAC-V10-01',
            category: 'Vacina',
            unit: 'frasco',
            quantity: 18,
            minQuantity: 6,
            costCents: 3800,
            salePriceCents: 11000,
            expirationDate: '2027-08-30',
            supplier: 'MSD Saúde Animal',
          },
          {
            userId,
            name: 'Vacina Antirrábica Inativada',
            sku: 'VAC-RAB-02',
            category: 'Vacina',
            unit: 'frasco',
            quantity: 4,
            minQuantity: 8,
            costCents: 2200,
            salePriceCents: 8500,
            expirationDate: '2027-05-15',
            supplier: 'Zoetis Vet',
          },
          {
            userId,
            name: 'Complexo Vitamínico Aviário Nutriaves 50ml',
            sku: 'NUT-AVE-09',
            category: 'Nutrição',
            unit: 'frasco',
            quantity: 12,
            minQuantity: 5,
            costCents: 2900,
            salePriceCents: 7400,
            expirationDate: '2027-11-20',
            supplier: 'Nutriaves Lab',
          },
          {
            userId,
            name: 'Amoxicilina + Clavulanato 250mg',
            sku: 'MED-AMX-14',
            category: 'Medicamento',
            unit: 'cx',
            quantity: 3,
            minQuantity: 5,
            costCents: 4100,
            salePriceCents: 9800,
            expirationDate: '2027-03-10',
            supplier: 'Agener União',
          },
          {
            userId,
            name: 'Seringa Descartável 3ml c/ Agulha',
            sku: 'INS-SER-03',
            category: 'Insumo',
            unit: 'un',
            quantity: 140,
            minQuantity: 40,
            costCents: 120,
            salePriceCents: 500,
            expirationDate: '2028-12-01',
            supplier: 'MedVet Suprimentos',
          },
        ])
        .returning();

      await tx.insert(vaccinations).values([
        {
          userId,
          petId: insertedPets[0].id,
          vaccineName: 'V10 Polivalente',
          manufacturer: 'MSD',
          batchNumber: 'LT-2026A88',
          doseLabel: 'Reforço Anual',
          appliedDate: todayStr,
          nextDueDate: nextWeekDate,
          veterinarian: 'Dra. Camila Duarte',
          inventoryItemId: insertedInventory[0].id,
          notes: 'Sem reações adversas pós-aplicação.',
        },
        {
          userId,
          petId: insertedPets[2].id,
          vaccineName: 'V4 Felina',
          manufacturer: 'Zoetis',
          batchNumber: 'LT-9941B',
          doseLabel: '2ª Dose',
          appliedDate: yesterdayIso.slice(0, 10),
          nextDueDate: nextWeekDate,
          veterinarian: 'Dr. Rafael Nogueira',
          notes: 'Retorno agendado para reforço.',
        },
      ]);

      const insertedAppointments = await tx
        .insert(appointments)
        .values([
          {
            userId,
            petId: insertedPets[0].id,
            title: 'Avaliação Clínica e Reforço V10',
            procedureType: 'Vacinação',
            scheduledAt: tomorrowIso,
            veterinarian: 'Dra. Camila Duarte',
            status: 'confirmada',
            reminderChannel: 'ambos',
            reminderHoursBefore: 24,
            reminderSent: false,
            notes: 'Checar peso e carteira de vacinação.',
          },
          {
            userId,
            petId: insertedPets[1].id,
            title: 'Consulta Nutricional Aviária',
            procedureType: 'Nutrição',
            scheduledAt: inThreeDaysIso,
            veterinarian: 'Dr. Rafael Nogueira',
            status: 'agendada',
            reminderChannel: 'ambos',
            reminderHoursBefore: 48,
            reminderSent: false,
            notes: 'Avaliação de plumagem e dieta balanceada.',
          },
          {
            userId,
            petId: insertedPets[2].id,
            title: 'Consulta Dermatológica Felina',
            procedureType: 'Consulta',
            scheduledAt: yesterdayIso,
            veterinarian: 'Dra. Camila Duarte',
            status: 'concluida',
            diagnosis: 'Dermatite alérgica leve controlada.',
            reminderChannel: 'email',
            reminderHoursBefore: 24,
            reminderSent: true,
          },
          {
            userId,
            petId: insertedPets[3].id,
            title: 'Check-up Preventivo Calopsita',
            procedureType: 'Exame',
            scheduledAt: yesterdayIso,
            veterinarian: 'Dr. Rafael Nogueira',
            status: 'concluida',
            diagnosis: 'Exame físico e parasitológico normais.',
            reminderChannel: 'push',
            reminderHoursBefore: 24,
            reminderSent: true,
          },
        ])
        .returning();

      await tx.insert(financialTransactions).values([
        {
          userId,
          tutorId: insertedTutors[1].id,
          petId: insertedPets[2].id,
          appointmentId: insertedAppointments[2].id,
          description: 'Consulta Dermatológica Felina (Luna)',
          category: 'Consulta',
          type: 'receita',
          amountCents: 18000,
          paymentMethod: 'PIX',
          status: 'pago',
          dueDate: yesterdayIso.slice(0, 10),
          paidAt: yesterdayIso.slice(0, 10),
        },
        {
          userId,
          tutorId: insertedTutors[2].id,
          petId: insertedPets[3].id,
          appointmentId: insertedAppointments[3].id,
          description: 'Check-up Preventivo + Suplemento Nutriaves (Kiwi)',
          category: 'Exame',
          type: 'receita',
          amountCents: 22400,
          paymentMethod: 'Cartão Crédito',
          status: 'pago',
          dueDate: todayStr,
          paidAt: todayStr,
        },
        {
          userId,
          tutorId: insertedTutors[0].id,
          petId: insertedPets[0].id,
          appointmentId: insertedAppointments[0].id,
          description: 'Vacina V10 Polivalente + Avaliação (Thor)',
          category: 'Vacinação',
          type: 'receita',
          amountCents: 16500,
          paymentMethod: 'PIX',
          status: 'pendente',
          dueDate: tomorrowIso.slice(0, 10),
        },
        {
          userId,
          description: 'Reposição de Estoque - Nutriaves Lab',
          category: 'Outros',
          type: 'despesa',
          amountCents: 34800,
          paymentMethod: 'Boleto',
          status: 'pago',
          dueDate: todayStr,
          paidAt: todayStr,
        },
      ]);

      return { seeded: true, message: 'Dados iniciais da clínica Pet Nutriaves carregados.' };
    });
  } catch (error) {
    throw wrapDbError('seedClinicSampleData', error);
  }
}
