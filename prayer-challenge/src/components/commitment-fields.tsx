'use client';
import { useState } from 'react';
import { Field, Select } from '@/components/ui';

export type CommitmentType = { id: string; name: string; description: string; requires_label: boolean };
const Describe = () => <div className="mt-4"><Field label="Describe the prayer you would like to keep" name="label" maxLength={120} minLength={3} required hint="A few words is enough. Your personal intention stays with you." /></div>;

/** Choose as many as you like. */
export function CommitmentFields({ types, legend }: { types: CommitmentType[]; legend: string }) {
  const [chosen, setChosen] = useState<string[]>([]);
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="space-y-3">
        {types.map((t) => (
          <label key={t.id} className="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-4 has-checked:border-emerald-700 has-checked:bg-emerald-50 has-checked:ring-1 has-checked:ring-emerald-700">
            <input type="checkbox" name="type" value={t.id} className="check" checked={chosen.includes(t.id)}
              onChange={(e) => setChosen(e.target.checked ? [...chosen, t.id] : chosen.filter((x) => x !== t.id))} />
            <span><strong className="font-serif text-xl text-emerald-950">{t.name}</strong><span className="block">{t.description}</span></span>
          </label>
        ))}
      </div>
      {types.some((t) => t.requires_label && chosen.includes(t.id)) && <Describe />}
    </fieldset>
  );
}

/** Swap one prayer for another, or stop it. */
export function ChangeFields({ mine, others }: { mine: { id: string; name: string }[]; others: CommitmentType[] }) {
  const [to, setTo] = useState('');
  return (
    <>
      <Select label="Which prayer?" name="from" required>{mine.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>
      <Select label="What would you like to do?" name="to" value={to} onChange={(e) => setTo(e.target.value)}>
        {mine.length > 1 && <option value="">Stop keeping it</option>}
        {mine.length === 1 && <option value="" disabled>Choose a prayer to change to</option>}
        {others.map((t) => <option key={t.id} value={t.id}>Change it to {t.name}</option>)}
      </Select>
      {others.find((t) => t.id === to)?.requires_label && <Describe />}
    </>
  );
}
