function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const slugTakenQuery = (candidate, excludeId) => ({
  $or: [{ slug: candidate }, { previousSlugs: candidate }],
  ...(excludeId ? { _id: { $ne: excludeId } } : {})
});

async function uniqueSlug(Model, text, { excludeId, fallback }) {
  const root = slugify(text) || fallback;
  let candidate = root;
  let suffix = 2;
  while (await Model.exists(slugTakenQuery(candidate, excludeId))) {
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

const technicianSlugText = (name, id) => `${name || ''} ${String(id).slice(-4)}`;

module.exports = { slugify, uniqueSlug, technicianSlugText };
