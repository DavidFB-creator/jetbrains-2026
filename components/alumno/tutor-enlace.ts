// Links the exercise and the Tutor chat, which live in different columns of the
// page: the exercise proposes a message for the Tutor, and the chat says when
// the student has sent one.

export type Proposal = {
  exerciseId: string;
  text: string;
  /** Also bring the chat into view and put the cursor in it (the student asked for it). */
  focus: boolean;
};

const proposalListeners = new Set<(proposal: Proposal) => void>();
const sentListeners = new Set<(exerciseId: string) => void>();

/** Puts a message for the Tutor in the chat box, editable. The chat keeps what the student was already writing. */
export function proposeToTutor(proposal: Proposal): void {
  for (const listener of proposalListeners) listener(proposal);
}

export function onProposal(listener: (proposal: Proposal) => void): () => void {
  proposalListeners.add(listener);
  return () => proposalListeners.delete(listener);
}

/** The student's message about this exercise reached the Tutor (with or without AI). */
export function tutorMessageSent(exerciseId: string): void {
  for (const listener of sentListeners) listener(exerciseId);
}

export function onTutorMessageSent(listener: (exerciseId: string) => void): () => void {
  sentListeners.add(listener);
  return () => sentListeners.delete(listener);
}
