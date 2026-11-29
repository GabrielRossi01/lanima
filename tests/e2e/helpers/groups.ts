import { adminClient, createAccount, type TestAccount } from "./accounts";

/** A fresh code that no other test uses ("TST-" + 3 of the code alphabet). */
function testCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
  return `TST-${pick()}${pick()}${pick()}`;
}

/**
 * A group made "on other devices": straight on the server, run by the first member, the others
 * joining in order (a second apart, so who is oldest is known).
 */
export async function seedGroup(name: string, members: readonly TestAccount[]) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = testCode();
    const { data: group, error } = await adminClient()
      .from("groups")
      .insert({ name, invite_code: code, admin_id: members[0]?.id ?? null })
      .select()
      .single();
    if (error?.code === "23505") continue;
    if (error) throw error;
    const start = Date.now() - members.length * 1000;
    if (members.length > 0) {
      const { error: membersError } = await adminClient()
        .from("group_members")
        .insert(
          members.map((m, i) => ({
            group_id: group.id,
            user_id: m.id,
            joined_at: new Date(start + i * 1000).toISOString(),
          })),
        );
      if (membersError) throw membersError;
    }
    return group;
  }
  throw new Error("no free test code");
}

/** Another person, already onboarded (a classmate). */
export function classmate(name: string) {
  return createAccount({ prefix: name.toLowerCase(), name });
}

/** The group of this account on the server, or null. */
export async function groupOf(account: TestAccount) {
  const { data, error } = await adminClient()
    .from("group_members")
    .select("groups(id, name, invite_code, admin_id)")
    .eq("user_id", account.id)
    .maybeSingle();
  if (error) throw error;
  return data?.groups ?? null;
}

export async function groupExists(id: string) {
  const { data, error } = await adminClient().from("groups").select("id").eq("id", id).maybeSingle();
  if (error) throw error;
  return data !== null;
}
