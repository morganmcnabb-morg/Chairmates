// The Chairmates database (Supabase). This key is meant to be public: the database's own rules decide who sees what.
const cloud = supabase.createClient("https://dyryzphsnizyzkxpcyzb.supabase.co", "sb_publishable_HYQVw6lwat7BnY0TTrqHZw_RKnA_Uq9");

const check = ({ data, error }) => { if (error) throw error; return data; };
const session = async () => check(await cloud.auth.getSession()).session;

// Guest sign-in, then save your name, photo, mountain and level. Your birthday is never sent.
async function signIn(profile) {
  const user = (await session())?.user || check(await cloud.auth.signInAnonymously()).user;
  const { name, username, mountain = null, country = null, level = null, photo = null } = profile;
  check(await cloud.from("people").upsert({ id: user.id, name, username, mountain, country, level, photo }));
  return user;
}

// Checks a username is free, then claims it. Until guest sign-in is on it can only be checked, and is claimed later.
async function claimUsername(profile) {
  if (!check(await cloud.rpc("username_free", { u: profile.username }))) throw { message: "people_username_key" };
  try { await signIn(profile); } catch (error) { if (error?.code !== "anonymous_provider_disabled") throw error; }
}

function explain(error) {
  const text = `${error?.code || ""} ${error?.message || ""}`;
  if (/people_username_key/.test(text)) return "That username is taken. Try another.";
  if (/anonymous_provider_disabled|Anonymous sign-ins are disabled/i.test(text)) return "Guest sign-in isn't switched on in Supabase yet.";
  if (/link expired/.test(text)) return "This link has expired. Ask for a new one.";
  if (/group full/.test(text)) return "This group is full.";
  if (/too many groups/.test(text)) return "You've reached the limit of 20 groups.";
  if (/rate limit|over_request_rate/i.test(text)) return "Too many people joined at once. Try again in a few minutes.";
  return "That didn't work. Check your connection and try again.";
}
