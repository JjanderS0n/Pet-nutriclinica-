import React, { useState } from 'react';
import { Edit2, PawPrint, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import type { Appointment, Pet, Tutor, Vaccination } from '../types/clinic.ts';
import { apiRequest } from '../lib/api.ts';
import { formatDateBR, formatDateTimeBR } from '../lib/format.ts';
import { Modal } from './Modal.tsx';

interface PetsTutorsViewProps {
  tutors: Tutor[];
  pets: Pet[];
  vaccinations: Vaccination[];
  appointments: Appointment[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
}

const SPECIES_OPTIONS = ['Cão', 'Gato', 'Ave', 'Exótico'];

export function PetsTutorsView({
  tutors,
  pets,
  vaccinations,
  appointments,
  onRefresh,
  onError,
}: PetsTutorsViewProps) {
  const [subTab, setSubTab] = useState<'pets' | 'tutors'>('pets');
  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState<string>('Todas');

  // Tutor modal state
  const [tutorModalOpen, setTutorModalOpen] = useState(false);
  const [editingTutor, setEditingTutor] = useState<Tutor | null>(null);
  const [tutorForm, setTutorForm] = useState({
    name: '',
    cpf: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
  });
  const [savingTutor, setSavingTutor] = useState(false);

  // Pet modal state
  const [petModalOpen, setPetModalOpen] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [petForm, setPetForm] = useState({
    tutorId: '',
    name: '',
    species: 'Cão',
    breed: '',
    gender: 'Macho',
    birthDate: '',
    weightKg: '',
    microchip: '',
    allergies: '',
    notes: '',
  });
  const [savingPet, setSavingPet] = useState(false);

  // Pet clinical record drawer/modal
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);

  const openNewTutor = () => {
    setEditingTutor(null);
    setTutorForm({
      name: '',
      cpf: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
    });
    setTutorModalOpen(true);
  };

  const openEditTutor = (tutor: Tutor) => {
    setEditingTutor(tutor);
    setTutorForm({
      name: tutor.name,
      cpf: tutor.cpf || '',
      phone: tutor.phone,
      email: tutor.email,
      address: tutor.address || '',
      notes: tutor.notes || '',
    });
    setTutorModalOpen(true);
  };

  const handleSaveTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTutor(true);
    try {
      if (editingTutor) {
        await apiRequest(`/api/tutors/${editingTutor.id}`, {
          method: 'PUT',
          body: JSON.stringify(tutorForm),
        });
      } else {
        await apiRequest('/api/tutors', {
          method: 'POST',
          body: JSON.stringify(tutorForm),
        });
      }
      setTutorModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar tutor');
    } finally {
      setSavingTutor(false);
    }
  };

  const handleDeleteTutor = async (tutor: Tutor) => {
    try {
      await apiRequest(`/api/tutors/${tutor.id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao remover tutor');
    }
  };

  const openNewPet = () => {
    setEditingPet(null);
    setPetForm({
      tutorId: tutors[0] ? String(tutors[0].id) : '',
      name: '',
      species: 'Cão',
      breed: '',
      gender: 'Macho',
      birthDate: '',
      weightKg: '',
      microchip: '',
      allergies: '',
      notes: '',
    });
    setPetModalOpen(true);
  };

  const openEditPet = (pet: Pet) => {
    setEditingPet(pet);
    setPetForm({
      tutorId: String(pet.tutorId),
      name: pet.name,
      species: pet.species,
      breed: pet.breed || '',
      gender: pet.gender,
      birthDate: pet.birthDate || '',
      weightKg: pet.weightKg !== null ? String(pet.weightKg) : '',
      microchip: pet.microchip || '',
      allergies: pet.allergies || '',
      notes: pet.notes || '',
    });
    setPetModalOpen(true);
  };

  const handleSavePet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPet(true);
    try {
      const payload = {
        ...petForm,
        tutorId: Number(petForm.tutorId),
        weightKg: petForm.weightKg ? Number(petForm.weightKg) : null,
      };
      if (editingPet) {
        await apiRequest(`/api/pets/${editingPet.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/pets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setPetModalOpen(false);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao salvar pet');
    } finally {
      setSavingPet(false);
    }
  };

  const handleDeletePet = async (pet: Pet) => {
    try {
      await apiRequest(`/api/pets/${pet.id}`, { method: 'DELETE' });
      if (selectedPet?.id === pet.id) setSelectedPet(null);
      await onRefresh();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao remover pet');
    }
  };

  const q = search.trim().toLowerCase();
  const filteredPets = pets.filter((p) => {
    const matchesSpecies =
      speciesFilter === 'Todas' || p.species === speciesFilter;
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.tutorName.toLowerCase().includes(q) ||
      (p.breed && p.breed.toLowerCase().includes(q));
    return matchesSpecies && matchesQuery;
  });

  const filteredTutors = tutors.filter(
    (t) =>
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      t.phone.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('pets')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'pets'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PawPrint className="h-3.5 w-3.5" />
            Pets ({pets.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('tutors')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'tutors'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Tutores ({tutors.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subTab === 'pets'
                  ? 'Buscar pet, raça ou tutor...'
                  : 'Buscar tutor, e-mail ou telefone...'
              }
              className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-olive-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={openNewTutor}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            Novo Tutor
          </button>

          <button
            type="button"
            onClick={openNewPet}
            disabled={tutors.length === 0}
            title={
              tutors.length === 0
                ? 'Cadastre um tutor primeiro antes de adicionar um pet'
                : undefined
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-pine-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-pine-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Novo Pet
          </button>
        </div>
      </div>

      {subTab === 'pets' && (
        <>
          {/* Species filter */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {['Todas', ...SPECIES_OPTIONS].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeciesFilter(sp)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  speciesFilter === sp
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredPets.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <PawPrint className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Nenhum pet encontrado
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {tutors.length === 0
                    ? 'Cadastre primeiro um tutor para vincular os pacientes.'
                    : 'Cadastre um novo pet ou ajuste o filtro de busca.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Paciente</th>
                      <th className="px-5 py-3">Espécie / Raça</th>
                      <th className="px-5 py-3">Tutor</th>
                      <th className="px-5 py-3 text-right">Peso</th>
                      <th className="px-5 py-3">Nascimento</th>
                      <th className="px-5 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPets.map((pet) => (
                      <tr
                        key={pet.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPet(pet)}
                            className="font-semibold text-pine-900 hover:text-olive-700 hover:underline text-left"
                          >
                            {pet.name}
                          </button>
                          <div className="text-xs text-slate-500">
                            {pet.gender}
                            {pet.microchip ? ` · Chip ${pet.microchip}` : ''}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">
                          <span className="font-medium text-slate-900">
                            {pet.species}
                          </span>
                          {pet.breed && (
                            <span className="text-slate-500"> · {pet.breed}</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-900">
                            {pet.tutorName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {pet.tutorPhone}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {pet.weightKg !== null ? `${pet.weightKg} kg` : '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                          {formatDateBR(pet.birthDate)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPet(pet)}
                              aria-label={`Editar ${pet.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePet(pet)}
                              aria-label={`Remover ${pet.name}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {subTab === 'tutors' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredTutors.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                Nenhum tutor cadastrado
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Adicione tutores para vincular pets, agendamentos e cobranças.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Tutor</th>
                    <th className="px-5 py-3">Contato</th>
                    <th className="px-5 py-3">Endereço</th>
                    <th className="px-5 py-3 text-right">Pets</th>
                    <th className="px-5 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTutors.map((tutor) => {
                    const petCount = pets.filter(
                      (p) => p.tutorId === tutor.id
                    ).length;
                    return (
                      <tr
                        key={tutor.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {tutor.name}
                          </div>
                          {tutor.cpf && (
                            <div className="font-mono text-xs text-slate-500 tabular-nums">
                              CPF {tutor.cpf}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="text-slate-900">{tutor.phone}</div>
                          <div className="text-xs text-slate-500">
                            {tutor.email}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {tutor.address || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {petCount}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTutor(tutor)}
                              aria-label={`Editar ${tutor.name}`}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTutor(tutor)}
                              aria-label={`Remover ${tutor.name}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tutor Form Modal */}
      <Modal
        open={tutorModalOpen}
        onClose={() => setTutorModalOpen(false)}
        title={editingTutor ? 'Editar Tutor' : 'Cadastrar Novo Tutor'}
        subtitle="Dados de contato para envio de alertas e faturamento."
      >
        <form onSubmit={handleSaveTutor} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Nome Completo *
            </label>
            <input
              type="text"
              required
              value={tutorForm.name}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, name: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Telefone / WhatsApp *
              </label>
              <input
                type="text"
                required
                value={tutorForm.phone}
                onChange={(e) =>
                  setTutorForm({ ...tutorForm, phone: e.target.value })
                }
                placeholder="(11) 99999-0000"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                CPF
              </label>
              <input
                type="text"
                value={tutorForm.cpf}
                onChange={(e) =>
                  setTutorForm({ ...tutorForm, cpf: e.target.value })
                }
                placeholder="000.000.000-00"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              E-mail para Alertas *
            </label>
            <input
              type="email"
              required
              value={tutorForm.email}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, email: e.target.value })
              }
              placeholder="tutor@email.com"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Endereço
            </label>
            <input
              type="text"
              value={tutorForm.address}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, address: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Observações
            </label>
            <textarea
              rows={2}
              value={tutorForm.notes}
              onChange={(e) =>
                setTutorForm({ ...tutorForm, notes: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTutorModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingTutor}
              className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
            >
              {savingTutor ? 'Salvando...' : 'Salvar Tutor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pet Form Modal */}
      <Modal
        open={petModalOpen}
        onClose={() => setPetModalOpen(false)}
        title={editingPet ? 'Editar Pet' : 'Cadastrar Novo Pet'}
        subtitle="Ficha cadastral para cães, gatos, aves e animais exóticos."
      >
        <form onSubmit={handleSavePet} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Tutor Responsável *
            </label>
            <select
              required
              value={petForm.tutorId}
              onChange={(e) =>
                setPetForm({ ...petForm, tutorId: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            >
              <option value="">Selecione um tutor</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Nome do Pet *
              </label>
              <input
                type="text"
                required
                value={petForm.name}
                onChange={(e) =>
                  setPetForm({ ...petForm, name: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Espécie *
              </label>
              <select
                value={petForm.species}
                onChange={(e) =>
                  setPetForm({ ...petForm, species: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                {SPECIES_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Raça / Subespécie
              </label>
              <input
                type="text"
                value={petForm.breed}
                onChange={(e) =>
                  setPetForm({ ...petForm, breed: e.target.value })
                }
                placeholder="Ex: Golden, Calopsita"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Sexo
              </label>
              <select
                value={petForm.gender}
                onChange={(e) =>
                  setPetForm({ ...petForm, gender: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              >
                <option value="Macho">Macho</option>
                <option value="Fêmea">Fêmea</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Peso (kg)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={petForm.weightKg}
                onChange={(e) =>
                  setPetForm({ ...petForm, weightKg: e.target.value })
                }
                placeholder="Ex: 12.5"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Data de Nascimento
              </label>
              <input
                type="date"
                value={petForm.birthDate}
                onChange={(e) =>
                  setPetForm({ ...petForm, birthDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Microchip / Anilha
              </label>
              <input
                type="text"
                value={petForm.microchip}
                onChange={(e) =>
                  setPetForm({ ...petForm, microchip: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Alergias ou Restrições
            </label>
            <input
              type="text"
              value={petForm.allergies}
              onChange={(e) =>
                setPetForm({ ...petForm, allergies: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notas Clínicas / Dieta
            </label>
            <textarea
              rows={2}
              value={petForm.notes}
              onChange={(e) =>
                setPetForm({ ...petForm, notes: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPetModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingPet}
              className="rounded-lg bg-pine-900 px-4 py-2 text-sm font-semibold text-white hover:bg-pine-800 disabled:opacity-60"
            >
              {savingPet ? 'Salvando...' : 'Salvar Pet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pet Clinical History Modal */}
      <Modal
        open={Boolean(selectedPet)}
        onClose={() => setSelectedPet(null)}
        title={selectedPet ? `Prontuário: ${selectedPet.name}` : ''}
        subtitle={
          selectedPet
            ? `${selectedPet.species}${selectedPet.breed ? ` · ${selectedPet.breed}` : ''} · Tutor: ${selectedPet.tutorName}`
            : ''
        }
        maxWidth="2xl"
      >
        {selectedPet && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Peso Atual</span>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {selectedPet.weightKg !== null ? `${selectedPet.weightKg} kg` : '—'}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Sexo</span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedPet.gender}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Nascimento</span>
                <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {formatDateBR(selectedPet.birthDate)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Contato Tutor</span>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedPet.tutorPhone}
                </p>
              </div>
            </div>

            {selectedPet.allergies && (
              <div className="text-sm text-amber-800">
                <span className="font-semibold">Alergias registradas: </span>
                {selectedPet.allergies}
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Histórico de Vacinação
              </h3>
              {vaccinations.filter((v) => v.petId === selectedPet.id).length ===
              0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  Nenhuma vacina registrada para este paciente.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {vaccinations
                    .filter((v) => v.petId === selectedPet.id)
                    .map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between px-4 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {v.vaccineName}
                          </span>
                          <span className="text-slate-500">
                            {' '}
                            · {v.doseLabel}
                            {v.batchNumber ? ` · Lote ${v.batchNumber}` : ''}
                          </span>
                        </div>
                        <div className="font-mono text-slate-600 tabular-nums">
                          Aplicada: {formatDateBR(v.appliedDate)}
                          {v.nextDueDate
                            ? ` · Reforço: ${formatDateBR(v.nextDueDate)}`
                            : ''}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Consultas e Procedimentos
              </h3>
              {appointments.filter((a) => a.petId === selectedPet.id).length ===
              0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  Nenhuma consulta registrada para este paciente.
                </p>
              ) : (
                <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {appointments
                    .filter((a) => a.petId === selectedPet.id)
                    .map((a) => (
                      <div key={a.id} className="px-4 py-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {a.title} ({a.procedureType})
                          </span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {formatDateTimeBR(a.scheduledAt)}
                          </span>
                        </div>
                        {a.diagnosis && (
                          <p className="mt-1 text-slate-600">
                            Diagnóstico: {a.diagnosis}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
