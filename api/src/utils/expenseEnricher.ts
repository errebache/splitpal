import Group from '../models/Group';

/**
 * Enrich expense participants: resolve memberRef to displayName for pending members
 */
export async function enrichParticipantsWithMemberRef(expense: any, groupId: string): Promise<any> {
  const exp = expense.toObject ? expense.toObject() : expense;
  const group = await Group.findById(groupId).lean();
  const members = (group as any)?.members || [];
  for (const p of exp.participants || []) {
    if (p.memberRef && !p.userId) {
      const m = members.find((mem: any) => mem._id?.toString() === p.memberRef?.toString());
      if (m) {
        p.displayName = m.displayName;
        p.userId = { _id: p.memberRef, name: m.displayName };
      }
    }
  }
  return exp;
}
