import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  adjustInventoryStock,
  completeOrUpdateAppointment,
  createAppointment,
  createFinancialTransaction,
  createInventoryItem,
  createPet,
  createTutor,
  createVaccination,
  deleteAppointment,
  deleteFinancialTransaction,
  deleteInventoryItem,
  deletePet,
  deleteTutor,
  deleteVaccination,
  getMonthlyReport,
  listAppointments,
  listFinancialTransactions,
  listInventory,
  listInventoryMovements,
  listNotificationLogs,
  listPets,
  listTutors,
  listVaccinations,
  seedClinicSampleData,
  updateFinancialTransaction,
  updateInventoryItem,
  updatePet,
  updateTutor,
} from './src/db/clinic.ts';
import { processAutomaticReminders } from './src/services/notifications.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'Pet Nutriaves' });
});

// Authenticated user bootstrap + auto-seed first time
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const dbUser = req.dbUser!;
    res.json({ user: dbUser });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno';
    res.status(500).json({ error: message });
  }
});

app.post('/api/seed', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await seedClinicSampleData(req.dbUser!.id);
    res.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao carregar dados iniciais';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// TUTORS ROUTES
// ============================================================================
app.get('/api/tutors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listTutors(req.dbUser!.id);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar tutores';
    res.status(500).json({ error: message });
  }
});

app.post('/api/tutors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, cpf, phone, email, address, notes } = req.body ?? {};
    if (!name || !phone || !email) {
      return res.status(400).json({ error: 'Nome, telefone e e-mail são obrigatórios.' });
    }
    const created = await createTutor(req.dbUser!.id, {
      name: String(name),
      cpf: cpf ? String(cpf) : undefined,
      phone: String(phone),
      email: String(email),
      address: address ? String(address) : undefined,
      notes: notes ? String(notes) : undefined,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao criar tutor';
    res.status(500).json({ error: message });
  }
});

app.put('/api/tutors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const { name, cpf, phone, email, address, notes } = req.body ?? {};
    const updated = await updateTutor(req.dbUser!.id, id, {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(cpf !== undefined ? { cpf: cpf ? String(cpf).trim() : null } : {}),
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      ...(email !== undefined ? { email: String(email).trim() } : {}),
      ...(address !== undefined ? { address: address ? String(address).trim() : null } : {}),
      ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
    });
    if (!updated) return res.status(404).json({ error: 'Tutor não encontrado.' });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar tutor';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/tutors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deleteTutor(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Tutor não encontrado.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover tutor';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// PETS ROUTES
// ============================================================================
app.get('/api/pets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listPets(req.dbUser!.id);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar pets';
    res.status(500).json({ error: message });
  }
});

app.post('/api/pets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { tutorId, name, species, breed, gender, birthDate, weightKg, microchip, allergies, notes } =
      req.body ?? {};
    if (!tutorId || !name || !species) {
      return res.status(400).json({ error: 'Tutor, nome e espécie são obrigatórios.' });
    }
    const created = await createPet(req.dbUser!.id, {
      tutorId: Number(tutorId),
      name: String(name),
      species: String(species),
      breed: breed ? String(breed) : undefined,
      gender: gender ? String(gender) : undefined,
      birthDate: birthDate ? String(birthDate) : undefined,
      weightKg: weightKg !== undefined && weightKg !== '' && weightKg !== null ? Number(weightKg) : null,
      microchip: microchip ? String(microchip) : undefined,
      allergies: allergies ? String(allergies) : undefined,
      notes: notes ? String(notes) : undefined,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao cadastrar pet';
    res.status(400).json({ error: message });
  }
});

app.put('/api/pets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const body = req.body ?? {};
    const updated = await updatePet(req.dbUser!.id, id, {
      ...(body.tutorId !== undefined ? { tutorId: Number(body.tutorId) } : {}),
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.species !== undefined ? { species: String(body.species).trim() } : {}),
      ...(body.breed !== undefined ? { breed: body.breed ? String(body.breed).trim() : null } : {}),
      ...(body.gender !== undefined ? { gender: String(body.gender) } : {}),
      ...(body.birthDate !== undefined ? { birthDate: body.birthDate ? String(body.birthDate) : null } : {}),
      ...(body.weightKg !== undefined
        ? { weightKg: body.weightKg !== '' && body.weightKg !== null ? Number(body.weightKg) : null }
        : {}),
      ...(body.microchip !== undefined ? { microchip: body.microchip ? String(body.microchip).trim() : null } : {}),
      ...(body.allergies !== undefined ? { allergies: body.allergies ? String(body.allergies).trim() : null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes ? String(body.notes).trim() : null } : {}),
    });
    if (!updated) return res.status(404).json({ error: 'Pet não encontrado.' });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar pet';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/pets/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deletePet(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Pet não encontrado.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover pet';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// VACCINATIONS ROUTES
// ============================================================================
app.get('/api/vaccinations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const petId = req.query.petId ? Number(req.query.petId) : undefined;
    const data = await listVaccinations(req.dbUser!.id, petId);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar vacinações';
    res.status(500).json({ error: message });
  }
});

app.post('/api/vaccinations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.petId || !body.vaccineName || !body.appliedDate) {
      return res.status(400).json({ error: 'Pet, nome da vacina e data são obrigatórios.' });
    }
    const created = await createVaccination(req.dbUser!.id, {
      petId: Number(body.petId),
      vaccineName: String(body.vaccineName),
      manufacturer: body.manufacturer ? String(body.manufacturer) : undefined,
      batchNumber: body.batchNumber ? String(body.batchNumber) : undefined,
      doseLabel: body.doseLabel ? String(body.doseLabel) : undefined,
      appliedDate: String(body.appliedDate),
      nextDueDate: body.nextDueDate ? String(body.nextDueDate) : undefined,
      veterinarian: body.veterinarian ? String(body.veterinarian) : undefined,
      inventoryItemId: body.inventoryItemId ? Number(body.inventoryItemId) : null,
      chargeAmountCents: body.chargeAmountCents ? Number(body.chargeAmountCents) : null,
      paymentMethod: body.paymentMethod ? String(body.paymentMethod) : undefined,
      paymentStatus: body.paymentStatus ? String(body.paymentStatus) : undefined,
      notes: body.notes ? String(body.notes) : undefined,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao registrar vacinação';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/vaccinations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deleteVaccination(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover vacinação';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// APPOINTMENTS ROUTES
// ============================================================================
app.get('/api/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listAppointments(req.dbUser!.id);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar consultas';
    res.status(500).json({ error: message });
  }
});

app.post('/api/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.petId || !body.title || !body.procedureType || !body.scheduledAt || !body.veterinarian) {
      return res
        .status(400)
        .json({ error: 'Pet, título, procedimento, data/hora e veterinário são obrigatórios.' });
    }
    const created = await createAppointment(req.dbUser!.id, {
      petId: Number(body.petId),
      title: String(body.title),
      procedureType: String(body.procedureType),
      scheduledAt: String(body.scheduledAt),
      veterinarian: String(body.veterinarian),
      status: body.status ? String(body.status) : undefined,
      notes: body.notes ? String(body.notes) : undefined,
      reminderChannel: body.reminderChannel ? String(body.reminderChannel) : undefined,
      reminderHoursBefore:
        body.reminderHoursBefore !== undefined ? Number(body.reminderHoursBefore) : undefined,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao agendar consulta';
    res.status(400).json({ error: message });
  }
});

app.put('/api/appointments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const updated = await completeOrUpdateAppointment(req.dbUser!.id, id, req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Consulta não encontrada.' });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar consulta';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/appointments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deleteAppointment(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Consulta não encontrada.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover consulta';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// INVENTORY ROUTES
// ============================================================================
app.get('/api/inventory', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await listInventory(req.dbUser!.id);
    const movements = await listInventoryMovements(req.dbUser!.id);
    res.json({ items, movements });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar estoque';
    res.status(500).json({ error: message });
  }
});

app.post('/api/inventory', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || !body.category || !body.unit) {
      return res.status(400).json({ error: 'Nome, categoria e unidade são obrigatórios.' });
    }
    const created = await createInventoryItem(req.dbUser!.id, {
      name: String(body.name),
      sku: body.sku ? String(body.sku) : undefined,
      category: String(body.category),
      unit: String(body.unit),
      quantity: Number(body.quantity ?? 0),
      minQuantity: Number(body.minQuantity ?? 5),
      costCents: Number(body.costCents ?? 0),
      salePriceCents: Number(body.salePriceCents ?? 0),
      expirationDate: body.expirationDate ? String(body.expirationDate) : undefined,
      supplier: body.supplier ? String(body.supplier) : undefined,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao cadastrar item de estoque';
    res.status(400).json({ error: message });
  }
});

app.post('/api/inventory/:id/movement', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { movementType, quantity, reason } = req.body ?? {};
    if (!Number.isInteger(id) || id <= 0 || !movementType || quantity === undefined) {
      return res.status(400).json({ error: 'Parâmetros de movimentação inválidos.' });
    }
    if (!['entrada', 'saida', 'ajuste'].includes(movementType)) {
      return res.status(400).json({ error: 'Tipo de movimentação inválido.' });
    }
    const updated = await adjustInventoryStock(req.dbUser!.id, id, {
      movementType,
      quantity: Number(quantity),
      reason: String(reason || 'Movimentação manual'),
    });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao movimentar estoque';
    res.status(400).json({ error: message });
  }
});

app.put('/api/inventory/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const body = req.body ?? {};
    const updated = await updateInventoryItem(req.dbUser!.id, id, {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.sku !== undefined ? { sku: body.sku ? String(body.sku).trim() : null } : {}),
      ...(body.category !== undefined ? { category: String(body.category) } : {}),
      ...(body.unit !== undefined ? { unit: String(body.unit) } : {}),
      ...(body.minQuantity !== undefined ? { minQuantity: Number(body.minQuantity) } : {}),
      ...(body.costCents !== undefined ? { costCents: Number(body.costCents) } : {}),
      ...(body.salePriceCents !== undefined ? { salePriceCents: Number(body.salePriceCents) } : {}),
      ...(body.expirationDate !== undefined
        ? { expirationDate: body.expirationDate ? String(body.expirationDate) : null }
        : {}),
      ...(body.supplier !== undefined
        ? { supplier: body.supplier ? String(body.supplier).trim() : null }
        : {}),
    });
    if (!updated) return res.status(404).json({ error: 'Item não encontrado.' });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar item';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/inventory/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deleteInventoryItem(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Item não encontrado.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover item';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// FINANCIAL ROUTES
// ============================================================================
app.get('/api/financial', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await listFinancialTransactions(req.dbUser!.id);
    res.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar financeiro';
    res.status(500).json({ error: message });
  }
});

app.post('/api/financial', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.description || !body.category || !body.amountCents || !body.dueDate) {
      return res.status(400).json({ error: 'Descrição, categoria, valor e vencimento são obrigatórios.' });
    }
    const created = await createFinancialTransaction(req.dbUser!.id, {
      tutorId: body.tutorId ? Number(body.tutorId) : null,
      petId: body.petId ? Number(body.petId) : null,
      appointmentId: body.appointmentId ? Number(body.appointmentId) : null,
      description: String(body.description),
      category: String(body.category),
      type: body.type === 'despesa' ? 'despesa' : 'receita',
      amountCents: Number(body.amountCents),
      paymentMethod: String(body.paymentMethod || 'PIX'),
      status: String(body.status || 'pendente'),
      dueDate: String(body.dueDate),
      paidAt: body.paidAt ? String(body.paidAt) : null,
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao criar lançamento financeiro';
    res.status(400).json({ error: message });
  }
});

app.put('/api/financial/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const body = req.body ?? {};
    const updated = await updateFinancialTransaction(req.dbUser!.id, id, {
      ...(body.status !== undefined ? { status: String(body.status) } : {}),
      ...(body.paymentMethod !== undefined ? { paymentMethod: String(body.paymentMethod) } : {}),
      ...(body.paidAt !== undefined ? { paidAt: body.paidAt ? String(body.paidAt) : null } : {}),
      ...(body.amountCents !== undefined ? { amountCents: Math.max(0, Math.round(Number(body.amountCents))) } : {}),
      ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
      ...(body.dueDate !== undefined ? { dueDate: String(body.dueDate) } : {}),
    });
    if (!updated) return res.status(404).json({ error: 'Lançamento não encontrado.' });
    res.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao atualizar lançamento';
    res.status(400).json({ error: message });
  }
});

app.delete('/api/financial/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'ID inválido.' });
    }
    const deleted = await deleteFinancialTransaction(req.dbUser!.id, id);
    if (!deleted) return res.status(404).json({ error: 'Lançamento não encontrado.' });
    res.json({ ok: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao remover lançamento';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// MONTHLY REPORTS & NOTIFICATIONS ROUTES
// ============================================================================
app.get('/api/reports/monthly', requireAuth, async (req: AuthRequest, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const report = await getMonthlyReport(req.dbUser!.id, year, month);
    res.json(report);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao gerar relatório mensal';
    res.status(500).json({ error: message });
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const logs = await listNotificationLogs(req.dbUser!.id);
    res.json(logs);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao listar alertas';
    res.status(500).json({ error: message });
  }
});

app.post('/api/notifications/process', requireAuth, async (req: AuthRequest, res) => {
  try {
    const forceAppointmentId = req.body?.appointmentId
      ? Number(req.body.appointmentId)
      : undefined;
    const result = await processAutomaticReminders(req.dbUser!.id, forceAppointmentId);
    res.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro ao processar alertas';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// VITE / STATIC SERVING
// ============================================================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pet Nutriaves server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
