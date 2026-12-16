// AI-assisted · systems/save-schema.json v1.0, Draft 2020-12.
// Offline subset for this schema only. Keep the independent Ajv fixtures in sync.
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => typeof v === 'string';
const optionalText = (v) => v === null || text(v);
const integer = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(v) && v >= min && v <= max;
const floor = (v) => integer(v, 1, 100);
const every = (v, predicate) => Array.isArray(v) && v.every(predicate);
const optional = (obj, key, predicate) => !Object.hasOwn(obj, key) || predicate(obj[key]);
const skill = (v) => object(v) && text(v.skill_id) && integer(v.proficiency, 0, 1000);
const item = (v) =>
  object(v) &&
  text(v.item_id) &&
  integer(v.qty, 1) &&
  optional(v, 'durability', integer) &&
  optional(v, 'enhance_level', (n) => integer(n, 0, 15)) &&
  optional(v, 'crafted_by', optionalText);

function dateTime(v) {
  if (!text(v)) return false;
  const parts =
    /^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(
      v,
    );
  if (!parts) return false;
  const [, year, month, day] = parts.map(Number);
  const leap = !(year % 4) && (year % 100 || !(year % 400));
  return day >= 1 && day <= [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month];
}

export function validateSave(data) {
  const player = data?.player;
  const progress = data?.progression;
  const bag = data?.inventory;
  if (
    !object(data) ||
    data.schema_version !== '1.0' ||
    !optional(data, 'saved_at_iso', dateTime) ||
    !object(player) ||
    !text(player.handle) ||
    !integer(player.level, 1, 150) ||
    !integer(player.exp) ||
    !integer(player.hp) ||
    !integer(player.hp_max, 1) ||
    !integer(player.col) ||
    !['Green', 'Orange', 'Red'].includes(player.cursor_color) ||
    !optional(player, 'guild_id', optionalText) ||
    !optional(player, 'skill_slots', (v) => every(v, skill)) ||
    !object(progress) ||
    !floor(progress.current_floor) ||
    !every(progress.unlocked_floors, floor) ||
    !every(progress.cleared_bosses, floor) ||
    !optional(progress, 'last_attack_bonuses', (v) => every(v, text)) ||
    !object(bag) ||
    !object(bag.equipped) ||
    !['main_hand', 'off_hand', 'coat_armor', 'boots', 'accessory'].every((key) =>
      optional(bag.equipped, key, optionalText),
    ) ||
    !every(bag.items, item) ||
    !object(bag.crystals) ||
    !['healing', 'antidote', 'teleport', 'corridor'].every((key) =>
      optional(bag.crystals, key, integer),
    ) ||
    !object(data.world_flags) ||
    !Object.values(data.world_flags).every(
      (v) => text(v) || typeof v === 'boolean' || Number.isFinite(v),
    )
  )
    throw Error('format');
}

export const fileLimit = 4 * 1024 * 1024;
export function parseSave(raw) {
  if (!text(raw) || raw.length > fileLimit || new Blob([raw]).size > fileLimit) throw Error('size');
  // JSON.parse silently keeps only the last occurrence of a duplicate key.
  // In valid JSON each member has exactly one colon outside string literals.
  let members = 0,
    quoted = false;
  for (let i = 0; i < raw.length; i++) {
    if (quoted && raw[i] === '\\') i++;
    else if (raw[i] === '"') quoted = !quoted;
    else if (!quoted && raw[i] === ':') members++;
  }
  const data = JSON.parse(raw, (key, value) => {
    if (object(value)) members -= Object.keys(value).length;
    if (
      typeof value === 'number' &&
      (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)
    )
      throw Error('range');
    return value;
  });
  if (members) throw Error('duplicate');
  validateSave(data);
  return data;
}
