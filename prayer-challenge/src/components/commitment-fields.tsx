'use client';
import { useState } from 'react';
import { Field } from '@/components/ui';

export type CommitmentType = { id: string; name: string; description: string; requires_label: boolean };
export function CommitmentFields({ types, selected = '' }: { types: CommitmentType[]; selected?: string }) {
  const [id, setId] = useState(selected);
  const custom = types.find((t) => t.id === id)?.requires_label;
  return (
    <fieldset>
      <legend className="label">Choose one prayer</legend>
      <div className="space-y-3">
        {types.map((t) => (
          <label key={t.id} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-4 has-checked:border-emerald-700 has-checked:bg-emerald-50 has-checked:ring-1 has-checked:ring-emerald-700">
            <input type="radio" name="type" value={t.id} required className="check" checked={id === t.id} onChange={() => setId(t.id)} />
            <span><strong className="font-serif text-xl text-emerald-950">{t.name}</strong><span className="block">{t.description}</span></span>
          </label>
        ))}
      </div>
      {custom && <div className="mt-4"><Field label="Describe the prayer you would like to keep" name="label" maxLength={120} minLength={3} required hint="A few words is enough. Your personal intention stays with you." /></div>}
    </fieldset>
  );
}
