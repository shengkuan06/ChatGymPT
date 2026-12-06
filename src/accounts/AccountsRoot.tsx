import { useState } from 'react';
import App from '../App';
import type { StoredState } from '../onboarding/store';
import { hashPin, loadAccounts, needsPicker, newId, putPerson, saveAccounts, type Accounts } from './accounts';
import { PersonPicker } from './PersonPicker';

/** Picks the person, then runs the normal app with that person's data (D3: local accounts). */
export default function AccountsRoot() {
  const [accounts, setAccounts] = useState<Accounts>(loadAccounts);
  const [activeId, setActiveId] = useState<string | null>(() =>
    needsPicker(accounts) ? null : accounts.people[0]?.id ?? newId());

  // Throws on a full or blocked storage; App shows the save error.
  function write(next: Accounts) {
    setAccounts(next);
    saveAccounts(next);
  }

  if (activeId === null) {
    return (
      <PersonPicker people={accounts.people} onPick={(p) => setActiveId(p.id)} onAdd={() => setActiveId(newId())}
        onResetPin={(p) => { write(putPerson(accounts, { ...p, pinHash: undefined })); setActiveId(p.id); }} />
    );
  }

  const person = accounts.people.find((p) => p.id === activeId) ?? { id: activeId, state: { sessions: [] } as StoredState };
  const others = accounts.people.some((p) => p.id !== activeId);
  return (
    <App key={activeId} initial={person.state}
      persist={(state) => write(putPerson(accounts, { ...person, state }))}
      onSwitch={() => setActiveId(null)}
      onCancelSetup={others ? () => setActiveId(null) : undefined}
      pin={{
        set: !!person.pinHash,
        change: async (pin) => write(putPerson(accounts, { ...person, pinHash: pin ? await hashPin(person.id, pin) : undefined })),
      }} />
  );
}
