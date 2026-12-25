import { useState } from 'react';

// "Abdominal pain" and "Bloating" are the names the pattern grouping looks for.
const symptoms = ['Abdominal pain', 'Bloating', 'Gas', 'Diarrhoea', 'Constipation', 'Nausea', 'Tiredness', 'Other'];

export function TitleField({ kind, className }: { kind: string; className: string }) {
  const [choice, setChoice] = useState(symptoms[0]);
  if (kind !== 'symptom') {
    return <input autoFocus name="title" required maxLength={120} placeholder={kind === 'food' ? 'e.g. Oatmeal and blueberries' : 'e.g. Sleep'} className={className} />;
  }
  return <>
    <select autoFocus name={choice === 'Other' ? undefined : 'title'} value={choice} onChange={e => setChoice(e.target.value)} className={className}>
      {symptoms.map(s => <option key={s}>{s}</option>)}
    </select>
    {choice === 'Other' && <input name="title" required maxLength={120} aria-label="Describe the symptom" placeholder="Describe the symptom" className={className} />}
  </>;
}
