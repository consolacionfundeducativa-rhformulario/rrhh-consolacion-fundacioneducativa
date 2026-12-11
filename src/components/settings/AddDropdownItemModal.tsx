import React, { useState, useEffect } from 'react';
import { X, Save, Plus, ListFilter, CheckCircle } from 'lucide-react';
import { DropdownItem } from '../../data/settingsMock';
import { ThemeConfig } from '../../types';

interface AddDropdownItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: DropdownItem) => Promise<void> | void;
  itemToEdit: DropdownItem | null;
  activeCategoryKey: string;
  categoryLabel: string;
  theme: ThemeConfig;
  availableStages: { id: string; name: string }[];
  defaultOrder?: number;
}

export const AddDropdownItemModal: React.FC<AddDropdownItemModalProps> = ({
  isOpen,
  onClose,
  onSave,
  itemToEdit,
  activeCategoryKey,
  categoryLabel,
  theme,
  availableStages,
  defaultOrder = 10,
}) => {
  const [name, setName] = useState('');
  const [orderInput, setOrderInput] = useState<string>('1');
  const [active, setActive] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [etapasIds, setEtapasIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (itemToEdit) {
      setName(itemToEdit.name);
      setOrderInput(String(itemToEdit.order || 1));
      setActive(itemToEdit.active);
      setNotes(itemToEdit.notes || '');
      setEtapasIds(itemToEdit.etapasIds || []);
    } else {
      setName('');
      setOrderInput(String(defaultOrder || 1));
      setActive(true);
      setNotes('');
      setEtapasIds([]);
    }
    setIsSaving(false);
  }, [itemToEdit, isOpen, defaultOrder]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSaving) return;

    const parsedOrder = parseInt(orderInput, 10);
    setIsSaving(true);
    try {
      await onSave({
        id: itemToEdit ? itemToEdit.id : `opt-${Date.now()}`,
        name: name.trim(),
        category: activeCategoryKey,
        order: !Number.isNaN(parsedOrder) && parsedOrder > 0 ? parsedOrder : defaultOrder || 1,
        active,
        notes: notes.trim(),
        etapasIds:
          activeCategoryKey === 'asignaturas' || activeCategoryKey === 'pasSubcategorias'
            ? etapasIds
            : undefined
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-neutral-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center font-bold">
              <ListFilter className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-black uppercase text-brand-700">
                {categoryLabel}
              </span>
              <h3 className="text-base font-black text-neutral-950">
                {itemToEdit ? 'Editar Opción Desplegable' : 'Añadir Nuevo Valor'}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1">
              Nombre de la Opción / Valor *
            </label>
            <input
              type="text"
              required
              placeholder={
                activeCategoryKey === 'pasSubcategorias'
                  ? 'Ej. Educador Social, Secretaría Académica, Monitor...'
                  : 'Ej. Robótica e Inteligencia Artificial'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-neutral-200 focus:outline-none focus:border-brand-600 bg-white text-neutral-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1">
                Orden de Despliegue
              </label>
              <input
                type="number"
                min={1}
                max={999}
                value={orderInput}
                onChange={(e) => setOrderInput(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border-2 border-neutral-200 bg-white text-neutral-900 text-center"
              />
            </div>

            <div>
              <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1">
                Estado
              </label>
              <button
                type="button"
                onClick={() => setActive(!active)}
                className={`w-full py-2 px-3 rounded-xl border-2 font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  active
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : 'bg-neutral-100 border-neutral-300 text-neutral-500'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${active ? 'bg-emerald-600' : 'bg-neutral-400'}`} />
                <span>{active ? 'Activo' : 'Inactivo'}</span>
              </button>
            </div>
          </div>

          {(activeCategoryKey === 'asignaturas' || activeCategoryKey === 'pasSubcategorias') && (
            <div>
              <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1">
                Etapas Educativas Aplicables
              </label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {availableStages.map((stage) => (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      setEtapasIds((prev) =>
                        prev.includes(stage.id)
                          ? prev.filter((id) => id !== stage.id)
                          : [...prev, stage.id]
                      );
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border-2 cursor-pointer ${
                      etapasIds.includes(stage.id)
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                    }`}
                  >
                    {stage.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block font-black text-neutral-800 uppercase tracking-wider mb-1">
              Notas u Observaciones (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Instrucciones para tribunales o justificación del cambio..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-xl border-2 border-neutral-200 bg-white text-neutral-900"
            />
          </div>

          <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-neutral-700 font-bold hover:bg-neutral-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !name.trim()}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-black shadow-xs cursor-pointer active:scale-98"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Guardando...' : 'Guardar Opción'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
